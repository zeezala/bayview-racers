// Exercise production paintSpeed, with actual gear-assist implementation.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','recorder.js'),'utf8');
const start=src.indexOf('function paintSpeed(){'),end=src.indexOf('\nfor(const k of fields)',start);assert.ok(start>=0&&end>start);
const elements={};for(const id of ['speed','unit','gear','number','gearNumber','indicator']){const classes=new Set();elements[id]={hidden:false,textContent:'',classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)}};}
const info={carModel:'COROLLA',carKey:1,gears:5,gearRatios:[3.587,2.02,1.38,1,.861],curve:{rpm:[800,1825,2850,3875,4900,5925,6950,7975,9000],torque:[115,155,219,338,372,405,426,413,384]}};
const c=vm.createContext({q:id=>elements[id],liveCar:()=>c.live,cfg:{enabled:true,gearEnabled:true,showUnit:true,units:'kmh',assist:true,up:true,down:true,font:'4'},live:true,latest:{},carInfo:info,flashDraft:null,lastLive:false,oldDisplay:'',oldGear:'',effectDirty:false,digits:(el,v)=>el.textContent=v,effectiveGear:()=>({font:'4'}),placeSpeed(){},paintTextEffects(){},DDGearAssist:require('../gear-assist.js')});
vm.runInContext(src.slice(start,end),c);
function check(label,fields,expected,opts={}){c.latest={...info,speed:0,gear:0,rpm:8500,rpmRedline:8500,rpmMax:9000,throttle:1,clutch:1,manual:true,...fields};c.cfg={...c.cfg,enabled:true,assist:true,up:true,...opts.cfg};c.live=opts.live??true;c.flashDraft=opts.preview??null;c.paintSpeed();assert.equal(elements.speed.classList.contains('flash'),expected,label);if(c.latest.gear===0)assert.equal(elements.indicator.hidden,true,label+' no shift arrow');}
check('neutral idle',{rpm:800},false);check('neutral just below redline',{rpm:8499},false);check('neutral redline',{},true);check('neutral limiter',{rpm:9000},true);check('neutral falling below',{rpm:8400},false);check('neutral clutch depressed',{clutch:1},true);check('neutral rolling',{speed:10},true);check('neutral no throttle',{throttle:0},true);check('neutral fallback max',{rpmRedline:undefined,rpm:9000},true);check('neutral fallback below max',{rpmRedline:undefined,rpm:8999},false);check('invalid limits',{rpmRedline:NaN,rpmMax:0},false);check('missing rpm',{rpm:undefined},false);check('reverse',{gear:-1,rpm:9000},false);check('top gear',{gear:5,clutch:0,rpm:9000},true);check('first gear threshold',{gear:1,clutch:0,rpm:9000},true);check('first gear clutch',{gear:1,clutch:1,rpm:9000},true);check('first gear low rpm',{gear:1,clutch:0,rpm:2000},false);check('assist disabled',{},false,{cfg:{assist:false}});check('up disabled',{},false,{cfg:{up:false}});check('speed disabled',{},false,{cfg:{enabled:false}});check('feed inactive',{},false,{live:false});check('preview independent',{rpm:800},true,{preview:3});check('preview ended',{rpm:800},false);
// Every forward gear and neutral must have the same redline safety warning,
// even if no upshift recommendation exists (top gear, clutch, lift, automatic).
for(let gear=0;gear<=5;gear++){
  const base={gear,speed:30,clutch:0,throttle:0};
  check(`gear ${gear} low`,{...base,rpm:2000},false);
  check(`gear ${gear} below redline`,{...base,rpm:8499},false);
  check(`gear ${gear} redline`,{...base,rpm:8500},true);
  check(`gear ${gear} limiter`,{...base,rpm:9000,throttle:1},true);
  check(`gear ${gear} clutch in`,{...base,rpm:9000,clutch:1},true);
  check(`gear ${gear} automatic`,{...base,rpm:9000,manual:false},true);
  check(`gear ${gear} recovery`,{...base,rpm:8400},false);
  check(`gear ${gear} missing redline`,{...base,rpm:9000,rpmRedline:undefined},true);
  check(`gear ${gear} invalid rpm`,{...base,rpm:NaN},false);
  check(`gear ${gear} assist off`,{...base,rpm:9000},false,{cfg:{assist:false}});
  check(`gear ${gear} up off`,{...base,rpm:9000},false,{cfg:{up:false}});
}
// Preserve an earlier calculated shift point, independent of the redline fallback.
const early={...info,carKey:2,gears:2,gearRatios:[2,1.8],curve:{rpm:[800,3000,5000,7000,9000],torque:[100,300,450,150,50]}};
c.carInfo=early;const target=c.DDGearAssist.plan(early,9000)[0].target;assert.ok(target<8500,target);
check('calculated early upshift',{...early,gear:1,clutch:0,throttle:1,rpm:target},true);
check('below early upshift',{...early,gear:1,clutch:0,throttle:1,rpm:target-200},false);
console.log('PASS: 91 production speed-paint cases: all gears N/1–5, redline, calculated upshift, clutch, lift, automatic, recovery and toggles');

// A saved manual RPM is exact and can be overridden independently for each upshift.
const six={...info,gears:6,gearRatios:[...info.gearRatios,.73]};
const manual={shiftMode:'manual',shiftRpm1:6400,shiftRpm2:7100,shiftRpm3:7350,shiftRpm4:8700,shiftRpm5:7600};
c.carInfo=six;
for(let gear=1;gear<=5;gear++){
 const threshold=manual['shiftRpm'+gear],m={...six,gear,clutch:0,throttle:1,rpm:threshold};
 check('exact manual '+gear,m,true,{cfg:manual});
 check('no early flash '+gear,{...m,rpm:threshold-1},false);
 check('clutch '+gear,{...m,clutch:1,rpm:7500},false);
}
const shift={...six,gear:5,clutch:0,throttle:1,rpm:7600,manual:true,rpmMax:9000};
const hint=(m,cfg=manual,car=six)=>c.DDGearAssist.hint(car,m,cfg);
assert.equal(hint(shift).target,7600);
assert.equal(hint({...shift,gear:6}).target,null);
assert.equal(hint({...shift,gear:6}).up,false);
assert.equal(hint(shift,manual,info).up,false);
assert.equal(hint(shift,manual,info).target,null);
assert.equal(hint({...shift,manual:false}).up,false);
assert.equal(hint({...shift,throttle:0}).up,false);
assert.equal(hint({...shift,carKey:88}).up,false);
assert.equal(hint(shift,manual,{...six,curve:null}).up,true);
const normal=hint(shift,{}).target;
for(const cfg of [{...manual,shiftMode:'auto'},...([0,999,7200.2,'7600',NaN,9050,20001].map(shiftRpm5=>({...manual,shiftRpm5})))]){
 assert.equal(hint(shift,cfg).target,normal);
}
c.carInfo=info;
check('five-speed ignores sixth',shift,false,{cfg:manual});
check('five-speed redline remains',{...shift,rpm:8500},true);
check('neutral redline remains',{...shift,gear:0,rpm:8500},true);
check('automatic restores calculated threshold',{...shift,gear:1,rpm:6500},false,{cfg:{shiftMode:'auto'}});
assert.equal(c.DDGearAssist.settings({upRpm:8800}).shiftMode,'auto');
console.log('PASS per-gear exact manual RPM, automatic fallback, five vs six gears, neutral and top gear');

// Same telemetry, two labels. Unit changes must not affect the vehicle sample.
c.live=true;c.cfg.enabled=true;c.latest={...info,speed:25,gear:3,rpm:2600};
for(const [unit,value] of [['mph','56'],['kmh','90']]){
  c.cfg.units=unit;c.paintSpeed();
  assert.equal(elements.number.textContent,value);
  assert.equal(c.latest.speed,25);
}
// No gear-assist calculations or repeated hiding when both HUDs are disabled.
c.cfg={...c.cfg,enabled:false,gearEnabled:false};
c.live=true;c.flashDraft=null;
c.DDGearAssist={hint(){throw Error('hidden HUD should not compute shifting advice')}};
c.paintSpeed();
for(const el of Object.values(elements)){
 const prev=el.hidden;
 Object.defineProperty(el,'hidden',{get:()=>prev,set(){throw Error('redundant hidden write')}});
}
c.paintSpeed();
c.cfg.enabled=c.cfg.gearEnabled=true;
c.hudHidden=true;c.masterOpacity=100;
c.paintSpeed();
c.hudHidden=false;c.masterOpacity=0;
c.paintSpeed();
console.log('PASS idle hidden speed and gear HUD');
