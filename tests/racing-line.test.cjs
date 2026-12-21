'use strict';
const assert=require('node:assert/strict');
const line=require('../racing-line.js');
const refs=require('../default-references.json');
const prefs=line.settings();
assert.equal(prefs.lineEnabled,false);
assert.equal(prefs.lineCoast,'#b0b0b0');
assert.equal(prefs.lineCaution,'#ffd451');
const oldColors={lineGas:'#36ed8c',lineBrake:'#ff394e',lineCoast:'#ffd451'};
const updated=line.settings(oldColors);
assert.equal(updated.lineCoast,prefs.lineCoast);
assert.equal(oldColors.lineCoast,'#ffd451');
assert.deepEqual(line.settings(updated),updated);
assert.equal(line.settings({...oldColors,lineCoast:'#ce30af'}).lineCoast,'#ce30af');
assert.equal(line.settings({...oldColors,lineGas:'#a4fab3'}).lineCoast,'#ffd451');
assert.equal(line.settings({...prefs,lineCoast:'#ffd451'}).lineCoast,'#ffd451');
console.log('PASS grey coast, yellow predictive caution, old default and custom palettes');
assert.deepEqual([-10,0,50,100,150,200,300].map(line.launchOpacity),[0,0,.25,.5,.75,1,1]);
assert.equal(line.settings({lineWidth:1,lineCoast:'red'}).lineWidth,25);
assert.equal(line.settings({lineCoast:'red'}).lineCoast,prefs.lineCoast);
for(const run of refs){
 const before=JSON.stringify(run);
 const path=line.prepare(line.compact(run));
 assert.ok(path.length<run.points.length);
 assert.deepEqual(new Set(path.map(q=>q[4])),new Set([0,1,2]));
 let index=0,miss=0;
 for(const p of run.points){
  const next=line.locate(path,p.slice(1,4),index);
  if(next<0)miss++;
  else index=next;
 }
 assert.equal(miss,0);
 assert.ok(index>=path.length-3);
 assert.equal(JSON.stringify(run),before);
 assert.equal(line.locate(path,[0,0,5000],index,0),-1);
 assert.equal(line.locate(path,run.points[0].slice(1,4),index,0),0);
 console.log('PASS',run.direction,run.captureVersion,path.length,'ribbon points; same lap, no lost matches');
}
const fake={points:[],telemetryColumns:['brake','receivedMs','throttle'],telemetry:[]};
for(let i=0;i<100;i++){
 fake.points.push([i*.05,i*3,0,0,60,0,0]);
 fake.telemetry.push([i>=80?1:0,i*50,i<68&&i!==5?1:0]);
}
const p=line.prepare(line.compact(fake));
assert.equal(p[0][10],204);
assert.equal(line.brightness(p[0],60,prefs),.22);
assert.ok(line.brightness(p[30],60,prefs)>.22);
assert.equal(line.brightness(p[64],60,prefs),1);
assert.equal(p[69][4],0);
assert.equal(p[81][4],2);
assert.equal(line.brightness(p[0],60,{...prefs,lineDynamic:false}),1);
assert.equal(line.compact({...fake,telemetry:[]})[0][4],3);
fake.telemetry[0][0]=1;
assert.equal(line.compact(fake)[0][4],2);
fake.points[15][5]=1;
assert.ok(line.compact(fake).find(q=>q[6]));
{
 const {nearCode}=require('../racing-line-paint.js');
 const path=Array.from({length:12},(_,i)=>({5:i*3,12:100+i*5}));
 for(let i=1;i<10;i++)for(const d of [-.01,0,.01]){
  assert.equal(nearCode(path,i,i*3+d,103+i*5,1),1);
  assert.equal(nearCode(path,i,i*3+d,103+i*5,0),0);
 }
 assert.equal(nearCode(path,3,9,130,1),2);
 path[3][12]=null;assert.equal(nearCode(path,3,9,130,1),3);
}
console.log('PASS delayed warning, short lifts, coasting, braking, missing inputs, jump');
