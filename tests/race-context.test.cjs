'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = require('../race-context.js');
const integrity = require('../integrity.js');
const week = require('../week.js');
const highway = require('../highway-core.js');

function finishClockChecks(){
  assert.equal(context.timeSource({}), 'Source unknown');
  assert.equal(context.timeSource({finishMethod:'Confirmed official time'}),'Manual time');
  assert.equal(context.timeSource({estimated:true}),'Estimated finish');
  assert.equal(context.timeSource({finishMethod:context.gameMethod(75)}),'Game time');
  assert.equal(week.clean({source:'own',duration:75,pendingUntil:1}),false);
  const edge={previous:1,total:2,at:80,seconds:75.01};
  assert.equal(context.validFinish(edge,75),true);
  assert.equal(context.validFinish({...edge,at:80.001},75),false);
  const feed=(total,seconds,frame=10)=>({track:4000,carModel:'COROLLA',carKey:1,frame,
    events:{raceFinishes:total,finishTime:seconds,resets:1}});
  const start=()=>context.finishClock(feed(3,76.503,1));
  const reset=start();
  reset.sample(feed(0,0,2),28);
  reset.sample(feed(1,76.177,3),77.94);
  assert.equal(reset.result(76.203).seconds,76.177);
  assert.equal(reset.waiting(77.94,76.203),false);
  const earlier=start();
  earlier.sample(feed(4,76.2),76.14);
  assert.equal(earlier.result(76.18).seconds,76.2);
  const late=start();
  assert.equal(late.waiting(78.1,76.2),true);
  assert.equal(late.waiting(81.19,76.2),true);
  assert.equal(late.waiting(81.2,76.2),false);
  const delayed=start();
  delayed.sample(feed(4,76.2),81.19);
  assert.equal(delayed.result(76.2).seconds,76.2);
  late.sample(feed(4,76.2),81.21);
  assert.equal(late.result(76.2),null);
  for(const sample of [feed(3,76.2),feed(5,76.2),feed(4,78),feed(4,0),
    feed(4,NaN),feed(4,'76.2'),feed(4,undefined),feed(4,76.503),
    {...feed(4,76.2),track:7007},{...feed(4,76.2),carKey:2},
    {...feed(4,76.2),race:{aborted:true}},{...feed(4,76.2),state:{replay:true}},
    {...feed(4,76.2),events:{...feed(4,76.2).events,resets:2}},
    {...feed(4,76.2),events:{...feed(4,76.2).events,finishReason:'timeout'}}]){
    const clock=start();
    clock.sample(sample,76.41);
    assert.equal(clock.result(76.4),null);
  }
  const stale=start();
  stale.sample(feed(3,76.503,10),75);
  stale.sample(feed(4,76.2,9),76.21);
  assert.equal(stale.result(76.2),null);
  console.log('PASS DD-292 finish counter, stale values, invalid signals, timing and fallback');
}
finishClockChecks();

const off = {active:false, mode:'off', source:'none', engine:1, nos:1, mass:1, yaw:1, governorOff:false};
const neutral = {...off, active:true, mode:'models', source:'canyon'};
const modified = {...neutral, engine:.9, mass:1.1};
const full = {...neutral, mode:'full', source:'bigrace', nos:1.125, yaw:.98, governorOff:true};
const feed = (frame, bop, extras) => ({
  nfsu2:'car', car:true, frame, carModel:'RX7', carKey:0, bop,
  events:{raceFinishes:3, finishTime:74.75, finishReason:'line'}, ...extras
});

function capture() {
  assert.deepEqual(context.start(feed(1)).snapshot(), {bop:null});
  const missing = context.start(feed(1));
  assert.equal(missing.snapshot(true).bopReason,'NOT_FOUND');
  missing.sample(feed(2,{ready:false}));
  assert.equal(missing.snapshot(true).bopReason,'NOT_READY');
  missing.sample(feed(3,{mass:'bad'}));
  missing.sample(feed(4));
  assert.equal(missing.snapshot(true).bopReason,'INVALID');
  missing.sample(feed(5,off));
  assert.deepEqual(missing.snapshot(true),{bop:{...off,changed:false}});
  assert.equal(context.start(null).snapshot(true).bopReason,'UNKNOWN');
  assert.equal(context.missingReason('text'),undefined);
  assert.equal(context.label(null), 'BoP unavailable');
  assert.equal(context.label(off), 'BoP off');
  assert.equal(context.label(neutral), 'BoP active · No changes');
  assert.equal(context.label(modified), 'Engine −10% · Weight +10%');
  assert.equal(context.label(full), 'Nitrous +12.5% · Yaw −2% · Speed limiter off');
  assert.equal(context.label(full, 'uphill'), 'Yaw −2% · Speed limiter off');
  assert.equal(context.label({...neutral,nos:1.125}, 'downhill'), 'BoP active · No changes');
  assert.equal(context.label({...neutral,nos:1.125}, 'highway'), 'Nitrous +12.5%');
  assert.deepEqual(context.clean({...modified, changed:false, driver:'excluded'}), {...modified, changed:true});
  for (const bad of [null, [], {}, {...modified, engine:Infinity}, {...neutral, mass:0},
    {...neutral, nos:'1'}, {...off, governorOff:1}, {...off, yaw:2}, {...neutral, mode:'invalid'},
    {...neutral, source:'unknown'}, {...off, active:null}]) assert.equal(context.clean(bad), null);

  const run = context.start(feed(100, off));
  assert.deepEqual(run.snapshot().bop, {...off, changed:false});
  run.sample(feed(101, full, {carKey:12}));
  run.sample(feed(102, modified, {carModel:'COROLLA'}));
  run.sample(feed(103, modified, {state:{replay:true}}));
  run.sample(feed(104, full, {car:false}));
  assert.equal(run.snapshot().bop.active, false);
  run.sample(feed(105, modified)); // late activation despite latched last finish
  run.sample(feed(106));
  run.sample(feed(107, off));
  run.sample(feed(108, neutral)); // one frame, never confirmed
  run.sample(feed(109, modified));
  run.sample(feed(110, full));
  run.sample(feed(110, full)); // repeated calls on the same game frame
  assert.deepEqual(run.snapshot(), {bop:{...modified, changed:true}});
  run.sample(feed(112, full));
  run.sample(feed(113, off));
  run.sample(feed(114, off, {events:{raceFinishes:4}}));
  run.sample(feed(115, neutral));
  run.sample(feed(116, neutral));
  const result = run.snapshot();
  assert.deepEqual(result, {bop:{...modified, changed:true}, bopChanges:[{frame:110,bop:{...full, changed:true}}]});
  result.bop.engine = 3;
  result.bopChanges[0].bop.mass = 4;
  assert.equal(run.snapshot().bop.engine, .9);
  assert.equal(run.snapshot().bopChanges[0].bop.mass, 1);
  for (const stop of [{state:{finished:true}}, {race:{aborted:true}}]) {
    const ended = context.start(feed(1));
    ended.sample(feed(2, off, stop));
    ended.sample(feed(3, modified));
    assert.deepEqual(ended.snapshot(), {bop:null});
  }
  return run.snapshot();
}

function diagnostics() {
  const d = context.diagnostic(feed(1, modified, {
    track:4014, race:{routeKey:'bayview:4014:f', lapValid:false, aborted:false, standingStart:true},
    mode:{canyon:{on:true, name:'Canyon', role:'lead', gapM:-2}, photo:{ride:'excluded'}},
    perf:{fps:56, dropped:2, tris:5000}, hud:{raceHidden:true}, nearby:['excluded']
  }));
  assert.equal(d.track, 4014);
  assert.equal(d.race.routeKey, 'bayview:4014:f');
  assert.equal(d.race.lapValid, false);
  assert.equal(d.events.finishTime, 74.75);
  assert.equal(d.events.raceFinishes, 3);
  assert.equal(d.mode.canyon.gapM, -2);
  assert.equal(d.hud.raceHidden, true);
  assert.deepEqual(d.perf, {fps:56, dropped:2});
  assert(!JSON.stringify(d).includes('excluded'));
  assert.equal(context.diagnostic({}).events.finishTime, null);
  assert.equal(context.diagnostic({race:{routeKey:'<html>'}}).race.routeKey, null);
}

const script = file => fs.readFileSync(require.resolve('../'+file+'.js'), 'utf8');
const sandbox = vm.createContext({DDHighway:highway});
for (const name of ['race-context', 'week', 'run-db', 'backup']) vm.runInContext(script(name), sandbox);
const db = vm.runInContext('DDDB', sandbox);
const backup = vm.runInContext('DDBackup', sandbox);
const original = {
  id:'race-context-test', direction:'uphill', carModel:'RX7', duration:83.12345,
  points:[[0,1,2,3,4,5,6],[83.12345,2,3,4,5,6,7]], source:'own',
  estimated:false, failed:false, resetCount:0, startMethod:'', finishMethod:'', splits:[1,2,3,4,5]
};

async function storage(metadata) {
  // Captured with the unmodified pre-DD-146 integrity.js.
  const v1 = {version:1, algorithm:'SHA-256',
    track:'088b02ec0d9dc7a70d258bda426cd79e31bf4ffef621ed03ab9e25b73e0b49a4',
    digest:'15713fa03c1631f53673fd2d9eccaea97f8399af7f5410d75d01cbf069ba1421'};
  assert.deepEqual(await integrity.seal(original), v1);
  assert.equal(await integrity.verify(original), 'legacy');
  assert.equal(await integrity.verify({...original, integrity:v1}), 'matched');
  assert.equal(await integrity.verify({...original, integrity:v1, bop:modified}), 'mismatch');
  assert.equal(await integrity.verify({...original, integrity:v1, duration:83.13345}), 'mismatch');
  const old = db.clean({...original,date:'2027-01-01T10:00:00Z'}, 'own');
  assert(!('finishedAt' in old || 'weekId' in old || 'bop' in old));
  assert.equal(week.of(old), 0);
  const boundary = Date.parse('2026-12-21T02:00:00Z');
  for (const [finishedAt,expected] of [[boundary-1,0],[boundary,1],[boundary+604800000,1],[boundary+604800000+7200000,2]]) {
    const row = db.clean({...original, finishedAt, weekId:52, ...metadata}, 'own');
    assert.equal(row.weekId, expected);
    assert.equal(row.finishedAt, finishedAt);
    assert.equal(row.duration, original.duration);
    assert.equal(row.points, original.points);
  }
  const invalid = db.clean({...original, finishedAt:'invalid', weekId:1.2, bop:{engine:2}, bopChanges:[{}]}, 'own');
  assert.equal(invalid.bop, null);
  assert(!('finishedAt' in invalid || 'weekId' in invalid || 'bopChanges' in invalid));
  const high = {...original, direction:'highway', duration:60,
    points:[[-1191,-309],[-950,-800],[0,-900],[950,-600],[700,100],[-700,150],[-1191,-313]]
      .map(([x,y],i) => [i*10,x,y,25,30,0,0])};
  for (const sample of [original, high, ...[original,high].map(r=>({...r,
      finishMethod:context.gameMethod(r.duration+.02)}))]) {
    const row = db.clean({...sample, finishedAt:boundary, ...metadata}, 'own');
    if (row.direction !== 'highway') row.splits = sample.splits;
    row.demoCourse = sample.direction;
    row.integrity = await integrity.seal(row);
    assert.equal(row.integrity.version, 2);
    for (const change of [{weekId:2}, {finishedAt:boundary+1}, {bop:neutral}, {bopChanges:[]}]) {
      assert.equal(await integrity.verify({...row, ...change}), 'mismatch');
    }
    const file = JSON.parse(JSON.stringify({version:2,format:'deadfall-backup',track:'Deadfall Junction',
      runs:[db.portable(row)],settings:{}}));
    const [saved] = backup.check(file, 'restore').rows;
    assert.equal(saved.finishMethod,sample.finishMethod);
    assert.equal(await integrity.verify(saved), 'matched');
    for (const source of ['own', 'imported']) {
      const restored = db.clean(saved, source);
      if (sample.direction !== 'highway') restored.splits = sample.splits;
      assert.equal(restored.demoCourse, undefined);
      assert.equal(restored.duration, sample.duration);
      assert.equal(restored.weekId, 1);
      assert.equal(restored.bop.engine, .9);
      assert.equal(restored.bopChanges[0].frame, 110);
      assert.equal(await integrity.verify(restored), 'matched');
    }
  }
}

diagnostics();
storage(capture()).then(() => console.log('Race context, diagnostics, weekly timestamps, Canyon and Highway backups and v1/v2 integrity OK'))
  .catch(error => {console.error(error); process.exitCode = 1;});
