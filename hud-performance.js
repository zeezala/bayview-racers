/* Display budgets only. Timing, recording and reference matching never read these. */
(function(root){
'use strict';
const presets={
 Eco:    {mapMode:'Eco',deltaMode:'Eco',   drivingMode:'Eco',   lineRate:30,lineResolution:70, lineAhead:80},
 Medium: {mapMode:'Medium',deltaMode:'Medium',drivingMode:'Normal',lineRate:45,lineResolution:85, lineAhead:120},
 High:   {mapMode:'High',deltaMode:'High',  drivingMode:'Normal',lineRate:60,lineResolution:100,lineAhead:160}
};
const deltaMs={Eco:100,Medium:50,High:20};
const drivingMs={Eco:[66,100],Normal:[33,50]};
function settings(raw,legacy){
 const deltaMode=typeof raw?.deltaMode==='string'&&Object.hasOwn(deltaMs,raw.deltaMode)?raw.deltaMode:legacy===false?'High':'Eco';
 return {mapMode:Object.hasOwn(presets,raw?.mapMode)?raw.mapMode:'Eco',deltaMode,drivingMode:raw?.drivingMode==='Normal'?'Normal':'Eco'};
}
function selection(v,onlyLine=false){
 return Object.keys(presets).find(name=>Object.entries(presets[name]).every(([k,x])=>
  onlyLine&&!k.startsWith('line')||v[k]===x))||'Custom';
}
function apply(v,name,onlyLine=false){
 if(!Object.hasOwn(presets,name))return;
 for(const [k,x] of Object.entries(presets[name]))if(!onlyLine||k.startsWith('line'))v[k]=x;
}
const api={mapHz:{Eco:15,Medium:30,High:60},presets,deltaMs,drivingMs,settings,selection,apply};
if(typeof module!=='undefined')module.exports=api;else root.DDPerformance=api;
})(globalThis);
