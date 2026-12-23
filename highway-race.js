/* Highway uses a separate state machine. Only public feed and visible HTML. */
(function(root){'use strict';
function install({life,rivals,advanceGridLock,latest,info,compact,blocked,driver,captureLink=()=>null,notify,onDelta,onSectors}){
 const H=DDHighway;let gate=new DDRaceDOM.Gate(),snapshot=null,active=null,lastPanelAt=0,lastPanelSeconds=null,ref=null,request=0,pending=null,finished=null,ready=false,shortcut='F',noPopup=false;
 const host=document.createElement('div');host.id='bvr-highway-status';host.style.cssText='position:fixed;left:50%;top:80px;transform:translateX(-50%);z-index:2147483646;display:none;pointer-events:none';life.own(host);const sh=host.attachShadow({mode:'closed'});sh.innerHTML='<style>section{pointer-events:auto;background:#151d28f5;border:1px solid #556b80;border-top:2px solid #68df9c;border-radius:12px;padding:14px 18px;font:600 14px system-ui;color:#e5e9ef;min-width:220px;box-shadow:0 6px 25px #0008}small{display:block;color:#9eb4cc;letter-spacing:1px;font-size:10px}strong{display:block;font:800 30px monospace;margin:7px 0}button{background:#28374a;color:#fff;border:1px solid #425671;border-radius:7px;padding:7px 10px;cursor:pointer}span{font-size:12px;color:#a6b6c8}</style><section><small id="tag"></small><strong id="time"></strong><span id="label"></span><div><button id="open" hidden>Open in Database</button></div></section>';const q=id=>sh.getElementById(id);life.mountOverlay(host);const place=DDPopup.bind(host,q('tag'),'race');
 function fmt(t){if(!Number.isFinite(t))return 'No Time Recorded';const n=Math.round(t*100);return `${String(Math.floor(n/6000)).padStart(2,'0')}:${String(Math.floor(n/100)%60).padStart(2,'0')}.${String(n%100).padStart(2,'0')}`;}
 function paint(tag,t,label,show=true){host.style.display=show?'block':'none';q('tag').textContent=tag;q('time').textContent=fmt(t);q('label').textContent=label;q('open').hidden=tag!=='HIGHWAY COMPLETE';place();}
 function hide(){rivals?.hide('highway');host.style.display='none';ready=false;globalThis.__ddHighwayBusy=false;}
 function reset(reason){attempt++;join=null;fallback.veto(performance.now());onSectors?.(null);onDelta?.(false,null);request++;ref=null;if(active||ready)notify?.('highway-reset',{reason});active=null;pending=null;ready=false;gate=new DDRaceDOM.Gate();gate.baseline(snapshot);hide();}
 let readyDirty=false;
 async function getRef(car){
  const token=++request;
  ref=null;readyDirty=true;
  try{
   const r=await life.send({type:'dd-highway-reference',car});
   if(token===request){ref=r?.reference||null;readyDirty=true;}
  }catch(e){life.report(e);}
 }
 const fallback=new DDRaceDOM.FallbackGuard(),guard=new DDRaceDOM.RunGuard();
 let join=null,health=null,stop=null,attempt=0;
 function status(){return {health,source:active?.source,phase:gate.phase,checkpoints:active?.checkpoints,fallbackAllowed:fallback.allows(gate)};}
 function input(at,source){
  const m=latest();
  if(active||blocked()||health?.state==='ambiguous'||!H.nearStart(m?.pos)||!fallback.begin(at,gate))return;
  if(join?.lockSince!=null&&at-join.lockLast<=250&&m.brake>=.85&&join.toggleAt===null&&join.releaseAt===null){
   join.toggleAt=at;return;
  }
  join={at,source,brakeBaseline:Number(m.brake),joinPos:m.pos.slice(0,3),lockSince:null,lockLast:null,
    lockDir:null,lockReported:false,toggleAt:null,releaseAt:null};
  notify?.('highway-join-input',{source});
 }
 function lobby(m){
  if(ready)rivals?.hide('highway');
  gate.rememberLobby(m,'highway');
  attempt++;ready=true;finished=null;rivals?.clear();globalThis.DDPostRun?.releaseGuest?.();
  globalThis.__ddHighwayBusy=true;globalThis.__ddHighwayLast=false;
  getRef(m.carModel);
  notify?.('highway-joined',{position:m.pos});
 }
 function panel(s,now,initial){
  const previous=snapshot?.phase||null;snapshot=s;
  fallback.observe(s,now);
  if(s)join=null;
  if(previous!==(s?.phase||null))notify?.('highway-panel',{phase:s?.phase||null,seconds:s?.seconds??null,initial:!!initial});
  // A new panel or clock belongs to the next attempt once the gate was crossed.
  if(pending)return;
  if(active){
   if(s?.phase==='waiting'||s?.phase==='ready'){reset('new lobby');return;}
   if(s?.phase==='live'){
    lastPanelAt=now;lastPanelSeconds=s.seconds;
    if(Math.abs((now-active.go)/1000-s.seconds)>1.5)active.shareReady=false;
   }
   guard.panel(s,now,(now-active.go)/1000,false);
   return;
  }
  if(initial&&s?.phase!=='waiting'){gate.baseline(s);return;}
  const m=latest();
  if(gate.suspended||blocked()||m?.track!==4000||!H.nearStart(m.pos))return;
  const change=gate.observe(s,now);
  if(change==='joined')lobby(m);
  if(change==='cancelled'||change==='live-rejected')reset(change);
 }
 function stopWatch(){if(stop){stop();stop=null;}snapshot=null;health=null;fallback.observe(null,performance.now());}
 function startWatch(){
  stop=DDHighwayDOM.watch(document,panel,()=>performance.now(),summary=>{
   health=summary;
   if(summary.state==='ambiguous'){join=null;fallback.veto(performance.now());}
   notify?.('highway-panel-health',summary);
  });
 }
 life.cleanup(stopWatch);
 function start(m,now,evidence){
  const car=m.carModel,resets=m.events?.resets,confirmed=!!evidence.liveClock;
  if(typeof car!=='string'||!car.trim()){reset('car unavailable');return;}
  const source=confirmed?'Highway HTML live clock':'Guarded Highway telemetry/GPS fallback';
  active={context:DDRaceContext.start(m),finishClock:DDRaceContext.finishClock(m),go:evidence.goAt,id:crypto.randomUUID(),car,carKey:m.carKey,source,
    shareReady:confirmed&&Number.isFinite(m.carKey)&&Number.isSafeInteger(resets)&&resets>=0,
    info:info()?.carModel===car&&info()?.carKey===m.carKey?info():null,driver:driver(),captureLink:captureLink(),attempt,date:new Date().toISOString(),
    points:[[0,...m.pos.slice(0,3),m.speed,m.airborne?1:0,0]],telemetry:[],resets:resets??0,checkpoints:0,last:-Infinity,lastNow:now,
    reference:ref?.carModel===car?ref:null,deltaMatcher:ref?.carModel===car?H.deltaMatcher(ref):null};
  guard.start(confirmed);rivals?.hide('highway');request++;ref=active.reference;
  lastPanelAt=confirmed?now:null;lastPanelSeconds=evidence.liveSeconds??null;
  active.ends=[];
  active.refSectors=active.reference?.path?H.sectorTimes(active.reference.path,active.reference.duration):null;
  onSectors?.([],active.refSectors);
  onDelta?.(!!active.deltaMatcher,active.deltaMatcher?0:null,now);
  join=null;ready=false;
  notify?.('highway-go',{...evidence,source});
 }
 function settleFinish(now){
  const elapsed=(now-active.go)/1000,gateTime=pending.point[0];
  if(!pending.result){
   const result=active.finishClock.result(gateTime);
   if(result&&result.seconds>=25&&result.seconds>(active.ends.at(-1)??0)){
    pending.result=result;
    if(active.ends.length===2)onSectors?.([...active.ends,result.seconds],active.refSectors);
    if(active.deltaMatcher)onDelta?.(true,result.seconds-active.reference.duration,now);
   }
  }
  if(!active.finishClock.waiting(elapsed,gateTime)){
   if(pending.preview||elapsed-gateTime>=.6)save(active,pending);
  }else if(!pending.preview){
   pending.preview=true;
   save(active,pending,true);
  }
 }
 function sample(m,now){
  // The crossing sample has already passed all car, reset and timing checks.
  // Only the result counter can supply a score after the crossing.
  if(pending){active.finishClock.sample(m,(now-active.go)/1000);settleFinish(now);return;}
  if(m&&!active&&ready&&gate.lobby){
   const reason=gate.interruptionReason(m,snapshot,now);
   if(reason||gate.interruption){
    const change=gate.lobbyFrame(m,snapshot,now,H.nearStart(m.pos)?'highway':null,reason);
    if(change==='cancelled'){reset('lobby lost during interruption');return;}
    if(change==='suspended')notify?.('highway-suspended',{reason});
    if(gate.suspended){host.style.display='none';return;}
    if(change)notify?.('highway-resumed',{phase:gate.phase});
   }
  }
  if(!m||m.track!==4000||m.car===false||m.state?.world===false||!Array.isArray(m.pos)||m.pos.length<3||
      !m.pos.slice(0,3).every(Number.isFinite)||!Number.isFinite(m.speed)||m.speed<0){
   if(active||ready||join)reset('feed unavailable');if(stop)stopWatch();return;
  }
  if(!active&&(m.state?.photo||m.state?.drone)){
   join=null;if(stop&&gate.suspend()){host.style.display='none';notify?.('highway-suspended',{});}
   return;
  }
  if(blocked()||m.state?.photo||m.state?.drone||m.state?.menu||m.state?.paused){
   if(active||ready||join)reset('game state blocked');if(stop)stopWatch();return;
  }
  if(!active&&!H.nearStart(m.pos)){if(ready||join)reset('left start area');if(stop)stopWatch();return;}
  if(!stop)startWatch();
  if(!active){
   if(gate.suspended){
    const change=gate.resume(snapshot,now);
    if(change==='cancelled'){reset('photo mode');return;}
    if(change==='joined')lobby(m);
    if(gate.suspended)return;
   }
   if(gate.expire(now)){reset('lobby expired');return;}
   let evidence=null;
   if(join&&fallback.allows(gate)){
    if(now-join.at>60000){reset('join timeout');return;}
    const change=advanceGridLock(join,m,now,H.grid);
    if(change==='cancel'){reset('lobby left');return;}
    if(change==='go')evidence={goAt:now,telemetry:true,liveClock:false};
    if(join.lockReported&&!ready)lobby(m);
    if(!join.lockReported&&ready){hide();request++;ref=null;}
   }
   if(!ready)return;
   // lobby() confirms entry. The panel countdown unlocks reference selection,
   // never the clock: GO still requires gate.frame or the guarded grid release.
   rivals?.ready(m.carModel,'highway',false,online=>{
    if(!ready||active)return;
    if(!online){getRef(m.carModel);return}
    request++;readyDirty=true;ref={carModel:m.carModel,online,bestId:online.id,id:online.id,duration:online.duration,
     path:H.referencePath(online),custom:true};
   });
   if(readyDirty||host.style.display==='none'){
    paint('READY FOR HIGHWAY',ref?.duration,
      ref?'Reference · '+(ref.online?.title||(ref.custom?'Custom Lap':'Best Lap')):'Reference · No Time Recorded');
    readyDirty=false;
   }
   evidence=evidence||gate.frame(m,now,4000);
   if(!evidence)return;
   if(m.state?.finished===true||Math.hypot(m.pos[0]-H.center[0],m.pos[1]-H.center[1])>85){reset('invalid grid');return;}
   start(m,now,evidence);
   if(!active)return;
  }
  const r=active;
  if(m.carModel!==r.car||m.carKey!==r.carKey||(m.events?.resets??0)!==r.resets){reset('car changed or reset');return;}
  if(m.events?.resets!==r.resets)r.shareReady=false;
  const t=(now-r.go)/1000;
  if(t>360||now-r.lastNow>3000||r.points.length>=60000||r.telemetry.length>=60000){reset('time/feed limit');return;}
  r.lastNow=now;
  r.finishClock.sample(m,t);
  r.context.sample(m);
  const abort=guard.panel(snapshot,now,t,document.hidden||m.state?.hudHidden===true||m.hud?.raceHidden===true);
  if(abort){reset('highway clock ended');return;}
  if(now-r.last<20&&m.speed>=12)return;
  r.last=now;
  const p=[t,...m.pos.slice(0,3),m.speed,m.airborne?1:0,0],prev=r.points.at(-1);
  const crossing=H.sectorCrossing(r.ends.length,prev,p);
  if(crossing!==null){
   r.ends.push(crossing);
   onSectors?.(r.ends,r.refSectors);
   notify?.('highway-sector',{sector:r.ends.length,elapsed:crossing});
  }
  r.checkpoints=H.progress(r.checkpoints,p);
  const finish=r.checkpoints===5&&t>25?H.measureGate(prev,p):null;
  const point=finish?.point;
  r.telemetry.push(compact(m,now,t*1000));
  if(point){
   // The panel corroborates the run. Its disappearance does not set the timestamp.
   if(lastPanelAt===null||now-lastPanelAt>2000||Math.abs(lastPanelSeconds-point[0])>2)r.shareReady=false;
   if(r.ends.length===2)onSectors?.([...r.ends,point[0]],r.refSectors);
   pending={point,after:p,context:{...r.context.snapshot(true),...DDWeek.atCrossing(t,finish.crossing)}};
   settleFinish(now);
   notify?.('highway-finish',{elapsed:point[0],shareReady:r.shareReady,sampleGapMs:1000*(t-prev[0]),lastPanelSeconds,
    clockAgeMs:lastPanelAt===null?null:now-lastPanelAt});
  }else if(t>prev[0])r.points.push(p);
  const delta=r.deltaMatcher?(point?point[0]-r.reference.duration:r.deltaMatcher.step(p)):null;
  if(!point){
   const issue=guard.delta(delta,now,t,r.reference?.duration,Number.isFinite(delta));
   if(issue){reset(issue);return;}
  }
  if(r.deltaMatcher)onDelta?.(true,delta,now);
  if(!point)paint('HIGHWAY RACE',t,Number.isFinite(r.reference?.duration)?'Reference '+fmt(r.reference.duration):'First run',!r.deltaMatcher);
 }
 async function save(r,{point,after,context,result:game},preview=false){
  if(active!==r)return;
  const gateTime=point[0],duration=game?.seconds??gateTime;
  const finishEvidence=game?{...game,before:r.points.at(-1)}:undefined;
  if(game)point=[duration,...point.slice(1)];
  const token=r.attempt;
  const points=game?r.points.filter(p=>p[0]<duration):r.points.slice();
  points.push(point);
  const run={...context,id:r.id,carModel:r.car,carKey:r.carKey,carInfo:r.info,powerW:r.info?.power,
   carName:r.info?.name,driver:r.driver,date:r.date,direction:'highway',duration,points,
   telemetry:r.telemetry,telemetryColumns:DDFeed.columns,resetCount:0,failed:false,estimated:false,
   captureVersion:DDFeed.version,startMethod:r.source,finishMethod:game?DDRaceContext.gameMethod(gateTime):H.finishMethod};
  if(preview){
   paint('HIGHWAY COMPLETE',duration,'Awaiting game time…',!noPopup);
   q('open').hidden=true;
   try{
    const reply=await life.send({type:'dd-finish-pending',run,after,captureLink:r.captureLink});
    if(reply?.error)throw Error(reply.error);
    if(active===r&&token===attempt){finished=run;q('open').hidden=false;}
   }catch(e){notify?.('checkpoint-error',{message:e.message});}
   return;
  }
  host.style.display='none';
  onSectors?.(null);onDelta?.(false,null);active=null;pending=null;ready=false;ref=null;
  globalThis.__ddHighwayBusy=false;gate=new DDRaceDOM.Gate();gate.baseline(snapshot);
  if(token===attempt){
   paint('HIGHWAY COMPLETE',duration,DDRaceContext.timeSource(run),!noPopup);
   q('open').hidden=finished?.id!==run.id;
  }
  try{
   const result=await life.send({type:'dd-highway-save',run,after,finishEvidence,captureLink:r.captureLink,shareCapture:r.shareReady?'panel-gate':null});
   if(!result?.saved)throw Error(result?.error||'No save confirmation');
   notify?.('highway-saved',{id:r.id,duration,gateTime,finishMethod:run.finishMethod});
   if(token!==attempt)return;
    if(result.autoShare)notify?.('auto-share',result.autoShare);
   finished=run;globalThis.__ddHighwayLast=true;rivals?.hold(run.id,r.reference?.online);
   const popup=globalThis.DDPostRun?.highwaySaved?.(run.id,result.share,result.record);
   paint('HIGHWAY COMPLETE',duration,DDRaceContext.timeSource(run)+' · '+shortcut+' opens analysis',!noPopup&&!popup);
   life.timeout(()=>{if(finished?.id===r.id&&!active&&!ready){hide();if(rivals?.available(r.id))rivals.clear()}},45000);
  }catch(e){if(token===attempt)paint('HIGHWAY NOT SAVED',duration,e.message);life.report(e);}
 }
 q('open').onclick=()=>{if(finished)life.send({type:'dd-open-analysis',id:finished.id,remote:rivals?.available(finished.id)}).catch(life.report);};life.get(['ddRunAnalysisKey','ddPopupPrefs']).then(s=>{shortcut=DDPopup.key(s.ddRunAnalysisKey,'F');noPopup=s.ddPopupPrefs?.hideAnalysis===true;});life.storageOn((c,a)=>{if(a==='local'){if(c.ddRunAnalysisKey)shortcut=DDPopup.key(c.ddRunAnalysisKey.newValue,'F');if(c.ddPopupPrefs)noPopup=c.ddPopupPrefs.newValue?.hideAnalysis===true;}});
 life.on(window,'keydown',e=>{if(!finished||globalThis.__ddReadyVisible||(active&&!pending)||ready||blocked()||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.key.toUpperCase()!==shortcut.toUpperCase()||e.composedPath().some(x=>x instanceof Element&&x.matches('input,textarea,select,[contenteditable=true],[role=textbox]')))return;e.preventDefault();e.stopImmediatePropagation();q('open').click();},true);
 life.interval(()=>{
  const now=performance.now();
  if(pending){settleFinish(now);return;}
  if(active&&now-active.lastNow>3000)reset('feed lost');
  if(!active&&ready&&gate.expire(now))reset('lobby expired');
 },250);
 function clearResult(){attempt++;finished=null;globalThis.__ddHighwayLast=false;if(!active&&!ready)hide();}
 function pairingChanged(){
  // Invalidate pending database reads and completion prompts, never the active clock.
  request++;ref=null;clearResult();
  if(ready&&!active)getRef(latest()?.carModel);
 }
 return {sample,input,status,lineReference:()=>!pending&&(active||ready)?ref:null,active:()=>!!active||ready,clearResult,pairingChanged};
}
root.DDHighwayRace={install};})(globalThis);
