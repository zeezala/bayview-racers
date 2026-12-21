/* Shared analysis data for Dashboard and in-game Run Analysis. No DOM or storage. */
(function(root){'use strict';
const E=typeof module!=='undefined'?require('./timing-engine.js'):root.DeadfallTiming,M=typeof module!=='undefined'?require('./mini-analysis.js'):root.DDMini,Crash=typeof module!=='undefined'?require('./crash-analysis.js'):root.DDCrash;
const U=typeof module!=='undefined'?require('./speed-units.js'):root.DDUnits;
const finite=Number.isFinite,df=E.formatDelta;
function pointAt(p,t){let l=0,h=p.length-1;while(l<h){const m=(l+h)>>1;if(p[m][0]<t)l=m+1;else h=m;}const b=p[l],a=p[Math.max(0,l-1)],f=b[0]>a[0]?Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]))):0;return a.map((v,i)=>v+(b[i]-v)*f);} 

function brakeEvents(r){
 const c=r.telemetryColumns||[],ti=c.indexOf('receivedMs'),bi=c.indexOf('brake'),si=c.indexOf('speed'),xi=c.indexOf('x'),yi=c.indexOf('y'),zi=c.indexOf('z'),ri=c.indexOf('resets');
 if([ti,bi,si].some(i=>i<0))return null;
 const rows=(r.telemetry||[]).filter(v=>finite(v[ti])&&v[ti]>=0&&v[ti]<=r.duration*1000).sort((a,b)=>a[ti]-b[ti]);
 if(!rows.some(v=>finite(v[bi])&&finite(v[si])))return null;
 const out=[];let last=null,held=null,a=null;
 const valid=v=>v&&finite(v[bi])&&finite(v[si]);
 const pos=v=>{const p=pointAt(r.points,v[ti]/1000);return [finite(v[xi])?v[xi]:p[1],finite(v[yi])?v[yi]:p[2],finite(v[zi])?v[zi]:p[3]];};
 function end(v,complete){if(a&&complete&&v){const duration=v[ti]/1000-a.t;if(duration>0&&a.startSpeed>=100&&a.startSpeed-a.min>=20){out.push({...a,end:v[ti]/1000,duration,mean:a.integral/duration,loss:a.startSpeed-a.min,endSpeed:v[si]*3.6});}}a=null;}
 for(const v of rows){
  if(!valid(v)||last&&(v[ti]-last[ti]>250||(ri>=0&&finite(last[ri])&&finite(v[ri])&&last[ri]!==v[ri]))){end(last,false);held=null;last=null;if(!valid(v))continue;}
  if(held===false&&v[bi]>=.1){const [x,y,z]=pos(v);a={t:v[ti]/1000,x,y,z,startSpeed:v[si]*3.6,min:v[si]*3.6,peak:Math.min(1,Math.max(0,v[bi])),integral:0};held=true;}
  else if(held===null)held=v[bi]>=.1;
  else if(held&&a&&last){const dt=(v[ti]-last[ti])/1000;a.integral+=dt*(Math.min(1,Math.max(0,last[bi]))+Math.min(1,Math.max(0,v[bi])))/2;a.peak=Math.max(a.peak,Math.min(1,Math.max(0,v[bi])));a.min=Math.min(a.min,v[si]*3.6);}
  if(held&&v[bi]<.05){end(v,true);held=false;}
  last=v;
 }
 // An incomplete brake at a telemetry gap or finish is not a measured complete event.
 return out;
}
function telemetry(r){return {brakes:brakeEvents(r),impacts:Crash.detect(r)};}
function offset(a,b,ref){ // project current onset onto the local reference trajectory, relative to reference brake onset
 const p=ref.points,lo=Math.max(0,b.t-4),hi=Math.min(ref.duration,b.t+4);let best=null,arc=0,base=null;
 const pts=[pointAt(p,lo),...p.filter(v=>v[0]>lo&&v[0]<hi),pointAt(p,hi)];
 for(let i=1;i<pts.length;i++){const u=pts[i-1],v=pts[i],dx=v[1]-u[1],dy=v[2]-u[2],dz=v[3]-u[3],len=Math.hypot(dx,dy,dz);if(len<.001)continue;const f=Math.max(0,Math.min(1,((a.x-u[1])*dx+(a.y-u[2])*dy+(a.z-u[3])*dz)/(len*len)));const dist=Math.hypot(a.x-u[1]-dx*f,a.y-u[2]-dy*f,a.z-u[3]-dz*f);if(!best||dist<best.dist)best={dist,at:arc+f*len};if(u[0]<=b.t&&v[0]>=b.t&&v[0]>u[0])base=arc+len*(b.t-u[0])/(v[0]-u[0]);arc+=len;}
 return best&&best.dist<=35&&finite(base)?best.at-base:null;
}
function pairBrakes(run,rows,t,cache,refRows,comparison){
 const locate=(list,at)=>list.find(q=>finite(q.start)&&finite(q.end)&&at>=q.start&&at<q.end);
 const current=(t.brakes||[]).map((v,i)=>({...v,number:i+1,row:locate(rows,v.t)}));
 const refs=[];for(const [id,data] of cache){const rr=[...refRows.get(id).values()];for(const v of data.t.brakes||[]){const row=locate(rr,v.t);if(row&&comparison.sources[row.sector-1]===id)refs.push({...v,row,refId:id});}}
 const order=new Map(rows.map((q,i)=>[q.id,i]));const candidates=[];for(let i=0;i<current.length;i++)for(let j=0;j<refs.length;j++){const a=current[i],b=refs[j];if(!a.row||Math.abs(order.get(a.row.id)-order.get(b.row.id))>2||comparison.sources[a.row.sector-1]!==b.refId)continue;const d=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);const x=offset(a,b,cache.get(b.refId).r);if(d<=160&&finite(x)&&Math.abs(x)<=160)candidates.push({i,j,d,x});}
 candidates.sort((a,b)=>a.d-b.d);const usedA=new Set(),usedB=new Set(),matches=new Map();for(const m of candidates)if(!usedA.has(m.i)&&!usedB.has(m.j)){usedA.add(m.i);usedB.add(m.j);matches.set(m.i,m);}
 const pairs=current.map((a,i)=>{const m=matches.get(i),data=cache.get(comparison.sources[(a.row?.sector||0)-1]);return {number:a.number,own:a,ref:m?refs[m.j]:null,offset:m?m.x:null,status:m?'matched':!data||data.t.brakes===null?'reference unavailable':'no matching brake'};});
 for(let j=0;j<refs.length;j++)if(!usedB.has(j))pairs.push({number:null,own:null,ref:refs[j],offset:null,status:t.brakes===null?'run brake data unavailable':'no matching brake in run'});
 return pairs;
}
const sec=x=>finite(x)?x.toFixed(2)+' s':'—',pct=x=>finite(x)?Math.round(x*100)+'%':'—';
const brakingSpeed=e=>finite(e?.startSpeed)&&finite(e?.min)?U.number(e.startSpeed)+' → '+U.format(e.min):'—';
function metrics(pair){const a=pair.own,b=pair.ref;return [['Brake duration',sec(a?.duration),sec(b?.duration)],['Braking speed',brakingSpeed(a),brakingSpeed(b)]];}
function onset(pair){return finite(pair.offset)?Math.abs(pair.offset)<.5?'Same braking point':Math.round(Math.abs(pair.offset))+' m '+(pair.offset<0?'earlier':'later')+' vs ref':pair.status;}
function describe(pair){return [onset(pair),'Run / reference',...metrics(pair).map(([label,a,b])=>label+': '+a+' / '+b)].join('\n');}
// Build captions from the original measurements on every display change.
function noteDetail(note,row=note.q){
 if(note.brakePair)return describe(note.brakePair);
 if(note.kind==='impact'&&finite(note.preSpeed)){
  return U.format(note.preSpeed)+' → '+U.format(note.postSpeed)+' · −'+U.format(note.loss);
 }
 if((note.kind==='gain'||note.kind==='loss')&&row?.ref){
  const d=finite(row.exit)&&finite(row.ref.exit)?U.value(row.exit-row.ref.exit):null;
  return df(row.delta)+' s · Exit '+U.format(row.exit)+' vs '+U.format(row.ref.exit)+
   (finite(d)?' ('+df(d)+' '+U.label+')':'');
 }
 return U.legacy(note.detail);
}
function snapshot(c){return c&&Array.isArray(c.sources)?{sources:c.sources.slice(0,5).map(v=>typeof v==='string'?v.slice(0,150):null),splits:Array.from({length:5},(_,i)=>finite(c.splits?.[i])?c.splits[i]:null),duration:finite(c.duration)?c.duration:null,pb:finite(c.pb)?c.pb:null,label:String(c.label||'').slice(0,120),mode:['best','optimal','selected'].includes(c.mode)?c.mode:'best'}:null;}
// The last cut in S2 of the original Downhill layout crosses the shortcut.
// The road passes underneath. Use a single transverse cut from the bundled
// no-jump Corolla (DDMini.geometry, t=58.8904 s) for BOTH road traces.
// This is a local analysis overlay. Main gates, splits and source IDs stay put.
const roadCut={center:[-972.01296,334.21567,503.27922],normal:[.15445385,.98800000],width:50};
function switchbackLayout(run,layout){
 const cuts=layout[1],jump=cuts?.[13]?.center;
 if(run.direction!=='downhill'||cuts?.length!==14||!jump||
    Math.hypot(jump[0]+905.228,jump[1]-467.212,jump[2]-500.281)>1)return null;
 const road=layout.slice();
 road[1]=cuts.slice();road[1][13]=roadCut;
 return road;
}
function calculate(run,gates,template,refs,comparison){
  const sectors=E.sectors(run,gates),layout=M.geometry(template,gates);
  const road=switchbackLayout(run,layout);
  // Content scripts load DDRoute after this module. Resolve it at analysis time.
  const Route=typeof module!=='undefined'?require('./route-classify.js'):root.DDRoute;
  const branch=r=>road?Route.classify(r,true):null;
  const route=branch(run),rows=M.measure(run,gates,route==='road'?road:layout);
  const cache=new Map(),refRows=new Map(),bestById=new Map();
  for(const r of refs.filter(r=>r&&r.id!==run.id)){
    if(cache.has(r.id))continue;
    const tele=telemetry(r),refRoute=branch(r);
    const measured=M.measure(r,gates,refRoute==='road'?road:layout);
    cache.set(r.id,{r,t:tele});
    // A matching label on two different branches isn't a comparable time.
    // Exclude those rows from deltas, PB flags and brake pairing together.
    const comparable=!road||(route===refRoute&&(route==='road'||route==='jump'));
    const mapRows=new Map();
    for(const q of measured){
      if(!comparable&&(q.id==='S2.14'||q.id==='S2.15'))continue;
      mapRows.set(q.id,q);
      if(!r.defaultReference&&!r.estimated&&finite(q.time)){
        const prev=bestById.get(q.id);
        if(!finite(prev)||q.time<prev)bestById.set(q.id,q.time);
      }
    }
    refRows.set(r.id,mapRows);
  }
  const t=telemetry(run),notes=[];
  const miniAt=t=>rows.find(q=>finite(q.start)&&finite(q.end)&&t>=q.start&&t<=q.end);
  const refAt=q=>{const id=comparison.sources[q.sector-1];return {data:cache.get(id),row:refRows.get(id)?.get(q.id)};};
  for(const q of rows){
    const {row:b}=refAt(q);q.delta=finite(q.time)&&finite(b?.time)?q.time-b.time:null;q.ref=b||null;
    const best=bestById.get(q.id); q.pb=finite(q.time)&&finite(best)&&q.time<best-.005;
  }
  const ranked=rows.filter(q=>finite(q.delta)&&Math.abs(q.delta)>=.05);
  for(const [kind,arr] of [['loss',ranked.filter(q=>q.delta>0).sort((a,b)=>b.delta-a.delta).slice(0,5)],['gain',ranked.filter(q=>q.delta<0).sort((a,b)=>a.delta-b.delta).slice(0,5)]]){
    for(const q of arr){
      const p=pointAt(run.points,(q.start+q.end)/2);
      notes.push({kind,id:q.id,t:p[0],x:p[1],y:p[2],title:(kind==='gain'?'Time gained':'Time lost')+' · '+q.id,q});
    }
  }
  for(const v of t.impacts||[]){const q=miniAt(v.t);notes.push({...v,kind:'impact',id:q?.id,title:'Crash contact · '+(q?.id||'Track'),q});}
  const brakePairs=pairBrakes(run,rows,t,cache,refRows,comparison);
  for(const pair of brakePairs){const v=pair.own||pair.ref;if(!v)continue;const path=(pair.own?run:cache.get(v.refId)?.r)?.points;const a=path&&pointAt(path,Math.max(0,v.t-.12)),b=path&&pointAt(path,v.t+.12);const tangent=a&&b?[b[1]-a[1],b[2]-a[2]]:null;notes.push({...v,tangent,kind:'brake',id:v.row?.id,title:(pair.own?'Brake '+pair.number:'Reference-only brake')+' · '+(v.row?.id||'Track'),brakePair:pair});}
  for(const n of notes)n.detail=noteDetail(n);
  return {sectors,rows,notes,t,comparison,brakePairs};
}

const api={calculate,telemetry,brakeEvents,metrics,onset,describe,noteDetail,snapshot};if(typeof module!=='undefined')module.exports=api;else root.DDRunAnalysis=api;
})(globalThis);
