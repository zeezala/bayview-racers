/* Global interface positions; deliberately independent of car HUD presets. */
(()=>{'use strict';const life=DDLifecycle, defaults={announcementPos:null,announcementOpacity:100,announcementLocked:false,announcementSeconds:5,hideAnnouncement:false,safeZone:true,snapToGrid:false,raceLocked:false,analysisLocked:false,raceOpacity:100,analysisOpacity:100,hideAnalysis:false,readyPos:null,analysisPos:null,settingsKey:'K',referenceKey:'B'};let prefs={...defaults};const listeners=new Set();const clamp=(v,a,b)=>Math.max(a,Math.min(Math.max(a,b),v));function key(v,fallback){return typeof v==='string'&&v.length&&v.length<25&&!/^F(?:8|9|10|11|12)$/i.test(v)?v:fallback;}function sanitize(v){const out={...defaults};for(const k of ['safeZone','snapToGrid','raceLocked','analysisLocked','hideAnalysis','announcementLocked','hideAnnouncement'])if(typeof v?.[k]==='boolean')out[k]=v[k];for(const k of ['raceOpacity','analysisOpacity','announcementOpacity'])if(Number.isFinite(v?.[k]))out[k]=clamp(v[k],10,100);if(Number.isFinite(v?.announcementSeconds))out.announcementSeconds=clamp(v.announcementSeconds,2,12);for(const k of ['readyPos','analysisPos','announcementPos'])if(Array.isArray(v?.[k])&&v[k].length===2&&v[k].every(Number.isFinite))out[k]=v[k].map(n=>clamp(n,0,1));for(const k of ['settingsKey','referenceKey'])out[k]=key(v?.[k],defaults[k]);return out;}function update(v){prefs=sanitize({...prefs,...v});for(const f of listeners)f();return life.set({ddPopupPrefs:prefs});}function subscribe(f){listeners.add(f);life.cleanup(()=>listeners.delete(f));}
life.cleanup(DDHudGrid.cancel);
function bounds(w,h){return DDHudGrid.bounds(w,h,prefs.safeZone)}
function dragWindow(e,box,move,end){
 DDHudGrid.drag(e,{box,live:true,snap:prefs.snapToGrid,safe:prefs.safeZone,move,end});
}
// Attach the leaderboard to the same race popup, including its opacity and drag.
// Position it relative to the original box so folding never moves Ready itself.
const raceSlots=new Map();
function racePanel(host,handle){
 const frame=handle.closest('section');
 if(!frame)return;
 const key=host.id==='deadfall-highway-status'?'highway':'canyon';
 const style=document.createElement('style');
 style.textContent=`
  section:has(>#bvr-records){box-sizing:border-box;width:min(clamp(326px,23vw,440px),100vw - 12px);min-width:0}
  section:has(>#bvr-records[data-up]){border-radius:0 0 12px 12px;border-top-color:#ffffff36}
  section:has(>#bvr-records:not([data-up])){border-radius:12px 12px 0 0}
  section:has(>#bvr-records) #label{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
 `;
 frame.getRootNode().append(style);
 let panel=null,lastTop,lastHeight,lastWindow;
 function place(top,height){
  if(!panel||(top===lastTop&&height===lastHeight&&innerHeight===lastWindow))return;
  lastTop=top;lastHeight=height;lastWindow=innerHeight;
  const below=innerHeight-top-height,up=top>below;
  const room=Math.max(0,Math.floor(up?top:below)-1);
  if(panel.hasAttribute('data-up')!==up)panel.toggleAttribute('data-up',up);
  if(panel.style.maxHeight!==room+'px')panel.style.maxHeight=room+'px';
 }
 raceSlots.set(key,child=>{
  panel?.remove();
  panel=child;lastTop=null;
  if(!child)return;
  frame.append(child);
  const rect=host.getBoundingClientRect();
  place(rect.top,rect.height);
 });
 return place;
}
function attachRecords(direction,panel){
 const mount=raceSlots.get(direction==='highway'?'highway':'canyon');
 if(!mount)return false;
 mount(panel);return true;
}
function bind(host,handle,kind){
const placePanel=kind==='race'?racePanel(host,handle):null;
const key=kind==='race'?'readyPos':kind+'Pos',lock=kind+'Locked',opacity=kind+'Opacity';let drag=null,moved=false;/* Never inherit a remote game font when measuring the popup. */host.style.fontFamily='system-ui, sans-serif';handle.style.fontFamily='system-ui, sans-serif';function place(){host.style.opacity=String(prefs[opacity]/100);handle.style.cursor=prefs[lock]?'default':'move';if(drag||!host.getClientRects().length)return;const w=host.offsetWidth,h=host.offsetHeight,[l,r,b]=bounds(w,h),p=prefs[key];host.style.transform='none';host.style.right='auto';host.style.left=clamp(p?p[0]*Math.max(1,innerWidth-w):(innerWidth-w)/2,l,r)+'px';const top=clamp(p?p[1]*Math.max(1,innerHeight-h):Math.max(62,innerHeight*(kind==='announcement'?.13:.065)),0,b);host.style.top=top+'px';placePanel?.(top,h);}handle.style.touchAction='none';
life.on(handle,'pointerdown',e=>{
 if(prefs[lock]||e.button!==0||!e.isPrimary||e.target.closest('button,input,select,a')&&handle!==host)return;
 drag=true;moved=false;
 // Use the full footprint even if the player grabs a record as it slides in.
 if(kind==='announcement'){
   for(const a of host.getAnimations())if(a.animationName==='bvr-record-in')a.finish();
 }
 const height=host.offsetHeight;
 dragWindow(e,host,(x,y)=>{
   host.style.transform='none';host.style.right='auto';
   host.style.left=x+'px';host.style.top=y+'px';
   placePanel?.(y,height);
 },changed=>{
   drag=null;moved=changed;
   if(changed&&life.active){
     const r=host.getBoundingClientRect();
     update({[key]:[r.left/Math.max(1,innerWidth-r.width),r.top/Math.max(1,innerHeight-r.height)]}).catch(life.report);
   }
   place();
 });
});
life.on(handle,'click',e=>{if(moved){e.preventDefault();e.stopImmediatePropagation();moved=false;}},true);subscribe(place);life.on(window,'resize',place);life.on(document,'fullscreenchange',place);life.observer(place).observe(host);place();return place;}life.get(['ddPopupPrefs','ddRunAnalysisKey']).then(s=>{prefs=sanitize(s.ddPopupPrefs);const patch={};if(s.ddPopupPrefs&&JSON.stringify(prefs)!==JSON.stringify(s.ddPopupPrefs))patch.ddPopupPrefs=prefs;if(s.ddRunAnalysisKey&&key(s.ddRunAnalysisKey,'F')!==s.ddRunAnalysisKey)patch.ddRunAnalysisKey='F';if(Object.keys(patch).length)life.set(patch).catch(life.report);for(const f of listeners)f();});life.storageOn((c,a)=>{if(a==='local'&&c.ddPopupPrefs){prefs=sanitize(c.ddPopupPrefs.newValue);for(const f of listeners)f();}});globalThis.DDPopup={get prefs(){return prefs},update,subscribe,bounds,dragWindow,bind,key,attachRecords};})();
