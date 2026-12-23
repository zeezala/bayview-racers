/* Highway geometry, shared gate interpolation and independent route metrics. */
(function(root){'use strict';
const center=[-1191,-309,25], finite=Number.isFinite;
const nearStart=p=>Array.isArray(p)&&p.slice(0,3).every(finite)&&Math.hypot(p[0]-center[0],p[1]-center[1])<=150&&Math.abs(p[2]-center[2])<35;
function panel(text,info){
 const dom=root.DDRaceDOM||(typeof module!=='undefined'&&require('./race-start-dom.js'));
 return dom.highwayPanel(text,info);
}
// Wide ordered regions tolerate both sides of the divider. They are NOT sectors and do not constrain racing lines.
const checkpoints=[p=>p[1]<-800&&p[2]<-720,p=>p[1]>-400&&p[2]<-850,p=>p[1]>900&&p[2]<-450,p=>p[1]>650&&p[2]>-30,p=>p[1]<-500&&p[2]>120];
function progress(k,p){return k<checkpoints.length&&checkpoints[k](p)?k+1:k;}
function finish(a,b){if(!a||!b||a[2]<-310||b[2]>=-310||b[2]>=a[2]||a[6]!==b[6])return null;let f=(a[2]+310)/(a[2]-b[2]),x=a[1]+f*(b[1]-a[1]),z=a[3]+f*(b[3]-a[3]);if(x<-1250||x>-1130||Math.abs(z-25)>25)return null;return a.map((v,i)=>i===5||i===6?b[i]:v+f*(b[i]-v));}
// The lobby can move a car within its grid. The finish is a directed line.
const grid={center,normal:[0,-1],width:40};
// Start map marker is at -310. The recorded clock ends ~5 m further
// along the straight (2026-12-17 reference). Recheck with independent laps.
const finishGate={center:[-1191,-315,25],normal:[0,-1],width:120};
const finishMethod='Highway automatic finish gate (+0.01 s)';
const correction=.01;
function measureGate(a,b){
 if(!a||!b||a[6]!==0||b[6]!==0||a[5]||b[5])return null;
 const dt=b[0]-a[0];
 if(!(dt>0&&dt<=.2)||Math.hypot(b[1]-a[1],b[2]-a[2],b[3]-a[3])>2+dt*Math.max(a[4],b[4])*1.3)return null;
 const timing=root.DeadfallTiming||(typeof module!=='undefined'&&require('./timing-engine.js'));
 const crossing=timing.cross(a,b,finishGate);
 if(!finite(crossing))return null;
 const f=(crossing-a[0])/dt,x=a[1]+f*(b[1]-a[1]),z=a[3]+f*(b[3]-a[3]);
 if(Math.abs(z-25)>5)return null;
 // The raw time determines the week. Only the recorded point carries the correction.
 return {crossing,point:[crossing+correction,x,finishGate.center[1],z,a[4]+f*(b[4]-a[4]),0,0]};
}
function measuredFinish(a,b){return measureGate(a,b)?.point??null;}
// Validate a live capture independently of the more permissive legacy importer.
function measured(run,after,evidence){
 if(run.estimated||run.failed||run.resetCount!==0||
    run.startMethod!=='Highway HTML live clock'||!nearStart(run.points[0]?.slice(1,4))||
    !Array.isArray(after)||after.length!==7||!after.every(finite))return false;
 let k=0;
 for(const p of run.points.slice(0,-1))k=progress(k,p);
 // If the game clock is earlier, the last pre-gate sample can fall outside
 // the scored trace. Keep that original bracket for independent validation.
 const last=run.points.at(-2),before=evidence?.before??last;
 if(!last||!Array.isArray(before)||before.length!==7||!before.every(finite))return false;
 const end=measuredFinish(before,after);
 if(!end||k!==5)return false;
 if(evidence){
  if(!DDRaceContext.validFinish(evidence,end[0])||evidence.seconds!==run.duration||
     run.finishMethod!==DDRaceContext.gameMethod(end[0])||
     (before[0]<run.duration&&!before.every((v,i)=>v===last[i])))return false;
  end[0]=run.duration;
 }else if(run.finishMethod!==finishMethod)return false;
 return Math.abs(end[0]-run.duration)<1e-6&&
   end.every((v,i)=>Math.abs(run.points.at(-1)[i]-v)<1e-6);
}
// Historical imports may contain only the last position near the finish.
function complete(r){let k=0;for(let i=0;i<r.points.length;i++){k=progress(k,r.points[i]);if(k===5&&i&&finish(r.points[i-1],r.points[i]))return true;}return k===5&&nearStart(r.points.at(-1)?.slice(1,4))&&r.points.at(-1)?.[2]<-300;}
function stats(r){const p=r?.points||[];let dist=0,coverage=0,weighted=0,top=null,t1=null,t200=null;for(let i=0;i<p.length;i++){let a=p[i],s=a[4]*3.6;if(finite(s))top=top===null?s:Math.max(top,s);if(i===0)continue;let b=p[i-1],dt=a[0]-b[0];if(dt<=0||dt>0.5||a[6]!==b[6])continue;dist+=Math.hypot(a[1]-b[1],a[2]-b[2],a[3]-b[3]);weighted+=(a[4]+b[4])/2*dt;coverage+=dt;let from=b[4]*3.6;for(const threshold of [1,200])if(from<threshold&&s>=threshold){const t=b[0]+dt*(threshold-from)/(s-from);if(threshold===1&&t1===null)t1=t;if(threshold===200&&t1!==null&&t200===null)t200=t;}}
 const cols=r?.telemetryColumns||[],ti=cols.indexOf('receivedMs'),ni=cols.indexOf('nitrousOn'),rows=r?.telemetry||[];let bursts=[],start=null,stop=null,ncoverage=0;for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i],lo=Math.max(0,a[ti]/1000),hi=Math.min(r.duration,b[ti]/1000);if(ti<0||ni<0||!finite(a[ti])||!finite(b[ti])||hi<=lo||hi-lo>.25||!finite(a[ni])){if(start!==null){bursts.push([start,stop]);start=stop=null;}continue;}ncoverage+=hi-lo;if(a[ni]===1){if(start===null)start=lo;stop=hi;}else if(start!==null){bursts.push([start,stop]);start=stop=null;}}if(start!==null)bursts.push([start,stop]);const total=ncoverage>=r.duration*.8?bursts.reduce((s,b)=>s+b[1]-b[0],0):null;return {average:coverage>=r.duration*.8?weighted/coverage*3.6:null,top,launch:t1!==null&&t200!==null&&p[0][4]*3.6<1?t200-t1:null,distance:coverage>=r.duration*.8?dist:null,nitrous:total,bursts,longest:bursts.length?Math.max(...bursts.map(b=>b[1]-b[0])):total===null?null:0};}
// A compact, timestamped reference trace. No Canyon gates, timing or telemetry.
function referencePath(run){
 const points=run?.points||[],out=[];let last=null;
 for(let i=0;i<points.length;i++){const p=points[i];if(!Array.isArray(p)||!p.slice(0,4).every(finite)||p.length<4||p[0]<0||(last&&p[0]<=last[0]))continue;
  if(!last||i===points.length-1||Math.hypot(p[1]-last[1],p[2]-last[2],p[3]-last[3])>=4||p[0]-last[0]>=.25){last=p.slice(0,4);out.push(last);}}
 return out.length>=2?out:null;
}
// Match by world position (including altitude), constrained to the ordered lap.
// A different lane can be matched; a nearby future leg cannot steal the match.
function deltaMatcher(reference){
 const path=reference?.path;if(!Array.isArray(path)||path.length<2||!finite(reference.duration)||reference.duration<=0)return null;
 const segments=[];let length=0;
 for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];if(!Array.isArray(a)||!Array.isArray(b)||a.length!==4||b.length!==4||!a.every(finite)||!b.every(finite)||b[0]<=a[0])return null;const dx=b[1]-a[1],dy=b[2]-a[2],dz=b[3]-a[3],l=Math.hypot(dx,dy,dz);if(l<.001)continue;segments.push({a,b,dx,dy,dz,l,s:length});length+=l;}
 if(!segments.length)return null;
 let lastS=0,lastT=0,lastMatchedT=0,previous=null,travel=0,idx=0;
 function step(p){if(!Array.isArray(p)||p.length<4||!p.slice(0,4).every(finite)||p[0]<lastT)return null;
  if(previous)travel+=Math.hypot(p[1]-previous[1],p[2]-previous[2],p[3]-previous[3]);previous=p.slice(0,4);lastT=p[0];
  // Allow shortcuts/lane offsets and small backward movement, but never jump to another lap leg.
  const lo=Math.max(0,lastS-45),hi=Math.min(length,lastS+Math.min(Math.max(95,travel*2+65),95+(p[0]-lastMatchedT)*150));
  while(idx>0&&segments[idx].s>lo)idx--;while(idx+1<segments.length&&segments[idx].s+segments[idx].l<lo)idx++;
  let best=null;
  for(let i=idx;i<segments.length;i++){const q=segments[i];if(q.s>hi)break;const u=Math.max(0,Math.min(1,((p[1]-q.a[1])*q.dx+(p[2]-q.a[2])*q.dy+(p[3]-q.a[3])*q.dz)/(q.l*q.l)));const s=q.s+u*q.l;if(s<lo||s>hi)continue;const d=Math.hypot(p[1]-q.a[1]-u*q.dx,p[2]-q.a[2]-u*q.dy,(p[3]-q.a[3]-u*q.dz)*2);const score=d+Math.abs(s-lastS)*.035;if(!best||score<best.score)best={s,d,score,t:q.a[0]+u*(q.b[0]-q.a[0])};}
  if(!best||best.d>65)return null;lastS=best.s;lastMatchedT=p[0];travel=0;return p[0]-best.t;
 }
 return {step};
}
// DD-129. Map coordinates in metres, directed normals along the lap.
const sectorGates=[
 {x:110,y:-1033,nx:1,ny:.12},
 {x:2,y:287,nx:-1,ny:-.36}
];
function sectorCrossing(index,a,b,rounded=false){
 const g=sectorGates[index];
 if(!g||!a||!b||!(b[0]>a[0])||b[0]-a[0]>.5||Math.hypot(b[1]-a[1],b[2]-a[2])>85)return null;
 const side=p=>(p[1]-g.x)*g.nx+(p[2]-g.y)*g.ny;
 const u=side(a),v=side(b);
 if(!(u<0&&v>=0))return null;
 const f=u/(u-v);
 if(Math.hypot(a[1]+f*(b[1]-a[1])-g.x,a[2]+f*(b[2]-a[2])-g.y)>65)return null;
 // Shared traces round world positions to decimetres. Retain gate timestamps.
 if(rounded&&Math.min(-u,v)<=.07)return -u<v?a[0]:b[0];
 return a[0]+f*(b[0]-a[0]);
}
function sectorTimes(points,duration,rounded=false){
 const ends=[];
 for(let i=1;i<points.length&&ends.length<2;i++){
  const t=sectorCrossing(ends.length,points[i-1],points[i],rounded);
  if(t!==null)ends.push(Math.round(t*1000));
 }
 if(ends.length!==2)return null;
 const [a,b]=ends,ms=Math.round(duration*1000);
 return a>0&&b>a&&ms>b?[a,b-a,ms-b]:null;
}
function traceSectors(points){
 return sectorTimes(points.map(([ms,x,y])=>[ms/1000,x/10,y/10]),points.at(-1)?.[0]/1000,true);
}
// Interpolate the two boundary samples before sharing. Keep the existing six fields.
function anchorTrace(run,points){
 const splits=sectorTimes(run.points,run.duration);
 if(!splits||points.length>2398)return points;
 for(const ms of [splits[0],splits[0]+splits[1]]){
  const i=run.points.findIndex(p=>p[0]*1000>=ms),j=points.findIndex(p=>p[0]>=ms);
  if(i<1||j<1)continue;
  const a=run.points[i-1],b=run.points[i],f=(ms/1000-a[0])/(b[0]-a[0]);
  const value=k=>a[k]+f*(b[k]-a[k]);
  const sample=[ms,Math.round(value(1)*10),Math.round(value(2)*10),Math.round(value(4)*3.6),...points[j-1].slice(4)];
  if(points[j][0]!==ms)points.splice(j,0,sample);
 }
 return points;
}
const api={anchorTrace,sectorGates,sectorCrossing,sectorTimes,traceSectors,center,grid,nearStart,panel,progress,finish,measureGate,measuredFinish,measured,finishMethod,complete,stats,referencePath,deltaMatcher};if(typeof module!=='undefined')module.exports=api;else root.DDHighway=api;
})(globalThis);
