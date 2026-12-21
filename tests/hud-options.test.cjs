const assert=require('node:assert/strict');
const HUD=require('../hud-options.js');
require('../hud-extra.js');
const {config}=require('../visual-hud.js');
const v=config({revEnabled:true,nitEnabled:true,slipEnabled:true});
function has(page,field,wizard=false){
  return HUD.groups(page,v,wizard).some(g=>g.fields.includes(field));
}
for(const style of ['Radial needle','Radial ticks','Retro rising bar',...DDExtra.revStyles]){
  v.revStyle=style;
  const digital=style==='Digital RPM',led=style.startsWith('Minimal');
  assert.equal(has('rev','revFont'),digital);
  assert.equal(has('rev','revShift'),!digital);
  assert.equal(has('rev','revLedCount'),led);
  assert.equal(has('rev','revTicks'),!digital&&!led);
  assert.equal(has('rev','revArc'),style==='Minimal LED Arc');
  assert(!has('rev','revTicks',true)&&!has('rev','revLedCount',true));
  if(style.startsWith('Radial')){
    const sized=config({...v,revWidth:520,revHeight:48});
    assert.equal(sized.revWidth,sized.revHeight);
    assert(has('rev','revSize')&&!has('rev','revWidth')&&!has('rev','revHeight'));
  }
}
for(const style of DDExtra.nitStyles){
  v.nitStyle=style;
  assert.equal(has('nit','nitNOS'),style==='Bottle icon');
  assert.equal(has('nit','nitDX'),style==='Ring around speed');
  assert.equal(has('nit','nitCount'),style.includes('Segment'));
  assert(!has('nit','nitCount',true));
  assert.equal(has('nit','nitTextFont'),v.nitPercent);
}
for(const style of DDExtra.slipStyles){
  v.slipStyle=style;
  assert.equal(has('slip','slipRest'),style==='Traction Warning Icon');
  assert.equal(has('slip','slipDY'),style==='Speed Side LEDs');
  assert.equal(has('slip','slipShape'),['Dual GT LED Bar','Speed Side LEDs'].includes(style));
}
v.dHideText=true;v.dHideBar=false;
assert(has('delta','dw')&&!has('delta','df'));
v.dHideText=false;v.dHideBar=true;
assert(!has('delta','dw')&&has('delta','df'));
console.log("PASS controls for all 6 rev, 8 nitrous and 5 wheel slip styles");
