/* Display only. Runs, comparisons and braking thresholds keep their original units.
   One active choice per document, sourced from ddSpeedHudV2.units. */
(function(root){
'use strict';
const KM_PER_MILE=1.609344;
let mph=false;
function select(code){
 const next=code==='mph',changed=next!==mph;
 mph=next;
 return changed;
}
function value(kmh){
 return Number.isFinite(kmh)?(mph?kmh/KM_PER_MILE:kmh):null;
}
function number(kmh,places=0){
 const n=value(kmh);
 if(n===null)return '—';
 return (n.toFixed(places)).replace(/^-0(?=\.?0*$)/,'0');
}
function format(kmh,places=0){
 return Number.isFinite(kmh)?number(kmh,places)+' '+api.label:'—';
}
// Show a decimal on converted limits rather than moving the timing gate.
function limit(kmh){return format(kmh,mph?1:0);}
function range(a,b){
 return number(a,mph&&a?1:0)+'–'+limit(b);
}
// Older bundled demo notes only have a preformatted metric description.
function legacy(text){
 if(!mph||!text)return text;
 return text.replace(/(\d+(?:\.\d+)?) km\/h\b/g,(_,n)=>format(Number(n),n.split('.')[1]?.length||0));
}
const api={select,value,number,format,range,limit,legacy,
 get mph(){return mph;},get label(){return mph?'mph':'km/h';},
 kmh:v=>mph?v*KM_PER_MILE:v};
if(typeof module!=='undefined')module.exports=api;else root.DDUnits=api;
})(globalThis);
