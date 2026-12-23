// Weekly standings use the calendar in Prague, including short and long weeks.
// Only finish timestamps establish new records. Never infer them from import time.
(function(root){
'use strict';
// DD-177: Week 1 alone starts two hours early (03:00 Prague).
const first=Date.UTC(2026,11,21,5),span=7*86400000;
const opening=Date.UTC(2026,11,21,2),regular=Date.UTC(2026,11,21,4);
const prague=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Prague',year:'numeric',
  month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function wall(t){
 const p=Object.fromEntries(prague.formatToParts(t).map(({type,value})=>[type,Number(value)]));
 return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);
}
function start(n){
 if(n===1)return opening;
 const t=first+(n-1)*span;
 return n<=0 ? -Infinity : t-(wall(t)-t);
}
function id(t=Date.now()){
 if(Number.isSafeInteger(t)&&t>=opening&&t<regular)return 1;
 return Number.isSafeInteger(t)&&t>0&&t<8640000000000000 ? Math.max(0,1+Math.floor((wall(t)-first)/span)) : 0;
}
let cached;
function now(){
 const t=Date.now();
 if(!cached||t<cached.from||t>=cached.until){
  const n=id(t);cached={id:n,from:start(n),until:start(n+1)};
 }
 return cached.id;
}
function of(r){
 // .11 marked this exceptional window as week zero. Keep the signed original intact.
 if(r?.weekId===0&&Number.isSafeInteger(r.finishedAt)&&r.finishedAt>=opening&&r.finishedAt<regular)return 1;
 if(Number.isSafeInteger(r?.weekId)&&r.weekId>=0)return r.weekId;
 return r?.finishedAt ? id(r.finishedAt) : 0;
}
function stamp(t=Date.now()){return {finishedAt:t,weekId:id(t)};}
// Use the raw gate crossing for calendar time. The score correction and
// the delay before saving a run must never move it into another week.
function atCrossing(elapsedSeconds,crossingSeconds,sampleMs=Date.now()){
 return stamp(sampleMs-Math.round((elapsedSeconds-crossingSeconds)*1000));
}
function course(r){
 if((r.direction||r.dir)!=='downhill')return r.direction||r.dir;
 return r.routeClass || (r.points&&root.DDRoute?.classify(r,true)) || 'unknown';
}
function clean(r){
 return r.source==='own'&&!r.pendingUntil&&!r.failed&&!r.estimated&&!r.resetCount&&r.valid!==false&&
  (r.finishMethod!=='Confirmed official time'||(!r.finishedAt&&r.direction!=='highway'))&&r.duration>0;
}
// Pass an already filtered pool (one car, direction and allowed route policy).
// A manual selection is applied separately and always takes precedence.
function competitive(r){return of(r)>0;}
function pool(rows,week=now()){
 let latest=-1;const eligible=[];
 for(const r of rows){
  if(!clean(r))continue;
  const n=of(r);if((week>0&&n===0)||n>week||n<latest)continue;
  if(n>latest){eligible.length=0;latest=n;}
  eligible.push(r);
 }
 return eligible;
}
function canyon(r,gates){
 if(!clean(r))return false;
 const splits=r.splits?.length===5?r.splits:gates&&r.points?.length?root.DeadfallTiming.sectors(r,gates).splits:null;
 if(splits?.length!==5||!splits.every(t=>Number.isFinite(t)&&t>0))return false;
 // Pre-weekly recordings remain valid local references. New downhill runs need a known route.
 return (r.direction||r.dir)!=='downhill'||!r.finishedAt||['road','jump'].includes(course(r));
}
function scope(rows,week=now()){
 const groups=new Map();
 for(const r of rows){
  const key=r.carModel+'|'+course(r);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(r);
 }
 return Array.from(groups.values()).flatMap(group=>pool(group,week));
}
const api=Object.freeze({id,now,of,start,stamp,atCrossing,pool,scope,course,clean,canyon,competitive});
root.DDWeek=api;
if(typeof module!=='undefined')module.exports=api;
})(globalThis);
