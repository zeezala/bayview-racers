// The same physical measurement must survive display switches and HUD profile changes.
const assert=require('node:assert/strict');
const units=require('../speed-units.js');
const analysis=require('../shared-analysis.js');
const crash=require('../crash-analysis.js');
const options=require('../hud-options.js');
const line=require('../racing-line.js');
const bar=require('../brake-bar.js');
const impact={kind:'impact',preSpeed:160.9344,postSpeed:128.74752,loss:32.18688};
const pair={own:{startSpeed:160.9344,min:128.74752,duration:1.75},offset:0};
const gain={kind:'gain',q:{exit:160.9344,ref:{exit:128.74752},delta:-.5}};
const zone=[{start:100,entry:160,target:130,apex:120,end:150}];
const cfg=line.settings(), frame=()=>bar.frame(zone,101,135/3.6,cfg);
const original=frame();
assert.equal(original.state,'hit');
// The text actually painted on the braking bar uses the same reference target.
const labels=[];
const ctx=new Proxy({globalAlpha:1,fillText:x=>labels.push(x)},
 {get:(obj,key)=>obj[key]??(()=>{})});
for(const mph of [false,true])bar.draw(ctx,original,cfg,0,0,1,mph);
assert.deepEqual(labels,['130','81']);

assert.equal(units.label,'km/h');
assert.equal(units.format(160.9344),'161 km/h');
assert.equal(analysis.metrics(pair)[1][1],'161 → 129 km/h');
for(const [page,wizard] of [['general',false],['speed',false],['speed',true]]){
 for(const enabled of [false,true]){
  const fields=options.groups(page,{enabled},wizard).flatMap(g=>g.fields);
  assert.equal(fields.filter(k=>k==='units').length,1);
 }
}
assert(units.select('mph'));
assert(!units.select('mph'));
assert.equal(units.range(0,200),'0–124.3 mph');
assert.equal(units.limit(20),'12.4 mph');
assert.equal(units.format(160.9344),'100 mph');
assert.equal(units.number(-.2),'0');
assert.equal(units.format(null),'—');
assert.equal(units.value(NaN),null);
assert.equal(units.legacy('Exit 161 km/h · 45%'),'Exit 100 mph · 45%');
assert.equal(analysis.noteDetail(impact),'100 mph → 80 mph · −20 mph');
assert.equal(crash.describe(impact),'100 → 80 mph · −20 mph');
assert.match(analysis.noteDetail(gain),/100 mph vs 80 mph .*20\.00 mph/);
assert.match(analysis.noteDetail({brakePair:pair}),/100 → 80 mph/);
assert.equal(analysis.metrics(pair)[0][1],'1.75 s');
assert.deepEqual(frame(),original);
const user=line.settings({lineDrop:units.kmh(20),lineTolerance:units.kmh(3)});
assert(Math.abs(user.lineDrop-32.18688)<1e-8);
assert(Math.abs(user.lineTolerance-4.828032)<1e-8);
assert.equal(bar.frame(zone,101,135/3.6,user),null);
assert(units.select('kmh'));
assert.equal(analysis.metrics(pair)[1][1],'161 → 129 km/h');
assert.match(analysis.noteDetail(gain),/161 km\/h vs 129 km\/h/);
assert.deepEqual(frame(),original);
console.log('PASS km/h ↔ mph, HUD, launch, impacts, exits and unchanged braking thresholds');
