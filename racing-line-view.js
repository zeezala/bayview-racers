/* A passive overlay inside the game's documented extension layer. */
(function(root){
'use strict';
const Core=root.DDRacingLine,Bar=root.DDBrakeBar;
function install(life,session){
 let cfg=Core.settings(),canvas=null,ctx=null,observer=null,view=null,frame=null;
 let target=null,path=null,index=0,light=1,lastPaint=-Infinity,lastView=-Infinity,lastCar=-Infinity;
 let lastRequest=-Infinity,lastSearch=-Infinity,car=null,refTime,opacity=1,matched=false;
 let painter=null,watch=null,listening=false,editing=false,nextPaint=-Infinity;
 let cssWidth=1,cssHeight=1,observedLayer=null;
 let grid=null,origin=0,launch=0,parked=null;
 let zones=[],tracker=null,held=null,lostAt=null,limit=0,mph=false;
 function hide(){held=lostAt=parked=null;matched=false;limit=0;if(canvas&&!canvas.hidden)canvas.hidden=true;}
 function pauseCamera(){
  if(listening)window.removeEventListener('message',onView);
  listening=false;
  if(frame!=null)life.cancelRaf(frame);
  if(watch!=null)life.cancelInterval(watch);
  frame=watch=null;
  view=null;lastView=nextPaint=-Infinity;
  hide();
 }
 function stop(){
  pauseCamera();painter=null;
  grid=null;origin=launch=0;
  zones=[];tracker=null;target=null;path=null;view=null;car=null;matched=false;index=0;light=1;
  lastPaint=lastSearch=lastView=lastCar=lastRequest=-Infinity;
  if(canvas){observer?.disconnect();canvas.remove();canvas=ctx=observedLayer=null;}
 }
 function resize(){
  // The shared display:contents wrapper has no size. The game layer defines the camera viewport.
  const layer=life.overlayElement;
  if(!canvas||!layer)return;
  cssWidth=Math.max(1,layer.clientWidth);cssHeight=Math.max(1,layer.clientHeight);
  const scale=Math.min(1.5,devicePixelRatio||1,1920/cssWidth)*cfg.lineResolution/100;
  const w=Math.max(1,Math.round(cssWidth*scale)),h=Math.max(1,Math.round(cssHeight*scale));
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
 }
 function mount(){
  const layer=life.overlayElement;
  if(!layer?.isConnected)return false; // No usable camera coordinates on the body fallback.
  if(observedLayer===layer&&canvas?.isConnected)return true;
  if(!canvas){
   canvas=document.createElement('canvas');
   canvas.setAttribute('aria-hidden','true');
   canvas.dataset.bvrRacingLine='1';
   canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;background:transparent';
   canvas.hidden=true;
   ctx=canvas.getContext('2d');
   if(!ctx){canvas=null;return false;}
  }
  life.mountOverlay(canvas);
  observedLayer=layer;
  resize();
  observer??=life.observer(resize);
  observer.disconnect();observer.observe(layer);
  return true;
 }
 function subscribe(now){
  if(!path||!car||!opacity||document.hidden)return;
  if(!listening){
   window.addEventListener('message',onView);listening=true;
   watch=life.interval(()=>{
    const at=performance.now();
    if(at-lastCar>300||document.hidden)pauseCamera();
    else if(at-lastView>250)hide();
   },150);
  }
  if(now-lastRequest<1500)return;
  lastRequest=now;
  // view-off is window-wide. Never stop other extensions' subscriptions.
  window.postMessage({nfsu2:'view-on'},location.origin);
 }
 function draw(){
  frame=null;
  const now=performance.now();
  if(!path||!view||!car||!opacity||document.hidden||now-lastCar>300||now-lastView>250)return hide();
  if(now+.5<nextPaint)return;
  // Advance a deadline rather than throwing away the residual fraction of a
  // frame. On a 60 Hz monitor the medium budget draws three of four frames.
  const interval=1000/cfg.lineRate;
  nextPaint=now-nextPaint>interval?now+interval:nextPaint+interval;
  if(!matched||now-lastSearch>=Math.max(32,1500/cfg.lineRate)){
   let current=Core.locate(path,car.pos,index,refTime);
   // A bad instantaneous delta hint must not discard a valid nearby segment.
   if(current<0&&Number.isFinite(refTime))current=Core.locate(path,car.pos,index);
   // If the player enabled the guide mid-lap (e.g. on Highway), a
   // nearby PB segment may be outside the initial local search. Only
   // allow this wider search once, on attachment, never while off-route.
   if(current<0&&grid){
    current=Core.acquire(path,car.pos);
    grid=null;
   }
   lastSearch=now;
   if(current>=0){index=current;matched=true;lostAt=null;}
   else{
    lostAt??=now;matched=false;
    // Keep only a brief last frame while re-acquiring. A real departure
    // from the course, pause, or loss of telemetry still hides the HUD.
    if(now-lostAt>=110)hide();
    return;
   }
  }
  if(!mount())return hide();
  const dt=now-lastPaint;
  const goal=Core.brightness(path[index],car.speed,cfg);
  light+=(goal-light)*Math.min(1,dt/(goal>light?100:350));
  const progress=Bar.progress(path[index],car.pos);
  if(grid){
   const start=Core.locate(path,grid,0);
   if(start>=0)origin=Bar.progress(path[start],grid);
   grid=null;
  }
  if(launch<1)launch=Math.max(launch,Core.launchOpacity(progress-origin));
  if(launch===0&&car.speed<.02&&!held){
   parked=car.pos.slice(0,3);
   lastPaint=now;
   canvas.hidden=false;
   return;
  }
  parked=null;
  const clipped=Core.visibleDistance(path,index,view.view,cfg);
  // A single noisy crest estimate shouldn't collapse the whole visible
  // road. Bound excursions at both ends, keeping real gaps hard-clipped.
  if(!limit||!cfg.lineAdaptive)limit=clipped;
  else limit+=Math.max(-dt*.40,Math.min(dt*.14,clipped-limit));
  const bar=!editing&&tracker?.count?tracker.read(progress,car.speed,held,now):null;
  held=bar?.zone||null;
  lastPaint=now;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  painter.draw(ctx,view,canvas.width,canvas.height,index,progress,launch*light*opacity*cfg.lineOpacity/100,limit,car.speed);
  if(bar){
   // The bar keeps its screen size and location at all line resolutions.
   const {x,y,scale}=Bar.layout(cfg,cssWidth,cssHeight);
   ctx.save();ctx.globalAlpha=opacity;ctx.scale(canvas.width/cssWidth,canvas.height/cssHeight);
   Bar.draw(ctx,bar,cfg,x,y,scale,mph);
   ctx.restore();
  }
  canvas.hidden=false;
 }
 const matrix=a=>(Array.isArray(a)||ArrayBuffer.isView(a))&&a.length===16&&a.every(Number.isFinite);
 const onView=life.guard(e=>{
  if(!target||e.source!==window||e.origin!==location.origin||e.data?.nfsu2!=='view')return;
  const v=e.data;
  if(v.state&&(v.state.world===false||v.state.photo||v.state.drone||v.state.paused||v.state.menu||v.state.replay)){
   view=null;hide();return;
  }
  const now=performance.now();
  if(parked&&canvas?.isConnected&&car&&car.speed<.02&&car.pos[0]===parked[0]&&car.pos[1]===parked[1]&&car.pos[2]===parked[2]){
   // The launch ribbon is completely transparent. Do not project,
   // schedule frames or clear a full canvas for the stationary grid.
   lastView=now;return;
  }
  if(frame==null&&now+.5<nextPaint)return;
  // Ignore a malformed frame without clearing the previous image. The
  // existing age watchdog still removes a stalled stream.
  if(!v.state?.world||!matrix(v.view)||!matrix(v.proj)||
     !(Math.hypot(v.view[0],v.view[1],v.view[2])>.01)||
     !(Math.abs(v.proj[0])>.001&&Math.abs(v.proj[5])>.001)||
     (v.rect!=null&&(!Array.isArray(v.rect)||v.rect.length!==4||!v.rect.every(Number.isFinite)||v.rect[2]<=0||v.rect[3]<=0)))return;
  view=v;lastView=now;
  if(frame==null)frame=life.raf(draw);
 });
 async function prepare(key){
  const zonesOnline=[];
  const res=key.online?{path:Core.compact(key.online,zonesOnline),zones:zonesOnline}:await life.send({type:'dd-racing-line',id:key.id,car:key.car,direction:key.direction});
  if(target!==key||!life.active||!cfg.lineEnabled)return;
  if(res?.error)throw Error(res.error);
  if(res?.path?.length>1){
   path=Core.prepare(res.path);
   zones=Array.isArray(res.zones)?res.zones:[];
   painter=root.DDLinePainter.create(path,cfg);
   tracker=Bar.tracker(zones,cfg);
   if(performance.now()-lastCar<=300)subscribe(performance.now());
  }
 }
 function sample(m,now){
  const state=session();
  if(!state?.id||state.car!==m.carModel?.trim().toUpperCase()||m.track!==(state.direction==='highway'?4000:7007)){
   if(target)stop();
   return;
  }
  mph=state.mph;opacity=state.opacity;editing=state.editing;refTime=state.refTime;
  const mode=m.state;
  if(!opacity||m.car===false||!mode?.world||mode.paused||mode.menu||mode.photo||mode.drone||mode.replay||document.hidden){
   car=null;if(listening)pauseCamera();return;
  }
  if(!Array.isArray(m.pos)||m.pos.length<3||!Number.isFinite(m.pos[0])||!Number.isFinite(m.pos[1])||
     !Number.isFinite(m.pos[2])||!Number.isFinite(m.speed))return;
  if(!target||state.id!==target.id||state.direction!==target.direction){
   stop();target=state;
   // Save the starting position before the asynchronous PB lookup.
   if(Array.isArray(m.pos)&&m.pos.length>=3)grid=m.pos.slice(0,3);
   prepare(state).catch(life.report);
  }
  car=m;lastCar=now;
  if(path&&now-lastView>1000)subscribe(now);
 }
 function status(){
  return {enabled:cfg.lineEnabled,reference:!!target,samples:path?.length||0,listening,
   style:cfg.lineStyle,colors:cfg.lineColorMode,rate:cfg.lineRate,resolution:cfg.lineResolution,ahead:cfg.lineAhead,
   brakingZones:tracker?.count||0,brakingBar:!!held,
   camera:!!view&&performance.now()-lastView<=250,matched,visible:!!canvas&&!canvas.hidden};
 }
 function configure(value){
  cfg=Core.settings(value);
  if(!cfg.lineEnabled){stop();return;}
  if(path){
   painter=root.DDLinePainter.create(path,cfg);
   tracker=Bar.tracker(zones,cfg);
  }
  if(canvas)resize();
  nextPaint=-Infinity;limit=0;parked=null;
  if(!cfg.lineBar)held=null;
 }
 life.get(['ddRacingLine']).then(x=>configure(x.ddRacingLine)).catch(life.report);
 life.storageOn((updates,area)=>{if(area==='local'&&updates.ddRacingLine)configure(updates.ddRacingLine.newValue);});
 life.cleanup(stop);
 return {get sample(){return cfg.lineEnabled?sample:null;},stop,status,configure,settings:()=>cfg};
}
root.DDRacingLineView={install};
})(globalThis);
