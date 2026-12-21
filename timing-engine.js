/* Shared pure timing engine. Points: [elapsed, x, y, z, speed, airborne, resets]. */
(function(root){'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function cross(a,b,g){const [x,y,z]=g.center,[nx,ny]=g.normal;const d=p=>(p[1]-x)*nx+(p[2]-y)*ny;const u=d(a),v=d(b);if(!(u<0&&v>=0&&v>u))return null;const f=-u/(v-u),px=a[1]+f*(b[1]-a[1]),py=a[2]+f*(b[2]-a[2]),pz=a[3]+f*(b[3]-a[3]);if(Math.abs((px-x)*(-ny)+(py-y)*nx)>g.width/2||Math.abs(pz-z)>30)return null;return a[0]+f*(b[0]-a[0]);}
function sectors(run,gates){let next=1,times=[0];for(let i=1;i<run.points.length&&next<5;i++){const a=run.points[i-1],b=run.points[i];if(b[6]!==a[6])continue;const t=cross(a,b,gates[next]);if(t!==null){times.push(t);next++;}}return {times,complete:next===5,splits:next===5?[...times.slice(1).map((t,i)=>t-times[i]),run.duration-times[4]]:[],valid:next===5&&!run.failed&&run.resetCount===0};}
function sliceAt(points,t){let l=0,r=points.length-1;while(l<r){const m=(l+r)>>1;if(points[m][0]<t)l=m+1;else r=m;}return l;}
function reference(run,gates){const info=sectors(run,gates);if(!info.valid)throw Error('Invalid reference');const boundaries=[...info.times,run.duration].map(t=>sliceAt(run.points,t));return {run,info,boundaries};}
function matcher(ref,gates,interval=0){let sector=0,last=null,lastT=null,lastPoint=null,lastEval=null,lostSince=null,crossings=[],origin=null,launchDistance=0;const a=ref.run.points;return {step(p,force=false){const priorSector=sector;if(!origin)origin=p.slice(1,4);const reset=lastPoint&&p[6]!==lastPoint[6];if(reset){last=null;lastT=null;lostSince=p[0];}if(lastPoint&&!reset&&sector<4){const t=cross(lastPoint,p,gates[sector+1]);if(t!==null){sector++;crossings.push(t);last=null;lostSince=null;}}
 // Always check gates and resets at the original rate. Only defer spatial lookup.
 lastPoint=p;
 if(interval>0&&!force&&!reset&&priorSector===sector&&lastEval!==null&&p[0]>=lastEval&&p[0]-lastEval<interval-1e-8)return null;
 const dt=lastEval===null?0:Math.max(0,p[0]-lastEval);lastEval=p[0];
 if(reset)return {delta:null,sector,reason:'Reset detected · reacquiring',crossings:[...crossings]};
 // During launch, location is stationary: compare time only after movement establishes progress.
 // Match launch relative to each grid slot, then converge to absolute road coordinates.
 const displacement=Math.hypot(p[1]-origin[0],p[2]-origin[1]);launchDistance=Math.max(launchDistance,displacement);
 if(sector===0&&launchDistance<1.5)return {delta:p[0]===0?0:null,sector,reason:'Launch — waiting for movement',crossings:[...crossings]};
 const blend=sector===0?clamp(1-launchDistance/120,0,1):0;
 const px=p[1]+(a[0][1]-origin[0])*blend,py=p[2]+(a[0][2]-origin[1])*blend,pz=p[3]+(a[0][3]-origin[2])*blend;
 const left=ref.boundaries[sector],right=ref.boundaries[sector+1];let lo=Math.max(0,left-5),hi=Math.min(a.length-2,right+4);
 if(last!==null){lo=Math.max(lo,last-12);hi=Math.min(hi,last+Math.ceil((Math.max(.05,dt)+(lostSince===null?0:p[0]-lostSince))*80)+20);}
 let best=null;for(let i=lo;i<=hi;i++){const u=a[i],v=a[i+1],dx=v[1]-u[1],dy=v[2]-u[2],dz=v[3]-u[3],den=dx*dx+dy*dy+dz*dz;if(den<.002)continue;const f=clamp(((px-u[1])*dx+(py-u[2])*dy+(pz-u[3])*dz)/den,0,1);const ex=px-u[1]-f*dx,ey=py-u[2]-f*dy,ez=pz-u[3]-f*dz;const d=ex*ex+ey*ey+ez*ez;const t=u[0]+f*(v[0]-u[0]);const continuity=lastT===null||lostSince!==null?0:Math.min(16,Math.abs(t-lastT-dt)*2);const score=d+continuity;if(!best||score<best.score)best={i,t,d,score};}
 // If the two trajectories take different lines through a hairpin/jump, do not invent a delta.
 if(!best||best.d>18*18){if(lostSince===null)lostSince=p[0];return {delta:null,sector,reason:p[5]?'Airborne — different line':'Off reference line',crossings:[...crossings]};}
 if(lastT!==null&&lostSince===null&&Math.abs(best.t-lastT)>Math.max(.75,dt*4+.3)){lostSince=p[0];return {delta:null,sector,reason:'Reference discontinuity',crossings:[...crossings]};}
 last=best.i;lastT=best.t;lostSince=null;return {delta:p[0]-best.t,sector,reason:'Matched',referenceTime:best.t,crossings:[...crossings]};}};}
function replay(run,ref,gates){const m=matcher(ref,gates);return run.points.map(p=>m.step(p));}
function formatTime(t){if(!Number.isFinite(t))return "—";const n=Math.round(Math.abs(t)*100);return (t<0?"−":"")+String(Math.floor(n/6000)).padStart(2,"0")+":"+String(Math.floor(n/100)%60).padStart(2,"0")+":"+String(n%100).padStart(2,"0");}
function comparison(runs,gates,mode='best',selected=null){const valid=runs.map(run=>({run,info:sectors(run,gates)})).filter(x=>x.info.valid&&x.info.splits.every(t=>t>0)).sort((a,b)=>a.run.duration-b.run.duration);if(!valid.length&&!selected)return {mode,pb:null,optimal:null,bestSplits:Array(5).fill(null),sources:[],splits:Array(5).fill(null),duration:null,stepper(){let prev=null,sector=0,crossings=[];return {step(p){if(prev&&p[6]===prev[6]&&sector<4){const t=cross(prev,p,gates[sector+1]);if(t!==null){crossings.push(t);sector++;}}prev=p;return {delta:null,sector,crossings:[...crossings],reason:'No reference'};}};}};if(!valid.length&&selected){const c=comparison([selected],gates,'best');return {...c,mode:'selected',pb:null,optimal:null,bestSplits:Array(5).fill(null)};}const pb=valid[0],eligible=valid.filter(x=>x.run.duration<=pb.run.duration+10),best=Array.from({length:5},(_,i)=>eligible.reduce((a,b)=>b.info.splits[i]<a.info.splits[i]?b:a));const sources=mode==='selected'&&selected?Array(5).fill({run:selected,info:sectors(selected,gates)}):mode==='optimal'?best:Array(5).fill(pb);const splits=sources.map((x,i)=>x.info.splits[i]),offsets=[0];for(const t of splits)offsets.push(offsets.at(-1)+t);const refs=new Map();
for(const x of sources)if(!refs.has(x.run.id))refs.set(x.run.id,reference(x.run,gates));
return {mode,pb:pb.run.duration,optimal:best.reduce((n,x,i)=>n+x.info.splits[i],0),bestSplits:best.map((x,i)=>x.info.splits[i]),sources:sources.map(x=>x.run.id),splits,offsets,duration:offsets[5],stepper(interval=0){
  const engines=Array.from(refs,([id,r])=>({id,engine:matcher(r,gates,interval)}));
  let previous=null;
  return {step(p){
    // All engines see identical gate positions. Keep each trajectory's progress
    // for Optimal, without allocating a Map on every telemetry sample.
    let chosen;
    for(const {id,engine} of engines){
      // Keep fresh samples around the sustained +45s abort threshold.
      const result=engine.step(p,previous?.delta>=44);
      if(result&&sources[result.sector].run.id===id)chosen=result;
    }
    if(!chosen)return previous;
    const i=chosen.sector,offset=offsets[i]-sources[i].info.times[i];
    previous={...chosen,delta:chosen.delta===null?null:chosen.delta-offset,
      referenceTime:chosen.referenceTime===undefined?undefined:chosen.referenceTime+offset};
    return previous;
  }};
}};}
function formatDelta(t){if(!Number.isFinite(t))return '—';const n=Math.round(Math.abs(t)*100);return (n===0?'':t<0?'−':'+')+(n/100).toFixed(2);}
function detectDirection(pos,tracks,maxDistance=45){if(!Array.isArray(pos)||pos.length<3||!pos.slice(0,3).every(Number.isFinite))return null;const candidates=Object.entries(tracks).map(([dir,t])=>({dir,d:Math.hypot(...t.gates[0].center.map((v,i)=>pos[i]-v))})).filter(x=>x.d<=maxDistance).sort((a,b)=>a.d-b.d);return candidates.length===1?candidates[0].dir:null;}
function comparisonWithDefault(own,gates,mode,selected,fallback){const c=comparison(own,gates,mode,selected);if(Number.isFinite(c.duration)||!fallback)return c;const f=comparison([],gates,'selected',fallback);return {...f,defaultReference:true};}
const api={detectDirection,cross,sectors,reference,matcher,replay,formatTime,formatDelta,comparison,comparisonWithDefault};if(typeof module!=='undefined')module.exports=api;else root.DeadfallTiming=api;
})(globalThis);
