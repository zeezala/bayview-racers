'use strict';
const assert=require('node:assert/strict');
const line=require('../racing-line.js'),bar=require('../brake-bar.js');
const prefs=line.settings({lineEnabled:true});
assert.ok(prefs.lineAdaptive&&prefs.lineBar&&prefs.lineNumber);
assert.equal(prefs.lineTolerance,5);
assert.equal(prefs.lineDrop,20);
assert.equal(prefs.lineLead,2);
assert.equal(line.settings({lineLead:4}).lineLead,3);
assert.equal(line.settings({lineLead:-1}).lineLead,1);
assert.equal(line.settings({lineTolerance:0}).lineTolerance,1);
assert.equal(line.settings({lineFast:'red'}).lineFast,prefs.lineFast);

const zone={start:200,entry:240,target:155,apex:280,end:300};
const frame=(v,s=230,settings={},held)=>bar.frame([zone],s,v/3.6,{...prefs,...settings},held);
assert.equal(frame(155).marker,.25);
for(const v of [150,155,160])assert.equal(frame(v).state,'hit');
assert.equal(frame(149.99).state,'slow');
assert.equal(frame(160.01).state,'fast');
assert.ok(frame(149).marker<.25&&frame(155).marker<frame(170).marker);
assert.ok(Math.abs(frame(160).marker-.25-frame(155).band)<1e-10);
assert.ok(Math.abs(frame(150).marker-.25+frame(155).band)<1e-10);
assert.equal(frame(400).marker,1);
assert.equal(frame(0).marker,0);
assert.equal(frame(155,230,{lineBar:false}),null);
assert.equal(frame(180,99),null);
assert.equal(frame(180,100).countdown,1);
assert.equal(frame(180,150).countdown,.5);
assert.equal(frame(180,200).flash,1);
assert.equal(frame(180,200).countdown,0);
assert.equal(frame(180,149,{lineLead:1}),null);
assert.equal(frame(180,50,{lineLead:3}).countdown,1);
assert.ok(frame(130,110,{},zone));
assert.equal(frame(155,295).alpha,.5);
assert.equal(frame(155,300),null);
assert.equal(bar.progress([0,5,0,0,0,40,0,0,0,1],[9,0,0]),44);
assert.equal(bar.frame([{...zone,entry:175}],230,50,prefs),null);
assert.equal(bar.frame([{...zone,entry:174}],230,50,prefs),null);
assert.ok(bar.frame([{...zone,entry:175.01}],230,50,prefs));
console.log('PASS >20 km/h, target ±5, right is faster, approach and exit');

function simulate(brake=(i)=>i>=40&&i<61,edit=()=>{}){
 const data={points:[],telemetryColumns:['brake','receivedMs','throttle','impacts'],telemetry:[]};
 for(let i=0;i<100;i++){
  const p=[i*.05,i*3,0,0,(240-Math.max(0,Math.min(20,i-40))*4.25+Math.max(0,i-60))/3.6,0,0];
  const r=[brake(i)?1:0,i*50,i<40||i>60?1:0,0];
  edit(i,p,r);
  data.points.push(p);
  data.telemetry.push(r);
 }
 const zones=[];
 const path=line.prepare(line.compact(data,zones));
 return {zones,path};
}
const {zones,path}=simulate();
assert.equal(zones.length,1);
assert.equal(zones[0].start,120);
assert.equal(zones[0].apex,180);
assert.equal(zones[0].target,155);
assert.equal(simulate(i=>i===40).zones.length,0);
assert.ok(simulate(i=>i>=40).zones[0].end<220);
assert.equal(simulate(i=>false).zones.length,0);
assert.equal(simulate(i=>i>=40&&i<61&&i!==46&&i!==47).zones.length,1);
for(const edit of [(i,p,r)=>r[0]=null,(i,p)=>p[5]=1])
 assert.equal(simulate(undefined,edit).zones.length,0);
const crash=simulate(undefined,(i,p,r)=>{if(i>=50){p[4]-=25;r[3]=1;}});
assert.ok(crash.zones.every(z=>z.entry-z.target<60));
const view=[1,0,0,0,0,1,0,0,0,0,1,0,5,0,-2,1];
assert.equal(line.visibleDistance(path,0,view,prefs),80);
assert.equal(line.visibleDistance(path,0,view,{...prefs,lineAhead:160}),160);
const hill=path.map(p=>{const q=p.slice();q[3]=-Math.max(0,p[1]-45)*.15;return q;});
assert.ok(line.visibleDistance(hill,0,view,prefs)<=48);
assert.equal(line.visibleDistance(hill,0,view,{...prefs,lineAdaptive:false}),80);
assert.equal(line.visibleDistance(hill,0,view,{...prefs,lineAhead:160,lineAdaptive:false}),160);
const bend=line.prepare(path.map(p=>{const q=p.slice();q[1]=Math.min(45,p[1]);q[2]=Math.max(0,p[1]-45);return q;}));
assert.ok(line.visibleDistance(bend,0,view,prefs)<=51);
console.log('PASS sustained braking, double press, missing pedals, jumps, impact, hills and bends');

for(const run of require('../default-references.json')){
 const detected=[],before=JSON.stringify(run);
 line.compact(run,detected);
 assert.equal(JSON.stringify(run),before);
 const first=detected.find(z=>z.entry-z.target>20);
 assert.equal(Math.round(first.target),run.direction==='uphill'?171:178);
 assert.equal(bar.frame(detected,first.apex,first.target/3.6,prefs).state,'hit');
 console.log('PASS',run.direction,run.captureVersion,'first target',Math.round(first.target),'km/h');
}

// Low bumper cameras used to lose the complete ribbon on a small crest.
// A genuine gap or a jump must still break the strip.
const lowView=[1,0,0,0,0,1,0,0,0,0,1,0,-1.6,0,-.12,1];
const bump=path.map(p=>{const q=p.slice();q[3]=-Math.max(0,p[1]-6)*.16;return q;});
assert.ok(line.visibleDistance(bump,0,lowView,prefs)>=16);
const cut=(edit)=>{
 const p=Array.from({length:10},(_,i)=>[i*.05,i*3,0,0,1,i*3,false,true]);
 edit(p);
 return line.prepare(p);
};
assert.equal(cut(p=>{p[4][6]=true;})[4][6],false);
assert.ok(cut(p=>{p[4][6]=2;})[4][6]);
assert.ok(cut(p=>{p[4][6]=true;p[4][3]=.4;})[4][6]);
assert.ok(cut(p=>{p[4][6]=p[5][6]=p[6][6]=true;})[4][6]);
console.log('PASS bumper crest, short contact loss, hard break, jump');
