// Shared by the Settings iframe and the draggable game overlays.
// Positions passed to move() are screen pixels. Only the caller persists them.
const DDHudGrid=(()=>{
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function bounds(w,h,safe){
   let margin=safe?Math.max(0,(innerWidth-innerHeight*4/3)/2):0;
   if(w>innerWidth-2*margin)margin=0;
   return [margin,Math.max(0,innerWidth-margin-w),Math.max(0,innerHeight-h)];
 }
 function layer(step,margin,live){
   const grid=document.createElement('div');
   grid.id='bvr-hud-grid';
   grid.setAttribute('aria-hidden','true');
   const lines=[],sizes=[];
   for(const [size,color,weight] of [[step,'#d7eaff36',1],[step*4,'#b5daff50',1],['100%','#69ccffdb',2]]){
     const side=typeof size==='number'?size+'px':size;
     for(const angle of [0,90]){
       const a='calc(50% - '+weight/2+'px)',b='calc(50% + '+weight/2+'px)';
       lines.push('linear-gradient('+angle+'deg,transparent '+a+','+color+' '+a+' '+b+',transparent '+b+')');
       sizes.push(side+' '+side);
     }
   }
   grid.style.cssText='all:initial;position:fixed;inset:0;pointer-events:none;z-index:'+(live?2147483630:0)+
     ';background-color:#07121d40;background-position:center;background-size:'+sizes.join(',')+';background-image:'+lines.join(',');
   if(margin>0){
     for(const side of ['left','right']){
       const strip=document.createElement('div');
       strip.style.cssText='position:absolute;inset-block:0;'+side+':0;width:'+margin+
         'px;box-sizing:border-box;background:#dc26384d;border-'+(side==='left'?'right':'left')+':2px solid #ff6a73';
       grid.append(strip);
     }
   }
   if(live)DDLifecycle.mountOverlay(grid);else document.body.prepend(grid);
   return grid;
 }
 function warning(live){
   const node=document.createElement('div');
   node.id='bvr-grid-limit';
   node.setAttribute('role','status');
   node.style.cssText='all:initial;position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;'+
     'pointer-events:none;box-sizing:border-box;width:max-content;max-width:94vw;padding:10px 16px;'+
     'font:600 14px/1.45 system-ui,sans-serif;text-align:center;color:#fff4f4;background:#371921;'+
     'border:1px solid #fc7a84;border-radius:10px;box-shadow:0 6px 24px #0007';
   node.textContent='Turn off Mouse safe zone in Pop-up Windows to move here.';
   if(live)DDLifecycle.mountOverlay(node);
   else{
     const panel=document.querySelector('#setupWizard:not([hidden]),#panel:not([hidden])');
     if(panel){
       const rect=panel.getBoundingClientRect(),space=Math.max(rect.left,innerWidth-rect.right);
       if(space>=310){
         node.style.left=(space===rect.left?space/2:innerWidth-space/2)+'px';
         node.style.maxWidth=(space-28)+'px';
       }
     }
     document.body.append(node);
   }
   return node;
 }
 let cancel=null;
 function drag(e,{box,origin,safe=false,snap=false,live=false,move,end}){
   if(e.button!==0||e.isPrimary===false)return;
   cancel?.();
   const handle=e.currentTarget,id=e.pointerId;
   const r=box?.getBoundingClientRect();
   const [x0,y0]=origin||[r.left+r.width/2,r.top+r.height/2];
   const [left,right,bottom]=r?bounds(r.width,r.height,safe):[0];
   const step=Math.max(16,Math.round(Math.min(innerWidth/48,innerHeight/27)));
   const align=(v,center)=>snap?center+Math.round((v-center)/step)*step:v;
   const events=new AbortController(),options={signal:events.signal};
   let grid,tip,blocked=false;
   function update(ev){
     if(ev.pointerId!==id)return;
     const dx=ev.clientX-e.clientX,dy=ev.clientY-e.clientY;
     if(!grid&&Math.hypot(dx,dy)<4)return;
     grid??=layer(step,left,live);
     const x=x0+dx,y=y0+dy;
     let X=align(x,innerWidth/2),Y=align(y,innerHeight/2);
     if(r){
       // Warn on the requested position, even when snapping would hide the overrun.
       const raw=x-r.width/2;
       blocked=left>0&&(raw<left||raw>right);
       if(blocked&&!tip)tip=warning(live);
       if(!blocked&&tip){tip.remove();tip=null}
       if(tip){
         const above=y>=innerHeight/2;
         tip.style.top=above?'14px':'auto';
         tip.style.bottom=above?'auto':'14px';
       }
       X=clamp(X-r.width/2,left,right);
       Y=clamp(Y-r.height/2,0,bottom);
     }
     move(X,Y,ev);
   }
   function finish(ev){
     if(ev?.pointerId!=null&&ev.pointerId!==id)return;
     events.abort();
     cancel=null;
     grid?.remove();tip?.remove();
     if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
     end?.(!!grid,blocked&&ev?.type==='pointerup');
   }
   handle.setPointerCapture(id);
   cancel=finish;
   handle.addEventListener('pointermove',update,options);
   for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(type,finish,options);
   for(const type of ['blur','pagehide','resize'])window.addEventListener(type,finish,options);
 }
 return {bounds,drag,cancel:()=>cancel?.()};
})();
