const assert=require('node:assert/strict'),H=require('../highway-core');
// Ordered reference with a nearby parallel return leg and a crossing in another elevation.
const raw={duration:40,points:Array.from({length:401},(_,i)=>{let t=i/10,x,y,z=25;if(t<10){x=t*20;y=0}else if(t<20){x=200;y=(t-10)*20}else if(t<30){x=200-(t-20)*20;y=200}else{x=0;y=200-(t-30)*20}return [t,x,y,z,20,0,0]})};
const path=H.referencePath(raw);assert.ok(path.length<raw.points.length&&path.length>100);assert.deepEqual(path[0],[0,0,0,25]);assert.deepEqual(path.at(-1),[40,0,0,25]);
assert.equal(H.deltaMatcher({duration:40}),null);assert.equal(H.deltaMatcher({duration:40,path:[[0,0,0,25],[0,2,0,25]]}),null);
let m=H.deltaMatcher({duration:40,path});for(let i=0;i<raw.points.length;i++){const p=raw.points[i];const t=m.step(p);assert.ok(Number.isFinite(t)&&Math.abs(t)<.11,`self ${i}: ${t}`)}
m=H.deltaMatcher({duration:40,path});for(let i=0;i<raw.points.length;i++){const p=raw.points[i];const t=m.step([p[0]*1.05,p[1]+3,p[2]+3,p[3]]);assert.ok(Number.isFinite(t)&&Math.abs(t-p[0]*.05)<.5,`offset ${i}: ${t}`)}
m=H.deltaMatcher({duration:40,path});assert.equal(m.step([0,0,0,25]),0);assert.equal(m.step([1,0,500,25]),null);assert.equal(m.step([2,0,0,125]),null);assert.ok(Number.isFinite(m.step([3,40,0,25])));assert.equal(m.step([2,40,0,25]),null);
// Start/finish crossing must not jump to the end of the lap.
m=H.deltaMatcher({duration:40,path});assert.equal(m.step([0,0,0,25]),0);assert.ok(Math.abs(m.step([.2,4,0,25]))<.01);
console.log('PASS: compact reference, self/offset route, signed delta, start/finish ambiguity, missing/off-route/stale samples');
