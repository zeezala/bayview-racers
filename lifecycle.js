/* Content-script lifecycle. Never patches browser globals or game APIs. */
(()=>{'use strict';
if(globalThis.DDLifecycle)return;
const timers=new Set(),timeouts=new Set(),rafs=new Set(),cleanups=[],stops=[];
let active=true,reason=null;
const invalid=e=>/extension context invalidated|extension context is invalid|extension context has been invalidated/i.test(String(e?.message||e||''));
function stop(why='Extension context invalidated'){
 if(!active)return;active=false;reason=why;
 for(const id of timers)clearInterval(id);for(const id of timeouts)clearTimeout(id);for(const id of rafs)cancelAnimationFrame(id);
 timers.clear();timeouts.clear();rafs.clear();
 for(const f of cleanups.splice(0).reverse())try{f()}catch{}
 for(const f of stops.splice(0))try{f(why)}catch(e){console.error('[Bayview Racers] recovery cleanup failed',e)}
}
function check(){if(!active)return false;try{if(!chrome.runtime.id)throw Error('Extension context invalidated');chrome.runtime.getURL('');return true}catch(e){stop('Extension context invalidated');return false}}
function report(e){if(invalid(e)){stop();return}if(active)console.error('[Bayview Racers]',e)}
function guard(fn){return function(...args){if(!active)return;try{const p=fn.apply(this,args);if(p&&typeof p.then==='function')p.catch(report);return p}catch(e){report(e)}}}
function on(target,type,fn,opts){if(!active)return;const cb=guard(fn);target.addEventListener(type,cb,opts);cleanups.push(()=>target.removeEventListener(type,cb,opts));}
function storageOn(fn){if(!check())return;try{const event=chrome.storage.onChanged,cb=guard(fn);event.addListener(cb);cleanups.push(()=>event.removeListener(cb))}catch(e){report(e)}}
async function call(fn){if(!check())throw Error('Extension context invalidated');try{const v=await fn();if(!check())throw Error('Extension context invalidated');return v}catch(e){if(invalid(e))stop();else check();throw e}}
function getURL(path){if(!check())throw Error('Extension context invalidated');try{return chrome.runtime.getURL(path)}catch(e){report(e);throw e}}
function interval(fn,ms){if(!active)return;const id=setInterval(guard(fn),ms);timers.add(id);return id}
function cancelInterval(id){clearInterval(id);timers.delete(id)}
function cancelRaf(id){cancelAnimationFrame(id);rafs.delete(id)}
function timeout(fn,ms){if(!active)return;const id=setTimeout(()=>{timeouts.delete(id);guard(fn)()},ms);timeouts.add(id);return id}
function cancelTimeout(id){clearTimeout(id);timeouts.delete(id)}
function raf(fn){if(!active)return;const id=requestAnimationFrame(t=>{rafs.delete(id);guard(fn)(t)});rafs.add(id);return id}
function observer(fn){const o=new ResizeObserver(guard(fn));if(active)cleanups.push(()=>o.disconnect());return o}
function cleanup(fn){if(active)cleanups.push(fn);else fn()}
function onStop(fn){if(active)stops.push(fn);else fn(reason)}
function own(node){cleanup(()=>node.remove());return node}
// One boxless root keeps fixed HUD coordinates and never intercepts game input.
const defaultOverlay='ext-overlay';
let overlayName=defaultOverlay,overlayRoot=null,overlayId=null;
function createOverlayRoot(){
 const root=document.createElement('div');
 root.style.cssText='display:contents;pointer-events:none';
 return root;
}
function attachOverlay(root){
 const fullscreen=document.fullscreenElement;
 const find=id=>{
  const node=document.getElementById(id);
  if(!(node instanceof HTMLDivElement)||node.id==='stage'||root.contains(node)||fullscreen&&!fullscreen.contains(node))return null;
  return node;
 };
 const overlay=find(overlayName)||(overlayName!==defaultOverlay&&find(defaultOverlay));
 const target=overlay||(fullscreen&&!root.contains(fullscreen)?fullscreen:null)||document.body||document.documentElement;
 if(target&&root.parentNode!==target){
  // Keep the settings iframe alive across fullscreen and late feed initialization.
  if(root.isConnected&&target.isConnected&&target.moveBefore)target.moveBefore(root,null);
  else target.append(root);
  // A reattached subtree may have lost its open popovers.
  if(root===overlayRoot)root.dispatchEvent(new Event('bvr-overlay-attached'));
 }
 return overlay?.id||null;
}
function refreshOverlay(){if(overlayRoot)overlayId=attachOverlay(overlayRoot)}
function mountOverlay(node){
 if(!active)return node;
 if(!overlayRoot){
  overlayRoot=own(createOverlayRoot());
  cleanup(()=>{overlayRoot=null;overlayId=null});
 }
 refreshOverlay();
 // Existing passive hosts specify none. Preserve interactive launchers and editor.
 if(!node.style.pointerEvents)node.style.pointerEvents='auto';
 if(node.parentNode!==overlayRoot)overlayRoot.append(node);
 return node;
}
on(window,'message',e=>{
 if(e.source!==window||e.origin!==location.origin||e.data?.nfsu2!=='feed-ready')return;
 const name=e.data.overlay;
 if(typeof name==='string'&&/^#?[\w-]{1,128}$/.test(name))overlayName=name.replace(/^#/,'');
 refreshOverlay();
});
on(document,'fullscreenchange',refreshOverlay);
// Deliberate user action; no Chrome API required after invalidation.
function notice(data){
 const host=document.createElement('div');host.id='deadfall-reload-notice';const root=host.attachShadow({mode:'closed'});
 host.style.cssText='position:fixed;top:12px;left:12px;z-index:2147483647;pointer-events:auto';
 const panel=document.createElement('div');panel.style.cssText='background:#18212d;color:#eef3fa;border:1px solid #6c849d;border-radius:8px;padding:12px;max-width:340px;font:13px/1.5 system-ui;box-shadow:0 4px 20px #0008';root.append(panel);
 const title=document.createElement('strong');title.textContent='Bayview Racers · Reload required';panel.append(title);
 const msg=document.createElement('div');msg.textContent=data?'Extension updated or disconnected. Recording stopped. Download recovery data before refreshing the game.':'Extension updated or disconnected. Refresh the game to restore the HUD.';panel.append(msg);
 let protectedData=!!data;
 const warn=e=>{if(protectedData){e.preventDefault();e.returnValue=''}};
 if(data){
  window.addEventListener('beforeunload',warn);
  function download(payload,name){try{const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='bayview-racers-'+name+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);msg.textContent='Download requested. Verify the file before refreshing.';}catch(e){msg.textContent='Recovery download failed: '+e.message}}
  function button(label,fn){const b=document.createElement('button');b.textContent=label;b.style.cssText='margin:8px 6px 0 0;padding:6px;cursor:pointer';b.onclick=fn;panel.append(b);return b}
  button('Download recovery JSON',()=>download(data,'recovery'));
  if(data.completed?.length)button('Export completed laps',()=>download({format:'deadfall-run',version:1,track:'Deadfall Junction',exportedAt:new Date().toISOString(),runs:data.completed},'recovered-runs'));
  const done=button('I verified the file',()=>{protectedData=false;window.removeEventListener('beforeunload',warn);msg.textContent='Refresh the game to restart Bayview Racers.';done.disabled=true});
 }
 const recovery=createOverlayRoot();recovery.append(host);
 const mount=()=>attachOverlay(recovery);mount();document.addEventListener('fullscreenchange',mount);
}
globalThis.DDLifecycle={get active(){return active},get overlayId(){return overlayId},get overlayElement(){return overlayId?overlayRoot.parentElement:null},mountOverlay,check,stop,report,guard,on,storageOn,getURL,get:k=>call(()=>chrome.storage.local.get(k)),set:v=>call(()=>chrome.storage.local.set(v)),send:v=>call(()=>chrome.runtime.sendMessage(v)),interval,cancelInterval,timeout,cancelTimeout,raf,cancelRaf,observer,cleanup,onStop,own,notice};
// One low-frequency probe; no Chrome IPC on each telemetry frame.
interval(()=>{if(check())refreshOverlay()},1000);
})();
