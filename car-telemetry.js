/* Bayview Racers — telemetry helpers and display-name aliases. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DD1250Core=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
// Stable leaderboard keys. tests enforce parity with online/dev/cars.json.
const models=Object.freeze({
  "peugeot206": "Peugeot 206",
  "focus": "Ford Focus",
  "corolla": "Toyota Corolla",
  "240sx": "Nissan 240SX",
  "miata": "Mazda MX-5",
  "civic": "Honda Civic",
  "peugeot106": "Peugeot 106",
  "corsa": "Vauxhall Corsa",
  "h2": "Hummer H2",
  "navigator": "Lincoln Navigator",
  "escalade": "Cadillac Escalade",
  "tiburon": "Hyundai Tiburon",
  "sentra": "Nissan Sentra",
  "celica": "Toyota Celica",
  "is300": "Lexus IS300",
  "supra": "Toyota Supra",
  "golf": "VW Golf",
  "a3": "Audi A3",
  "rsx": "Acura RSX",
  "eclipse": "Mitsubishi Eclipse",
  "tt": "Audi TT",
  "rx8": "Mazda RX-8",
  "350z": "Nissan 350Z",
  "g35": "Infiniti G35",
  "3000gt": "Mitsubishi 3000GT",
  "gto": "Pontiac GTO",
  "mustang": "Ford Mustang",
  "skyline": "Nissan Skyline",
  "evo8": "Mitsubishi Evo VIII",
  "rx7": "Mazda RX-7",
  "impreza": "Subaru Impreza",
  "s2000": "Honda S2000",
  "integra": "Acura Integra",
  "impreza25": "Subaru Impreza 2.5"
});
const names=Object.freeze(Object.values(models));
const modelKeys=new Map(Object.entries(models).map(([key,name])=>[name,key]));
function modelKey(model){return modelKeys.get(carName(model))||null;}
const norm=s=>typeof s==='string'?s.toUpperCase().replace(/[^A-Z0-9]/g,''):'';
const display=new Map(names.map(n=>[norm(n),n]));
for(const [key,name] of Object.entries(models))display.set(norm(key),name);
// The game reports MUSTANGGT or Ford Mustang GT. Resolve at read time:
// the original model string is part of the stored capture's integrity check.
for(const alias of ['MUSTANGGT','FORDMUSTANGGT'])display.set(alias,models.mustang);
const aliases=Object.freeze({PEUGEOT:'Peugeot 206',PEUGEOT206:'Peugeot 206',FOCUS:'Ford Focus',COROLLA:'Toyota Corolla','240SX':'Nissan 240SX',MIATA:'Mazda MX-5',MX5:'Mazda MX-5',CIVIC:'Honda Civic','106':'Peugeot 106',PEUGEOT106:'Peugeot 106',CORSA:'Vauxhall Corsa',HUMMER:'Hummer H2',HUMMERH2:'Hummer H2',H2:'Hummer H2',NAVIGATOR:'Lincoln Navigator',ESCALADE:'Cadillac Escalade',TIBURON:'Hyundai Tiburon',SENTRA:'Nissan Sentra',CELICA:'Toyota Celica',IS300:'Lexus IS300',SUPRA:'Toyota Supra',GOLF:'VW Golf',VOLKSWAGENGOLF:'VW Golf',A3:'Audi A3',RSX:'Acura RSX',ECLIPSE:'Mitsubishi Eclipse',TT:'Audi TT',RX8:'Mazda RX-8','350Z':'Nissan 350Z',G35:'Infiniti G35','3000GT':'Mitsubishi 3000GT',GTO:'Pontiac GTO',MUSTANG:'Ford Mustang',SKYLINE:'Nissan Skyline',LANCER:'Mitsubishi Evo VIII',EVO8:'Mitsubishi Evo VIII',EVOVIII:'Mitsubishi Evo VIII',LANCEREVOLUTIONVIII:'Mitsubishi Evo VIII',MITSUBISHILANCEREVOLUTIONVIII:'Mitsubishi Evo VIII',RX7:'Mazda RX-7',IMPREZA:'Subaru Impreza',WRX:'Subaru Impreza',IMPREZAWRXSTI:'Subaru Impreza',SUBARUIMPREZAWRXSTI:'Subaru Impreza',S2000:'Honda S2000',INTEGRA:'Acura Integra',IMPREZA25:'Subaru Impreza 2.5',SUBARUIMPREZA25RS:'Subaru Impreza 2.5',IMPREZA25RS:'Subaru Impreza 2.5'});
function carName(model,reported){return display.get(norm(reported))||(Object.hasOwn(aliases,norm(reported))?aliases[norm(reported)]:null)||display.get(norm(model))||(Object.hasOwn(aliases,norm(model))?aliases[norm(model)]:null)||(typeof reported==='string'&&reported.trim()?reported.trim():String(model||'Unknown car'));}
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
function nitrous(car,info){const n=car?.nitrous,max=info?.nitrousMax;if(!Number.isFinite(n)||!Number.isFinite(max)||max<0)return {available:false,installed:null,primary:0,secondary:0,total:null,active:false};if(max===0)return {available:true,installed:false,primary:0,secondary:0,total:0,active:false};const amount=clamp(n,0,max);return {available:true,installed:true,primary:clamp(amount),secondary:clamp(amount-1),total:amount/max,active:car.nitrousOn===true&&amount>0};}
const wheelSelection=(selection,drive)=>selection==='front'||(selection==='driven'&&drive==='FWD')?[0,1]:selection==='rear'||(selection==='driven'&&drive==='RWD')?[2,3]:selection==='driven'&&drive!=='AWD'?[]:[0,1,2,3];
function wheelSlip(car,opts={}){const wheels=car?.wheels,selected=wheelSelection(opts.selection||'all',opts.drivetrain),limits={spin:opts.spinThreshold??2,lock:opts.lockThreshold??2,lateral:opts.lateralThreshold??3};const scale=opts.fullScale??3;if(!wheels||!Array.isArray(wheels.slipLong)||!Array.isArray(wheels.slipLat)||!Array.isArray(wheels.ground)||!Number.isFinite(scale)||scale<=1||Object.values(limits).some(x=>!Number.isFinite(x)||x<=0))return {available:false};const values=Array.from({length:4},(_,i)=>{if(!selected.includes(i)||wheels.ground[i]!==true||!Number.isFinite(wheels.slipLong[i])||!Number.isFinite(wheels.slipLat[i]))return null;const raw={spin:Math.max(0,wheels.slipLong[i]),lock:Math.max(0,-wheels.slipLong[i]),lateral:Math.abs(wheels.slipLat[i])};const scores=Object.fromEntries(Object.keys(raw).map(k=>[k,clamp((raw[k]-limits[k])/(limits[k]*(scale-1)))]));return {raw,scores};});const reduce=ids=>Object.fromEntries(Object.keys(limits).map(k=>[k,Math.max(0,...ids.map(i=>values[i]?.scores[k]||0))]));return {available:values.some(Boolean),wheels:values,left:reduce([0,2]),right:reduce([1,3])};}
function redline(car){const rpm=car?.rpm,red=car?.rpmRedline,max=car?.rpmMax;if(!Number.isFinite(rpm)||rpm<0)return {available:false,red:false,fraction:0};const limit=Number.isFinite(red)&&red>=1000?red:Number.isFinite(max)&&max>=1000?max:null;if(limit===null)return {available:false,red:false,fraction:0};return {available:true,red:rpm>=limit,fraction:clamp(rpm/limit),limit};}
return Object.freeze({names,models,modelKey,carName,nitrous,wheelSlip,redline});
});
