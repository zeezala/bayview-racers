// Exercise the actual production paint function in isolation, not a copied implementation.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','recorder.js'),'utf8');
const start=source.indexOf('function showDelta('),end=source.indexOf('\nfunction traceDeltaPaint(',start);
assert.ok(start>=0&&end>start,'production renderer is present');
function element(){const classes=new Set();return {style:{},hidden:false,textContent:'',classList:{contains:k=>classes.has(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)}};}
const el={bar:element(),value:element(),fill:element()};
const context=vm.createContext({B:k=>el[k],displayedDelta:null,lastPaint:-Infinity,mode:'running',design:{dHideBar:false,dHideText:false,ddead:.2,dscale:2,positive:'#ff454f',negative:'#65ed69',orientation:'plus-left'},performance:{now:()=>1000},deltaEditing:()=>false,custom:false,hasDeltaOffset:()=>context.custom,tint:s=>s,clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),rgba:()=>'',df:t=>Number.isFinite(t)?(t<0?'−':t>0?'+':'')+Math.abs(t).toFixed(2):'—',DDVisual:{effect(){}},visual:{},traceDeltaPaint(){}});
vm.runInContext(source.slice(start,end),context);
const barVisible=()=>!el.bar.hidden&&!el.bar.classList.contains('anchor-only');
const textVisible=()=>!el.value.hidden&&!el.value.classList.contains('blank')&&!!el.value.textContent;
for(const custom of [false,true])for(const [hideBar,hideText] of [[false,false],[false,true],[true,false],[true,true]]){
 context.custom=custom;Object.assign(context.design,{dHideBar:hideBar,dHideText:hideText});
 for(const [t,now] of [[-.7,100],[-.04,5000],[0,7000],[null,9000],[.45,10000]]){
  // Deliberately corrupt flags before each paint; live renderer must restore settings.
  el.bar.hidden=!hideBar;el.bar.classList.toggle('anchor-only',!hideBar);el.value.hidden=!hideText;
  context.showDelta(t,now,true);
  assert.equal(barVisible(),!hideBar);
  if(hideBar&&!hideText){assert.ok(textVisible());if(t===null)assert.equal(el.value.textContent,'—');if(t===0)assert.equal(el.value.textContent,'0.00');}
  if(hideText)assert.equal(textVisible(),false);
  if(!hideBar){assert.ok(el.bar.style.boxShadow);if(t===null||t===0)assert.ok(el.fill.style.cssText.includes('width:0%'));}
  if(!hideText){assert.ok(textVisible(),'every finite delta or unmatched dash stays visible even with a legacy deadband');if(t===null)assert.equal(el.value.textContent,'—');if(t===0)assert.equal(el.value.textContent,'0.00');}
 }
}
console.log('PASS: 40 render states, linked/detached, legacy deadband ignored, missing reference, graphical visibility, stale hidden flags, intentional hide settings');

// Repeat the same paint without another DOM write, but repair outside edits.
let writes=0,effects=0;
for(const node of Object.values(el)){
 const toggle=node.classList.toggle;
 node.classList.toggle=(...args)=>{writes++;toggle(...args)};
 for(const key of ['hidden','textContent']){
  let value=node[key];
  Object.defineProperty(node,key,{get:()=>value,set:v=>{writes++;value=v}});
 }
 node.style=new Proxy(node.style,{set(o,k,v){writes++;o[k]=v;return true}});
}
context.DDVisual.effect=node=>{effects++;node.style.filter='none'};
context.visual={};
context.showDelta(.25,11000,true);
writes=0;
context.showDelta(.25,11100,true);
assert.equal(writes,0);
assert.equal(effects,1);
el.value.style.filter='blur(1px)';
el.bar.style.background='red';
el.fill.style.cssText='';
context.showDelta(.25,11200,true);
assert.equal(effects,2);
assert.equal(el.value.style.filter,'none');
assert.notEqual(el.bar.style.background,'red');
assert.ok(el.fill.style.cssText.includes('width:'));
context.visual={};
context.showDelta(.25,11300,true);
assert.equal(effects,3);
console.log('PASS unchanged delta has zero writes and visual edits are reconciled');
