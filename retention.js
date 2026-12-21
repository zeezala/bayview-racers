/* Local storage policy. Limits refer to UTF-8 serialized run records, not disk allocation.
   Never prune on import, restore or settings changes; only after a successful new live save. */
(function(root){'use strict';
const MB=1048576,DAY=86400000;
function policy(x){return {auto:x?.auto===true,maxMB:Number.isFinite(x?.maxMB)?Math.max(32,Math.min(100000,Math.round(x.maxMB))):512};}
const valid=r=>!r.failed&&!r.resetCount&&r.splits?.length===5&&r.splits.every(t=>Number.isFinite(t)&&t>0)&&Number.isFinite(r.duration);
function plan(rows,opts={}){
 const p=policy(opts.policy),now=opts.now??Date.now(),protectedIds=new Set([...(opts.selected||[]),opts.newId].filter(Boolean)),groups=new Map();
 const time=r=>Date.parse(r.date||'');
 for(const r of rows){if(r.direction==='highway'||r.direction==='downhill'&&r.routeClass==='unknown')protectedIds.add(r.id);const d=time(r);if(r.estimated||r.source!=='own'||!Number.isFinite(d)||now-d<DAY||r.carModel==='UNKNOWN')protectedIds.add(r.id);if(r.source==='own'&&valid(r)){const k=r.carModel+'|'+r.direction;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}}
 for(const g of groups.values()){const road=g.filter(r=>r.routeClass==='road').sort((a,b)=>a.duration-b.duration);if(road.length){const b=road[0].duration,eligible=road.filter(r=>r.duration<=b+10),s=Array.from({length:5},(_,i)=>Math.min(...eligible.map(r=>r.splits[i])));for(const r of eligible)if(r.duration===b||r.splits.some((t,i)=>t<=s[i]+.000001))protectedIds.add(r.id);}
  const best=Math.min(...g.map(r=>r.duration));const eligible=g.filter(r=>r.duration<=best+10);const fastest=Array.from({length:5},(_,i)=>Math.min(...eligible.map(r=>r.splits[i])));
  for(const r of eligible)if(r.duration<=best+.000001||r.splits.some((t,i)=>t<=fastest[i]+.000001))protectedIds.add(r.id);
 }
 // A deferred sharing choice must survive cleanup, even when an older,
 // ineligible time or a different Downhill route wins the Garage comparison.
 const demoBest=new Map();
 for(const r of rows){
  if(!r.demoCourse||r.source!=='own'||!valid(r))continue;
  const key=r.carModel+'|'+r.demoCourse, previous=demoBest.get(key);
  const ms=Math.round(r.duration*1000);
  if(!previous||ms<previous.ms||ms===previous.ms&&r.date<previous.date)
    demoBest.set(key,{id:r.id,ms,date:r.date});
 }
 for(const best of demoBest.values())protectedIds.add(best.id);
 // Keep the comparison used by the newly saved run, even if it just lost PB status.
 for(const r of rows.filter(r=>protectedIds.has(r.id)))for(const id of r.analysisComparison?.sources||[])if(id)protectedIds.add(id);
 const byGroup=new Map([...groups].map(([k,g])=>[k,Math.min(...g.map(r=>r.duration))]));
 // Rank by time lost relative to the matching car/direction PB, not raw lap time
 // (uphill is naturally longer). When equally slow, oldest goes first.
 const deficit=r=>{const b=byGroup.get(r.carModel+'|'+r.direction);return Number.isFinite(b)?r.duration-b:r.duration;};
 const candidates=rows.filter(r=>!protectedIds.has(r.id)).sort((a,b)=>deficit(b)-deficit(a)||time(a)-time(b)||a.id.localeCompare(b.id));
 const bytes=r=>Number.isFinite(r.bytes)?r.bytes:0,used=rows.reduce((s,r)=>s+bytes(r),0),limit=p.maxMB*MB,remove=[];let remaining=used;
 if(p.auto)for(const r of candidates){if(remaining<=limit)break;remove.push(r.id);remaining-=bytes(r);}
 return {used,limit,remaining,remove,eligible:candidates.length,protected:rows.length-candidates.length,ownBytes:rows.filter(r=>r.source==='own').reduce((s,r)=>s+bytes(r),0),importedBytes:rows.filter(r=>r.source!=='own').reduce((s,r)=>s+bytes(r),0),count:rows.length,over:remaining>limit};
}
const api={policy,plan,MB,DAY};if(typeof module!=='undefined')module.exports=api;else root.DDRetention=api;
})(globalThis);
