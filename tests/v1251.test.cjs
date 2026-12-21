const assert=require('node:assert/strict'),H=require('../highway-core.js'),R=require('../route-classify.js'),C=require('../race-start-dom.js');
// Route classifier: use measured waypoint signatures, not elapsed time or car.
const run=(pts,duration=130)=>({direction:'downhill',duration,points:pts.map(([x,y],i)=>[i,x,y,0,30,0,0])});
const road=run([[-795,310],[-945,328],[-1030,330]],110),jump=run([[-795,310],[-900,450],[-1030,330]],140),unknown=run([[-795,310],[-980,600],[-1030,330]]);
assert.equal(R.classify(road),'road');assert.equal(R.classify(jump),'jump');assert.equal(R.classify(unknown),'unknown');assert.equal(R.classify(run([[-945,328],[-1030,330]])),'unknown');assert.equal(R.allowed(road,false),true);assert.equal(R.allowed(jump,false),false);assert.equal(R.allowed(unknown,false),false);assert.equal(R.allowed(jump,true),true);assert.equal(R.allowed({...jump,direction:'uphill'},false),true);
assert.equal(H.nearStart([-1191,-309,25]),true);assert.equal(H.nearStart([-1191,-309,100]),false);assert.equal(H.nearStart([0,0,25]),false);
for(const [text,phase] of [['Highway race 3 players Starts in 12 s Enter to leave','waiting'],['Highway race Get ready!','ready'],['Highway race 5 s','ready'],['Highway race 00:01.20','live']]){assert.equal(H.panel(text)?.phase,phase);assert.equal(C.panel(text),null);}
assert.equal(H.panel('Canyon race Get ready!'),null);assert.equal(H.panel('Highway race 1 player Starts in 999 s'),null);assert.equal(H.panel('chat Highway race Get ready!'),null);
let k=0;const points=[[0,-1190,-310,25,0,0,0],[1,-1000,-800,25,35,0,0],[10,0,-950,25,50,0,0],[20,1100,-600,25,75,0,0],[30,1000,30,25,80,0,0],[40,-800,300,25,90,0,0],[50,-1190,-300,25,90,0,0],[50.2,-1190,-320,25,90,0,0]];for(const p of points)k=H.progress(k,p);assert.equal(k,5);const end=H.finish(points.at(-2),points.at(-1));assert.ok(Math.abs(end[0]-50.1)<1e-8);assert.equal(H.complete({points}),true);assert.equal(H.complete({points:points.slice(0,3)}),false);assert.equal(H.finish(points.at(-1),points.at(-2)),null);assert.equal(H.finish(points.at(-2),[50.2,-1400,-320,25,90,0,0]),null);
const ps=Array.from({length:101},(_,i)=>[i/10,i,0,0,i*.6,0,0]),rows=ps.map((p,i)=>[i*100,i>=20&&i<40?1:0]);const a=H.stats({duration:10,points:ps,telemetry:rows,telemetryColumns:['receivedMs','nitrousOn']});assert.ok(Math.abs(a.average-108)<1e-8);assert.equal(a.top,216);assert.ok(Math.abs(a.nitrous-2)<1e-8);assert.equal(a.bursts.length,1);assert.ok(a.launch>0);assert.equal(H.stats({duration:10,points:ps}).nitrous,null);
// Live Highway uses a directed finish gate after all five route checkpoints.
const before=[59.97,-1191,-314,25,50,0,0],after=[60.01,-1191,-316,25,50,0,0];
const measured=H.measuredFinish(before,after);
assert.ok(Math.abs(measured[0]-60)<1e-8);
assert.equal(measured[2],-315);
assert.equal(H.measuredFinish(after,before),null);
for(const [field,value] of [[0,60.5],[1,-1270],[2,-315.1-100],[3,40],[5,1],[6,1]]){
 const bad=after.slice();bad[field]=value;assert.equal(H.measuredFinish(before,bad),null);
}
assert.equal(H.measuredFinish([59.97,-1191,-314,40,50,0,0],[60.01,-1191,-316,40,50,0,0]),null);
console.log('PASS: Downhill route class, filter, independent Highway grammar, start zone, ordered course, finish, acceleration, average, nitrous and missing data');
