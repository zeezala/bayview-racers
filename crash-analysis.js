/* Shared crash classification for live post-run and garage analysis. Raw telemetry stays unchanged. */
(function(root){'use strict';
const finite=Number.isFinite;
function pointAt(p,t){let l=0,h=p.length-1;while(l<h){const m=(l+h)>>1;if(p[m][0]<t)l=m+1;else h=m;}const b=p[l],a=p[Math.max(0,l-1)],f=b[0]>a[0]?Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]))):0;return a.map((v,i)=>v+(b[i]-v)*f);} 
function detect(r){
  const c=r.telemetryColumns||[],idx=k=>c.indexOf(k),ti=idx('receivedMs'),si=idx('speed'),ii=idx('impacts'),xi=idx('x'),yi=idx('y'),ri=idx('resets'),wi=idx('impactWith'),di=idx('impactDv'),pi=idx('impactSpeed');
  if(ti<0||si<0||ii<0)return null;
  const samples=(r.telemetry||[]).filter(v=>finite(v[ti])&&v[ti]>=0&&v[ti]<=r.duration*1000);
  const hasImpact=samples.some(v=>finite(v[ii]));
  if(!hasImpact||!samples.some(v=>finite(v[si])))return null;
  const impacts=[];let last=null;
  for(let index=0;index<samples.length;index++){
    const v=samples[index],t=v[ti]/1000,p=pointAt(r.points,t),x=finite(v[xi])?v[xi]:p[1],y=finite(v[yi])?v[yi]:p[2];
    if(last&&v[ti]-last[ti]>250)last=null;
    if(hasImpact&&last&&finite(last[ii])&&finite(v[ii])&&v[ii]>last[ii]){
      // A contact counter alone also fires for harmless bumper/road touches.
      // Require a measured, abrupt speed loss across the contact (>=10 km/h in <=200 ms).
      let best=null;
      if(si>=0){
        for(let i=index-1;i>=0&&v[ti]-samples[i][ti]<=110;i--){
          const before=samples[i];if(!finite(before[si]))continue;
          for(let j=index;j<samples.length&&samples[j][ti]-before[ti]<=200;j++){
            const after=samples[j];if(!finite(after[si]))continue;
            if(ri>=0&&finite(before[ri])&&finite(after[ri])&&before[ri]!==after[ri])continue;
            const preSpeed=before[si]*3.6,postSpeed=after[si]*3.6,loss=preSpeed-postSpeed;
            if(loss>=10&&(!best||loss>best.loss))best={preSpeed,postSpeed,loss,spanMs:after[ti]-before[ti]};
          }
        }
      }
      if(best){
        const n=v[ii]-last[ii],prev=impacts.at(-1),hit={t,x,y,count:n,last:t,...best,impactWith:wi>=0&&['wall','car','other'].includes(v[wi])?v[wi]:null,impactDv:di>=0&&finite(v[di])?v[di]:null,impactSpeed:pi>=0&&finite(v[pi])?v[pi]*3.6:null};
        if(prev&&t-prev.last<.65){
          const count=prev.count+n;
          if(best.loss>prev.loss)Object.assign(prev,hit);
          prev.count=count;prev.last=t;
        }else impacts.push(hit);
      }
    }
    last=v;
  }
  return impacts;
}
function describe(v){const U=typeof module!=='undefined'?require('./speed-units.js'):root.DDUnits;return `${v.impactWith?({wall:'Wall · ',car:'Car · ',other:'Other · '}[v.impactWith]||''):''}${U.number(v.preSpeed)} → ${U.format(v.postSpeed)} · −${U.format(v.loss)}`;}
const api={detect,describe};if(typeof module!=='undefined')module.exports=api;else root.DDCrash=api;
})(globalThis);
