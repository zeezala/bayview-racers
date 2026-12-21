/* Verify that a candidate benchmark contains the telemetry needed by the current analyses.
   No data is invented, uploaded or altered. */
(function(root){'use strict';
const E=typeof module!=='undefined'?require('./timing-engine.js'):root.DeadfallTiming;
const M=typeof module!=='undefined'?require('./mini-analysis.js'):root.DDMini;
const finite=Number.isFinite;
const F=typeof module!=='undefined'?require('./feed-schema.js'):root.DDFeed;const columns=F.columns;
const core=['receivedMs','x','y','z','speed','rpm','gear','throttle','brake','steer','airborne','resets','impacts'];
function check(r,gates,layout){
 const errors=[],warnings=[],duration=r?.duration,cols=r?.telemetryColumns||[],raw=r?.telemetry||[];
 if(r?.source!=='own')errors.push('Choose your own recorded run');
 if(!r?.driver?.trim())errors.push('Driver name missing');
 if(!r?.carModel||r.carModel==='UNKNOWN')errors.push('Car model missing');if(!finite(r?.powerW)||r.powerW<=0)warnings.push('Engine power unavailable from car-info');
 if(r?.finishMethod!=='Confirmed official time')errors.push('Official result not confirmed');
 let main=0,mini=0,total=layout?.reduce((n,a)=>n+a.length+1,0)||0;
 try{const s=E.sectors(r,gates);main=s.splits.filter(t=>finite(t)&&t>0).length;if(!s.valid||main!==5)errors.push('Invalid or incomplete main sectors / reset');mini=M.measure(r,gates,layout).filter(q=>finite(q.time)).length;if(mini!==total)warnings.push(`${mini}/${total} minisectors timed (route or missed gates); check reference coverage`);}catch{errors.push('Unable to verify track gates');}
 if(cols.length!==columns.length||!columns.every((c,i)=>cols[i]===c))warnings.push('Older or incomplete feed schema; new captures recommended');
 const ti=cols.indexOf('receivedMs');const rows=ti<0?[]:raw.filter(v=>finite(v[ti])&&v[ti]>=0&&v[ti]<=duration*1000);
 const coverage=Object.fromEntries(columns.map(c=>{const i=cols.indexOf(c);return [c,rows.length&&i>=0?rows.filter(v=>finite(v[i])||typeof v[i]==='string').length/rows.length:0];}));
 for(const c of core)if(coverage[c]<.99)errors.push(`Missing ${c} telemetry (${Math.round(coverage[c]*100)}% present)`);
 const extra=columns.filter(c=>!core.includes(c)&&coverage[c]<.99);if(extra.length)warnings.push('Optional channels incomplete: '+extra.join(', '));
 let maxGapMs=0,orderOK=true;for(let i=1;i<rows.length;i++){const gap=rows[i][ti]-rows[i-1][ti];if(gap<0)orderOK=false;maxGapMs=Math.max(maxGapMs,gap);}
 const startMs=rows.length?rows[0][ti]:null,endMs=rows.length?rows.at(-1)[ti]:null,rateHz=rows.length>1&&endMs>startMs?(rows.length-1)*1000/(endMs-startMs):0;
 if(rows.length<2||!orderOK)errors.push('Missing or unordered telemetry samples');
 if(startMs===null||startMs>100||duration*1000-endMs>250)errors.push('Telemetry does not cover GO to finish');
 if(maxGapMs>250)warnings.push(`Largest sample gap: ${Math.round(maxGapMs)} ms`);
 if(rateHz<20)warnings.push(`Low telemetry rate: ${rateHz.toFixed(1)} Hz`);
 if(!finite(duration)||duration<=0)errors.push('Invalid lap time');
 return {ready:errors.length===0&&warnings.length===0,errors,warnings,mainSectors:main,miniSectors:mini,totalMiniSectors:total,positionSamples:r?.points?.length||0,telemetrySamples:rows.length,rateHz:Math.round(rateHz*10)/10,maxGapMs:Math.round(maxGapMs),coverage};
}
const api={check,columns};if(typeof module!=='undefined')module.exports=api;else root.DDBenchmark=api;
})(globalThis);
