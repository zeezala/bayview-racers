/* Automatic tractive-force crossover from official car-info; no guessed per-car thresholds. */
(function(root){'use strict';const finite=Number.isFinite;
function torque(c,rpm){const x=c?.curve?.rpm,y=c?.curve?.torque;if(!Array.isArray(x)||!Array.isArray(y)||x.length<2||x.length!==y.length||!finite(rpm)||rpm<x[0]||rpm>x.at(-1))return null;for(let i=1;i<x.length;i++){if(rpm<=x[i])return y[i-1]+(y[i]-y[i-1])*(rpm-x[i-1])/(x[i]-x[i-1]);}return null}
function plan(c,max){let ratios=c?.gearRatios;if(!Array.isArray(ratios)||ratios.length!==c.gears||ratios.some((v,i)=>!finite(v)||v<=0||i>0&&v>=ratios[i-1])||!finite(max)||max<1000||!c.curve?.rpm?.length)return [];let out=[];for(let i=0;i<ratios.length-1;i++){let a=ratios[i],b=ratios[i+1],start=Math.ceil(c.curve.rpm[0]*a/b),threshold=max;for(let r=start;r<=max;r+=10){let old=torque(c,r),next=torque(c,r*b/a);if(old!==null&&next!==null&&old>0&&next*b>=old*a){threshold=r;break}}out.push({gear:i+1,target:threshold,after:threshold*b/a});}return out}
// Zero leaves a gear on automatic. Older profiles have no per-gear values.
function validRPM(value){
 return Number.isInteger(value)&&value>=1000&&value<=20000;
}
function settings(raw){
 const out={shiftMode:raw?.shiftMode==='manual'?'manual':'auto'};
 for(let gear=1;gear<=5;gear++){
  const key='shiftRpm'+gear;
  out[key]=validRPM(raw?.[key])?raw[key]:0;
 }
 return out;
}
let cacheKey='',cache=[];
function hint(c,m,cfg){
 if(!c||!m||c.carModel!==m.carModel||c.carKey!==m.carKey||!Number.isInteger(m.gear)||
    m.gear<1||!finite(m.rpm)||m.clutch>=.5||m.manual===false)return {up:false,down:false};
 const max=m.rpmMax,g=m.gear,ratio=c.gearRatios||[];
 const signature=JSON.stringify([c.carKey,c.gears,c.gearRatios,c.curve,max]);
 if(signature!==cacheKey){cacheKey=signature;cache=plan(c,max)}
 // A global profile may also be used on cars with fewer gears or a lower limiter.
 const rpm=cfg?.shiftMode==='manual'&&g<=5?cfg['shiftRpm'+g]:0;
 const manual=validRPM(rpm)&&Number.isInteger(c.gears)&&g<c.gears&&finite(max)&&rpm<=max;
 const target=manual?rpm:cache[g-1]?.target??null;
 const up=target!==null&&m.throttle>.15&&m.rpm>=(manual?target:target-Math.max(50,target*.008));
 let down=false;
 // Keep the torque-based downshift independent of the driver's upshift preferences.
 if(!up&&g>1&&g<=ratio.length&&m.speed>1&&m.throttle>.2&&finite(max)){
  const projected=m.rpm*ratio[g-2]/ratio[g-1],a=torque(c,projected),b=torque(c,m.rpm);
  const lower=cache[g-2]?.target;
  down=finite(a)&&finite(b)&&finite(lower)&&projected<lower*.88&&projected<max*.95&&a*ratio[g-2]>b*ratio[g-1]*1.12;
 }
 return {up,down,target,manual};
}
const api={torque,plan,hint,settings};if(typeof module!=='undefined')module.exports=api;else root.DDGearAssist=api;})(globalThis);
