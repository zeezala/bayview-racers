/* Launch metrics calculated from the same stored run telemetry in both views. */
(function(root){'use strict';
const finite=Number.isFinite, MAX_GAP=0.125;
// Corolla limiter bands in displayed whole km/h. Other cars are uncalibrated.
const profiles={COROLLA:{limits:{1:90,2:159}}};
function calculate(r){
 const c=r?.telemetryColumns||[],names=['receivedMs','speed','rpm','gear','throttle'],ix=names.map(n=>c.indexOf(n)),out={total:null,n1:null,s12:null,s23:null,start:null,reason:'Launch telemetry unavailable',profile:profiles[String(r?.carModel||'').toUpperCase()]||null};
 if(ix.some(i=>i<0)||!Array.isArray(r?.telemetry))return out;
 const maxIdx=c.indexOf('rpmMax'),clutchIdx=c.indexOf('clutch');const rows=r.telemetry.filter(v=>ix.every(i=>finite(v[i]))&&v[ix[0]]>=0&&v[ix[0]]<=Math.min(r.duration,60)*1000).map(v=>({t:v[ix[0]]/1000,s:v[ix[1]]*3.6,rpm:v[ix[2]],g:v[ix[3]],gas:v[ix[4]],clutch:clutchIdx>=0&&finite(v[clutchIdx])?v[clutchIdx]:null,maxRpm:maxIdx>=0&&finite(v[maxIdx])&&v[maxIdx]>1000?v[maxIdx]:null})).sort((a,b)=>a.t-b.t);
 const a=rows[0];if(!a||rows.length<2||a.t>.1||a.s>3){out.reason='Start of launch not recorded';return out;}
 // First sample is at the GO throttle edge in new captures. Find first neutral RPM rise.
 // Midpoint of the two observed samples is the estimate of when the rise began.
 let startIndex=-1;
 if(a.g===0&&a.rpm<1800){for(let i=1;i<rows.length;i++){const p=rows[i-1],q=rows[i];if(q.t-p.t>MAX_GAP||q.t>2||p.g!==0||q.g!==0)break;if(q.rpm-p.rpm>=12&&q.gas>=.5){out.start=(p.t+q.t)/2;startIndex=i;break;}}}
 if(startIndex<0){out.reason='Neutral RPM rise not captured';return out;}
 let lastForward=null,hold={1:0,2:0},shifted={1:false,2:false},shiftStart={1:null,2:null};
 for(let i=startIndex;i<rows.length;i++){
  const p=rows[i-1],q=rows[i],dt=q.t-p.t;
  if(dt>MAX_GAP){out.reason='Telemetry gap during launch';return out;}
  if(dt<=0)continue;
  if(p.g===0&&q.g===1&&!out.n1){out.n1={rpm:p.rpm,time:(p.t+q.t)/2-out.start};}
  if(p.g>0)lastForward=p;
  const gear=p.g;
  // Measure only time inside the displayed speed band while still in gear
  // and on throttle. Integer speed display rounds to the nearest km/h.
  // Interpolate band entry/exit between samples; exclude the shift itself.
  if([1,2].includes(gear)&&!shifted[gear]){
   const engaged=v=>v.clutch===null||v.clutch<.5;
   const inGear=q.g===gear,before=engaged(p),after=engaged(q);
   if(before&&(!after||!inGear))shiftStart[gear]={speed:p.s,rpm:p.rpm,time:(p.t+q.t)/2-out.start};
   if(out.profile&&before&&p.gas>=.5&&q.gas>=.5){
    const lo=out.profile.limits[gear]-.5,hi=lo+2,ds=q.s-p.s;
    const end=after&&inGear?1:.5;
    if(Math.abs(ds)<1e-9){if(p.s>=lo&&p.s<hi)hold[gear]+=dt*end;}
    else{const a=(lo-p.s)/ds,b=(hi-p.s)/ds;hold[gear]+=dt*Math.max(0,Math.min(end,Math.max(a,b))-Math.max(0,Math.min(a,b)));}
   }
   if(!before&&after&&inGear)shiftStart[gear]=null;
  }
  const from=lastForward?.g;
  if((from===1&&q.g===2)||(from===2&&q.g===3)){
   const key=from===1?'s12':'s23';if(!out[key]){out[key]={speed:shiftStart[from]?.speed??lastForward.s,rpm:shiftStart[from]?.rpm??lastForward.rpm,time:shiftStart[from]?.time??((p.t+q.t)/2-out.start),limiter:out.profile?hold[from]:null};shifted[from]=true;}
  }
  if(q.g>0)lastForward=q;
  if(p.s<200&&q.s>=200){out.total=p.t+(q.t-p.t)*(200-p.s)/(q.s-p.s)-out.start;out.reason='';return out;}
 }
 out.reason='200 km/h not reached in recorded launch';return out;
}
const api={calculate};if(typeof module!=='undefined')module.exports=api;else root.DDLaunch=api;
})(globalThis);
