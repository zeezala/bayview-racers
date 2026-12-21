'use strict';
const assert=require('node:assert/strict');
const route=require('../route-classify.js');
const timing=require('../timing-engine.js');
const mini=require('../mini-analysis.js');
const analysis=require('../shared-analysis.js');
const data=require('../timing-data.json');
const gates=data.config.tracks.downhill.gates;
const layout=data.layouts.downhill;
const original=require('../default-references.json').find(r=>r.direction==='downhill');
const before=JSON.stringify([original,layout,gates]);
const slower={...original,id:'road-new',duration:original.duration*1.01,
 points:original.points.map(p=>[p[0]*1.01,...p.slice(1)]),
 telemetry:original.telemetry.map(p=>[p[0]*1.01,...p.slice(1)])};
const local=q=>q.id==='S2.14'||q.id==='S2.15';
const calculate=(run,ref,extra=[])=>analysis.calculate(run,gates,{layout},[ref,...extra],
 {sources:Array.from({length:5},(_,i)=>i===1?ref.id:extra[0]?.id||ref.id)});
const result=calculate(slower,original);
assert.equal(result.rows.length,68);
assert.ok(result.rows.every(q=>Number.isFinite(q.delta)));
const rows=result.rows.filter(local);
assert.equal(rows.length,2);
assert.equal(rows[0].end,rows[1].start);
assert.ok(Math.abs(rows[0].ref.end-58.8904)<.001);
for(const q of rows)assert.ok(Math.abs(q.delta-q.ref.time*.01)<1e-8);
const turns=result.brakePairs.filter(x=>x.own?.row&&local(x.own.row));
assert.equal(turns.length,2);
assert.ok(turns.every(x=>x.status==='matched'));
assert.deepEqual(result.sectors,timing.sectors(slower,gates));
const old=mini.measure(slower,gates,layout);
assert.ok(old.filter(local).every(q=>q.time===null));
for(let i=0;i<old.length;i++)if(!local(old[i]))assert.equal(result.rows[i].time,old[i].time);
assert.deepEqual(calculate({...original,id:'identical'},original).rows.filter(local).map(q=>q.delta),[0,0]);
// Sparse samples still have to cross the road cut, with the original sector source.
const sparse={...original,id:'sparse',points:original.points.filter((p,i)=>i%12===0)};
assert.equal(route.classify(sparse,true),'road');
assert.ok(calculate(slower,sparse).rows.filter(local).every(q=>Number.isFinite(q.delta)));
// A shortcut replaces just the branch of the old trace. It crosses the
// upper cut, then rejoins the same main-sector exit.
const jump={...original,id:'jump',telemetry:[],points:[
 ...original.points.filter(p=>p[0]<=51.5),
 [52,-877,439,512,50,1,0],[53,-906,468,500,50,1,0],[54,-935,478,488,50,0,0],
 ...original.points.filter(p=>p[0]>=63)]};
assert.equal(route.classify(jump,true),'jump');
const jumpOnly=calculate({...jump,id:'jump2'},jump);
assert.deepEqual(jumpOnly.rows.filter(local).map(q=>q.delta),[0,0]);
for(const [a,b] of [[slower,jump],[jump,slower]]){
 const mixed=calculate(a,b);
 assert.ok(mixed.rows.filter(local).every(q=>q.delta===null&&!q.pb&&!q.ref));
 assert.ok(Number.isFinite(mixed.rows.find(q=>q.id==='S2.13').delta));
}
assert.deepEqual(calculate(slower,original,[jump]).rows.filter(local).map(q=>q.delta),rows.map(q=>q.delta));
const unknown={...original,id:'missing',points:original.points.filter(p=>p[0]<51.5||p[0]>63)};
assert.equal(route.classify(unknown,true),'unknown');
assert.ok(calculate(slower,unknown).rows.filter(local).every(q=>q.delta===null));
assert.equal(JSON.stringify([original,layout,gates]),before);
console.log('PASS 68 Downhill minisectors, two road brake comparisons, sparse data, per-sector source, jump and unknown kept separate');
