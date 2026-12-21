/* On-demand adapter for the approved Database UI. IndexedDB stays in the existing worker. */
const DBLive=(()=>{
const E=DeadfallTiming,A=DDRunAnalysis,finite=Number.isFinite;
let config,rawCache=new Map();
const call=async(type,data={})=>{const x=await chrome.runtime.sendMessage({type,...data});if(!x||x.error)throw Error(x?.error||'No database reply');return x};
const valid=r=>!r.failed&&!r.resetCount&&r.splits?.length===5&&r.splits.every(t=>finite(t)&&t>0); // v0.12 accepts previously measured complete times as recorded.
function meta(r){return {id:r.id,finishMethod:r.finishMethod,bop:r.bop,bopChanges:r.bopChanges,weekId:DDWeek.of(r),finishedAt:r.finishedAt,dir:r.direction,course:r.demoCourse,routeClass:r.routeClass,car:r.carModel,driver:r.driver,duration:r.duration,power:r.powerW,date:r.date,carInfo:r.carInfo,carName:r.carName,benchmark:!!r.defaultReference,source:r.source,points:[],channels:r.sampleCount?null:0,splits:r.splits||[],valid:valid(r),resetCount:r.resetCount||0,estimated:!!r.estimated};}
function groups(D,car){D.runs=D.runs.filter(r=>!r.synthetic&&!r.noReference);D.pairs={};D.groups={};for(const dir of ['uphill','downhill']){const own=DDWeek.pool(D.runs.filter(r=>r.car===car&&r.dir===dir&&r.source==='own'&&!r.benchmark&&DDWeek.canyon(r)&&(dir!=='downhill'||D.includeJump!==false||r.routeClass==='road'))).sort((a,b)=>a.duration-b.duration),best=own[0],eligible=best?own.filter(r=>r.duration<=best.duration+10):[],src=Array.from({length:5},(_,i)=>eligible.reduce((b,r)=>!b||r.splits[i]<b.splits[i]?r:b,null)),splits=src.map((r,i)=>r?.splits[i]??null),optimal=best?splits.reduce((a,b)=>a+b,0):null;D.groups[dir]={best:best?.id,optimal,splits,sources:src.map(r=>r?.id)};if(best)D.runs.push({id:'optimal-'+dir,dir,car,synthetic:true,valid:true,duration:optimal,splits,points:[]});D.runs.push({id:'none-'+dir,dir,car,noReference:true,duration:null,splits:Array(5).fill(null),points:[]});}}
async function load(){rawCache.clear();let r=await call('dd-list');config=r.config;let runs=r.runs.map(meta);return {runs,highwayRuns:r.highwayRuns||[],groups:{},nextRefs:r.nextRefs||{}};}
async function raw(id){if(rawCache.has(id)){const r=rawCache.get(id);rawCache.delete(id);rawCache.set(id,r);return r}const d=await call('dd-detail',{id});const r=d.run;r.estimated=false; // analysis/record view only; never writes historical runs
rawCache.set(id,{r,template:d.template});while(rawCache.size>8)rawCache.delete(rawCache.keys().next().value);return {r,template:d.template};}
const round=(v,n=3)=>finite(v)?+v.toFixed(n):null;
function slim(r){let c=r.telemetryColumns||[],ti=c.indexOf('receivedMs'),bi=c.indexOf('brake'),gi=c.indexOf('throttle'),rows=r.telemetry||[],j=0;return r.points.filter((p,i)=>i%3===0||i===r.points.length-1).map(p=>{while(j<rows.length-1&&Math.abs(rows[j+1][ti]/1000-p[0])<Math.abs(rows[j][ti]/1000-p[0]))j++;let v=rows[j],ok=ti>=0&&v&&Math.abs(v[ti]/1000-p[0])<.15;return [round(p[0]),round(p[1],2),round(p[2],2),round(p[4]*3.6,1),ok?round(v[bi],2):null,ok?round(v[gi],2):null]});}
function near(p,t){if(!p.length)return null;let l=0,h=p.length-1;while(l<h){let m=(l+h)>>1;if(p[m][0]<t)l=m+1;else h=m}return p[l]}
function pedals(r,a,b){if(!r||!finite(a)||!finite(b)||b<=a)return null;let c=r.telemetryColumns||[],ti=c.indexOf('receivedMs'),gi=c.indexOf('throttle'),bi=c.indexOf('brake');if(ti<0||gi<0)return null;let v=r.telemetry.filter(v=>v[ti]>=a*1000&&v[ti]<=b*1000),full=0,lift=0,coast=0,coverage=0,brakeCoverage=0;for(let i=1;i<v.length;i++){const p=v[i-1],dt=(v[i][ti]-p[ti])/1000;if(dt<=0||dt>.25||!finite(p[gi]))continue;coverage+=dt;if(p[gi]>=.95)full+=dt;else lift+=dt;if(finite(p[bi])){brakeCoverage+=dt;if(p[gi]<=.05&&p[bi]<=.05)coast+=dt}}return coverage>=.8*(b-a)?{full:round(full),lift:round(lift),coast:brakeCoverage>=.8*(b-a)?round(coast):null,coverage:round(coverage)}:null;}
async function ensurePair(D,m,rid){let key=m.id+'|'+rid;if(D.pairs[key]&&m.points.length&&D.runs.find(x=>x.id===rid)?.points)return;let other=D.runs.find(x=>x.id===rid);if(!other)throw Error('Reference unavailable');let {r,template}=await raw(m.id),g=config.tracks[m.dir].gates;let group=D.groups[m.dir],sourceIds=other.noReference?[]:other.synthetic?group.sources:[rid],byId=new Map();for(const id of new Set(sourceIds)){if(id)byId.set(id,(await raw(id)).r);}let srcs=other.noReference?[]:other.synthetic?sourceIds:Array(5).fill(rid);let ownSources=[...byId.values()];let cmp=other.noReference?E.comparison([],g,'best'):other.synthetic?E.comparison(ownSources,g,'optimal'):E.comparison([],g,'selected',byId.get(rid));if(other.synthetic&&cmp.sources.some((id,i)=>id!==sourceIds[i])){ // equal sector ties may select a different equivalent source; use computed source order
 srcs=cmp.sources.slice();
}
const refs=ownSources.map(x=>x.id===r.id?{...x,id:x.id+'-self'}:x);let analysisCmp={...cmp,sources:cmp.sources.map(x=>x===r.id?x+'-self':x)};
const a=A.calculate(r,g,template,refs,analysisCmp),infos=new Map([...byId].map(([id,v])=>[id,E.sectors(v,g)])),refSrc=i=>byId.get(srcs[i]),offset=i=>refSrc(i)?(cmp.offsets?.[i]??0)-infos.get(srcs[i]).times[i]:0;
m.points=slim(r);m.channels=r.telemetryColumns?.length||0;
if(other.synthetic){let ps=[];for(let i=0;i<5;i++){let rr=refSrc(i),inf=infos.get(srcs[i]);if(!rr||!inf)continue;let pts=slim(rr).filter(p=>p[0]>=inf.times[i]&&p[0]<=(inf.times[i+1]??rr.duration)).map(p=>[round(p[0]+offset(i)),...p.slice(1)]);if(pts.length){pts[0][6]=i>0&&srcs[i]!==srcs[i-1];ps.push(...pts)}}other.points=ps;}else if(!other.noReference){other.points=slim(byId.get(rid));}
let chart=[],stepper=cmp.stepper(),arc=0,prev=null;for(let i=0;i<r.points.length;i++){let p=r.points[i];if(prev&&p[6]===prev[6])arc+=Math.hypot(p[1]-prev[1],p[2]-prev[2],p[3]-prev[3]);prev=p;let z=stepper.step(p);if(i%6===0||i===r.points.length-1){let t=z.referenceTime,rr=refSrc(z.sector),v=rr&&finite(t)?near(rr.points,t-offset(z.sector)):null;chart.push([round(p[0]),round(arc,1),round(p[4]*3.6,1),round(t),v?round(v[4]*3.6,1):null]);}}
let rows=a.rows.map(q=>{let j=q.sector-1,b=q.ref,o=offset(j);return {id:q.id,sector:q.sector,start:q.start,end:q.end,time:q.time,delta:q.delta,entry:q.entry,exit:q.exit,pedal:pedals(r,q.start,q.end),refPedal:pedals(refSrc(j),b?.start,b?.end),ref:finite(b?.start)&&finite(b?.end)?{start:b.start+o,end:b.end+o,time:b.time,entry:b.entry,exit:b.exit}:null}});let notes=a.notes.filter(n=>n.kind!=='brake').map(n=>({kind:n.kind,id:n.id,t:n.t,x:n.x,y:n.y,delta:n.q?.delta??null,title:n.title,detail:n.detail,preSpeed:n.preSpeed,postSpeed:n.postSpeed,loss:n.loss}));for(let q of rows){if(q.pedal&&q.refPedal&&Math.abs(q.pedal.lift-q.refPedal.lift)>=.15&&q.start!=null){let p=near(r.points,(q.start+q.end)/2),d=q.pedal.lift-q.refPedal.lift;notes.push({kind:'throttle',id:'throttle-'+q.id,row:q.id,t:p[0],x:p[1],y:p[2],delta:q.delta,title:d>0?'Longer throttle lift':'Less throttle lift',detail:`${q.pedal.lift.toFixed(2)}s vs ${q.refPedal.lift.toFixed(2)}s below 95% throttle`});}}
const ownInputs=DDInputStats.measure(r),refInputs=other.noReference?null:other.synthetic?DDInputStats.combine(srcs.map((id,i)=>{const rr=byId.get(id),inf=infos.get(id);return rr&&inf?DDInputStats.measure(rr,inf.times[i],inf.times[i+1]??rr.duration):null})):DDInputStats.measure(byId.get(rid));
let brakes=a.brakePairs.map((b,i)=>({i,own:b.own?{...b.own,row:b.own.row?.id}:null,ref:b.ref?{...b.ref,t:b.ref.t+offset((b.ref.row?.sector||1)-1),row:b.ref.row?.id}:null,offset:b.offset,status:b.status}));D.pairs[key]={ref:rid,ownInputs,refInputs,rows,sectors:a.sectors.splits,refSectors:cmp.splits,notes,brakes,chart,gates:g.map(x=>({name:x.name,center:x.center})),mode:other.noReference?'No reference':other.synthetic?'Optimal Lap':other.benchmark?'Default Benchmark':'Custom Lap'};
// Cache only recent comparison payloads; complete original runs remain in IndexedDB.
let keys=Object.keys(D.pairs);while(keys.length>12)delete D.pairs[keys.shift()];}
// The fastest public upload for a category may differ from both the local PB
// and the time displayed on a moderated leaderboard.
async function uploads(){
 const data=await call('dd-share-list',{uploadsOnly:true});
 if(data.offline)return null;
 if(!Array.isArray(data.uploads))throw Error('Missing upload history');
 const fastest=new Map(),byId=new Map();
 for(const row of data.uploads){
  if(typeof row.runId!=='string'||!Number.isSafeInteger(row.timeMs)||row.timeMs<=0)continue;
  byId.set(row.runId,row);
  if(row.private||row.rejected)continue;
  const slot=row.carKey+'|'+row.course+'|'+DDWeek.of(row),old=fastest.get(slot);
  if(!old||row.timeMs<old.timeMs||(row.timeMs===old.timeMs&&row.id<old.id))fastest.set(slot,row);
 }
 function status(run){
  if(!run||run.source!=='own'||run.benchmark||run.synthetic||run.noReference)return null;
  const row=byId.get(run.id);
  if(!row||row.timeMs!==Math.round(run.duration*1000))return null;
  const model=DD1250Core.modelKey(run.car??run.carModel)||DD1250Core.modelKey(run.carName);
  const course=run.direction==='highway'?'highway':run.course||(run.dir==='uphill'?'uphill':run.routeClass==='jump'?'downhill-with-jump':
    run.routeClass==='road'?'downhill-no-jump':null);
  if(row.carKey!==model||row.course!==course||DDWeek.of(row)!==DDWeek.of(run))return null;
  if(row.rejected)return 'rejected';
  if(row.private)return 'private';
  return fastest.get(row.carKey+'|'+row.course+'|'+DDWeek.of(row))===row?'best':'uploaded';
 }
 return {nickname:data.nickname,status};
}
return {call,load,groups,ensurePair,uploads};})();
