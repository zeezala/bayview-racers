'use strict';
const assert = require('node:assert/strict');
const route = globalThis.DDRoute = require('../route-classify.js');
const timing = globalThis.DeadfallTiming = require('../timing-engine.js');
const week = require('../week.js');
const gates = require('../timing-data.json').config.tracks.downhill.gates;

// Prague 05:00 is 04:00 UTC in winter, 03:00 UTC in summer. Use fixed
// instants rather than computing the expected values with the tested code.
function calendar() {
  const clock = Date.now;
  try {
    let ms;
    Date.now = () => ms;
    for (const [id, iso] of [
      [1, '2026-12-21T02:00:00Z'], [2, '2026-12-28T04:00:00Z'],
      [14, '2027-03-22T04:00:00Z'], [15, '2027-03-29T03:00:00Z'],
      [45, '2027-10-25T03:00:00Z'], [46, '2027-11-01T04:00:00Z']
    ]) {
      const boundary = Date.parse(iso);
      assert.equal(week.start(id), boundary, iso);
      // The sampled position arrives 20 ms after the true crossing. Its
      // displayed lap time is corrected by +10 ms independently.
      for (const offset of [-10,-1,0,1]) {
        const sample = boundary + offset + 20;
        assert.deepEqual(week.atCrossing(60.010,59.990,sample), {
          finishedAt: boundary + offset, weekId: offset < 0 ? id-1 : id
        });
      }
      ms = boundary - 1;
      assert.equal(week.now(), id - 1);
      assert.equal(week.id(ms), id - 1);
      ms++;
      assert.equal(week.now(), id);
      assert.deepEqual(week.stamp(), {finishedAt:boundary, weekId:id});
      assert.equal(week.of({finishedAt:ms}), id);
      ms--;
      assert.equal(week.now(), id - 1, 'cached week survives clock correction');
    }
    for (const [date, id] of [['2027-03-28', 14], ['2027-10-31', 45]]) {
      ms = Date.parse(date + 'T01:00:00Z') - 1;
      assert.equal(week.now(), id);
      ms++;
      assert.equal(week.now(), id, 'Sunday clock change is not a new week');
    }
    assert.equal(week.of({date:'2027-10-31T12:30:00Z'}), 0);
    const old={weekId:0,finishedAt:Date.parse('2026-12-21T03:59:59Z')};
    assert.equal(week.of(old),1);
    assert.equal(old.weekId,0);
    assert.equal(week.id(Date.parse('2026-12-21T04:00:00Z')),1);
    assert.equal(week.of({weekId:2}), 2, 'server receipt');
  } finally {
    Date.now = clock;
  }
}

// Cross real gates in the correct order. The switchback can contain road
// samples, jump samples, both (ambiguous), or neither.
function run(id, variant, n, duration) {
  const xyz = [gates[0].center];
  for (let i=1;i<=5;i++) {
    if (i===2) {
      xyz.push([-795,310,550]);
      if (variant==='road'||variant==='mixed') xyz.push([-945,328,520]);
      if (variant==='jump'||variant==='mixed') xyz.push([-900,450,500]);
      xyz.push([-1030,330,490]);
    }
    const {center:[x,y,z],normal:[nx,ny]} = gates[i];
    xyz.push([x-nx,y-ny,z], [x+nx,y+ny,z]);
  }
  return {id,duration,source:'own',carModel:'COROLLA',direction:'downhill',resetCount:0,
    ...(n ? week.stamp(week.start(n)) : {}),
    points:xyz.map((p,i)=>[duration*i/(xyz.length-1),...p,30,0,0])};
}

function canyon() {
  const legacy=run('legacy','unknown',0,64);
  const road=run('road','road',1,70), jump=run('jump','jump',1,66);
  const slower=run('slower','jump',2,72), firstRoad=run('first-road','road',2,78);
  const mixed=run('mixed','mixed',2,63), unknown=run('unknown','unknown',2,68);
  const broken={...firstRoad,id:'missing',points:firstRoad.points.slice(0,7)};
  const eligible=(rows,includeJump)=>week.pool(
    rows.filter(r=>week.canyon(r,gates)&&route.allowed(r,includeJump)), 2);
  const best=(rows,includeJump)=>timing.comparison(eligible(rows,includeJump),gates).sources[0];
  assert.equal(week.canyon(legacy,gates),true,'old local references remain readable');
  assert.equal(week.canyon(road),false,'no splits or geometry supplied to validate');
  assert.equal(week.canyon(road,gates),true,'recover missing splits from trajectory');
  assert.equal(week.canyon(broken,gates),false,'incomplete gates');
  assert.equal(route.classify(mixed,true),'unknown');
  assert.equal(week.course(mixed),'unknown');
  assert.equal(week.canyon(mixed,gates),false);
  assert.equal(week.canyon(unknown,gates),false);
  const meta={...firstRoad,dir:'downhill',direction:undefined,points:[],routeClass:'road',splits:[18,15,12,16,17]};
  assert.equal(week.canyon(meta),true);
  assert.equal(week.canyon({...meta,routeClass:'unknown'}),false);
  assert.equal(week.canyon({...meta,dir:'uphill',routeClass:null}),true);
  for (const splits of [[],[1,2,3,4],[1,2,3,4,0],[1,2,-1,4,5],[1,NaN,3,4,5]]) {
    assert.equal(week.canyon({...meta,splits}),false);
  }
  const rejected=[mixed,unknown,broken];
  for (const patch of [{failed:true},{resetCount:1},{valid:false},{source:'imported'},
    {estimated:true},{finishMethod:'Confirmed official time'}]) {
    const bad={...firstRoad,...patch};
    assert.equal(week.canyon(bad,gates),false);
    rejected.push(bad);
  }
  const archive=[legacy,road,jump,...rejected,run('future','road',3,60)];
  assert.equal(best(archive,true),jump.id);
  assert.equal(best(archive,false),road.id);
  assert.equal(best([...archive,slower],true),slower.id,'first slower lap in new week');
  assert.equal(best([slower,...archive],false),road.id,'jump does not displace no-jump reference');
  const current=eligible([firstRoad,slower,...archive],true);
  assert.deepEqual(current.map(r=>r.id),[firstRoad.id,slower.id]);
  assert.equal(best([...archive,slower,firstRoad],false),firstRoad.id);
  assert.deepEqual(timing.comparison(current,gates,'selected',road).sources,Array(5).fill(road.id),
    'explicit reference takes precedence over weekly selection');
  assert.equal(timing.comparison(current,gates,'best').duration,72);
}

function highway() {
  const old={id:'old',source:'own',carModel:'RX7',direction:'highway',duration:62};
  const previous={...old,id:'previous',...week.stamp(week.start(1)),duration:64};
  const first={...old,id:'current',...week.stamp(week.start(2)),duration:69};
  const history=[old,previous,{...first,estimated:true},{...first,source:'imported'},
    {...first,resetCount:1},{...old,finishMethod:'Confirmed official time'}];
  assert.deepEqual(week.pool(history,0),[old]);
  assert.equal(week.competitive(old),false);
  assert.equal(week.competitive(previous),true);
  assert.deepEqual(week.pool([old],1),[]);
  assert.deepEqual(week.pool(history,2),[previous]);
  assert.deepEqual(week.pool([first,...history],2),[first]);
  assert.deepEqual(week.pool([...history,first],3),[first],'no new time since week 2');
}

calendar();
canyon();
highway();
console.log('PASS weekly references: Prague 05:00, DST, Canyon variants and sectors, manual selection, Highway');
