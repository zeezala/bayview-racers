(() => {
'use strict';
const life=globalThis.DDLifecycle;if(!life?.check()||globalThis.__ddStarted_recorder)return;globalThis.__ddStarted_recorder=true;
const rivals=globalThis.DDRival?.install(life);
let liveTimingFrame=()=>{},joinLockFrame=()=>{},highway=null;
let includeJump=true,popupKey='F',racingLine=null;
let recording=false, frames=[], events=[], liveTrace=[], lastTrace=-Infinity, started=null, ended=null, latest=null, lastCar=0, count=0, previous=0, rate=0, lastSample=-Infinity, lastSignature='', uiEnabled=false, observer=null, pending=false, uiState=null, maxReached=false, carInfo=null;
const MAX=60000, UI_MAX=6000;
let panelHealth={state:'not-started'};
const recent=new DDDiagnostics.Rolling();let diagStatus=()=>({}),diagNotify=()=>{};
function diagEvent(type,value,now=performance.now()){try{recent.event(type,value,now,latest);}catch(e){console.warn('[Bayview Racers] diagnostic event skipped',e);}}
function rejectStart(reason,value={},now=performance.now()){try{if(recent.reason(reason,value,now,latest)&&recording&&events.length<UI_MAX)events.push({type:'start-rejection',receivedMs:num(now-started.perf),gameTime:num(latest?.time),frame:num(latest?.frame),pos:vec(latest?.pos),value:{reason,...value}});}catch(e){console.warn('[Bayview Racers] diagnostic reason skipped',e);}}

const host=document.createElement('div');host.id='bvr-delta-recorder';life.own(host);host.style.cssText='position:fixed;top:16px;left:16px;z-index:2147483647;';
let visual=DDVisual.config();let hudScale=100;const baseScale=()=>Math.min(innerWidth/2560,innerHeight/1440),uiScale=()=>baseScale()*hudScale/100;
const root=host.attachShadow({mode:'closed'});
root.innerHTML=`<style>:host{all:initial}section{font:12px system-ui;color:#eee;background:#16191e;border:1px solid #444;border-radius:8px;padding:10px;width:265px;box-shadow:0 4px 18px #0007}header{font-weight:700;letter-spacing:1px;cursor:move;touch-action:none;display:flex;justify-content:space-between;align-items:center}p{margin:8px 0;color:#bbb}button,input{font:12px system-ui}button{color:white;background:#343a45;border:0;border-radius:4px;padding:6px 9px;cursor:pointer}button:disabled,input:disabled{opacity:.45}#toggle{opacity:1;transition:opacity 180ms ease}section[data-collapsed] #toggle{opacity:var(--dd-toggle-opacity,1)}section[data-collapsed] #toggle:hover,section[data-collapsed] #toggle:focus-visible{opacity:var(--dd-toggle-hover,1)}@media(prefers-reduced-motion:reduce){#toggle{transition:none}}#record{background:#a33242}#status{color:#e5b967}#stats{font-variant-numeric:tabular-nums}label{display:block;color:#ddd;margin:7px 0}input[type=text]{width:94%;background:#242933;color:white;border:1px solid #4a5260;padding:5px;border-radius:4px}small{color:#9ba9bd}#uiStatus{color:#92c6f5}#quickOptions{border-bottom:1px solid #444;padding:5px 0 11px;margin:0 0 10px}#quickOptions .quickTitle{font-weight:700;color:#9ba9bd;text-transform:uppercase;font-size:10px;letter-spacing:1px;margin:8px 0}#quickOptions label{display:flex;justify-content:space-between;margin:6px 0}#masterOpacity{width:100%;margin:4px 0 8px;accent-color:#91b8d7;box-sizing:border-box}#hideAll{width:100%;font-weight:650}#hideAll[aria-pressed=true]{background:#45614d}#quickOptions #comparisonRow{align-items:center;gap:8px;margin:9px 0 0}#quickOptions #comparisonSlot{min-width:0;max-width:60%}#quickOptions #comparison{width:100%}</style><section><header><span id="menuTitle" hidden>SETTINGS</span><button id="toggle" aria-label="BVR Settings">+</button></header><div id="body" hidden><div id="quickOptions"><div class="quickTitle">Quick options</div><label for="masterOpacity">Master opacity <output id="masterOpacityValue">100%</output></label><input id="masterOpacity" type="range" min="0" max="100" step="1" value="100"><button id="hideAll" aria-pressed="false">HIDE ALL</button><label id="comparisonRow" for="comparison">Comparison Lap <span id="comparisonSlot"></span></label></div><p><button id="timing">Database ↗</button></p><details id="speedSettings"><summary>Speed / Gear HUD</summary><div id="speedPanel"></div></details><details id="liveDelta"><summary>Timing HUD</summary><div id="timingPanel"></div></details><details id="diagnostics"><summary>Diagnostics</summary><p id="status">Waiting for telemetry…</p><p id="stats">0 samples · 0 Hz</p><label><input id="ui" type="checkbox"> Record feed-state transitions</label><p id="uiStatus">UI capture off</p><button id="record" disabled>Record</button> <button id="stop" disabled>Stop</button> <button id="export" disabled>Export JSON</button></details><small>Local only · v${DDFeed.version}</small></div></section>`;
const $=id=>root.getElementById(id);

const embeddedStyle=document.createElement('style');embeddedStyle.textContent=`
[hidden]{display:none!important}section{box-sizing:border-box}#body{overflow:auto;overscroll-behavior:contain;max-height:var(--dd-menu-body-height,75vh);padding-right:2px}header{background:transparent;border:0;box-shadow:none;padding:0 0 5px}section[data-collapsed] header{padding:0}details{margin:8px 0;border:1px solid #49515d;border-radius:5px;padding:0 8px}summary{cursor:pointer;padding:9px 0;color:#d5e6f4;font-weight:650;user-select:none}details[open]>summary{border-bottom:1px solid #49515d;margin-bottom:5px}details>div{padding-bottom:5px}#diagnostics{border:0;padding:0}#diagnostics summary{font-size:11px;color:#aab1be;padding:4px 0}#speedPanel,#timingPanel{min-width:0}#speedPanel details,#timingPanel details{border-color:#3a424e;margin:5px 0;padding:0 6px}#speedPanel summary,#timingPanel summary{font-size:11px}select,input[type=number]{background:#343a45;color:white;border:1px solid #4a5260;border-radius:4px;padding:4px;font:12px system-ui;max-width:100%;box-sizing:border-box}#speedPanel select{width:100%}#speedPanel input[type=range]{width:100%;margin:3px 0}#speedPanel input[type=number]{width:75px}#speedPanel .inline,#timingPanel label{display:flex;align-items:center;justify-content:space-between;gap:6px}#timingPanel label{margin:8px 0}#timingPanel input[type=range]{width:100px;min-width:0}#timingPanel input[type=color]{width:38px;height:24px;padding:2px}#timingPanel output{min-width:30px;text-align:right;font-size:10px;color:#c5cbd6}#timingPanel #controls{display:flex;gap:4px;margin:6px 0}#timingPanel small,#speedPanel small{display:block;color:#aab1be;font:11px system-ui;margin:6px 0;line-height:1.4}#timingPanel #official{width:94px}#timingPanel #confirmBox{padding:7px 0;border-top:1px solid #fff3}#timingPanel .hint{font:11px system-ui;color:#aab1be;line-height:1.5}#flashPreview{display:flex;justify-content:center;align-items:center;min-height:56px;border-radius:4px;background:#0d1015;margin:6px 0;font-size:38px;line-height:1;animation:ddflash var(--flash-period,.5s) steps(1,end) infinite}#flashPreview .digits{display:flex;align-items:center;font-size:inherit;line-height:1}#flashPreview .digit{width:.72em;display:inline-flex;justify-content:center}#flashPreview svg{height:1em;width:.64em;overflow:visible}#flashPreview .style3{font:italic 800 1em Arial,sans-serif}#flashPreview .style4{font:800 1em Impact,Arial,sans-serif}#flashPreview .style5{font:600 1em Arial,sans-serif} @keyframes ddflash{0%,100%{color:inherit}50%{color:var(--flash)}}.flashEnds{display:flex;justify-content:space-between;color:#b8c2ce}#flashEditor{padding:7px 0}#flashEditor .actions{display:flex;gap:6px;justify-content:flex-end;margin-top:8px}`;root.append(embeddedStyle);
let onMenuClosed=()=>{},refreshMenuLayout=()=>{};
// Global visual override: never changes per-widget config, visibility, race mode, or recording.
let masterOpacity=100,hudHidden=false,mainRunActive=false;
// The collapsed settings launcher must remain accessible even with every HUD hidden.
function updateLauncherOpacity(){
 const opacity=hudHidden?.25:Math.max(.25,masterOpacity/100*(mainRunActive?.5:1));
 $('toggle').style.setProperty('--dd-toggle-opacity',String(opacity));const db=root.getElementById('dbShortcut');if(db)db.style.opacity=String(opacity);
 $('toggle').style.setProperty('--dd-toggle-hover',String(Math.max(.75,opacity)));
}
const quickTargets=[];
let mapZone=false,syncDriving=()=>{};
function applyQuick(){
 syncDriving();
 updateLauncherOpacity();
 $('masterOpacity').value=String(masterOpacity);$('masterOpacityValue').textContent=masterOpacity+'%';
 $('hideAll').textContent=hudHidden?'SHOW ALL':'HIDE ALL';$('hideAll').setAttribute('aria-pressed',String(hudHidden));
 for(const h of quickTargets){h.style.setProperty('--dd-master-opacity',String(masterOpacity/100));h.toggleAttribute('data-dd-muted',hudHidden||masterOpacity===0);}
}
function registerQuick(...hosts){quickTargets.push(...hosts);applyQuick();}
function readMaster(v){return typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(100,Math.round(v))):100;}
let opacityEdited=false,hideEdited=false;
$('masterOpacity').addEventListener('input',()=>{opacityEdited=true;masterOpacity=readMaster(Number($('masterOpacity').value));applyQuick();});
$('masterOpacity').addEventListener('change',()=>{life.set({ddMasterOpacity:masterOpacity}).catch(()=>{});});
$('hideAll').onclick=()=>{hideEdited=true;hudHidden=!hudHidden;applyQuick();life.set({ddHudHidden:hudHidden}).catch(()=>{});};
let displayBudget=DDPerformance.settings();
function setBudget(raw,legacy){
 displayBudget=DDPerformance.settings(raw,legacy);
 syncDriving();
}
life.get(['ddMasterOpacity','ddHudHidden','ddEcoDelta','ddPerformance']).then(s=>{
 setBudget(s.ddPerformance,s.ddEcoDelta);
 if(!opacityEdited)masterOpacity=readMaster(s.ddMasterOpacity);
 if(!hideEdited)hudHidden=s.ddHudHidden===true;
 applyQuick();
}).catch(life.report);
life.storageOn((changes,area)=>{
 if(area!=='local')return;
 if(changes.ddPerformance)setBudget(changes.ddPerformance.newValue,changes.ddEcoDelta?.newValue);
 else if(changes.ddEcoDelta)setBudget({mapMode:displayBudget.mapMode,drivingMode:displayBudget.drivingMode},changes.ddEcoDelta.newValue);
 if(changes.ddMasterOpacity){masterOpacity=readMaster(changes.ddMasterOpacity.newValue);applyQuick();}
 if(changes.ddHudHidden){hudHidden=changes.ddHudHidden.newValue===true;applyQuick();}
});

$('ui').checked=true;$('uiStatus').textContent='Read-only telemetry + Canyon panel';
life.mountOverlay(host);
function request(){window.postMessage({nfsu2:'car-on'},location.origin);}
function num(v){return typeof v==='number'&&Number.isFinite(v)?Math.round(v*10000)/10000:null;}
function vec(v){return Array.isArray(v)?v.slice(0,3).map(num):null;}
function compact(m,now,elapsedMs=now-started.perf){return DDFeed.append([num(elapsedMs),num(m.time),num(m.frame),...(vec(m.pos)||[null,null,null]),num(m.speed),num(m.rpm),num(m.gear),num(m.throttle),num(m.brake),num(m.steer),num(m.pitch),num(m.roll),m.airborne===true?1:0,num(m.events?.resets),num(m.events?.impacts),num(m.events?.landings),num(m.yaw),...(vec(m.vel)||[null,null,null]),num(m.wheels?.susp?.[0]),num(m.wheels?.susp?.[1]),num(m.wheels?.susp?.[2]),num(m.wheels?.susp?.[3]),num(m.race?.raceTime),num(m.race?.progress)],m);}
let lastRaceCheck=-Infinity,lastRaceKey='',lastRaceEvent=-Infinity,recordContext=null;
function raceDiagnostic(m){
 return {...DDRaceContext.diagnostic(m),overlay:life.overlayId||'fallback',weekId:DDWeek.now()};
}
function sampleRaceDiagnostic(m,now){
 if(now-lastRaceCheck<250)return;
 lastRaceCheck=now;
 const d=raceDiagnostic(m);
 const key=JSON.stringify([d.bop,d.track,d.race.routeKey,d.race.lapValid,d.race.aborted,d.mode.canyon.on,
   d.mode.canyon.role,d.events,d.hud.raceHidden,d.overlay,d.weekId]);
 if(recording)recordContext=d;
 if(key===lastRaceKey&&(!recording||now-lastRaceEvent<2000))return;
 lastRaceKey=key;lastRaceEvent=now;
 event('race-context',d,now);
}
const columns=DDFeed.columns;
function event(type,value,now=performance.now()) {diagEvent(type,value,now);if(!recording||events.length>=UI_MAX)return;events.push({type,receivedMs:num(now-started.perf),gameTime:num(latest?.time),frame:num(latest?.frame),pos:vec(latest?.pos),value});}
function signature(m){const s=m.state||{},r=m.race||{};return JSON.stringify({world:s.world,driving:s.driving,menu:s.menu,race:s.race,roam:s.roam,network:s.network,countdown:s.countdown,finished:s.finished,kind:r.kind,name:r.name==='Deadfall Junction'?r.name:undefined,reverse:r.reverse,track:m.track,map:m.map,carModel:m.carModel,carKey:m.carKey});}
life.on(window,'message',e=>{if(e.origin!==location.origin||e.source!==window)return;const m=e.data;if(!m||typeof m!=='object')return;if(m.nfsu2==='car-info'){carInfo=DDFeed.info(m);return;}if(m.nfsu2!=='car')return;const now=performance.now();lastCar=now;count++;latest=m;try{sampleRaceDiagnostic(m,now);recent.sample(now,m,()=>compact(m,now,now),signature);}catch(e){console.warn('[Bayview Racers] diagnostic sample skipped',e);}if(typeof joinLockFrame==='function')joinLockFrame(m,now);if(typeof liveTimingFrame==='function')liveTimingFrame(m,now);try{highway?.sample(m,now);}catch(e){life.report(e);}
if(visual.mapEnabled&&visual.mapOpacity>0&&mapZone!==DDMinimap.supported(m)){
 try{syncDriving()}catch(e){life.report(e)}
}
if(racingLine?.sample)try{racingLine.sample(m,now);}catch(e){life.report(e);racingLine.stop();}
if(!recording)return;const sig=signature(m);if(sig!==lastSignature){lastSignature=sig;if(uiEnabled)event('feed-state',JSON.parse(sig),now);}
// Preserve all incoming frames at low speed for launch calibration; 50 Hz elsewhere.
const interval=typeof m.speed==='number'&&m.speed<12?0:20;
if(now-lastSample>=interval){lastSample=now;frames.push(compact(m,now));if(frames.length>=MAX){maxReached=true;stop();}}
});
// Diagnostics are restricted to official car-feed data.
function startUI(){}
function stopUI(){}
request();life.interval(()=>{if(performance.now()-lastCar>3000)request();},2000);
function refresh(){const live=lastCar>0&&performance.now()-lastCar<3000;$('status').textContent=recording?(live?'● RECORDING':'● RECORDING · feed lost'):maxReached?'Sample limit reached · export':live?'● Telemetry connected':'Waiting for telemetry…';$('status').style.color=recording?'#ff7885':live?'#71da98':'#e5b967';$('record').disabled=recording;$('stop').disabled=!recording;$('export').disabled=!frames.length;$('ui').disabled=recording;const seconds=started?((recording?performance.now():ended.perf)-started.perf)/1000:0;$('stats').textContent=`${frames.length} samples · ${rate} Hz · ${seconds.toFixed(1)} s · ${events.length} events`;recHost.style.display=recording?'block':'none';if(recording)recLabel.textContent=`● REC · ${frames.length} samples${live?'':' · feed lost'}`;}
life.interval(()=>{rate=count-previous;previous=count;refresh();diagNotify();},1000);
$('ui').onchange=()=>{life.set({ddDiagnosticsUI:$('ui').checked}).catch(()=>{});$('uiStatus').textContent=$('ui').checked?'Read-only telemetry + Canyon panel':'Read-only telemetry + Canyon panel';refresh();};
function startRecording(){if(recording)return false;if(frames.length&&!confirm('Replace the previous recording? Export it first if needed.'))return false;frames=[];events=[];liveTrace=[];lastTrace=-Infinity;lastSample=-Infinity;lastSignature='';maxReached=false;uiEnabled=$('ui').checked;started={iso:new Date().toISOString(),perf:performance.now(),carInfo,uiEnabled};ended=null;recording=true;lastRaceKey='';recordContext=raceDiagnostic(latest);event('dom-panel-health',panelHealth);if(uiEnabled)startUI();refresh();diagNotify();return true;}
$('record').onclick=startRecording;
function stop(){if(!recording)return;ended={iso:new Date().toISOString(),perf:performance.now()};recording=false;stopUI();refresh();diagNotify();}
$('stop').onclick=stop;
function diagnosticData(){return {raceContext:recordContext,panelHealth,displayBudget,racingLine:racingLine?.status(),highway:highway?.status(),format:'deadfall-diagnostic-v2',captureVersion:DDFeed.version,started,ended:ended||{iso:new Date().toISOString(),perf:performance.now()},sampleLimitReached:maxReached,columns,samples:frames,events,liveTraceColumns:["receivedMs","gameTime","elapsed","delta","referenceTime","sector","reason"],liveTrace};}
function downloadDiagnostic(data,label){const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='bayview-racers-'+label+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';(document.body||document.documentElement).append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
function exportRecording(){if(!frames.length)return false;downloadDiagnostic(diagnosticData(),'diagnostic');return true;}
function reportMissed(){downloadDiagnostic({...recent.export(performance.now(),columns,carInfo,diagStatus()),raceContext:raceDiagnostic(latest)},'missed-start');return true;}
$('export').onclick=exportRecording;
const reportButton=document.createElement('button');reportButton.textContent='Report missed start';reportButton.onclick=reportMissed;$('diagnostics').append(reportButton);
const recHost=document.createElement('div');recHost.id='bvr-diagnostic-rec';life.own(recHost);recHost.style.cssText='position:fixed;top:8px;right:8px;z-index:2147483647;pointer-events:none;display:none';const recShadow=recHost.attachShadow({mode:'closed'}),recLabel=document.createElement('span');recLabel.style.cssText='display:block;background:#151c27e8;color:#ff8790;border:1px solid #a34a55;border-radius:6px;padding:5px 9px;font:600 12px system-ui';recShadow.append(recLabel);life.mountOverlay(recHost);

$('timing').onclick=async()=>{try{const r=await life.send({type:'open-timing'});if(r?.error)throw Error(r.error);if(!r?.ok)throw Error('No response from extension.');}catch(e){$('timing').title='Dashboard unavailable: '+e.message;L('msg').textContent='Dashboard unavailable · reload extension and game. '+e.message;}};
const mainSection=root.querySelector('section');
let mainPos=null,drag=null;
function collapseLauncher(){
 mainSection.setAttribute('data-collapsed','');
 $('body').hidden=true;
 $('menuTitle').hidden=true;
 $('toggle').textContent='+';
 Object.assign(mainSection.style,{width:'auto',padding:'0',background:'transparent',border:'0',boxShadow:'none'});
 root.activeElement?.blur();onMenuClosed();event('settings-menu',{open:false});refreshMenuLayout();
}
const dbButton=document.createElement('button');dbButton.id='dbShortcut';dbButton.setAttribute('aria-label','BVR Database (opens in new tab)');dbButton.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="14" r="7.5"/><path d="M9 2h6m-3 0v4m5 1 2-2m-7 5v4l3 2"/></svg>';dbButton.style.cssText='display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;margin-left:6px;border:1px solid #546478;border-radius:7px;background:#17212ddd;color:#e5edf8;cursor:pointer';$('toggle').after(dbButton);dbButton.onpointerenter=()=>dbButton.style.opacity=String(Math.max(.75,hudHidden?.25:masterOpacity/100*(mainRunActive?.5:1)));dbButton.onpointerleave=updateLauncherOpacity;dbButton.onclick=()=>$('timing').click();collapseLauncher();

for(const kind of ['keydown','keyup','keypress'])root.addEventListener(kind,e=>e.stopPropagation());
const launcherTip=document.createElement('span');
launcherTip.hidden=true;launcherTip.role='tooltip';
launcherTip.style.cssText='position:fixed;z-index:3;pointer-events:none;white-space:nowrap;background:#0d192bec;border:1px solid #347ccd;color:#fff;padding:5px 8px;border-radius:6px;font:12px system-ui;box-shadow:0 2px 6px #0005';
root.append(launcherTip);
for(const button of [$('toggle'),dbButton]){
 Object.assign(button.style,{background:'#173b65',color:'#f0f7ff',border:'1px solid #426b98',borderRadius:'6px',width:'34px',height:'34px',padding:'0',fontSize:'18px'});
 const hide=()=>launcherTip.hidden=true;
 const show=()=>{
  launcherTip.textContent=button.getAttribute('aria-label');launcherTip.hidden=false;
  const r=button.getBoundingClientRect(),box=launcherTip.getBoundingClientRect();
  launcherTip.style.left=Math.max(4,Math.min(innerWidth-box.width-4,r.left+(r.width-box.width)/2))+'px';
  launcherTip.style.top=(r.bottom+box.height+10>innerHeight?r.top-box.height-6:r.bottom+6)+'px';
 };
 button.addEventListener('pointerenter',show);button.addEventListener('focus',show);
 for(const type of ['pointerleave','blur','click','pointerdown'])button.addEventListener(type,hide);
}
const header=root.querySelector('header');const grip=document.createElement('span');grip.textContent='⋮⋮';grip.title='Drag menu toolbar';grip.style.cssText='cursor:move;display:inline-block;padding:6px;color:#aab8ca;touch-action:none';header.prepend(grip);
refreshMenuLayout=()=>{const scale=Math.max($('body').hidden?.75:.85,baseScale());mainSection.style.zoom=scale;mainSection.style.setProperty('--dd-menu-body-height',Math.max(70,(innerHeight-32)/scale-48)+'px');if(drag)return;const w=host.offsetWidth,h=host.offsetHeight;if(mainPos){host.style.right='auto';host.style.left=Math.max(DDPopup.bounds(w,h)[0],Math.min(DDPopup.bounds(w,h)[1],mainPos[0]*Math.max(0,innerWidth-w)))+'px';host.style.top=Math.max(0,Math.min(innerHeight-h,mainPos[1]*innerHeight))+'px';}else{host.style.right='auto';host.style.left=Math.max(0,(innerWidth-w)/2)+'px';host.style.top=16*scale+'px';}};
header.addEventListener('pointerdown',e=>{
 if(e.button!==0||!e.isPrimary||e.target.closest('button'))return;
 drag=true;
 DDPopup.dragWindow(e,host,(x,y)=>{
   host.style.right='auto';host.style.left=x+'px';host.style.top=y+'px';
 },changed=>{
   drag=null;
   if(changed&&life.active){
     const r=host.getBoundingClientRect();
     mainPos=[r.left/Math.max(1,innerWidth-r.width),r.top/Math.max(1,innerHeight),'safe51'];
     life.set({ddMainMenuPos:mainPos}).catch(life.report);
   }
   refreshMenuLayout();
 });
});
life.get(['ddMainMenuPos','ddDiagnosticsUI']).then(s=>{if(Array.isArray(s.ddMainMenuPos)&&s.ddMainMenuPos[2]==='safe51'){const p=s.ddMainMenuPos;mainPos=p[2]==='safe51'?p:[Math.min(1,p[0]/Math.max(1,2560-30)),Math.min(1,p[1]/1440),'relative'];if(p[2]!=='safe51')life.set({ddMainMenuPos:mainPos}).catch(()=>{});}if(typeof s.ddDiagnosticsUI==='boolean'){$('ui').checked=s.ddDiagnosticsUI;$('uiStatus').textContent=s.ddDiagnosticsUI?'Read-only telemetry + Canyon panel':'Read-only telemetry + Canyon panel';}refreshMenuLayout();}).catch(()=>{});
DDPopup.subscribe(refreshMenuLayout);life.observer(refreshMenuLayout).observe(mainSection);life.on(window,'resize',refreshMenuLayout);life.on(document,'fullscreenchange',refreshMenuLayout);refreshMenuLayout();


const menuCSS=`details{margin:8px 0}summary{cursor:pointer}`;
// Independent speed and gear widgets. Uses only the existing read-only car feed.
const speedHost=document.createElement('div');speedHost.id='bvr-delta-speed';life.own(speedHost);speedHost.style.cssText='position:fixed;inset:0;z-index:2147483646;pointer-events:none;';
const sr=speedHost.attachShadow({mode:'closed'});
sr.innerHTML=`<style>
:host{all:initial} :host([data-dd-muted]) .widget,:host([data-dd-muted]) .widget *{visibility:hidden!important;pointer-events:none!important} [hidden]{display:none!important}.widget{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;white-space:nowrap;user-select:none;touch-action:none;box-sizing:border-box;font-variant-numeric:tabular-nums;text-shadow:0 1px 3px #0009}.widget.editable{outline:1px solid #fff;outline-offset:3px;cursor:pointer}.widget.editable.edit{outline-color:#ff4d59;cursor:move}#lockHint{position:absolute;z-index:5;pointer-events:none;background:#171b22;color:#fff;border:1px solid #667080;border-radius:4px;padding:5px 8px;font:12px system-ui;white-space:nowrap;box-shadow:0 2px 8px #0008}.digits{display:flex;align-items:center;justify-content:center;font-size:inherit;line-height:1;min-width:.65em}.digits svg{height:1em;width:.64em;overflow:visible;display:block;filter:drop-shadow(0 1px 1px #0008)}.digits svg+svg{margin-left:.055em}.style3{font:italic 800 1em Arial,sans-serif;letter-spacing:-.05em}.style4{font:800 1em Impact,'Arial Narrow',sans-serif;letter-spacing:.015em}.style5{font:600 1em 'Arial Narrow',Arial,sans-serif;letter-spacing:-.05em}.style5 .digit{transform:scaleX(.82)}#unitText{font:600 .21em system-ui;letter-spacing:.12em}#unit{width:.85em;min-width:0;height:.25em}#speed{width:2.16em;height:1em}#number{width:100%;height:1em;justify-content:center;min-width:0}#gear{width:.76em;height:1em;flex-direction:row;overflow:visible}#gearNumber{width:100%;height:1em;min-width:0}#number .digit,#gearNumber .digit{display:flex;align-items:center;justify-content:center;flex:0 0 .72em;width:.72em;height:1em;box-sizing:border-box}#number svg,#gearNumber svg{flex:0 0 auto;margin:0}#indicator{position:absolute;left:calc(100% + .26em);top:50%;transform:translateY(-50%);font:800 .63em Arial,sans-serif;color:inherit;pointer-events:none;line-height:1}#gear.arrow-left #indicator{left:auto;right:calc(100% + .26em)}#speed.flash #number{animation:ddflash var(--flash-period,.5s) steps(1,end) infinite}@keyframes ddflash{0%,100%{color:inherit}50%{color:var(--flash)}}
#settings{position:fixed;top:16px;left:16px;max-height:calc(100vh - 32px);overflow:auto;width:285px;box-sizing:border-box;padding:12px;background:#16191e;color:#eee;border:1px solid #49515d;border-radius:8px;font:12px system-ui;box-shadow:0 4px 18px #0009;pointer-events:auto}label{display:block;margin:7px 0}input[type=range]{width:100%;margin:3px 0}select,button,input[type=number]{background:#343a45;color:white;border:1px solid #4a5260;border-radius:4px;padding:5px;font:12px system-ui}select{width:100%}input[type=number]{width:75px}button{cursor:pointer}header{display:flex;justify-content:space-between;align-items:center;font-weight:700}small{color:#aaa;display:block;line-height:1.4;margin-top:7px}fieldset{border:1px solid #49515d;border-radius:5px;margin:10px 0;padding:7px}legend{color:#9ed6fa}input:disabled{opacity:.45}#gear.inherited{ } .inline{display:flex;gap:8px;align-items:center;justify-content:space-between}
${menuCSS}#settings{max-width:calc(100vw - 8px);max-height:calc(100vh - 8px);z-index:3}#flashPreview{display:flex;justify-content:center;align-items:center;min-height:56px;border-radius:4px;background:#0d1015;margin:6px 0;font-size:38px;line-height:1;animation:ddflash var(--flash-period,.5s) steps(1,end) infinite}#flashPreview .digit{width:.72em;display:inline-flex;justify-content:center}#flashPreview .digits{font-size:inherit}.flashEnds{display:flex;justify-content:space-between;color:#b8c2ce}#flashEditor{padding:7px 0}#flashEditor .actions{display:flex;gap:6px;justify-content:flex-end;margin-top:8px}</style><div class="widget" id="speed" hidden><div id="number" class="digits"></div></div><div class="widget" id="unit" hidden><span id="unitText">KM/H</span></div><div class="widget" id="gear" hidden><span id="indicator" hidden></span><div id="gearNumber" class="digits"></div></div><div id="lockHint" hidden></div><div id="settings" hidden><header>SPEED & GEAR HUD <button id="close">×</button></header>
<details><summary>Speed</summary><div><label><input id="enabled" type="checkbox"> Show speed</label><label><input id="locked" type="checkbox"> Lock speed position</label><label>Size <output id="sizeValue"></output><input id="size" type="range" min="20" max="260" step="2"></label><label>Opacity <output id="opacityValue"></output><input id="opacity" type="range" min="10" max="100"></label><label class="inline">Color <input id="color" type="color"></label><label>Style<select id="font"></select></label><label>Units<select id="units"><option value="kmh">km/h</option><option value="mph">mph</option></select></label><label><input id="showUnit" type="checkbox"> Show unit label</label><label><input id="unitLocked" type="checkbox"> Lock speed unit position</label><button id="resetUnit">Reset unit offset</button> <button id="reset">Reset group position</button></div></details>
<details><summary>Gear</summary><div><label><input id="gearEnabled" type="checkbox"> Show gear</label><label><input id="gearLocked" type="checkbox"> Lock gear position</label><label>Default gear side<select id="snapSide"><option value="right">Right of speed</option><option value="left">Left of speed</option></select></label><button id="resetGear">Reset gear offset</button><small id="inheritStatus"></small><label>Size <output id="gearSizeValue"></output><input id="gearSize" type="range" min="12" max="260" step="2"></label><label>Opacity <output id="gearOpacityValue"></output><input id="gearOpacity" type="range" min="10" max="100"></label><label class="inline">Color <input id="gearColor" type="color"></label><label>Style<select id="gearFont"></select></label><button id="inherit">Reset gear to speed settings</button></div></details>
<details><summary>Gear Assist</summary><div><label><input id="assist" type="checkbox"> Gear Assist</label><label><input id="up" type="checkbox"> Upshift indicator</label><label><input id="down" type="checkbox"> Downshift indicator</label><label class="inline">Upshift RPM <input id="upRpm" type="number" min="1000" max="20000" step="100"></label><label class="inline">Downshift RPM <input id="downRpm" type="number" min="1000" max="20000" step="100"></label><label class="inline">Upshift flash color <input id="flashColor" type="color"></label><label class="inline">Upshift flash rate <button id="flashOpen" type="button">Adjust…</button></label><div id="flashEditor" hidden><div id="flashPreview"><div id="flashDigits" class="digits"></div></div><input id="flashHz" aria-label="Flash rate" type="range" min="0.5" max="10" step="0.1"><div class="flashEnds"><span>Slow</span><span>Fast</span></div><div class="actions"><button id="flashCancel">Cancel</button><button id="flashConfirm">Confirm</button></div></div><small>Styles 1, 3, 4 flash the speed instead of showing an up arrow. Downshift never prompts in first, neutral or reverse.</small></div></details><button id="done">Done</button><small>White border = locked, red = unlocked. Click any widget to toggle, then drag. Unit and gear stay attached to speed when locked. Moving speed moves the whole group.</small></div>`;
const oldSpeedMenu=sr.getElementById('settings');for(const d of [...oldSpeedMenu.querySelectorAll(':scope > details,:scope > small')])$('speedPanel').append(d);oldSpeedMenu.remove();
const q=id=>sr.getElementById(id)||root.getElementById(id),key='ddSpeedHudV2',oldKey='ddSpeedHudV1';
const defaults={enabled:true,locked:true,size:108,opacity:100,color:'#ffffff',font:'4',units:'kmh',showUnit:true,unitLocked:true,x:.46,y:.82,gearEnabled:true,gearLocked:true,snap:true,snapSide:'right',inherit:false,gearSize:52,gearOpacity:100,gearColor:'#ffffff',gearFont:'4',gx:.57,gy:.20,assist:true,up:true,down:true,...DDGearAssist.settings(),upRpm:8800,downRpm:4000,flashColor:'#ff3030',flashHz:2};
let flashDraft=null;let cfg={...defaults},speedDrag=null,gearDrag=null,saveTimer=null,oldDisplay='',oldGear='',lastLive=false;
const fontLabels=['1 — outlined digital','2 — angular digital','3 — italic sport','4 — bold condensed','5 — slim arcade','6 — LCD'];
for(const id of ['font','gearFont'])for(let i=0;i<6;i++){const o=document.createElement('option');o.value=String(i+1);o.textContent=fontLabels[i];q(id).append(o);}
// Original vector numerals (no bundled commercial fonts). Three distinct segment treatments.
const segments={a:[[7,3],[35,3]],b:[[39,7],[39,25]],c:[[39,33],[39,51]],d:[[7,55],[35,55]],e:[[3,33],[3,51]],f:[[3,7],[3,25]],g:[[7,29],[35,29]]};
const patterns={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg','N':'bcefg','R':'eg','-':'g'};
const svgNS='http://www.w3.org/2000/svg';
function legacyDigits(el,text,style){el.className='digits style'+style;el.replaceChildren();if(!['1','2','6'].includes(style)||!/^[0-9NR-]+$/.test(text)){for(const ch of text){const slot=document.createElement('span');slot.className='digit';slot.textContent=ch;el.append(slot);}return;}for(const ch of text){if(ch==='N'||ch==='R'){const span=document.createElement('span');span.className='digit';span.textContent=ch;span.style.font='700 .9em monospace';el.append(span);continue;}const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','-3 -3 48 64');svg.setAttribute('aria-hidden','true');for(const [name,pts] of Object.entries(segments)){if(!patterns[ch]?.includes(name))continue;const line=document.createElementNS(svgNS,'path');const [[x1,y1],[x2,y2]]=pts;line.setAttribute('d',`M${x1} ${y1}L${x2} ${y2}`);line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width',style==='1'?4.4:style==='2'?6:4.7);line.setAttribute('stroke-linecap',style==='1'?'round':style==='2'?'square':'butt');if(style==='1'){const base=line.cloneNode();base.setAttribute('stroke','#000');base.setAttribute('stroke-width','6.6');base.setAttribute('opacity','.65');svg.append(base);}svg.append(line);}const slot=document.createElement('span');slot.className='digit';slot.append(svg);el.append(slot);}}
const ddDigitStyles=['Segment Outline','Digital Arcade','Sport Italic','Clean Racing','Slim Arcade','Retro LCD'];
const segmentMap={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg'};
const segmentShapes={a:'11,4 43,4 49,10 43,16 11,16 5,10',b:'45,18 51,12 57,18 57,43 51,49 45,43',c:'45,55 51,49 57,55 57,80 51,86 45,80',d:'11,82 43,82 49,88 43,94 11,94 5,88',e:'3,55 9,49 15,55 15,80 9,86 3,80',f:'3,18 9,12 15,18 15,43 9,49 3,43',g:'11,43 43,43 49,49 43,55 11,55 5,49'};
function digitPaint(n,value,style){const text=String(value);if(n.dataset.digitValue===text&&n.dataset.digitStyle===style)return;n.dataset.digitValue=text;n.dataset.digitStyle=style;n.replaceChildren();n.style.fontFamily='Arial,sans-serif';n.style.fontStyle='normal';n.style.fontWeight='850';n.style.letterSpacing='-.06em';n.style.transform='';if(![ddDigitStyles[0],ddDigitStyles[1],ddDigitStyles[5]].includes(style)||!/^\d+$/.test(text)){n.textContent=text;if(style===ddDigitStyles[2]){n.style.fontStyle='italic';n.style.fontWeight='900';n.style.letterSpacing='-.09em'}if(style===ddDigitStyles[4]){n.style.fontFamily='ui-monospace,Consolas,monospace';n.style.fontWeight='400';n.style.letterSpacing='-.09em'}return}const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${text.length*63} 98`);svg.setAttribute('aria-label',text);svg.style.cssText=`display:block;height:.94em;width:${text.length*.605}em;overflow:visible`;for(const [i,d] of [...text].entries()){const g=document.createElementNS(ns,'g');g.setAttribute('transform',`translate(${i*63} 0)`);for(const [k,poly] of Object.entries(segmentShapes)){const active=segmentMap[d].includes(k),q=document.createElementNS(ns,'polygon');q.setAttribute('points',poly);if(style===ddDigitStyles[0]){q.setAttribute('fill','none');q.setAttribute('stroke','currentColor');q.setAttribute('stroke-width',active?'2.7':'1');q.setAttribute('opacity',active?'1':'.1')}else{q.setAttribute('fill','currentColor');q.setAttribute('opacity',active?'1':style===ddDigitStyles[5]?'.12':'0');if(style===ddDigitStyles[5])q.setAttribute('transform','translate(5 5) scale(.83 .90)');}g.append(q)}svg.append(g)}if(style==='Digital Arcade'&&(n.id==='number'||n.dataset.hudDigits==='speed')){const bounds={'0':[3,57],'1':[45,57],'2':[3,57],'3':[5,57],'4':[3,57],'5':[3,57],'6':[3,57],'7':[5,57],'8':[3,57],'9':[3,57]},left=bounds[text[0]][0],right=(text.length-1)*63+bounds[text.at(-1)][1],width=right-left+2;svg.setAttribute('viewBox',`${left-1} 0 ${width} 98`);svg.style.width=(width/63*.605)+'em';}n.append(svg)}
function digits(el,text,style){el.className='digits';digitPaint(el,text,ddDigitStyles[Number(style)-1]||ddDigitStyles[3]);}
function effectiveGear(speed=cfg){return speed.inherit?{size:Math.max(12,Math.round(speed.size*.6)),opacity:speed.opacity,color:speed.color,font:speed.font}:{size:speed.gearSize,opacity:speed.gearOpacity,color:speed.gearColor,font:speed.gearFont};}
function snapshotGear(){if(!cfg.inherit)return;const g=effectiveGear();Object.assign(cfg,{inherit:false,gearSize:g.size,gearOpacity:g.opacity,gearColor:g.color,gearFont:g.font});}
function speedMount(){life.mountOverlay(speedHost);placeSpeed();}
function layoutEditing(){return !$('body').hidden&&$('speedSettings').open;}
function offsetFor(id,speed=cfg){const def=DDVisual.speedOffset(id,speed.size,effectiveGear(speed).size,speed.snapSide);return [Number.isFinite(speed[id+'DX'])?speed[id+'DX']:def[0],Number.isFinite(speed[id+'DY'])?speed[id+'DY']:def[1]];}
function migrateLayout(raw,cfg){if(raw?.groupLayout===1)return;if(!raw){cfg.groupLayout=1;return;}cfg.y=Math.max(0,Math.min(1,cfg.y-(cfg.showUnit?cfg.size*.124/1440:0)));if(raw?.snap===false){cfg.gearDX=(cfg.gx-cfg.x)*2560;cfg.gearDY=(cfg.gy-cfg.y)*1440;}cfg.snap=true;cfg.groupLayout=1;}
// Preserve edge-to-edge gaps in QHD layout units, and preserve alignment on overlapping axes.
// A viewport resize already scales these units; only a user size change adjusts the offsets.
function spacingSnapshot(){const k=uiScale(),g=effectiveGear();return {speed:cfg.size,unitWidth:q('unit').offsetWidth/k||cfg.size*.85,gear:g.size,unit:offsetFor('unit'),gearOffset:offsetFor('gear')};}
function resizeAxis(d,oldParent,oldChild,newParent,newChild){const sign=Math.sign(d),a=Math.abs(d),outer=(oldParent+oldChild)/2,newOuter=(newParent+newChild)/2;if(a>=outer-1e-7)return sign*(newOuter+Math.max(0,a-outer));const inner=Math.abs(oldParent-oldChild)/2,newInner=Math.abs(newParent-newChild)/2;if(a<=inner&&inner>1e-7)return sign*a/inner*newInner;return sign*(newInner+(a-inner)/Math.max(1e-7,outer-inner)*(newOuter-newInner));}
function preserveSpacing(before){const n=cfg.size,g=effectiveGear().size;if(n===before.speed&&g===before.gear)return;const newUnitWidth=before.unitWidth*n/before.speed;for(const [id,offset,ow,oh,nw,nh] of [['unit',before.unit,before.unitWidth,before.speed*.25,newUnitWidth,n*.25],['gear',before.gearOffset,before.gear*.76,before.gear,g*.76,g]]){if(id==='unit'&&n===before.speed)continue;cfg[id+'DX']=resizeAxis(offset[0],before.speed*2.16,ow,n*2.16,nw);cfg[id+'DY']=resizeAxis(offset[1],before.speed,oh,n,nh);}}
function groupGeometry(){const p=DDVisual.speedLayout({size:cfg.size,gearSize:effectiveGear().size,speedOn:cfg.enabled,gearOn:cfg.gearEnabled,unitOn:cfg.showUnit,unit:offsetFor('unit'),gear:offsetFor('gear'),x:cfg.x,y:cfg.y,scale:uiScale(),width:innerWidth,height:innerHeight});p.items.forEach(i=>i.el=q(i.id));return p;}
function placeSpeed(){const p=groupGeometry();for(const i of p.items){i.el.style.left=(p.x+i.dx-i.w/2)+'px';i.el.style.top=(p.y+i.dy-i.h/2)+'px';}q('gear').classList.toggle('arrow-left',offsetFor('gear')[0]<0);}
function styleWidget(el,size,opacity,color,locked){el.style.fontSize=size*uiScale()+'px';el.style.opacity=`calc(${opacity/100} * var(--dd-master-opacity, 1))`;el.style.color=color;const editing=layoutEditing();el.style.pointerEvents=editing?'auto':'none';el.classList.toggle('editable',editing);el.classList.toggle('edit',editing&&!locked);}
const bools=['enabled','locked','showUnit','unitLocked','gearEnabled','gearLocked','assist','up','down'];const nums=['size','opacity','gearSize','gearOpacity','upRpm','downRpm'];const fields=[...bools,...nums,'color','font','units','gearColor','gearFont','flashColor','snapSide'];
function applySpeed(){
 if(DDUnits.select(cfg.units))globalThis.DDPostRun?.refreshUnits?.();
 const g=effectiveGear();styleWidget(q('speed'),cfg.size,cfg.opacity,cfg.color,cfg.locked);styleWidget(q('unit'),cfg.size,cfg.opacity,cfg.color,cfg.unitLocked);styleWidget(q('gear'),g.size,g.opacity,g.color,cfg.gearLocked);q('speed').style.setProperty('--flash',cfg.flashColor);updateFlashPreview();q('unitText').textContent=cfg.units==='mph'?'MPH':'KM/H';for(const k of fields){if(bools.includes(k))q(k).checked=!!cfg[k];else q(k).value=cfg[k];}for(const [k,v] of Object.entries({gearSize:g.size,gearOpacity:g.opacity,gearColor:g.color,gearFont:g.font}))q(k).value=v;q('sizeValue').textContent=cfg.size+' px';q('opacityValue').textContent=cfg.opacity+'%';q('gearSizeValue').textContent=g.size+' px';q('gearOpacityValue').textContent=g.opacity+'%';q('inheritStatus').textContent=cfg.inherit?'Inheriting speed styling (60% size) — edit any field to customize.':'Independent gear styling';for(const k of ['up','down','upRpm','downRpm','flashColor','flashOpen','flashHz'])q(k).disabled=!cfg.assist;if(!cfg.assist&&flashDraft!==null)closeFlash(false);oldDisplay='';oldGear='';effectDirty=true;paintSpeed();placeSpeed();syncDriving();}
function updateFlashPreview(){const rate=Math.max(.5,Math.min(10,Number(flashDraft??cfg.flashHz)||2));const period=(1/rate)+'s';q('speed').style.setProperty('--flash-period',period);const p=q('flashPreview');p.style.setProperty('--flash-period',period);p.style.setProperty('--flash',cfg.flashColor);p.style.color=cfg.color;if(flashDraft!==null){digits(q('flashDigits'),'248',cfg.font);}}
function openFlash(){flashDraft=Math.max(.5,Math.min(10,Number(cfg.flashHz)||2));q('flashHz').value=flashDraft;q('flashEditor').hidden=false;updateFlashPreview();paintSpeed();}
function closeFlash(confirm){if(flashDraft===null)return;if(confirm){cfg.flashHz=flashDraft;saveSpeed();}flashDraft=null;q('flashEditor').hidden=true;updateFlashPreview();paintSpeed();}
q('flashOpen').onclick=()=>flashDraft===null?openFlash():closeFlash(false);q('flashHz').oninput=()=>{if(flashDraft!==null){flashDraft=Number(q('flashHz').value);updateFlashPreview();}};q('flashConfirm').onclick=()=>closeFlash(true);q('flashCancel').onclick=()=>closeFlash(false);q('flashEditor').closest('details').addEventListener('toggle',e=>{if(!e.target.open)closeFlash(false);});

function speedConfig(r){
 let cfg={...defaults};
 if(r[key]&&typeof r[key]==='object')cfg={...cfg,...r[key]};
 else if(r[oldKey]&&typeof r[oldKey]==='object'){
   const old=r[oldKey],map={sport:'4',digital:'2',classic:'3',clean:'5'};
   cfg={...defaults,...old,font:map[old.font]||old.font||'4'};
 }
 Object.assign(cfg,DDGearAssist.settings(cfg));
 migrateLayout(r[key]||r[oldKey],cfg);
 return cfg;
}
function loadSpeedConfig(r){cfg=speedConfig(r);applySpeed();}
function saveSpeed(){life.set({[key]:{...cfg}}).catch(()=>{});}
function liveCar(){const v=latest?.speed,s=latest?.state;return lastCar>0&&performance.now()-lastCar<750&&typeof v==='number'&&Number.isFinite(v)&&s?.world!==false&&s?.driving!==false&&typeof latest?.pos?.[0]==='number'&&Number.isFinite(latest.pos[0]);}
var effectDirty=true;function paintTextEffects(){q('number').style.justifyContent=({Left:'flex-start',Center:'center',Right:'flex-end'})[visual.speedAlign]||'center';for(const [id,p] of [['number','speed'],['gearNumber','gear'],['unitText','unit']])DDVisual.effect(q(id),p,visual,uiScale());}function paintSpeed(){
 if(flashDraft===null&&typeof hudHidden!=='undefined'&&(hudHidden||masterOpacity===0)){
  lastLive=false;
  return;
 }
 const live=liveCar(),gear=latest?.gear,validGear=typeof gear==='number'&&Number.isFinite(gear);
 const showSpeed=!!(live&&cfg.enabled),showGear=!!(live&&validGear&&cfg.gearEnabled);
 const speed=q('speed'),gearBox=q('gear'),unit=q('unit'),indicator=q('indicator');
 const visibilityChanged=speed.hidden===showSpeed||gearBox.hidden===showGear;
 if(speed.hidden===showSpeed)speed.hidden=!showSpeed;
 if(gearBox.hidden===showGear)gearBox.hidden=!showGear;
 const hideUnit=!(showSpeed&&cfg.showUnit);
 if(unit.hidden!==hideUnit)unit.hidden=hideUnit;
 if(!live||(!showSpeed&&!showGear&&flashDraft===null)){
  if(speed.classList.contains('flash'))speed.classList.remove('flash');
  if(!indicator.hidden)indicator.hidden=true;
  lastLive=false;
  return;
 }
 let changed=visibilityChanged||!lastLive;lastLive=true;const display=String(Math.round(Math.max(0,latest.speed)*(cfg.units==='mph'?3.6/1.609344:3.6)));if(showSpeed&&display!==oldDisplay){digits(q('number'),display,cfg.font);oldDisplay=display;effectDirty=true;}const gs=gear===0?'N':gear<0?'R':String(Math.round(gear));if(showGear&&gs!==oldGear){digits(q('gearNumber'),gs,effectiveGear().font);oldGear=gs;effectDirty=true;}
const rpm=latest.rpm,can=cfg.assist&&validGear&&gear>=1&&typeof rpm==='number'&&Number.isFinite(rpm);const hints=globalThis.DDGearAssist?.hint(carInfo,latest,cfg)||{};const up=can&&cfg.up&&hints.up;const down=can&&cfg.down&&hints.down;const rpmLimit=Number.isFinite(latest.rpmRedline)&&latest.rpmRedline>=1000?latest.rpmRedline:Number.isFinite(latest.rpmMax)&&latest.rpmMax>=1000?latest.rpmMax:null;// A custom upshift above redline should flash at the chosen RPM while accelerating.
const customShift=hints.manual&&latest.throttle>.15;
const limitFlash=!customShift&&cfg.assist&&cfg.up&&validGear&&Number.isInteger(gear)&&gear>=0&&Number.isFinite(rpm)&&rpmLimit!==null&&rpm>=rpmLimit;const flash=(up||limitFlash||flashDraft!==null)&&showSpeed;
 if(speed.classList.contains('flash')!==!!flash)speed.classList.toggle('flash',!!flash);
 const arrow=up&&!flash?'▲':down?'▼':'',hideArrow=!arrow||!showGear;
 if(indicator.textContent!==arrow)indicator.textContent=arrow;
 if(indicator.hidden!==hideArrow)indicator.hidden=hideArrow;
 if(changed)placeSpeed();if(changed||effectDirty){paintTextEffects();effectDirty=false;}}
for(const k of fields)q(k).addEventListener('input',()=>{const before=spacingSnapshot();if(['gearSize','gearOpacity','gearColor','gearFont'].includes(k))snapshotGear();let v=bools.includes(k)?q(k).checked:nums.includes(k)?Number(q(k).value):q(k).value;if(nums.includes(k)&&(!Number.isFinite(v)||v<Number(q(k).min)||v>Number(q(k).max)))return;if(k==='snapSide'){delete cfg.gearDX;delete cfg.gearDY;}cfg[k]=v;if(k==='size'||k==='gearSize')preserveSpacing(before);applySpeed();saveSpeed();});
function closeSpeed(){closeFlash(false);cfg.locked=cfg.unitLocked=cfg.gearLocked=true;q('lockHint').hidden=true;applySpeed();saveSpeed();}$('speedSettings').addEventListener('toggle',()=>{if(!$('speedSettings').open)closeSpeed();else applySpeed();});onMenuClosed=closeSpeed;q('reset').onclick=()=>{cfg.x=defaults.x;cfg.y=defaults.y;placeSpeed();saveSpeed();};q('resetUnit').onclick=()=>{delete cfg.unitDX;delete cfg.unitDY;placeSpeed();saveSpeed();};q('resetGear').onclick=()=>{delete cfg.gearDX;delete cfg.gearDY;placeSpeed();saveSpeed();};q('inherit').onclick=()=>{const before=spacingSnapshot();cfg.inherit=true;preserveSpacing(before);applySpeed();saveSpeed();};
let hintTimer;function lockHint(e,locked){const h=q('lockHint');h.textContent=locked?'Locked':'Unlocked';h.hidden=false;h.style.left=Math.min(innerWidth-h.offsetWidth-4,e.clientX+12)+'px';h.style.top=Math.min(innerHeight-h.offsetHeight-4,e.clientY+12)+'px';life.cancelTimeout(hintTimer);hintTimer=life.timeout(()=>h.hidden=true,850);}
function bindDrag(id,lock){const el=q(id);let drag=null;el.addEventListener('pointerdown',e=>{if(!layoutEditing()||e.button!==0)return;e.preventDefault();e.stopPropagation();const p=groupGeometry(),item=p.items.find(i=>i.id===id);drag={sx:e.clientX,sy:e.clientY,x:p.x,y:p.y,dx:item.dx,dy:item.dy,moved:false,locked:cfg[lock]};el.setPointerCapture(e.pointerId);});el.addEventListener('pointermove',e=>{if(!drag||drag.locked)return;const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;if(!drag.moved&&Math.hypot(dx,dy)<4)return;drag.moved=true;if(id==='speed'){cfg.x=Math.max(0,Math.min(1,(drag.x+dx)/innerWidth));cfg.y=Math.max(0,Math.min(1,(drag.y+dy)/innerHeight));}else{const k=uiScale(),prefix=id==='unit'?'unit':'gear',p=groupGeometry();const targetX=Math.max(0,Math.min(innerWidth,drag.x+drag.dx+dx)),targetY=Math.max(0,Math.min(innerHeight,drag.y+drag.dy+dy));cfg[prefix+'DX']=(targetX-p.x)/k;cfg[prefix+'DY']=(targetY-p.y)/k;}placeSpeed();});el.addEventListener('pointerup',e=>{if(!drag)return;const moved=drag.moved,travel=Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy);drag=null;if(!moved&&travel<4){cfg[lock]=!cfg[lock];applySpeed();lockHint(e,cfg[lock]);}saveSpeed();});for(const type of ['pointercancel','lostpointercapture'])el.addEventListener(type,()=>{if(drag){drag=null;saveSpeed();}});}
bindDrag('speed','locked');bindDrag('unit','unitLocked');bindDrag('gear','gearLocked');

registerQuick(speedHost);speedMount();life.on(window,'resize',applySpeed);life.on(document,'fullscreenchange',applySpeed);applySpeed();
life.get([key,oldKey]).then(r=>{loadSpeedConfig(r);saveSpeed();}).catch(()=>{});

// Independent, read-only timing HUDs; comparison is frozen for the duration of a run.
{
const lh=document.createElement('div'),dh=document.createElement('div');
lh.id='bvr-sector-hud';life.own(lh);dh.id='bvr-live-delta-hud';life.own(dh);
lh.style.cssText='position:fixed;left:2%;top:20%;z-index:2147483646;display:none';dh.style.cssText='position:fixed;left:40%;top:7%;z-index:2147483646;display:none;pointer-events:none';
const lr=lh.attachShadow({mode:'closed'}),dr=dh.attachShadow({mode:'closed'});
const common=':host{all:initial}:host([data-dd-muted]) section,:host([data-dd-muted]) section *{visibility:hidden!important;pointer-events:none!important}section{font:600 13px system-ui;color:#f5f5f5;background:#202733e8;border:1px solid #ffffff20;border-radius:6px;box-sizing:border-box;font-variant-numeric:tabular-nums;box-shadow:0 2px 6px #0005}button,select,input{font:12px system-ui;background:#343d4b;color:#fff;border:1px solid #ffffff20;border-radius:4px;padding:4px;box-sizing:border-box}button{cursor:pointer}button:disabled,select:disabled{opacity:.5}';
lr.innerHTML=`<style>${common}section{width:274px;padding:10px 12px}header{color:#f9d65b;cursor:move;touch-action:none;display:flex;justify-content:space-between;align-items:center;font-size:12px;letter-spacing:.3px}header button{padding:1px 5px}#rows{display:grid;grid-template-columns:1fr 85px 63px;gap:6px 6px;margin:9px 0 7px}.label{color:#f9d65b}.time,.diff{text-align:right;font:700 13px ui-monospace,Consolas,monospace;white-space:nowrap}.summary{display:grid;grid-template-columns:1fr auto;gap:5px;border-top:1px solid #fff3;padding:7px 0}.summary span:nth-child(odd){color:#f9d65b}.summary span:nth-child(even){font:700 13px ui-monospace,monospace}footer{border-top:1px solid #fff3;padding-top:7px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:5px}#comparisonTime{font:700 13px ui-monospace,monospace}#controls{margin-top:7px;display:flex;gap:4px}small{display:block;color:#aab1be;font:11px system-ui;margin-top:6px}#confirmBox{margin-top:6px}#official{width:110px}</style><section><header id="drag">SECTOR TIMES <button id="hide" title="Hide timing HUDs">×</button></header><div id="rows">${[1,2,3,4,5].map(i=>`<span class="label">Sector ${i}:</span><span class="time" id="s${i}">—</span><span class="diff" id="d${i}">—</span>`).join('')}</div><div class="summary"><span>Last:</span><span id="last">—</span><span>Best:</span><span id="best">—</span><span>Opt:</span><span id="opt">—</span></div><footer><select id="comparison" aria-label="Comparison"><option value="best">Best Lap</option><option value="optimal">Optimal</option><option value="selected">Selected Run</option></select><span id="comparisonTime">—</span></footer><div id="controls"><select id="dir"><option value="auto">Auto</option><option value="downhill">Downhill</option><option value="uphill">Uphill</option></select><button id="arm" hidden disabled></button><button id="cancel" disabled>Cancel</button></div><small id="msg">Loading reference data…</small><div id="confirmBox" hidden><input id="official" placeholder="MM:SS:CS" aria-label="Official lap time"><button id="save">Confirm</button> <button id="discard">Keep estimate</button><div style="display:flex;gap:4px;margin-top:5px"><button data-adjust="-10">−0.10</button><button data-adjust="-1">−0.01</button><button data-adjust="1">+0.01</button><button data-adjust="10">+0.10</button></div></div></section>`;
dr.innerHTML=`<style>${common}section{width:220px;padding:7px 11px;cursor:move;touch-action:none}#value{font:700 31px ui-monospace,Consolas,monospace;text-align:center;line-height:1.15;min-height:36px}#bar{height:7px;background:#ffffff25;position:relative;border-radius:2px;margin-top:5px}#fill{position:absolute;height:100%;border-radius:2px}#center{position:absolute;left:50%;height:100%;width:1px;background:#eee}</style><section id="drag"><div id="value">—</div><div id="bar"><div id="fill"></div><div id="center"></div></div><div id="deltaLockHint" hidden></div></section>`;
const ch=document.createElement('div');ch.id='bvr-timing-settings';life.own(ch);ch.style.cssText='position:fixed;right:16px;top:305px;z-index:2147483647;display:none';
const cr=ch.attachShadow({mode:'closed'});
cr.innerHTML=`<style>${common}section{width:min(330px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;padding:12px}header{display:flex;justify-content:space-between;align-items:center;font-size:13px;margin-bottom:8px}#tabs{display:flex;gap:4px;margin:9px 0}#tabs button{flex:1}#tabs button.on{background:#626d80}label{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0;font-weight:400}input[type=range]{width:125px}input[type=color]{width:44px;height:26px;padding:2px}output{min-width:37px;text-align:right;font-size:11px;color:#c5cbd6}#controls{display:flex;gap:5px;margin:8px 0}small{display:block;color:#aab1be;font:11px system-ui;margin:8px 0}#official{width:110px}#confirmBox{padding:9px 0;border-top:1px solid #fff3} [hidden]{display:none!important}.hint{font:11px system-ui;color:#aab1be;line-height:1.5}button{padding:5px 8px}${menuCSS}</style><section><header>TIMING HUD <button id="closeSettings">×</button></header><details id="raceSection"><summary>Race controls</summary><div><div id="raceControls"></div><input id="autoArm" type="checkbox" hidden><small>Deadfall Junction race detection is automatic. Join with Enter / UP near either start.</small></div></details><details id="deltaDesignSection"><summary>Delta Bar</summary><div id="designDelta"></div><small>White outline = locked, red = unlocked. Click bar or text to toggle, then drag. Text follows the bar at your chosen offset when locked.</small><button id="resetDeltaText" type="button">Reset text position</button></details><details><summary>Sector Box</summary><div id="designSector"></div></details><details><summary>Preview & layout</summary><div><div style="display:flex;gap:6px;margin-top:12px"><button id="preview">Preview HUDs</button><button id="resetDesign">Reset design</button></div><label id="previewRange" hidden>Preview delta <input id="previewDelta" type="range" min="-3" max="3" step="0.01" value="-0.62"><output id="previewValue">−0.62</output></label><p class="hint">Click the delta outlines to unlock, then drag. Drag the sector header to move it. Race HUDs hide after a run. Join with Enter / UP near a start. The HUD detects the stationary countdown and starts timing at GO.</p></div></details></section>`;
for(const d of [...cr.querySelectorAll('section > details')])$('timingPanel').append(d);
const L=id=>lr.getElementById(id)||root.getElementById(id),B=id=>dr.getElementById(id),E=DeadfallTiming,df=E.formatDelta,fmt=E.formatTime;
const C=id=>root.getElementById(id);
for(const id of ['controls','msg','confirmBox'])C('raceControls').append(L(id));C('comparisonSlot').append(L('comparison'));const compLabel=document.createElement('span');compLabel.id='comparisonLabel';compLabel.textContent='Best Lap';lr.querySelector('footer').prepend(compLabel);
L('hide').remove();
const sectorStyle=document.createElement('style');sectorStyle.textContent=`section{width:var(--sw,274px);padding:var(--sp,10px);background:var(--sb,#202733e8);border:var(--sborder,1px solid #ffffff20);box-shadow:var(--sshadow,0 2px 6px #0005);border-radius:var(--sr,6px);font:600 var(--sf,13px) var(--sfont,system-ui);max-width:calc(100vw - 4px);max-height:calc(100vh - 4px);overflow:auto}header,.label,.summary span:nth-child(odd),footer{color:var(--sl,#f9d65b)}header{font-size:var(--sf,13px)}#rows{grid-template-columns:1fr max-content max-content;gap:var(--sg,6px) 9px}.time,.diff,.summary span:nth-child(even),#comparisonTime{font:700 var(--sf,13px) var(--sfont,ui-monospace)}.summary{gap:var(--sg,6px);padding:7px 0}footer{font-weight:700;white-space:nowrap} .summary[hidden]{display:none}header{cursor:move}`;lr.append(sectorStyle);
const deltaStyle=document.createElement('style');deltaStyle.textContent=`section{width:var(--dw,220px);padding:var(--dp,0px);background:var(--db,transparent);border:var(--dborder,0);box-shadow:var(--dshadow,none);border-radius:var(--dr,4px);display:flex;flex-direction:column;gap:var(--dg,4px);max-width:calc(100vw - 4px)}#value{font:700 var(--df,30px) var(--dfont,ui-monospace);min-height:0;line-height:1.15;text-shadow:var(--dtextshadow,0 1px 3px #000b);height:calc(var(--df,30px)*1.15);order:var(--textorder,0);font-variant-numeric:tabular-nums}#bar{height:var(--dh,8px);margin:0;border-radius:var(--dr,4px);overflow:hidden;order:1}#fill{border-radius:var(--dr,4px);transition:width .08s linear,left .08s linear,background .08s linear}#center{background:#eee9;display:var(--center,block)}#value.blank{visibility:hidden}`;dr.append(deltaStyle);
const deltaLayoutStyle=document.createElement('style');deltaLayoutStyle.textContent=`
section{position:relative;cursor:default;touch-action:auto;overflow:visible;pointer-events:none}
#value,#bar{box-sizing:border-box;pointer-events:none;touch-action:none;user-select:none;flex:none}
#value{white-space:nowrap}#value[hidden],#bar[hidden],#deltaLockHint[hidden]{display:none!important}
#value.detached{position:absolute;width:7ch;z-index:2;order:unset}
#bar.anchor-only{visibility:hidden!important;pointer-events:none!important}
#value.editable,#bar.editable{outline:1px solid #fff;outline-offset:3px;pointer-events:auto;cursor:pointer}
#value.editable.edit,#bar.editable.edit{outline-color:#ff4d59;cursor:move}
#value.blank.editable{visibility:visible}
#deltaLockHint{position:fixed;z-index:10;pointer-events:none;background:#171b22;color:white;border:1px solid #667080;border-radius:4px;padding:5px 8px;font:12px system-ui;white-space:nowrap;box-shadow:0 2px 8px #0008}
:host([data-dd-muted]) #value,:host([data-dd-muted]) #bar{visibility:hidden!important;pointer-events:none!important}
`;dr.append(deltaLayoutStyle);

const color=t=>!Number.isFinite(t)||Math.round(Math.abs(t)*100)===0?design.stext:t<0?design.negative:design.positive;
const FINISH_WAIT_MS=600;
let finishClock=null;
let ld=null,saved=[],mode='idle',cmp=null,liveGates=null,match=null,go=null,baseResets=0,prevThrottle=0,prevPoint=null,lastStep=0,lastPaint=-Infinity,provisionalFinish=null,finishReport=null,lastMatch=null,uiInitiallyVisible=false,launchPos=null,runPoints=[],pendingResult=null,dirLast={},activeDir=null,settings={direction:'auto',comparison:'best',autoMigration:true,autoArm:true};
let pendingQueue=[],savingResults=new Set(),officialWindow=null,referenceReload=false;
let driverName='',pairing={link:null},pairingNotified=false;
let gridOffer=null;
function scheduleGridOffer(offer){
 if(!offer?.pending||!offer.link||offer.link!==pairing.link||gridOffer?.link===offer.link)return;
 gridOffer=createGridOffer(life,offer.link,()=>pairing.link===offer.link&&!document.hidden&&ld&&
   liveCar()&&!joinBlocked(latest)&&!latest.state?.race&&!latest.state?.countdown&&
   latest.speed<1&&mode==='idle'&&!joinIntent&&!raceEditorActive()&&!editorFrame&&
   !recording&&!restorePending&&!restoreLoading&&!pendingResult);
}
// Only new runs take the paired name. A legacy backup cannot change the active account.
function pairedDriver(board){
 const profile=board?.enabled===true?board.profile:null;
 return profile?.link&&typeof profile.nickname==='string'&&/^[A-Za-z0-9_-]{2,20}$/.test(profile.nickname)?profile.nickname:'';
}
function updateDriver(board){
 driverName=pairedDriver(board);
 const link=board?.enabled===true?board.profile?.link:board?.enabled===false?board.guestLink:null;
 const captureLink=typeof link==='string'?link:null;
 if(gridOffer&&(gridOffer.link!==captureLink||board?.profile?.referenceScope||
    !board?.profile?.shareRecords||!board.automatic)){
   gridOffer.stop();gridOffer=null;
 }
 if(pairing.link===captureLink)return;
 // Identity also invalidates old asynchronous replies after a switch back to the same account.
 pairing={link:captureLink};
 if(ld||pairingNotified||highway?.active())pairingChanged();
}
// A long CLOCK_SKEW delay can outlive the background worker. While the
// game is open, wake it once if the pending entry still exists. The worker
// checks storage, the signed run and Website before any transfer.
let clockWake,queueNotified=false;
function armClockWake(queue){
 if(clockWake!==undefined){life.cancelTimeout(clockWake);clockWake=undefined}
 const job=Array.isArray(queue)&&queue.find(q=>q?.waitForFinish&&q.expires>Date.now()&&q.due<q.expires);
 if(!job||!Number.isSafeInteger(job.due))return;
 const wake=()=>{
  const remaining=job.due-Date.now();
  if(remaining>0){clockWake=life.timeout(wake,remaining+500);return}
  clockWake=undefined;
  life.send({type:'dd-auto-retry-wake'}).catch(life.report);
 };
 clockWake=life.timeout(wake,Math.max(0,job.due-Date.now())+500);
}
life.get(['bvrSeason1Board','bvrSeason1BoardAutoRetryV1','bvrSeason1BoardGridOfferV1']).then(s=>{
 if(!pairingNotified)updateDriver(s.bvrSeason1Board);
 scheduleGridOffer(s.bvrSeason1BoardGridOfferV1);
 if(!queueNotified)armClockWake(s.bvrSeason1BoardAutoRetryV1);
}).catch(life.report);
life.storageOn((changes,area)=>{
 if(area==='local'&&changes.bvrSeason1Board){
  pairingNotified=true;
  updateDriver(changes.bvrSeason1Board.newValue);
 }
 if(area==='local'&&changes.bvrSeason1BoardGridOfferV1)scheduleGridOffer(changes.bvrSeason1BoardGridOfferV1.newValue);
});
// Pairing belongs to the save request only, never to portable runs or diagnostic recovery.
const captureOwners=new WeakMap();
let runPairing=null;
let carRuns=[],refSelections={},sessionModes={},loadedCar=null,loadingCar=null,runContext=null,finishContext=null,runCar=null,runDriver='',runTelemetry=[],runDate=null,runTelemetryAt=-Infinity,carLoaded=false;let preview=false,armedAt=0,autoArmed=false,displayedDelta=null;
let armedAwaySince=null, armedLastValid=0, armedLastNear=0, armedCar=null;
const designDefaults={dw:340,dh:10,df:40,dopacity:100,dframe:false,dHideText:false,dHideBar:false,dbg:'#202733',dbackground:75,dpos:'top',orientation:'plus-left',dfont:'mono',dr:3,dcenter:true,dtextshadow:true,dscale:2,ddead:0,positive:'#ff454f',negative:'#65ed69',sw:310,sf:16,sopacity:100,sframe:true,sbg:'#202733',sbackground:88,sfont:'mono',sl:'#f9d65b',spb:'#c28aff',stext:'#f5f5f5',sg:6,sr:6,ssummary:false};
let design={...designDefaults};
let highwayDeltaActive=false,highwayDeltaValue=null;
let deltaBarLocked=true,deltaTextLocked=true,deltaHintTimer;
// Keep the first 30 seconds of render transitions even after the rolling buffer expires.
let deltaHUDStart=[],deltaPaintSignature='';
function deltaEditing(){return !$('body').hidden&&$('liveDelta').open;}

life.mountOverlay(lh);life.mountOverlay(dh);registerQuick(lh,dh);
const highwayRows=document.createElement('div');
highwayRows.id='highwayRows';
L('rows').after(highwayRows);
sectorStyle.textContent+=`
section.highway :is(#rows,.summary,footer),section:not(.highway) #highwayRows{display:none!important}
#highwayRows{display:grid;grid-template-columns:1fr max-content max-content;gap:var(--sg,6px) 9px;margin-top:9px}`;
function paintHighwaySectors(ends,reference){
 const section=lr.querySelector('section');
 if(!ends&&!section.classList.contains('highway'))return;
 section.classList.toggle('highway',!!ends);
 highwayRows.replaceChildren();
 if(ends)for(let i=0;i<3;i++){
  const ms=Math.round(ends[i]*1000)-Math.round((ends[i-1]||0)*1000);
  const delta=Number.isFinite(ms)&&reference?(ms-reference[i])/1000:null;
  for(const [cls,text,ink] of [['label','Sector '+(i+1)+':'],['time',fmtSplit(ms/1000),design.stext],['diff',df(delta),color(delta)]]){
   const cell=document.createElement('span');cell.className=cls;cell.textContent=text;
   if(ink)cell.style.color=ink;
   highwayRows.append(cell);
  }
 }
 syncHUD();
 if(ends)restorePos();
}
function toggleHUD(show){lh.style.display=show||highwayRows.childElementCount?'block':'none';dh.style.display=show||highwayDeltaActive?'block':'none';if(show||highwayDeltaActive)restorePos();}
function stopTimingPreview(){deltaBarLocked=deltaTextLocked=true;B('deltaLockHint').hidden=true;if(preview){preview=false;C('preview').textContent='Preview HUDs';C('previewRange').hidden=true;syncHUD();if(mode!=='armed'&&mode!=='running')makeComparison();}updateDeltaLayout();showDelta(displayedDelta,performance.now(),true);}
$('liveDelta').addEventListener('toggle',()=>{if(!$('liveDelta').open)stopTimingPreview();else{updateDeltaLayout();showDelta(displayedDelta,performance.now(),true);}});
C('deltaDesignSection').addEventListener('toggle',()=>{if(C('deltaDesignSection').open&&deltaEditing()&&!preview&&mode!=='armed'&&mode!=='running'&&!pendingResult)C('preview').click();});const priorMenuClose=onMenuClosed;onMenuClosed=()=>{priorMenuClose();stopTimingPreview();};
function syncHUD(){mainRunActive=mode==='armed'||mode==='running';updateLauncherOpacity();toggleHUD(preview||mainRunActive);globalThis.DDPostRun?.active(mainRunActive);}
// Do not retain game-key focus on settings controls once the driver leaves the menu.
function releaseRaceMenuFocus(){if(mode!=='armed'&&mode!=='running')return;const el=root.activeElement;if(el?.matches('button,summary,select,input[type=range],input[type=checkbox],input[type=color]'))el.blur();}
host.addEventListener('pointerleave',releaseRaceMenuFocus);root.addEventListener('change',()=>queueMicrotask(releaseRaceMenuFocus));

function persistSettings(){design.ddead=0;if(settings.design)settings.design.ddead=0;life.set({ddTimingHUDV1:settings}).catch(()=>{});}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rgba(hex,a){const v=parseInt(hex.slice(1),16);return `rgba(${v>>16&255},${v>>8&255},${v&255},${clamp(a,0,1)})`;}
const fonts={mono:'ui-monospace,Consolas,monospace',system:'system-ui,sans-serif',arial:'Arial,sans-serif',condensed:'"Arial Narrow",Arial,sans-serif',impact:'Impact,sans-serif'};
function tint(hex,strength){return DDVisual.deltaTint(hex,strength);}
function applyDesign(){const d=design,ds=dr.querySelector('section'),ss=lr.querySelector('section');const vals={'--dw':d.dw+'px','--dh':d.dh+'px','--df':d.df+'px','--dp':d.dframe?'9px':'0px','--db':d.dframe?rgba(d.dbg,d.dbackground/100):'transparent','--dborder':d.dframe?'1px solid #ffffff25':'0','--dshadow':d.dframe?'0 2px 6px #0005':'none','--dr':d.dr+'px','--dfont':fonts[d.dfont],'--textorder':d.dpos==='bottom'?2:0,'--center':d.dcenter?'block':'none','--dtextshadow':d.dtextshadow?'0 1px 3px #000b':'none'};for(const [k,v] of Object.entries(vals))ds.style.setProperty(k,v);ds.style.opacity=`calc(${d.dopacity/100} * var(--dd-master-opacity, 1))`;const sv={'--sw':d.sw+'px','--sf':d.sf+'px','--sp':'10px','--sb':rgba(d.sbg,d.sbackground/100),'--sborder':d.sframe?'1px solid #ffffff25':'0','--sshadow':d.sframe?'0 2px 6px #0005':'none','--sr':d.sr+'px','--sfont':fonts[d.sfont],'--sl':d.sl,'--sg':d.sg+'px'};for(const [k,v] of Object.entries(sv))ss.style.setProperty(k,v);ss.style.opacity=`calc(${d.sopacity/100} * var(--dd-master-opacity, 1))`;lr.querySelector('.summary').hidden=!d.ssummary;updateDeltaLayout();showDelta(displayedDelta,performance.now(),true);if(preview)paintPreview();else if(cmp&&mode!=='finished')splits(lastMatch?.crossings||[],null);restorePos();}
const controls=[['delta','dHideText','Hide Text','check'],['delta','dHideBar','Hide Bar','check'],['delta','dw','Width (px)',100,1000,5],['delta','dh','Bar height (px)',3,60,1],['delta','df','Text size',14,160,1],['delta','dopacity','Opacity (%)',10,100,1],['delta','dpos','Text position',['top','bottom']],['delta','orientation','Bar orientation',['plus-left','minus-left']],['delta','dfont','Font',Object.keys(fonts)],['delta','positive','Slower (+)','color'],['delta','negative','Faster (−)','color'],['delta','dscale','Full scale (s)',.5,10,.5],['delta','dr','Corner radius',0,16,1],['delta','dcenter','Center marker','check'],['delta','dtextshadow','Text shadow','check'],['delta','dframe','Panel / frame','check'],['delta','dbg','Panel color','color'],['delta','dbackground','Panel opacity (%)',0,100,1],['sector','sw','Width (px)',220,850,5],['sector','sf','Font size',10,64,1],['sector','sfont','Font',Object.keys(fonts)],['sector','sopacity','Opacity (%)',10,100,1],['sector','sbg','Background','color'],['sector','sbackground','Background opacity (%)',0,100,1],['sector','sl','Label color','color'],['sector','stext','Time color','color'],['sector','spb','Personal best color','color'],['sector','sg','Row spacing',2,36,1],['sector','sr','Corner radius',0,16,1],['sector','sframe','Panel border','check'],['sector','ssummary','Show Last / Best / Opt','check']];
for(const [tab,k,label,a,b,step] of controls){const el=document.createElement('label');el.textContent=label;let input;if(Array.isArray(a)){input=document.createElement('select');for(const opt of a){const o=document.createElement('option');o.value=opt;o.textContent=k==='orientation'?(opt==='plus-left'?'+ / −':'− / +'):opt;input.append(o);}}else{input=document.createElement('input');input.type=a==='check'?'checkbox':a==='color'?'color':'range';if(input.type==='range'){input.min=a;input.max=b;input.step=step;}}input.id='design-'+k;el.append(input);if(input.type==='range'){const out=document.createElement('output');out.id='out-'+k;el.append(out);}C(tab==='delta'?'designDelta':'designSector').append(el);input.oninput=()=>{design[k]=input.type==='checkbox'?input.checked:input.type==='range'?Number(input.value):input.value;if(C('out-'+k))C('out-'+k).textContent=input.value;if(k==='dpos'){delete design.dtextDX;delete design.dtextDY;}settings.design=design;applyDesign();};input.onchange=()=>persistSettings();}
function syncDesign(){design.ddead=0;if(settings.design)settings.design.ddead=0;for(const [,k] of controls){const i=C('design-'+k);if(i.type==='checkbox')i.checked=design[k];else i.value=design[k];if(C('out-'+k))C('out-'+k).textContent=design[k];}C('autoArm').checked=true;applyDesign();}

function paintPreview(){const val=Number(C('previewDelta').value);C('previewValue').textContent=df(val);showDelta(val,performance.now(),true);for(let i=1;i<=5;i++){L('s'+i).textContent=i<4?fmtSplit(20+i*.31):'—';L('d'+i).textContent=i<4?df(i===2?-.42:.17):'—';L('s'+i).style.color=i===2?design.spb:design.stext;L('d'+i).style.color=i<4?color(i===2?-.42:.17):design.stext;}if(!cmp)L('comparisonTime').textContent='01:56:97';}
C('previewDelta').oninput=()=>{if(preview)paintPreview();};
C('preview').onclick=()=>{if(mode==='armed'||mode==='running')return;preview=!preview;syncHUD();C('previewRange').hidden=!preview;if(preview)paintPreview();else makeComparison();C('preview').textContent=preview?'Hide preview':'Preview HUDs';};
C('resetDesign').onclick=()=>{design={...designDefaults};settings.design=design;syncDesign();persistSettings();};
function drag(h,handle,key){let off=null;handle.onpointerdown=e=>{if(e.button!==0||e.target.closest('button,select,input'))return;const r=h.getBoundingClientRect();off=[e.clientX-r.left,e.clientY-r.top];handle.setPointerCapture(e.pointerId);};handle.onpointermove=e=>{if(!off)return;const x=clamp(e.clientX-off[0],0,Math.max(0,innerWidth-h.offsetWidth)),y=clamp(e.clientY-off[1],0,Math.max(0,innerHeight-h.offsetHeight));h.style.left=x+'px';h.style.top=y+'px';h.style.bottom='auto';};handle.onpointerup=handle.onpointercancel=()=>{if(!off)return;off=null;const r=h.getBoundingClientRect(),bottom=r.top+r.height/2>innerHeight/2;settings[key]=[r.left/Math.max(1,innerWidth-h.offsetWidth),(bottom?(innerHeight-r.bottom):r.top)/Math.max(1,innerHeight),bottom?'bottomNorm':'topNorm'];persistSettings();restorePos();};}
drag(lh,L('drag'),'sectorsPos');
// Delta bar is the group anchor. A custom text offset is in QHD design pixels,
// never raw device pixels, and survives resize, backup and HUD presets.
function hasDeltaOffset(style=design){return Number.isFinite(style.dtextDX)&&Number.isFinite(style.dtextDY);}
function updateDeltaLayout(){const section=B('drag'),text=B('value'),bar=B('bar'),custom=hasDeltaOffset(),editing=deltaEditing();
 text.hidden=!!design.dHideText;bar.hidden=!!design.dHideBar&&!custom;bar.classList.toggle('anchor-only',!!design.dHideBar&&custom);text.classList.toggle('detached',custom);
 for(const [el,locked,shown] of [[text,deltaTextLocked,!design.dHideText],[bar,deltaBarLocked,!design.dHideBar]]){el.classList.toggle('editable',editing&&shown);el.classList.toggle('edit',editing&&shown&&!locked);}
 // Detached text has no oversized frame spanning empty space. A hidden bar must
 // not leave its frame behind. The normal shared frame remains when snapped.
 section.style.background=custom&&design.dHideBar||design.dHideBar&&design.dHideText?'transparent':'';
 section.style.borderColor=custom&&design.dHideBar||design.dHideBar&&design.dHideText?'transparent':'';
 section.style.boxShadow=custom&&design.dHideBar||design.dHideBar&&design.dHideText?'none':'';
 placeDeltaText();
}
function placeDeltaText(){const el=B('value');if(!hasDeltaOffset()){el.style.left='';el.style.top='';return;}if(dh.style.display==='none')return;
 const r=B('drag').getBoundingClientRect(),k=uiScale();if(!(k>0))return;const w=el.getBoundingClientRect().width,h=el.getBoundingClientRect().height;
 // Clamp only the displayed position: shrinking a viewport never rewrites the preset.
 el.style.left=(clamp(r.left+design.dtextDX*k-w/2,0,Math.max(0,innerWidth-w))-r.left)/k+'px';
 el.style.top=(clamp(r.top+design.dtextDY*k-h/2,0,Math.max(0,innerHeight-h))-r.top)/k+'px';
}
function moveDeltaAnchor(x,y){const r=dh.getBoundingClientRect(),w=r.width,h=r.height;const maxX=Math.max(0,innerWidth-w),maxY=Math.max(0,innerHeight-h);x=clamp(x,0,maxX);y=clamp(y,0,maxY);const bottom=y+h/2>innerHeight/2;settings.deltaPos=[x/Math.max(1,maxX),(bottom?innerHeight-y-h:y)/Math.max(1,innerHeight),bottom?'bottomNorm':'topNorm'];restorePos();}
function deltaHint(e,locked){const h=B('deltaLockHint'),r=B('drag').getBoundingClientRect(),k=uiScale();h.hidden=false;h.textContent=locked?'Locked':'Unlocked';h.style.position='absolute';h.style.left=(Math.min(innerWidth-h.getBoundingClientRect().width-4,e.clientX+12)-r.left)/k+'px';h.style.top=(Math.min(innerHeight-h.getBoundingClientRect().height-4,e.clientY+12)-r.top)/k+'px';life.cancelTimeout(deltaHintTimer);deltaHintTimer=life.timeout(()=>h.hidden=true,850);}
function bindDeltaDrag(id){const el=B(id),isBar=id==='bar';let dragState=null;el.addEventListener('pointerdown',e=>{if(!deltaEditing()||e.button!==0)return;e.preventDefault();e.stopPropagation();const a=dh.getBoundingClientRect(),r=el.getBoundingClientRect(),br=B('bar').getBoundingClientRect();dragState={sx:e.clientX,sy:e.clientY,x:a.left,y:a.top,cx:r.left+r.width/2,cy:r.top+r.height/2,bx:br.left,by:br.top,barVisible:!design.dHideBar,moved:false,locked:isBar?deltaBarLocked:deltaTextLocked};el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{const d=dragState;if(!d||d.locked)return;const dx=e.clientX-d.sx,dy=e.clientY-d.sy;if(!d.moved&&Math.hypot(dx,dy)<4)return;d.moved=true;if(isBar){moveDeltaAnchor(d.x+dx,d.y+dy);}else{const k=uiScale();if(!hasDeltaOffset()){design.dtextDX=0;design.dtextDY=0;updateDeltaLayout();const br=B('bar').getBoundingClientRect(),a=dh.getBoundingClientRect();if(d.barVisible)moveDeltaAnchor(a.left+d.bx-br.left,a.top+d.by-br.top);else moveDeltaAnchor(d.x,d.y);}const r=B('drag').getBoundingClientRect(),tr=el.getBoundingClientRect();design.dtextDX=(clamp(d.cx+dx,tr.width/2,Math.max(tr.width/2,innerWidth-tr.width/2))-r.left)/k;design.dtextDY=(clamp(d.cy+dy,tr.height/2,Math.max(tr.height/2,innerHeight-tr.height/2))-r.top)/k;placeDeltaText();} });
 el.addEventListener('pointerup',e=>{const d=dragState;if(!d)return;dragState=null;if(!d.moved&&Math.hypot(e.clientX-d.sx,e.clientY-d.sy)<4){if(isBar)deltaBarLocked=!deltaBarLocked;else deltaTextLocked=!deltaTextLocked;updateDeltaLayout();deltaHint(e,isBar?deltaBarLocked:deltaTextLocked);}settings.design=design;persistSettings();});
 for(const type of ['pointercancel','lostpointercapture'])el.addEventListener(type,()=>{if(dragState){dragState=null;settings.design=design;persistSettings();}});
}
bindDeltaDrag('bar');bindDeltaDrag('value');
C('resetDeltaText').onclick=()=>{delete design.dtextDX;delete design.dtextDY;deltaTextLocked=true;settings.design=design;applyDesign();persistSettings();};
function restorePos(){for(const [h,key,defaultPos] of [[lh,'sectorsPos',[.025,.30,'top']],[dh,'deltaPos',[.5,.10,'top']]]){if(h.style.display==='none')continue;let p=settings[key]||defaultPos;const w=h.offsetWidth,ht=h.offsetHeight;const bottom=p[2]==='bottom'||p[2]==='bottomPx'||p[2]==='bottomNorm'||(p.length===2&&p[1]>.5);const v=p.length===2&&bottom?1-p[1]:p[1];const offset=p[2]?.endsWith('Px')?v*innerHeight/1440:p[2]?.endsWith('Norm')?v*innerHeight:v*Math.max(0,innerHeight-ht);h.style.left=clamp(p[0]*Math.max(0,innerWidth-w),0,Math.max(0,innerWidth-w))+'px';h.style.top=bottom?'auto':clamp(offset,0,Math.max(0,innerHeight-ht))+'px';h.style.bottom=bottom?clamp(offset,0,Math.max(0,innerHeight-ht))+'px':'auto';}placeDeltaText();}
function scaleTiming(){for(const r of [lr,dr])r.querySelector('section').style.zoom=uiScale();restorePos();}life.on(window,'resize',scaleTiming);life.on(document,'fullscreenchange',scaleTiming);scaleTiming();
const ro=life.observer(()=>restorePos());ro.observe(lr.querySelector('section'));ro.observe(dr.querySelector('section'));
function resultVisible(){return latest?.race?.name==='Deadfall Junction'&&latest?.state?.finished===true;}
function officialFromUI(){return null;}
function parseTime(value){const m=String(value).trim().match(/^(\d{1,2}):([0-5]\d)[:.,](\d{2,3})$/);return m?Number(m[1])*60+Number(m[2])+Number('0.'+m[3]):null;}
// Always show finite delta values (including zero) unless Hide Text is explicitly enabled.
// This also preserves the user's intentional text-only and bar-only layouts.
function showDelta(t,now=performance.now(),force=false,source='canyon'){
 const hw=typeof highwayDeltaActive!=='undefined'&&highwayDeltaActive&&mode!=='armed'&&mode!=='running';
 if(hw&&source!=='highway')t=highwayDeltaValue;
 displayedDelta=t;
 if(!force&&(now-lastPaint<DDPerformance.deltaMs[displayBudget.deltaMode]||hudHidden||masterOpacity===0||
    design.dHideBar&&design.dHideText||design.dopacity===0))return;
 lastPaint=now;
 const d=design,valid=Number.isFinite(t),abs=valid?Math.abs(t):0,hex=t<0?d.negative:d.positive,running=mode==='running'||hw;
 const w=valid&&abs>0?Math.max(.7,Math.min(50,abs/d.dscale*50)):0,c=valid&&abs>0?tint(hex,.65+.35*clamp(abs/d.dscale,0,1)):'#b0b4b9';
 const value=B('value'),bar=B('bar'),blank=false;
 // Reassert the requested layout on live paints; a stale hidden flag cannot survive.
 if(running){
  const custom=hasDeltaOffset(),hideBar=!!d.dHideBar&&!custom,anchor=!!d.dHideBar&&!!custom;
  if(bar.hidden!==hideBar)bar.hidden=hideBar;
  if(bar.classList.contains('anchor-only')!==anchor)bar.classList.toggle('anchor-only',anchor);
  if(value.hidden!==!!d.dHideText)value.hidden=!!d.dHideText;
 }
 const text=df(t);
 if(value.textContent!==text)value.textContent=text;
 if(value.classList.contains('blank'))value.classList.toggle('blank',false);
 // CSSOM normalizes colors and shorthands. Compare both the input and the
 // browser's serialized value so editor changes are repaired on the next paint.
 const cache=showDelta.cache??={};
 function style(el,key,input){
  const prev=cache[key];
  if(prev&&prev.input===input&&el.style[key]===prev.actual)return;
  el.style[key]=input;
  cache[key]={input,actual:el.style[key]};
 }
 style(value,'color',valid&&abs>0?tint(hex,.83+.17*clamp(abs/d.dscale,0,1)):'#f5f5f5');
 style(bar,'background',running&&(!valid||abs<.005)?'#28313de6':'#ffffff25');
 style(bar,'boxShadow',running?'inset 0 0 0 1px #ffffff90, 0 0 0 1px #000b':'');
 const v=value.style;
 if(cache.visual!==visual||cache.filter!==v.filter||cache.stroke!==v.webkitTextStroke||cache.order!==v.paintOrder){
  DDVisual.effect(value,'delta',visual);
  cache.visual=visual;cache.filter=v.filter;cache.stroke=v.webkitTextStroke;cache.order=v.paintOrder;
 }
 style(B('fill'),'cssText',`width:${w}%;left:${(d.orientation==='minus-left'?t<0:t>0)?50-w:50}%;background:${c}`);
 if(mode==='running')try{traceDeltaPaint(now,t,blank);}catch(e){/* diagnostics must never interrupt live timing */}
}
function traceDeltaPaint(now,t,blank){
 const bar=B('bar'),value=B('value'),elapsed=(now-go)/1000;
 const info={state:Number.isFinite(t)?(blank?'deadband':'valid'):'unmatched',barHidden:bar.hidden||bar.classList.contains('anchor-only'),textHidden:value.hidden,textBlank:blank,belowDeadband:false,hostDisplay:dh.style.display,hostVisibility:dh.style.visibility,muted:dh.hasAttribute('data-dd-muted'),hideBar:!!design.dHideBar,hideText:!!design.dHideText,deadband:0,opacity:design.dopacity,masterOpacity};
 const sig=JSON.stringify(info);if(sig===deltaPaintSignature)return;deltaPaintSignature=sig;
 const describe=el=>{const r=el.getBoundingClientRect(),cs=getComputedStyle(el);return {display:cs.display,visibility:cs.visibility,width:num(r.width),height:num(r.height),x:num(r.x),y:num(r.y)};};
 const snapshot={elapsed:num(elapsed),delta:num(t),...info,bar:describe(bar),text:describe(value),textValue:value.textContent,reason:lastMatch?.reason??null};
 if(elapsed>=0&&elapsed<=30&&deltaHUDStart.length<64)deltaHUDStart.push(snapshot);
 event('delta-render-state',snapshot,now);
}
function fmtSplit(t){if(!Number.isFinite(t))return '—';const n=Math.round(t*100);return String(Math.floor(n/100)).padStart(2,'0')+'.'+String(n%100).padStart(2,'0');}
function splits(crossings,finish){if(!cmp)return;for(let j=0;j<5;j++){const end=j===4?finish:crossings[j],start=j===0?0:crossings[j-1];const t=Number.isFinite(end)&&Number.isFinite(start)?end-start:null,d=t===null||!Number.isFinite(cmp.splits[j])?null:t-cmp.splits[j];L('s'+(j+1)).textContent=fmtSplit(t);L('s'+(j+1)).style.color=t!==null&&Number.isFinite(cmp.bestSplits[j])&&t<cmp.bestSplits[j]-.005?design.spb:design.stext;L('d'+(j+1)).textContent=df(d);L('d'+(j+1)).style.color=color(d);}}
function setMode(m,msg){
 if(m==='running'||m==='idle'||m==='finished')rivals?.hide('canyon');
 if((m==='finished'||m==='idle')&&cmp?.online){cmp=null;match=null;racingLine?.stop()}
 if(m==='armed')rivals?.clear();
 if(m==='armed'||m==='running'){highwayDeltaActive=false;highwayDeltaValue=null;try{highway?.clearResult();}catch(e){life.report(e);}}const previousMode=mode;mode=m;if(previousMode==='running'&&runPairing!==pairing){match=null;makeComparison(false,null);referenceReload=true;}if(previousMode!==m)event('live-mode',{from:previousMode,to:m,reason:msg,direction:activeDir});L('msg').textContent=msg;const active=m==='armed'||m==='running';L('arm').disabled=!ld||active;L('cancel').disabled=!active;L('dir').disabled=active;L('comparison').disabled=active;C('preview').disabled=active;syncHUD();}
function currentCar(){const v=latest?.carModel||carInfo?.carModel;return typeof v==='string'&&v.trim()?v.trim().toUpperCase():null;}function runsFor(dir){return DDWeek.pool(carRuns.filter(r=>r.direction===dir&&DDWeek.canyon(r,ld.config.tracks[dir].gates)&&(dir!=='downhill'||DDRoute.allowed(r,includeJump))));}
function pairingChanged(){
 globalThis.DDPostRun?.pairingChanged?.();
 highway?.pairingChanged?.();
 racingLine?.stop();
 loadingCar=loadedCar=null;carLoaded=false;carRuns=[];refSelections={};sessionModes={};
 readyBusy=false;readySignature='';officialWindow=null;showPending();
 referenceReload=true;
 // The current race keeps its original clock and matcher. No old selection reaches the next start.
 if(mode==='running'||!ld)return;
 match=null;
 if(mode==='armed'){
  makeComparison(true,activeDir);
  updateReady();
  loadCar('profile');
  return;
 }
 compLabel.textContent='Best Lap';
 if(mode==='finished')L('msg').textContent='Ready · join with Enter / UP.';
 makeComparison(false,null);
 updateReady();
 loadCar('profile');
}
// Refresh the whole model snapshot (both directions and route choices) in
// the background. Only a different car or pairing invalidates it immediately.
async function loadCar(reason=null){
 if(!ld||mode==='running')return;
 const car=currentCar(),owner=pairing;
 if(!car||loadingCar?.car===car)return;
 const cached=carLoaded&&loadedCar===car;
 if(cached&&!reason&&!referenceReload)return;
 const request={car,reason:reason||(referenceReload?'deferred':'model'),cached};
 const startedAt=performance.now();
 loadingCar=request;referenceReload=false;
 if(!cached){
  carLoaded=false;loadedCar=null;carRuns=[];refSelections={};sessionModes={};
 }
 event('reference-load-start',request,startedAt);
 let outcome='discarded';
 try{
  const r=await life.send({type:'dd-car-runs',car});
  if(loadingCar!==request||owner!==pairing||currentCar()!==car)return;
  // Never change a live comparison after GO. Do not lose a revision that
  // arrived during this read, nor replace a newer choice with a stale reply.
  if(mode==='running'){referenceReload=true;return;}
  if(referenceReload&&cached)return;
  if(!Array.isArray(r?.runs)||r.error)throw Error('Missing reference data');
  carRuns=r.runs;refSelections=r.selected||{};sessionModes=r.modes||{};
  loadedCar=car;carLoaded=true;readySignature='';outcome='loaded';
  if(mode==='armed'){makeComparison(true,activeDir);updateReady();}
  else if(!preview)makeComparison();
 }catch(e){
  if(owner!==pairing||loadingCar!==request||currentCar()!==car)return;
  outcome='error';
  if(mode!=='running')L('msg').textContent=cached?'Using last available reference.':'Car database unavailable.';
  event('live-reference-error',{car,cached});
 }finally{
  if(loadingCar===request)loadingCar=null;
  if(owner===pairing)event('reference-load-end',{...request,outcome,ms:Math.round(performance.now()-startedAt)});
 }
}
function currentDirection(){return L('dir').value==='auto'?(lastCar>0&&performance.now()-lastCar<750?E.detectDirection(latest?.pos,ld.config.tracks):null):L('dir').value;}
function makeComparison(clear=true,dir=currentDirection()){if(!ld)return;activeDir=dir;if(!dir){cmp=null;liveGates=null;for(const id of ['comparisonTime','best','opt','last','s1','s2','s3','s4','s5','d1','d2','d3','d4','d5']){L(id).textContent='—';L(id).style.color='';}showDelta(null,performance.now(),true);return;}liveGates=ld.config.tracks[dir].gates;const selected=carRuns.find(r=>r.id===refSelections[loadedCar+'|'+dir]&&r.direction===dir&&(dir!=='downhill'||DDRoute.allowed(r,includeJump)));const sessionChoice=sessionModes[loadedCar+'|'+dir]?.mode||'best';const choice=sessionChoice==='custom'&&selected?'selected':sessionChoice==='optimal'?'optimal':'best';L('comparison').value=choice;const fallback=carRuns.find(r=>r.defaultReference&&r.carModel===loadedCar&&r.direction===dir&&(dir!=='downhill'||DDRoute.allowed(r,includeJump)));const online=rivals?.selected(loadedCar,dir);
 if(online){cmp=E.comparison(runsFor(dir),liveGates,'selected',online);cmp.online=online}
 else cmp=E.comparisonWithDefault(runsFor(dir),liveGates,choice==='selected'&&!selected?'best':choice,choice==='selected'?selected:null,fallback);
 L('comparisonTime').textContent=fmt(cmp.duration);compLabel.textContent=online?online.title:cmp.defaultReference?'Default Reference':!Number.isFinite(cmp.duration)?'No reference · first run':choice==='selected'?(selected?'Selected · '+(selected.driver||'Unknown').slice(0,18):'Best Lap'):choice==='optimal'?'Optimal':'Best Lap';L('best').textContent=fmt(cmp.pb);L('opt').textContent=fmt(cmp.optimal);L('last').textContent=fmt(runsFor(dir).filter(r=>r.date).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0]?.duration);if(clear){splits([],null);showDelta(null,performance.now(),true);} }
async function changeSelection(){if(!ld||mode==='armed'||mode==='running')return;const owner=pairing;settings.direction=L('dir').value;const dir=currentDirection()||activeDir;const car=currentCar();if(dir&&car){const value=L('comparison').value;const choice=value==='selected'?'custom':value;const id=refSelections[car+'|'+dir];if(choice==='custom'&&!id){L('msg').textContent='Choose a custom reference in Database first.';return;}try{const res=await life.send({type:'dd-session-ref',car,direction:dir,mode:choice,id});if(owner!==pairing||mode==='running'||mode==='armed')return;if(res?.error)throw Error(res.error);sessionModes[car+'|'+dir]={mode:choice,id};}catch(e){if(owner!==pairing)return;L('msg').textContent=e.message;return;}}persistSettings();makeComparison();setMode('idle','Ready · join with Enter / UP.');}L('dir').onchange=L('comparison').onchange=changeSelection;
function makeRun(r,official,estimated=false){const pts=r.points.filter(p=>p[0]<official);const tail=r.points.find(p=>p[0]>=(r.gameGate??official))||r.points.at(-1);if(tail)pts.push([official,...tail.slice(1)]);return {...r.context,id:r.key,estimated,captureVersion:DDFeed.version,carModel:r.car.model,carKey:r.car.key,carName:DD1250Core.carName(r.car.model,r.car.name),carInfo:r.car.info,powerW:r.car.info?.power??null,driver:r.driver,date:r.date,direction:r.dir,duration:official,points:pts,telemetry:r.telemetry,telemetryColumns:columns,...(r.comparison.transient?{}:{analysisComparison:globalThis.DDRunAnalysis.snapshot(r.comparison)}),failed:false,resetCount:r.points.reduce((n,p)=>Math.max(n,p[6]||0),0),startMethod:r.startMethod||'Throttle edge at GO (external event)',finishMethod:r.gameGate?DDRaceContext.gameMethod(r.gameGate):estimated?'Estimated from game result':'Auto-recorded finish gate (+0.01 s)'};}
function analysisData(r,t,confirmed=false,estimated=!confirmed){return {key:r.key,release:()=>rivals?.clear(),run:makeRun(r,t,estimated),gates:r.gates,refs:r.refs,comparison:r.comparison,confirm:confirmed?null:v=>confirmResult(v,r)};}
function showPending(){const visible=pendingQueue.filter(r=>captureOwners.get(r)===pairing);pendingResult=visible[0]||null;L('confirmBox').hidden=true;if(pendingResult)L('official').value=fmt(pendingResult.t);L('save').disabled=!!pendingResult&&savingResults.has(pendingResult.key);L('discard').disabled=L('save').disabled;L('save').textContent=visible.length>1?'Confirm ('+visible.length+' pending)':'Confirm';}
let finishPreview=null;
function finishLive(now){
 const measured=Number.isFinite(provisionalFinish);
 if(mode!=='running'||(!measured&&!finishReport))return;
 const raw=measured?provisionalFinish:(finishReport.at-go)/1000;
 const gateTime=raw+0.01;
 const result=measured&&finishClock.result(gateTime);
 const game=result&&result.seconds>lastMatch.crossings[3];
 const t=game?result.seconds:gateTime;
 const waiting=measured&&finishClock.waiting((now-go)/1000,gateTime);
 if(waiting&&finishPreview)return;
 if(measured&&!waiting&&!finishPreview&&!result&&!finishReport&&now-go-raw*1000<FINISH_WAIT_MS)return;
 showDelta(Number.isFinite(cmp.duration)?t-cmp.duration:null,now,true);
 splits(lastMatch.crossings,t);L('last').textContent=fmt(t);
 const r=finishPreview||{context:measured?finishContext:finishReport.context,key:crypto.randomUUID(),t,estimated:!measured,
   gameGate:game?gateTime:null,
   shareCapture:runCar.shareReady&&measured?'panel-gate':null,
   dir:activeDir,startMethod:runStartMethod,crossings:lastMatch.crossings.slice(),points:runPoints.slice(),telemetry:runTelemetry.slice(),car:runCar,driver:runDriver,date:runDate,gates:liveGates,refs:cmp.online?[cmp.online]:carRuns.filter(x=>cmp.sources.includes(x.id)),comparison:{transient:!!cmp.online,sources:cmp.sources.slice(),splits:cmp.splits.slice(),duration:cmp.duration,pb:cmp.pb,label:compLabel.textContent,mode:cmp.mode}};
 captureOwners.set(r,runPairing);
 if(waiting){
  finishPreview=r;
  L('cancel').disabled=true;
  const data=analysisData(r,t,true,false);
  life.send({type:'dd-finish-pending',run:{...data.run},captureLink:runPairing.link})
    .then(v=>{if(v?.error)throw Error(v.error)}).catch(e=>event('checkpoint-error',{message:e.message}));
  if(runPairing===pairing){
   data.run.pendingUntil=Date.now()+DDRaceContext.finishWait*1000;
   globalThis.DDPostRun?.active(false);
   globalThis.DDPostRun?.present(data);
   L('msg').textContent='Awaiting game time…';
  }
  return;
 }
 const previewed=!!finishPreview;
 finishPreview=null;r.t=t;r.gameGate=game?gateTime:null;
 event('live-finish',{elapsed:t,delta:Number.isFinite(cmp.duration)?t-cmp.duration:null,
   provisionalFinish,estimated:!measured,source:game?'finishTime':measured?'gate':'estimate'},now);
 officialWindow=null;pendingQueue.unshift(r);
 const current=runPairing===pairing;
 setMode('finished',current?'Saving '+fmt(t)+' · Run Analysis available.':'Saving run locally.');
 if(autoArmed&&!$('body').hidden)collapseLauncher();
 if(current){
  if(r.comparison.transient)rivals.hold(r.key,r.refs[0]);
  if(previewed)globalThis.DDPostRun?.confirmed(analysisData(r,t,true,r.estimated));
  else globalThis.DDPostRun?.present(analysisData(r,t,true,r.estimated));
 }
 if(r.comparison.transient)r.refs=[];
 saveAuto(r);
}
async function saveAuto(r){
 if(r.durable||savingResults.has(r.key))return;
 const owner=captureOwners.get(r);
 savingResults.add(r.key);
 try{
  const v=await life.send({type:'dd-save',run:makeRun(r,r.t,r.estimated),captureLink:owner.link,shareCapture:r.shareCapture});
  if(!v||v.error)throw Error(v?.error||'No database reply');
  r.durable=true;pendingQueue=pendingQueue.filter(x=>x!==r);showPending();
  if(owner!==pairing)return;
  if(mode==='finished')L('msg').textContent='Saved · '+fmt(r.t);
  if(v.autoShare)event('auto-share',v.autoShare);
  globalThis.DDPostRun?.saved?.(r.key,v.share,v.record);
  // ddRunRevision already invalidated the cache when the local save committed.
 }catch(e){
  event('live-save-error',{message:e.message});
  if(owner===pairing&&mode==='finished')L('msg').textContent='Autosave failed · retrying: '+e.message;
  life.timeout(()=>saveAuto(r),3000);
 }finally{savingResults.delete(r.key);}
}

async function confirmResult(official,r=pendingResult){const owner=captureOwners.get(r);if(owner!==pairing||!r||!pendingQueue.includes(r)||savingResults.has(r.key))return false;if(!Number.isFinite(official)||Math.abs(official-r.t)>1||official<=r.crossings[3]){L('msg').textContent='Enter official MM:SS:CS within 1 s of estimate.';return false;}savingResults.add(r.key);showPending();const run=makeRun(r,official);if(!E.sectors(run,r.gates).valid){L('msg').textContent='Invalid sectors · not saved.';savingResults.delete(r.key);showPending();return false;}try{const response=await life.send({type:'dd-save',run,captureLink:owner.link});if(response?.error||!response)throw Error(response?.error||'No database reply');pendingQueue=pendingQueue.filter(x=>x!==r);if(officialWindow===r)officialWindow=null;showPending();if(owner!==pairing)return true;globalThis.DDPostRun?.confirmed(analysisData(r,official,true));if(mode==='finished')L('msg').textContent='Confirmed & saved · '+fmt(official);return true;}catch(e){if(owner===pairing)L('msg').textContent='Save failed · '+e.message;return false;}finally{savingResults.delete(r.key);showPending();}}
L('discard').onclick=()=>{const r=pendingResult;if(!r||savingResults.has(r.key))return;if(!r.durable){L('msg').textContent='Estimate not yet saved · confirm or retry.';return;}pendingQueue=pendingQueue.filter(x=>x!==r);if(officialWindow===r)officialWindow=null;showPending();L('msg').textContent='Estimate kept · confirm later in Dashboard.';if(autoArmed&&mode!=='armed'&&mode!=='running')collapseLauncher();};L('save').onclick=()=>confirmResult(parseTime(L('official').value));for(const b of $('timingPanel').querySelectorAll('[data-adjust]'))b.onclick=()=>{if(!pendingResult)return;const v=parseTime(L('official').value)??pendingResult.t;L('official').value=fmt(Math.round(v*100)/100+Number(b.dataset.adjust)/100);};for(const kind of ['keydown','keyup','keypress'])ch.addEventListener(kind,e=>e.stopPropagation());L('cancel').onclick=()=>{joinIntent=null;domGo=null;fallbackGuard.veto(performance.now());domGate?.reset();domGate?.baseline(domSnapshot);event('dom-race-reset',{reason:'manual cancel'});setMode('idle','Cancelled · join again with Enter / UP.');showDelta(null,performance.now(),true);};
function arm(auto=false,source='telemetry'){if(!ld||mode==='armed'||mode==='running')return;const detectedCar=currentCar();if(!detectedCar)return;if(loadedCar!==detectedCar||!carLoaded){carLoaded=false;carRuns=[];refSelections={};sessionModes={};loadedCar=detectedCar;event('live-reference-unavailable',{car:detectedCar});}preview=false;C('preview').textContent='Preview HUDs';C('previewRange').hidden=true;autoArmed=auto;armedSource=source;armedAt=performance.now();armedAwaySince=null;armedLastValid=armedAt;armedLastNear=armedAt;armedCar=currentCar();officialWindow=null;makeComparison(true,auto&&L('dir').value==='auto'?E.detectDirection(latest?.pos,ld.config.tracks,85):currentDirection());match=null;go=null;prevThrottle=Number(latest?.throttle)||0;prevPoint=null;lastStep=0;lastMatch=null;provisionalFinish=null;finishReport=null;uiInitiallyVisible=resultVisible();runPoints=[];event('live-arm',{direction:L('dir').value,comparison:L('comparison').value,references:cmp?.online?[]:cmp?.sources??[]});setMode('armed',activeDir?'Joined · '+activeDir+' · waiting for GO.':'Waiting for start position.');showDelta(Number.isFinite(cmp?.duration)?0:null,performance.now(),true);if(auto&&!$('body').hidden)collapseLauncher();};
const sessionReset=life.send({type:'dd-session-reset'}).catch(()=>{});
Promise.all([sessionReset.then(()=>life.send({type:'get-timing-data'})),life.get(['ddTimingHUDV1','ddConfirmedRunsV1'])]).then(([r,store])=>{if(!r?.data)throw Error('Missing dataset');ld=r.data;saved=Array.isArray(store.ddConfirmedRunsV1)?store.ddConfirmedRunsV1:[];settings={...settings,...store.ddTimingHUDV1};let migratedPos=false;for(const k of ['sectorsPos','deltaPos']){const p=settings[k];if(Array.isArray(p)&&p[2]?.endsWith('Px')){settings[k]=[p[0],Math.max(0,Math.min(1,p[1]/1440)),p[2]==='bottomPx'?'bottomNorm':'topNorm'];migratedPos=true;}}if(migratedPos)persistSettings();design={...designDefaults,...settings.design,ddead:0};syncDesign();if(!store.ddTimingHUDV1?.autoMigration){settings.direction='auto';settings.autoMigration=true;persistSettings();}L('dir').value=['uphill','downhill','auto'].includes(settings.direction)?settings.direction:'auto';L('comparison').value=['optimal','selected'].includes(settings.comparison)?settings.comparison:'best';restorePos();for(const dir of ['downhill','uphill']){const recent=saved.filter(r=>r.direction===dir).at(-1);if(recent)dirLast[dir]=recent.duration;}makeComparison();setMode('idle','Ready · automatic Deadfall Junction detection.');loadCar();}).catch(e=>setMode('idle','Timing setup failed: '+e.message+' · reload extension and game.'));
liveTimingFrame=function(m,now){
 if(mode!=='armed'&&mode!=='running')return;
 // The HUD may still update during the short display delay, but no
 // later sample can change the capture or cancel a measured finish.
 const pastGate=provisionalFinish!==null;
 if(mode==='running')finishClock.sample(m,(now-go)/1000);
 if(mode==='running'&&currentCar()!==runCar?.model){
  if(!pastGate)setMode('idle','Car changed · cancelled.');
  return;
 }
 if(mode==='running'&&!pastGate&&runCar?.shareReady&&
    (m.events?.resets!==baseResets||m.carKey!==runCar.key))runCar.shareReady=false;
const pos=m.pos;if(!Array.isArray(pos)||pos.length<3||!pos.slice(0,3).every(Number.isFinite))return;const throttle=Number(m.throttle)||0;if(mode==='armed'){
// Freeze the joined direction; a countdown can briefly interrupt the stream,
// reposition the car, or emit a non-driving snapshot. Never disarm on one frame.
if(!liveGates||!cmp)return;
const g=liveGates[0].center, dist=Math.hypot(pos[0]-g[0],pos[1]-g[1],pos[2]-g[2]);
const v=m.speed,rpm=m.rpm,gear=m.gear;
if(m.state?.world===false||m.car===false||!Number.isFinite(v)||v<0||!Number.isFinite(rpm)||rpm<=0)return;
if(currentCar()&&armedCar&&currentCar()!==armedCar){setMode('idle','Car changed while waiting · cancelled.');showDelta(null,now,true);return;}
armedLastValid=now;
if(dist>85){if(armedAwaySince===null){armedAwaySince=now;event('live-wait-away',{direction:activeDir,distance:dist});}if(now-armedAwaySince>12000){setMode('idle','Start area left for 12 s · waiting for next race.');showDelta(null,now,true);}return;}
if(armedAwaySince!==null){event('live-wait-resumed',{direction:activeDir,awayMs:now-armedAwaySince,distance:dist});armedAwaySince=null;}
const gap=now-armedLastNear;armedLastNear=now;
const rising=prevThrottle<.5&&throttle>=.5;prevThrottle=throttle;
// The external event releases throttle at GO. Neutral is the usual launch,
// but real recordings also have first gear at the first throttle frame.
const domConfirmed=armedSource==='panel'&&!!domGo;
if((armedSource==='panel'?!domConfirmed:(!fallbackGuard.allows(domGate)||!rising))||(domConfirmed&&(!Number.isFinite(gear)||gear<0))||v>8||m.state?.countdown===true||currentCar()!==armedCar){if(rising)event('live-go-rejected',{direction:activeDir,speed:v,gear,rpm,distance:dist,carLoaded,countdown:m.state?.countdown===true});return;}
const panelGo=domConfirmed?domGo.goAt:null;runStartMethod=domConfirmed?'Visible Canyon live clock + corroborating panel sequence and telemetry':'Guarded telemetry/GPS fallback · throttle edge at GO';domGo=null;
event('live-start-trigger',{direction:activeDir,speed:v,gear,rpm,distance:dist,previousNearGapMs:gap},now);
runGuard.start(domConfirmed);lastInvalidation=null;lastDeltaState=null;deltaHUDStart=[];deltaPaintSignature='';match=cmp.stepper(0);go=Number.isFinite(panelGo)?Math.min(now,panelGo):now;lastStep=0;runContext=DDRaceContext.start(m);finishContext=null;runCar={model:armedCar,shareReady:domConfirmed&&Number.isFinite(m.carKey)&&Number.isSafeInteger(m.events?.resets)&&m.events.resets>=0,key:m.carKey??carInfo?.carKey,name:carInfo?.carModel===loadedCar&&carInfo?.carKey===m.carKey?carInfo?.name:undefined,info:carInfo?.carModel===loadedCar&&carInfo?.carKey===m.carKey?carInfo:null};runDriver=driverName;runPairing=pairing;runDate=new Date().toISOString();runTelemetry=[];runTelemetryAt=-Infinity;launchPos=pos.slice(0,3);event('live-go',{direction:activeDir,comparison:cmp.mode,ecoDelta:displayBudget.deltaMode==='Eco',deltaMode:displayBudget.deltaMode,source:armedSource==='panel'?'canyon-panel':'telemetry-gps-fallback'},now);baseResets=Number(m.events?.resets)||0;setMode('running','GO · reference matching');showDelta(Number.isFinite(cmp.duration)?0:null,now,true);event('delta-visibility',{barHidden:design.dHideBar,textHidden:design.dHideText,deadband:0,opacity:design.dopacity,masterOpacity,hudHidden,reference:Number.isFinite(cmp.duration)},now);updateReady();if(!$('body').hidden)collapseLauncher();
finishClock=DDRaceContext.finishClock(m);
}
const t=(now-go)/1000;
const reset=(Number(m.events?.resets)||0)-baseResets;
if(!pastGate){
 runContext?.sample(m);
 if(t>360){invalidateRun('hard-time-limit',now);return;}
 if(prevPoint&&reset!==prevPoint[6]){
  event('live-reset',{reset,elapsed:t},now);
  showDelta(null,now,true);
 }
}
if(now-lastStep<20&&lastStep!==0)return;
lastStep=now;
const p=[t,...pos.slice(0,3),m.speed,m.airborne?1:0,reset];
if(pastGate){
 if(finishPreview)return;
 if(reset===prevPoint[6]&&m.carKey===runCar.key)showDelta(match.step(p).delta,now);
 return;
}
if(now-runTelemetryAt>=20&&runTelemetry.length<60000){
 runTelemetryAt=now;
 runTelemetry.push(compact(m,now,t*1000));
}
runPoints.push(p.map(x=>Math.round(x*10000)/10000));
const old=lastMatch?.crossings.length??0;
lastMatch=match.step(p);
if(prevPoint&&prevPoint[6]===p[6]&&lastMatch.crossings.length===4){
 const cross=E.cross(prevPoint,p,liveGates[5]);
 if(cross!==null){
  provisionalFinish=cross;
  finishContext={...runContext.snapshot(true),...DDWeek.atCrossing(t,cross)};
  if(finishClock.waiting(t,cross+.01)){finishLive(now);return;}
 }
}
prevPoint=p;const launching=lastMatch.reason.startsWith('Launch');const displayDelta=launching&&Number.isFinite(cmp.duration)?0:lastMatch.delta;if(provisionalFinish===null){const abort=runGuard.delta(displayDelta,now,t,cmp.duration,lastMatch.reason==='Matched');if(abort){invalidateRun(abort,now,displayDelta);return;}}const deltaState=Number.isFinite(displayDelta)?'valid':'unmatched';if(deltaState!==lastDeltaState){lastDeltaState=deltaState;event('delta-reference-state',{state:deltaState,reason:lastMatch.reason,elapsed:t,barHidden:B('bar').hidden||B('bar').classList.contains('anchor-only'),hostDisplay:dh.style.display,muted:dh.hasAttribute('data-dd-muted')},now);}showDelta(displayDelta,now,t===0||old!==lastMatch.crossings.length);if(recording&&now-lastTrace>=200&&liveTrace.length<3000){lastTrace=now;liveTrace.push([num(now-started.perf),num(m.time),num(t),num(displayDelta),num(lastMatch.referenceTime),lastMatch.sector,launching?'Launch — waiting for movement':lastMatch.reason]);}if(old!==lastMatch.crossings.length)splits(lastMatch.crossings,null);if(now-lastPaint<2){const msg=L('msg'),text=launching?'Launch · waiting for movement':provisionalFinish!==null?'Finish gate passed · confirm official time':`S${lastMatch.sector+1}/5 · ${lastMatch.reason}`;if(msg.textContent!==text)msg.textContent=text;}}
// Read-only keyboard / gamepad intent. No preventDefault, stopPropagation, simulated inputs or game changes.
let joinIntent=null,editorFrame=null;
// Primary Canyon panel is always on. A single guarded v11 fallback is allowed only for a fresh attempt without a recognized panel.
let lastDeltaState=null;
const domMode=true,fallbackGuard=new DDRaceDOM.FallbackGuard(),runGuard=new DDRaceDOM.RunGuard();let lastInvalidation=null;let armedSource=null,domGate=null,domStop=null,domGo=null,domSnapshot=null,runStartMethod='Throttle edge at GO (external event)';
function invalidateRun(reason,now,delta=null){if(mode!=='running'||provisionalFinish!==null)return false;
 const elapsed=(now-go)/1000;lastInvalidation={reason,elapsed,delta:Number.isFinite(delta)?delta:null,direction:activeDir,source:runStartMethod};event('live-invalidated',lastInvalidation,now);joinIntent=null;domGo=null;fallbackGuard.veto(now);domGate?.reset();domGate?.baseline(domSnapshot);officialWindow=null;match=null;go=null;prevPoint=null;lastMatch=null;runPoints=[];runTelemetry=[];runGuard.start(false);
 const why=reason==='canyon-clock-ended'?'Canyon clock ended':reason==='hard-time-limit'?'Run timed out':'+45 s limit';setMode('idle','Run invalidated · '+why+' · not saved.');showDelta(null,now,true);updateReady();return true;
}
function clearDOM(reason){if(domStop)domStop();domStop=null;domGate=null;domGo=null;domSnapshot=null;panelHealth={state:'stopped'};if(reason)event('dom-race-reset',{reason});}
life.cleanup(()=>clearDOM());
function handlePanelChange(change,snapshot,now){if(!change)return;const gate=domGate;event('dom-panel-state',{change,phase:gate.phase,seconds:snapshot?.seconds??null},now);
 if(change==='joined'){
  gate.rememberLobby(latest,canyonGrid(latest));
  rivals?.hide('canyon');joinIntent={at:now,source:'Canyon panel',closing:false,uiConfirmedAt:now,lockSince:null,lockLast:null};L('msg').textContent='Canyon joined · waiting for Get ready.';}
 if(change==='resumed-ready'&&joinIntent){joinIntent.readyDir=null;joinIntent.readyEvidenceAt=null;L('msg').textContent='Canyon lobby restored · waiting for live clock.';}
 if(change==='ready')L('msg').textContent='Canyon Get ready · waiting for live clock.';
 if(change==='cancelled'||change==='live-rejected'){fallbackGuard.veto(now);joinIntent=null;L('msg').textContent='Canyon start cancelled or not verified.';}
 updateReady();}
function beginDOM(){clearDOM();domGate=new DDRaceDOM.Gate();const gate=domGate;
 try{domStop=DDRaceDOM.watch(document,life.guard((snapshot,now,initial)=>{if(gate!==domGate||!life.active)return;domSnapshot=snapshot;fallbackGuard.observe(snapshot,now);
 if(mode==='running'){
  if(snapshot?.phase==='live' && provisionalFinish===null)
   runGuard.panel(snapshot,now,(now-go)/1000,document.hidden||joinBlocked(latest)||latest?.state?.hudHidden===true||latest?.hud?.raceHidden===true);
  return;
 }
 if(snapshot&&mode==='armed'&&armedSource==='telemetry'){setMode('idle','Canyon panel superseded fallback arm.');joinIntent=null;domGo=null;event('fallback-preempted',{phase:snapshot.phase},now);}
 if(initial){gate.baseline(snapshot?.phase==='waiting'?null:snapshot);event('dom-panel-baseline',{phase:snapshot?.phase??null},now);if(snapshot?.phase!=='waiting')return;}
 if(joinBlocked(latest)||gate.suspended)return;
 handlePanelChange(gate.observe(snapshot,now),snapshot,now); }),undefined,life.guard((summary,now)=>{
  if(gate!==domGate||!life.active)return;
  panelHealth=summary;event('dom-panel-health',summary,now);
 }));}catch(e){panelHealth={state:'watcher-error'};event('dom-detector-unavailable',{message:String(e?.message||e)});life.report(e);}
}
function canyonGrid(m){
 return ld&&m?.track===7007&&Array.isArray(m.pos)?E.detectDirection(m.pos,ld.config.tracks,85):null;
}
function domFrame(m,now){const g=domGate;if(!g||!ld||mode==='running'||mode==='armed')return;
 if(joinIntent?.source==='Canyon panel'){
  if(!g.lobby)g.rememberLobby(m,canyonGrid(m));
  const reason=g.interruptionReason(m,domSnapshot,now);
  if(reason||g.interruption||g.lobby?.redraw){
   const change=g.lobbyFrame(m,domSnapshot,now,canyonGrid(m),reason);
   if(change==='suspended'){event('dom-race-suspended',{reason},now);updateReady();}
   else handlePanelChange(change,domSnapshot,now);
   if(g.suspended||change==='cancelled')return;
  }
 }
 if(m.state?.photo===true||m.state?.drone===true){if(g.suspend()){event('dom-race-suspended',{reason:'photo/drone mode'},now);updateReady();}return;}
 if(g.suspended){if(joinBlocked(m))return;handlePanelChange(g.resume(domSnapshot,now),domSnapshot,now);}
 if(g.expire(now)){fallbackGuard.veto(now);joinIntent=null;event('dom-race-reset',{reason:'panel missing or timed out'},now);updateReady();return;}
 if(!joinIntent||g.phase!=='live')return;
 if(joinBlocked(m)||resultVisible()||m.car===false||m.track!==7007)return;
 const dir=E.detectDirection(m.pos,ld.config.tracks,85);if(!dir||(L('dir').value!=='auto'&&L('dir').value!==dir)||!currentCar())return;
 const evidence=g.frame(m,now);if(!evidence)return;
 event('dom-race-go-confirmed',{direction:dir,...evidence},now);arm(true,'panel');if(mode==='armed'){domGo=evidence;joinIntent=null;}else{joinIntent=null;event('dom-race-reset',{reason:'arm unavailable'},now);}
}
const readyHost=document.createElement('div');readyHost.id='bvr-ready-status';life.own(readyHost);readyHost.style.cssText='position:fixed;top:clamp(58px,6vh,100px);left:50%;transform:translateX(-50%);z-index:2147483646;display:none;pointer-events:none';const rr=readyHost.attachShadow({mode:'closed'});rr.innerHTML=`<style>:host{all:initial}:host([data-dd-muted]) section{visibility:hidden}section{opacity:var(--dd-master-opacity,1);font:600 clamp(14px,1.1vw,22px) system-ui;color:#e5e9ef;background:#171c24f5;border:1px solid #ffffff36;border-top:2px solid #70df98;border-radius:12px;padding:clamp(12px,1vw,22px) clamp(16px,1.25vw,28px);box-shadow:0 5px 20px #0008;min-width:min(260px,75vw)}strong{display:block;color:#70df98;letter-spacing:.7px;margin-bottom:8px;white-space:nowrap}section[data-joining] strong{color:#f3cf75;margin-bottom:0}section[data-joining] strong~*{display:none!important}section[data-joining]{border-top-color:#f3cf75}button{font:600 12px system-ui;border-radius:7px;padding:8px 15px;flex:1}label[hidden]{display:none!important}kbd{margin-left:auto;background:#283344;border-radius:4px;padding:2px 6px}strong{font-size:clamp(14px,1vw,19px)}span{display:block;color:#c5cfdb;font-size:clamp(13px,.8vw,18px);margin-bottom:3px}b{display:block;font:800 clamp(25px,1.65vw,38px) ui-monospace,monospace;font-variant-numeric:tabular-nums;letter-spacing:.6px}</style><section><small style="font:700 10px system-ui;letter-spacing:2px;color:#91a9bf">RACE STATUS</small><strong id="heading"></strong><span id="label"></span><b id="time"></b><div style="display:flex;gap:6px;margin-top:8px;pointer-events:auto"><button id="readybest" style="cursor:pointer">Best</button><button id="readyoptimal" style="cursor:pointer">Optimal</button></div><label id="jumpchoice" style="display:flex;align-items:center;gap:7px;margin-top:10px;font-size:12px;pointer-events:auto"><input type="checkbox" id="jumpcheck"> Include runs with jump <kbd id="jumpkey">F</kbd></label><small id="refkey" style="display:block;color:#a9bfd5;font:10px system-ui;margin-top:8px"></small></section>`;life.mountOverlay(readyHost);registerQuick(readyHost);const placeReady=DDPopup.bind(readyHost,rr.querySelector('small'),'race');rr.querySelector('small').style.pointerEvents='auto';rr.querySelector('small').style.display='block';
// Readiness is visual only: do not arm or relax the GO detector. A fresh brake
// lock after a join input is enough for the early waiting banner, even before neutral.
let readySignature='';
// Official menu/paused state, not the game's DOM. A key alone never opens Ready.
function joinBlocked(m){const st=m?.state;return !!(st&&(st.menu===true||st.paused===true||st.world===false||st.photo===true||st.drone===true||st.skate===true||st.replay===true||st.cutscene===true));}
const JOIN_WINDOW_MS=2500,CAUTIOUS_LOCK_MS=4000;
let lastLobbyExit=null;
function freshJoinLock(j){return j.brakeBaseline<.2&&j.lockSince!==null&&j.lockSince-j.at<=JOIN_WINDOW_MS;}
// Without a readable clock, require an observed transition into a stable grid lock.
function lockQualified(j){
 return j.lockSince!==null&&j.lockLast-j.lockSince>=(freshJoinLock(j)&&!j.quickRejoin?2800:CAUTIOUS_LOCK_MS);
}
function inStartGrid(pos,gate){
 const [x,y,z]=pos.map((n,i)=>n-gate.center[i]),[nx,ny]=gate.normal;
 return Math.abs(x*nx+y*ny)<=12&&Math.abs(x*ny-y*nx)<=gate.width/2&&Math.abs(z)<=5;
}
let readyBusy=false;
for(const [id,choice] of [['readybest','best'],['readyoptimal','optimal']])rr.getElementById(id).addEventListener('click',async e=>{e.stopPropagation();if(readyBusy||mode==='running'||!carLoaded||rr.querySelector('[data-joining]'))return;const dir=mode==='armed'?activeDir:joinIntent?.readyDir,car=currentCar();if(!dir||!car||loadedCar!==car)return;rivals?.local();readyBusy=true;const owner=pairing,key=car+'|'+dir,previous=sessionModes[key];sessionModes[key]={mode:choice};makeComparison(false,dir);readySignature='';try{const res=await life.send({type:'dd-session-ref',car,direction:dir,mode:choice});if(owner!==pairing)return;if(res?.error)throw Error(res.error);sessionModes[car+'|'+dir]={mode:choice};if(mode!=='running'&&currentCar()===car){makeComparison(false,dir);readySignature='';updateReady();}}catch(e){if(owner!==pairing)return;if(previous)sessionModes[key]=previous;else delete sessionModes[key];if(mode!=='running'&&currentCar()===car)makeComparison(false,dir);life.report(e)}finally{if(owner===pairing)readyBusy=false}});
function updateReady(){
 const j=joinIntent,now=performance.now(),m=latest;
 // Keep the selected reference while a game overlay temporarily covers the lobby.
 if(domGate?.interruption){readyHost.style.display='none';globalThis.__ddReadyVisible=false;return;}
 const live=!!ld&&!!m&&now-lastCar<1500&&m.state?.world!==false&&m.car!==false&&!resultVisible()&&!joinBlocked(m);
 const candidate=live&&j&&!j.closing&&now-j.at<=(j.source==='Canyon panel'?95000:60000)&&mode!=='running'?E.detectDirection(m.pos,ld.config.tracks,85):null;
 const near=candidate&&(L('dir').value==='auto'||L('dir').value===candidate)&&Number(m.speed)<=.35;
 const currentLock=near&&j.lockDir===candidate&&j.lockSince!==null&&j.lockLast!==null&&now-j.lockLast<400&&j.releaseAt===null&&Number(m.brake)>=.85&&!m.airborne;
 const fresh=currentLock&&freshJoinLock(j);
 // Joining is provisional. Only a qualified lock or the game can confirm Ready.
 if(j){const evidence=!!(candidate&&(j.uiConfirmedAt!==null||(fallbackGuard.allows(domGate)&&currentLock&&(fresh&&j.lockLast-j.lockSince>=180||j.lockReported))));
  if(evidence){j.readyDir=candidate;j.readyEvidenceAt=now;}
  // Debounce suspension/hydraulic movement or short telemetry gaps. Never
  // alternate Joining/Ready every frame; a lost lobby requires new evidence.
  if(j.readyDir&&(joinBlocked(m)||now-j.at>(j.source==='Canyon panel'?95000:60000)||(!evidence&&now-j.readyEvidenceAt>2000))){j.readyDir=null;}
 }
 const dir=live&&mode==='armed'?activeDir:live&&j?.readyDir&&joinIntent===j&&mode!=='running'?j.readyDir:null;
 const waiting=!!dir;
 if(!waiting||(domMode&&domGate?.suspended)||(domMode&&domGate?.missingAt!==null&&domGate?.missingAt!==undefined)){if(!waiting&&(!j||j.closing||live||joinBlocked(m)||m?.car===false||resultVisible())){rivals?.hide('canyon');if(mode!=='running'&&cmp?.online)makeComparison(false,activeDir)}readyHost.style.display='none';globalThis.__ddReadyVisible=false;readySignature='';return;}
 const available=carLoaded&&loadedCar===currentCar();const confirmed=mode==='armed'||j?.uiConfirmedAt!=null||!!j?.lockReported;
 // Join intent alone must never expose or change a reference.
 if(!confirmed){
  if(readySignature!=='joining|'+dir){
   readySignature='joining|'+dir;
   rr.querySelector('section').setAttribute('data-joining','');
   rr.getElementById('heading').textContent='JOINING '+dir.toUpperCase()+'…';
   for(const id of ['label','time','refkey'])rr.getElementById(id).textContent='';
   for(const id of ['readybest','readyoptimal','jumpcheck'])rr.getElementById(id).disabled=true;
   event('ready-status',{direction:dir,phase:'joining',label:null,duration:null});
  }
  readyHost.style.display='block';placeReady();globalThis.__ddReadyVisible=true;return;
 }
 rr.getElementById('jumpcheck').disabled=false;
 globalThis.DDPostRun?.releaseGuest?.();
 if(available)rivals?.ready(loadedCar,dir,includeJump,()=>{
  if(mode==='running')return;
  makeComparison(false,dir);readySignature='';updateReady();
 },ld.config.tracks[dir].gates);
 const sig=[dir,waiting,confirmed,available,includeJump,loadedCar,carRuns.length,L('comparison').value,refSelections[loadedCar+'|'+dir]].join('|');
 if(sig!==readySignature){readySignature=sig;if(mode!=='armed'&&available)makeComparison(false,dir);const ref=available||mode==='armed'?cmp:null;const section=rr.querySelector('section');section.removeAttribute('data-joining');rr.getElementById('heading').textContent='READY FOR '+dir.toUpperCase();const label=ref?.online?.title||(ref?.defaultReference?'Default Benchmark':!available&&mode!=='armed'?'Loading reference…':!Number.isFinite(ref?.duration)?'No reference · first run':ref.mode==='optimal'?'Optimal Lap':ref.mode==='selected'?'Custom Lap':'Best Lap');rr.getElementById('label').textContent='Reference · '+label+(dir==='downhill'&&ref?.sources?.length?' · '+(ref.mode==='optimal'?(includeJump?'All routes':'No Jump only'):(DDRoute.classify(ref.online||carRuns.find(r=>r.id===ref.sources[0]))==='jump'?'Jump':DDRoute.classify(ref.online||carRuns.find(r=>r.id===ref.sources[0]))==='road'?'No Jump':'Unknown route')):'');rr.getElementById('time').textContent=!available&&mode!=='armed'?'Loading…':Number.isFinite(ref?.duration)?fmt(ref.duration).replace(/:(\d{2})$/,'.$1'):'No Time Recorded';event('ready-status',{direction:dir,phase:'ready',label:ref?.online?'One-race reference':label,duration:ref?.online?null:ref?.duration??null});}
 readyHost.style.display='block';placeReady();rr.getElementById('jumpchoice').hidden=dir!=='downhill';rr.getElementById('jumpcheck').checked=includeJump;rr.getElementById('jumpkey').textContent=popupKey;rr.getElementById('refkey').textContent=DDPopup.prefs.referenceKey+' · Switch Best / Optimal';globalThis.__ddReadyVisible=true;for(const [id,choice] of [['readybest','best'],['readyoptimal','optimal']]){const b=rr.getElementById(id);b.disabled=!available||readyBusy;b.setAttribute('aria-pressed',String(!cmp?.online&&((sessionModes[loadedCar+'|'+dir]?.mode==='custom'&&!carRuns.some(r=>r.id===sessionModes[loadedCar+'|'+dir]?.id&&(dir!=='downhill'||DDRoute.allowed(r,includeJump)))?'best':sessionModes[loadedCar+'|'+dir]?.mode||'best'))===choice));b.style.background=b.getAttribute('aria-pressed')==='true'?'#457457':'#303844';b.style.color='#fff';b.style.border='1px solid #ffffff36';}
}
function setJump(v){if(mode==='running'||mode==='armed')return;rivals?.local();includeJump=!!v;const dir=joinIntent?.readyDir||currentDirection();if(dir==='downhill'){const key=loadedCar+'|'+dir;if(sessionModes[key]?.mode==='custom'&&!carRuns.some(r=>r.id===sessionModes[key].id&&DDRoute.allowed(r,includeJump))){sessionModes[key]={mode:'best'};life.send({type:'dd-session-ref',car:loadedCar,direction:dir,mode:'best'}).catch(life.report);}makeComparison(false,dir);}readySignature='';life.set({ddIncludeJump:includeJump}).catch(life.report);updateReady();}
rr.getElementById('jumpcheck').onchange=e=>setJump(e.target.checked);
life.get(['ddIncludeJump','ddRunAnalysisKey']).then(s=>{includeJump=s.ddIncludeJump!==false;popupKey=DDPopup.key(s.ddRunAnalysisKey,'F');readySignature='';});
life.storageOn((c,a)=>{if(a!=='local')return;if(c.ddRunAnalysisKey)popupKey=DDPopup.key(c.ddRunAnalysisKey.newValue,'F');if(c.ddIncludeJump){includeJump=c.ddIncludeJump.newValue!==false;if(mode!=='running'&&mode!=='armed'&&ld){makeComparison(false);readySignature='';}}});
life.on(window,'keydown',e=>{if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.composedPath().some(x=>x instanceof Element&&x.matches('input,textarea,select,[contenteditable=true],[role=textbox]'))||readyHost.style.display==='none'||(joinIntent?.uiConfirmedAt==null&&!joinIntent?.lockReported)||editorFrame||mode==='running'||mode==='armed')return;if(e.key.toUpperCase()===popupKey.toUpperCase()&&joinIntent?.readyDir==='downhill'){e.preventDefault();e.stopImmediatePropagation();setJump(!includeJump);}else if(e.key.toUpperCase()===DDPopup.prefs.referenceKey.toUpperCase()){e.preventDefault();e.stopImmediatePropagation();rr.getElementById(sessionModes[loadedCar+'|'+joinIntent?.readyDir]?.mode==='optimal'?'readybest':'readyoptimal').click();}},true);
life.interval(updateReady,100);
// Join input is only a candidate, not confirmation. A normal stationary free-roam car
// has the same RPM/speed as a car waiting in the external Deadfall event.
// A official race signal was recorded ~2.9 s before GO in a real run.
function joinUI(){const race=latest?.race?.name==='Deadfall Junction'&&latest?.state?.race===true;return {race:race&&!latest?.state?.finished,countdown:race&&latest?.state?.countdown===true,result:race&&latest?.state?.finished===true};}
function onJoinEnter(at,source='Enter'){
 diagEvent('join-input-received',{source,mode,editorOpen:!!editorFrame},at);
 if(mode==='running'||mode==='armed'||editorFrame||joinBlocked(latest)){rejectStart(mode==='running'||mode==='armed'?'already-active':editorFrame?'settings-open':'game-state-blocked',{source,state:latest?.state},at);return;}
 if(latest?.track===4000){highway?.input(at,source);return;}
 const ui=joinUI();if(!fallbackGuard.begin(at,domGate)){event('dom-join-input-advisory',{source,phase:domGate?.phase},at);return;}if(ui.result){rejectStart('results-visible',{source},at);return;}
 // A second physical input may leave the external lobby. Confirm by brake release;
 // if the lock persists, keep the original evidence. Never reset a running lap.
 if(joinIntent&&joinIntent.lockSince!==null&&at-joinIntent.at<60000){const j=joinIntent;if(j.toggleAt===null&&j.releaseAt===null&&at-j.lockLast<=250&&Number(latest?.brake)>=.85){j.toggleAt=at;event('auto-join-toggle-pending',{source,direction:j.lockDir},at);return;}event('auto-join-replaced',{source,direction:j.lockDir},at);}
 joinIntent={at,source,closing:false,dir:null,stableSince:null,anchor:null,rpm:null,previousUI:ui,uiConfirmedAt:ui.countdown?at:null,brakeBaseline:Number(latest?.brake),lockSince:null,lockLast:null,lockDir:null,joinPos:latest?.pos?.slice(0,3),lockReported:false,toggleAt:null,releaseAt:null};
 event(source==='Enter'?'auto-join-enter':'auto-join-input',{source:source+' + read-only feed',brake:latest?.brake,gear:latest?.gear},at);
 L('msg').textContent='Join detected · waiting for race lock.';tryAutoArm(performance.now());updateReady();
}
// The selected gear is descriptive only. A lobby can hold any manual gear.
// A release can lead the throttle edge by several frames. No game DOM or memory reads.
joinLockFrame=function(m,now){
 domFrame(m,now);if(!fallbackGuard.allows(domGate)||mode==='armed'||mode==='running')return;
 const j=joinIntent;if(!j||j.closing||mode==='running'||mode==='armed'||!ld||now-j.at>60000)return;
 if(joinBlocked(m)){rejectStart('join-cancelled-game-state',{state:m.state},now);joinIntent=null;updateReady();return;}
 advanceGridLock(j,m,now);
};
// Keep release evidence identical on both tracks. Only Canyon may arm its timer here.
function advanceGridLock(j,m,now,highwayGrid=null){
 const b=Number(m.brake),v=Number(m.speed),rpm=Number(m.rpm),th=Number(m.throttle),gear=Number(m.gear);
 const dir=highwayGrid?'highway':E.detectDirection(m.pos,ld.config.tracks,85);
 const resetLock=()=>{j.lockSince=null;j.lockLast=null;j.releaseAt=null;j.toggleAt=null;j.lockDir=null;j.lockReported=false;};
 const fail=reason=>{rejectStart(reason,{dir,b,v,rpm,th,gear},now);resetLock();};
 if(!dir||(!highwayGrid&&L('dir').value!=='auto'&&L('dir').value!==dir))return fail('outside-start-or-direction-mismatch');
 if(m.track!==(highwayGrid?4000:7007)||m.state?.world!==true||m.car===false||m.airborne||v<0||
    ![b,v,rpm,th,...m.pos.slice(0,3)].every(Number.isFinite))return fail('invalid-lock-telemetry');
 if(j.lockDir&&j.lockDir!==dir)return fail('lock-direction-changed');
 if(!inStartGrid(m.pos,highwayGrid||ld.config.tracks[dir].gates[0]))return fail('outside-start-grid');
 if(j.lockSince!==null&&(now-j.lockLast>350||j.lockCar!==currentCar()||j.lockKey!==m.carKey||
    j.lockResets!==m.events?.resets||Math.hypot(...j.lockPos.map((n,i)=>n-m.pos[i]))>1)){
   return fail('lock-interrupted');
 }
 const locked=b>=.98&&th<.15&&v<=.35&&rpm>=500&&rpm<=1400;
 if(locked){
  if(j.lockSince===null){
   j.lockSince=now;
   // An already pressed brake by itself cannot distinguish parking from joining.
   const moved=j.joinPos&&Math.hypot(...j.joinPos.map((n,i)=>n-m.pos[i]))>=2;
   if(!freshJoinLock(j)&&!(moved&&now-j.at<=JOIN_WINDOW_MS))return fail('no-new-grid-lock');
   j.lockDir=dir;j.lockPos=m.pos.slice(0,3);j.lockCar=currentCar();j.lockKey=m.carKey;
   j.lockResets=m.events?.resets;j.releaseAt=null;j.lockReported=false;
   // An immediate rejoin after an observed exit can look like GO on release.
   // Require the longer lock only for that grid and car, never for a panel start.
   if(lastLobbyExit&&j.at-lastLobbyExit.at>JOIN_WINDOW_MS)lastLobbyExit=null;
   j.quickRejoin=!!lastLobbyExit&&j.at>=lastLobbyExit.at&&lastLobbyExit.dir===dir&&
     lastLobbyExit.car===j.lockCar&&lastLobbyExit.key===j.lockKey;
  }
  j.lockLast=now;
  if(j.toggleAt!==null&&now-j.toggleAt>750){event('auto-join-toggle-lock-retained',{direction:dir},now);j.toggleAt=null;}
  if(lockQualified(j)&&!j.lockReported){j.lockReported=true;event('auto-join-lock-qualified',{direction:dir,lockedMs:now-j.lockSince,gear,referenceReady:carLoaded},now);L('msg').textContent='Race lock detected · waiting for GO.';}
  return;
 }
 if(j.lockSince===null){rejectStart('waiting-for-brake-lock',{b,v,rpm,th,gear},now);return;}
 if(j.toggleAt!==null&&b<.35&&now-j.toggleAt<=750){
  lastLobbyExit={at:now,dir,car:j.lockCar,key:j.lockKey};
  event('auto-join-toggle-cancelled',{direction:dir,releaseDelayMs:now-j.toggleAt},now);
  if(highwayGrid)return 'cancel';
  joinIntent=null;L('msg').textContent='Lobby left · waiting for next join.';updateReady();return;
 }
 if(!lockQualified(j)){
  if(!j.quickRejoin)return fail('lock-not-qualified');
  event('auto-join-short-rejoin',{direction:dir,lockedMs:j.lockLast-j.lockSince,requiredMs:CAUTIOUS_LOCK_MS},now);
  if(highwayGrid)return 'cancel';
  joinIntent=null;L('msg').textContent='Rejoin not confirmed · waiting for next join.';updateReady();return;
 }
 // A held throttle, partial brake or stale release must not become an artificial GO.
 if(b>=.35||m.state?.countdown===true||resultVisible()||m.speedFwd<-.2)return fail('invalid-lock-release');
 if(j.releaseAt===null)j.releaseAt=now;
 if(now-j.releaseAt>250||v>8)return fail('lock-release-expired');
 if(th>=.5){
  event('auto-join-lock-release',{direction:dir,panelHealth,lockedMs:j.lockLast-j.lockSince,releaseDelayMs:now-j.releaseAt,gear,rpm,brake:b,throttle:th,referenceReady:carLoaded},now);
  if(highwayGrid)return 'go';
  arm(true);if(mode==='armed'){prevThrottle=0;joinIntent=null;}return;
 }
 rejectStart('waiting-for-go-conditions',{releaseAge:now-j.releaseAt,b,v,rpm,th,gear},now);
}
function tryAutoArm(now){
 if(domGate?.expire(now)){fallbackGuard.veto(now);joinIntent=null;event('dom-race-reset',{reason:'panel missing or timed out'},now);updateReady();}if(!fallbackGuard.allows(domGate))return;
 if(!joinIntent)return;
 const j=joinIntent;
 if(joinBlocked(latest)){rejectStart('join-cancelled-game-state',{state:latest?.state},now);joinIntent=null;updateReady();return;}
 if(now-j.at>60000||mode==='running'||mode==='armed'){if(now-j.at>60000)event('auto-join-expired',{direction:j.dir,car:currentCar(),uiConfirmed:!!j.uiConfirmedAt});joinIntent=null;return;}
 if(j.closing||j.toggleAt!==null)return;
 const ui=joinUI(),previous=j.previousUI;j.previousUI=ui;
 // A title already present at keypress (e.g. announcement) does not count.
 // Require a new title appearance or an explicit waiting/countdown label.
 if(!ui.result&&((ui.race&&!previous.race)||(ui.countdown&&!previous.countdown))){j.uiConfirmedAt=now;event('auto-join-ui-confirmed',{visibleDeadfall:ui.race,visibleCountdown:ui.countdown});}
 if(!ld||!latest||now-lastCar>750||latest.state?.world===false||latest.car===false||ui.result){rejectStart('waiting-for-valid-feed-or-dataset',{dataset:!!ld,feedAge:now-lastCar,result:ui.result},now);j.stableSince=null;return;}
 const d=E.detectDirection(latest.pos,ld.config.tracks,85);
 if(!d||(L('dir').value!=='auto'&&L('dir').value!==d)){j.stableSince=null;if(j.dir){event('auto-join-left-start',{direction:j.dir});joinIntent=null;}return;}
 const rpm=Number(latest.rpm),pos=latest.pos,still=Number(latest.speed)<=2.5&&Number(latest.throttle)<.1&&Number.isFinite(rpm)&&rpm>0&&rpm<1800;
 if(!still){j.stableSince=null;if(j.dir&&Number(latest.speed)>8){event('auto-join-drove-away',{direction:j.dir});joinIntent=null;}return;}
 if(j.stableSince===null||j.dir!==d||Math.abs(rpm-j.rpm)>100||Math.hypot(pos[0]-j.anchor[0],pos[1]-j.anchor[1])>4){j.stableSince=now;j.dir=d;j.anchor=pos.slice(0,3);j.rpm=rpm;}
 if(!loadingCar&&(!carLoaded||loadedCar!==currentCar()||referenceReload))loadCar('ready');
 if(now-j.stableSince<1500||j.uiConfirmedAt===null){rejectStart('waiting-for-official-race-signal',{stableMs:now-j.stableSince,uiConfirmed:j.uiConfirmedAt!==null,referenceReady:carLoaded},now);return;}
 event('auto-join-confirmed',{direction:d,source:j.source+' + stationary idle RPM + official race feed',stationaryMs:now-j.stableSince,speed:latest.speed,rpm,uiAgeMs:now-j.uiConfirmedAt});arm(true);if(mode==='armed')joinIntent=null;
}
beginDOM();
if(globalThis.__ddJoinInput){const early=globalThis.__ddJoinInput;early.handle=onJoinEnter;early.trace=(type,value,at)=>event(type,value,at);for(const x of early.traceQueue||[])diagEvent(x.type,x.value,x.at);early.traceQueue=[];if(early.last&&performance.now()-early.last<8000)onJoinEnter(early.last,early.lastSource||'Enter');early.last=0;early.lastSource=null;}else life.on(window,'keydown',e=>{if(!['Enter','ArrowUp'].includes(e.key)||e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;const path=e.composedPath();if(path.some(x=>x===host||x===ch||x===lh||x===dh||x===speedHost||x instanceof Element&&x.matches('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]')))return;onJoinEnter(performance.now(),e.key);},true);
life.interval(()=>tryAutoArm(performance.now()),100);
life.interval(()=>{if(mode!=='armed'||!autoArmed)return;const now=performance.now();const reason=now-armedAt>90000?'Lobby timed out after 90 s':now-armedLastValid>20000?'No valid start telemetry for 20 s':null;if(reason){setMode('idle',reason+' · waiting for next race.');showDelta(null,now,true);}else if(now-armedLastValid>750)L('msg').textContent='Joined · waiting for telemetry to resume';},250);
life.interval(()=>{if(ld&&mode!=='running'&&mode!=='armed')loadCar();if(ld&&!preview&&mode==='idle' &&L('dir').value==='auto'){const d=currentDirection();if(d!==activeDir)makeComparison(true,d);} },250);
// A restored backup changes storage in a separate extension page. Refresh all in-memory HUD settings,
// not just quick opacity, without writing stale settings back. Active runs keep their frozen reference.
let restorePending=false,restoreLoading=false;
async function applyRestoredHUD(){if(!restorePending||restoreLoading||!ld||mode==='armed'||mode==='running'||recording)return;restorePending=false;restoreLoading=true;try{const r=await life.get(['ddSpeedHudV2','ddSpeedHudV1','ddTimingHUDV1','ddMainMenuPos','ddDiagnosticsUI','ddMasterOpacity','ddHudHidden','ddHUDScale','ddEditorPrefs','ddVisualV1']);editorPrefs=r.ddEditorPrefs||{};visual=DDVisual.config(r.ddVisualV1);hudScale=Number(r.ddHUDScale)||100;if(flashDraft!==null)closeFlash(false);loadSpeedConfig(r);settings={direction:'auto',comparison:'best',autoMigration:true,autoArm:true,...r.ddTimingHUDV1};design={...designDefaults,...settings.design,ddead:0};L('dir').value=['auto','uphill','downhill'].includes(settings.direction)?settings.direction:'auto';L('comparison').value=['best','optimal','selected'].includes(settings.comparison)?settings.comparison:'best';const p=r.ddMainMenuPos;mainPos=Array.isArray(p)&&p[2]==='safe51'?p:null;drag=null;$('ui').checked=r.ddDiagnosticsUI!==false;$('uiStatus').textContent=$('ui').checked?'Read-only telemetry + Canyon panel':'Read-only telemetry + Canyon panel';masterOpacity=readMaster(r.ddMasterOpacity);hudHidden=r.ddHudHidden===true;applyQuick();syncDesign();refreshMenuLayout();restorePos();if(!preview)makeComparison();L('msg').textContent='Backup HUD settings restored.';}catch(e){L('msg').textContent='Backup settings changed. Reload the game to apply.';}finally{restoreLoading=false;}}
life.storageOn((changes,area)=>{if(area==='local'&&changes.ddSettingsRevision){restorePending=true;applyRestoredHUD();}});life.interval(applyRestoredHUD,500);
life.storageOn((changes,area)=>{
 if(area!=='local')return;
 if(changes.bvrSeason1BoardAutoRetryV1){
  queueNotified=true;
  armClockWake(changes.bvrSeason1BoardAutoRetryV1.newValue);
 }
 const retry=changes.bvrSeason1BoardAutoStatusV1?.newValue;
 if(retry){
  const {attempt,state,reason,clockSkewMs,clockUncertaintyMs,retryAfterMs}=retry;
  event('auto-share-retry',{attempt,state,reason,clockSkewMs,clockUncertaintyMs,retryAfterMs});
  globalThis.DDPostRun?.retryStatus?.(retry);
 }
 if(!changes.ddRunRevision)return;
 const board=changes.bvrSeason1Board;
 if(board&&(board.oldValue?.profile?.link!==board.newValue?.profile?.link||
    board.oldValue?.guestLink!==board.newValue?.guestLink))return; // pairingChanged owns this refresh
 referenceReload=true;
 if(mode!=='armed'&&mode!=='running'&&!loadingCar)loadCar('database');
});
life.interval(()=>{
 if(mode!=='running'&&mode!=='armed')return;
 const visible=resultVisible();
 if(!visible)uiInitiallyVisible=false;
 if(mode!=='running')return;
 const now=performance.now();
 if(now-lastCar>3000&&provisionalFinish===null){
  setMode('idle','Feed lost · run cancelled.');
  showDelta(null,now,true);return;
 }
 if(visible&&!uiInitiallyVisible&&!finishReport&&lastMatch?.crossings.length===4&&latest?.pos&&
    Math.hypot(latest.pos[0]-liveGates[5].center[0],latest.pos[1]-liveGates[5].center[1])<120){
  finishReport={at:now,context:{...runContext.snapshot(true),...DDWeek.stamp()}};
 }
 if(provisionalFinish!==null){
  finishLive(now);
  return;
 }
 // The result flag can precede the last telemetry sample. Give the gate
 // the same grace period. A flag alone can only produce a local estimate.
 if(finishReport&&now-finishReport.at>=FINISH_WAIT_MS){finishLive(now);return;}
 const abort=runGuard.panel(domSnapshot,now,(now-go)/1000,document.hidden||joinBlocked(latest)||latest?.state?.hudHidden===true||latest?.hud?.raceHidden===true);
 if(abort)invalidateRun(abort,now);
},25);

// Approved HUD editor runs in an extension-origin iframe. Only its messages are accepted.
let profileState=null,profileBusy=false,profileDirty=false,profileReady=false;let editorRaceState=false,editorBusy=false;let editorBaseline=null,editorFirst=false,editorInit=null,editorPrefs={},setupOffered=false;
const editorOrigin=life.getURL('').replace(/\/$/,''),styleNames=['Segment Outline','Digital Arcade','Sport Italic','Clean Racing','Slim Arcade','Retro LCD'];
// A unit change in another game tab updates the HUD and the open analysis.
life.storageOn((changes,area)=>{
 if(area!=='local'||!changes[key]||changes.ddSettingsRevision)return;
 const units=changes[key].newValue?.units==='mph'?'mph':'kmh';
 if(cfg.units===units)return;
 cfg.units=units;applySpeed();
 if(editorFrame){
  const before=editorBaseline?.values.units;
  const value=DDUnits.label;
  if(editorBaseline)editorBaseline.values.units=value;
  editorFrame.contentWindow?.postMessage({ddEditor:'units',before,value},editorOrigin);
 }
});
const copy=x=>JSON.parse(JSON.stringify(x));
function editorLayout({cfg,settings,design,visual,editorPrefs,hudScale,masterOpacity,hudHidden}){
 const g=effectiveGear(cfg),k=baseScale()*hudScale/100;
 const values={...cfg,...design,...visual,...racingLine?.settings(),...displayBudget,profileMode:profileState?.mode==='car'?'Each car keeps its own HUD settings':'One global HUD setting',master:masterOpacity,hide:hudHidden,hudScale,locked:false,unitLocked:editorPrefs.unitAttached!==false,gearLocked:editorPrefs.gearAttached!==false,deltaLinked:editorPrefs.deltaAttached!==false,descs:editorPrefs.descs===true,layoutLocked:!!editorPrefs.layoutLocked,key:DDPopup.key(editorInit?.ddRunAnalysisKey,'F'),...DDPopup.prefs,ui:$('ui').checked,units:cfg.units==='mph'?'mph':'km/h',font:styleNames[Number(cfg.font)-1]||styleNames[3],gearFont:styleNames[Number(g.font)-1]||styleNames[3],gearSize:g.size,gearOpacity:g.opacity,gearColor:g.color,snapSide:cfg.snapSide==='left'?'Left':'Right',dpos:design.dpos==='bottom'?'Bottom':'Top',orientation:design.orientation==='minus-left'?'− left / + right':'+ left / − right',dfont:capFont(design.dfont),sfont:capFont(design.sfont)};
function timingPosition(h,key,df,w,ht){let p=settings[key]||df,ww=w*k,hh=ht*k;const bottom=p[2]?.startsWith('bottom')||(!p[2]&&p[1]>.5),v=!p[2]&&bottom?1-p[1]:p[1];const off=p[2]?.endsWith('Norm')?v*innerHeight:p[2]?.endsWith('Px')?v*innerHeight/1440:v*Math.max(0,innerHeight-hh);return [(p[0]*Math.max(0,innerWidth-ww)+ww/2)/innerWidth,(bottom?innerHeight-off-hh/2:off+hh/2)/innerHeight];}
const positions={nit:[visual.nitX,visual.nitY],slip:[visual.slipX,visual.slipY],map:[visual.mapX,visual.mapY],rev:[visual.revX,visual.revY],speed:[cfg.x,cfg.y],delta:timingPosition(dh,'deltaPos',[.5,.10,'top'],design.dw,design.df+design.dh+14),sector:timingPosition(lh,'sectorsPos',[.025,.30,'top'],design.sw,design.sf*6+design.sg*5+20)};const offsets={unit:offsetFor('unit',cfg).map((v,i)=>v*k/(i?innerHeight:innerWidth)),gear:offsetFor('gear',cfg).map((v,i)=>v*k/(i?innerHeight:innerWidth)),deltaText:hasDeltaOffset(design)?[(design.dtextDX-design.dw/2)*k/innerWidth,(design.dtextDY-(design.df+design.dh)/2)*k/innerHeight]:[0,-.045]};
 return {values,positions,offsets};
}
function editorState(){
 const layout=editorLayout({cfg,settings,design,visual,editorPrefs,hudScale,masterOpacity,hudHidden});
 const info=carInfo&&carInfo.carModel===latest?.carModel&&carInfo.carKey===latest?.carKey?carInfo:null;
 const rpmMax=DDVisual.rpmScale(latest,info);
 const vehicle={info,rpmMax,rpmRedline:latest?.rpmRedline,gear:latest?.gear,
  shiftPoints:info?DDGearAssist.plan(info,latest.rpmMax).map(p=>p.target):[]};
 return {...layout,vehicle};
}
function capFont(v){return ({mono:'Mono',system:'System',arial:'Arial',condensed:'Condensed',impact:'Impact'})[v]||'Mono';}
function raceEditorActive(){return mode==='armed'||mode==='running'||!!highway?.active();}
function hideEditor(){if(!editorFrame)return;editorFrame.remove();editorFrame=null;editorBaseline=null;syncDriving();for(const h of [host,speedHost,lh,dh,revHost])h.style.visibility='';syncHUD();}
async function openEditor(first=false){await profileTick();if(editorFrame||(first&&(raceEditorActive()||recording||joinIntent)))return;editorInit=await life.get(['ddEditorPrefs','ddRunAnalysisKey','ddSetupGuideDone']);if(editorFrame||(first&&(raceEditorActive()||recording||joinIntent)))return;editorPrefs=editorInit.ddEditorPrefs||{};editorFirst=first;editorRaceState=raceEditorActive();collapseLauncher();const f=document.createElement('iframe');f.title='Bayview Racers HUD settings';f.src=life.getURL('hud-editor.html');f.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483647;background:transparent;';editorFrame=f;syncDriving();host.style.visibility='hidden';for(const h of [speedHost,lh,dh,revHost])h.style.visibility=raceEditorActive()?'':'hidden';life.mountOverlay(f);life.timeout(()=>{if(editorFrame===f&&!editorBaseline){hideEditor();L('msg').textContent='Settings failed to open. Try again.';}},4500);}
async function commitEditor(msg){if(!editorBaseline)return;const b=editorBaseline,v=msg.values||{},pos=msg.positions||{},off=msg.offsets||{},reset=!!msg.presetRequested,changed=k=>reset||v[k]!==b.values[k],moved=k=>reset||JSON.stringify(pos[k])!==JSON.stringify(b.positions[k]),offsetChanged=k=>reset||JSON.stringify(off[k])!==JSON.stringify(b.offsets[k]);const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;const color=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);const safePair=p=>Array.isArray(p)&&p.length===2&&p.every(x=>finite(x,-1,1));
 for(const [key,value] of Object.entries(DDGearAssist.settings(v))){
  if(Object.hasOwn(v,key)&&changed(key))cfg[key]=value;
 }
 const before=spacingSnapshot();for(const k of ['enabled','showUnit','gearEnabled','assist','up','down'])if(changed(k)&&typeof v[k]==='boolean')cfg[k]=v[k];for(const [k,min,max] of [['size',20,260],['opacity',10,100],['flashHz',.5,10]])if(changed(k)&&finite(v[k],min,max))cfg[k]=v[k];for(const k of ['color','flashColor'])if(changed(k)&&color(v[k]))cfg[k]=v[k];if(changed('font')&&styleNames.includes(v.font))cfg.font=String(styleNames.indexOf(v.font)+1);if(changed('units'))cfg.units=v.units==='mph'?'mph':'kmh';if(changed('snapSide')){cfg.snapSide=v.snapSide==='Left'?'left':'right';delete cfg.gearDX;delete cfg.gearDY;}if(v.inherit===true&&!msg.globalColors){cfg.inherit=true;}else if(['gearSize','gearOpacity','gearColor','gearFont','inherit'].some(changed)||msg.globalColors){snapshotGear();for(const [k,min,max] of [['gearSize',12,190],['gearOpacity',10,100]])if(finite(v[k],min,max))cfg[k]=v[k];if(color(v.gearColor))cfg.gearColor=v.gearColor;if(styleNames.includes(v.gearFont))cfg.gearFont=String(styleNames.indexOf(v.gearFont)+1);}
 if(changed('hudScale')&&finite(v.hudScale,50,250))hudScale=v.hudScale;const k=uiScale();if(moved('speed')&&safePair(pos.speed)){cfg.x=clamp(pos.speed[0],0,1);cfg.y=clamp(pos.speed[1],0,1);}
 for(const name of ['unit','gear'])if((offsetChanged(name)||changed('size')||changed('gearSize')||changed('hudScale'))&&safePair(off[name])){let p=off[name];if(!p.some(Boolean)&&v[name==='unit'?'unitLocked':'gearLocked']!==false){delete cfg[name+'DX'];delete cfg[name+'DY'];}else{cfg[name+'DX']=p[0]*innerWidth/k;cfg[name+'DY']=p[1]*innerHeight/k;}}
 for(const key of Object.keys(designDefaults)){if(key==='ddead'||!changed(key)||!(key in v))continue;const old=designDefaults[key];if(typeof old==='boolean'&&typeof v[key]==='boolean')design[key]=v[key];else if(typeof old==='number'&&finite(v[key],0,1000))design[key]=v[key];else if(typeof old==='string'&&old[0]==='#'&&color(v[key]))design[key]=v[key];}
 if(changed('dpos'))design.dpos=v.dpos==='Bottom'?'bottom':'top';if(changed('orientation'))design.orientation=v.orientation==='− left / + right'?'minus-left':'plus-left';for(const f of ['dfont','sfont'])if(changed(f)&&typeof v[f]==='string'&&fonts[v[f].toLowerCase()])design[f]=v[f].toLowerCase();
 for(const [name,key,w,h] of [['delta','deltaPos',design.dw,design.df+design.dh+14],['sector','sectorsPos',design.sw,design.sf*6+design.sg*5+20]])if(moved(name)&&safePair(pos[name])){settings[key]=[clamp((pos[name][0]*innerWidth-w*k/2)/Math.max(1,innerWidth-w*k),0,1),clamp(pos[name][1]-h*k/2/innerHeight,0,1),'topNorm'];}
 if(offsetChanged('deltaText')&&safePair(off.deltaText)){const p=off.deltaText;if(!p.some(Boolean)&&v.deltaLinked!==false){delete design.dtextDX;delete design.dtextDY;}else{design.dtextDX=p[0]*innerWidth/k+design.dw/2;design.dtextDY=p[1]*innerHeight/k+(design.df+design.dh)/2;}}
 const popPatch={};for(const k of ['safeZone','snapToGrid','raceLocked','analysisLocked','raceOpacity','analysisOpacity','hideAnalysis','settingsKey','referenceKey','readyPos','analysisPos','announcementPos','announcementOpacity','announcementSeconds','announcementLocked','hideAnnouncement'])if(JSON.stringify(v[k])!==JSON.stringify(b.values[k]))popPatch[k]=v[k];if(Object.keys(popPatch).length)await DDPopup.update(popPatch);if(changed('master')&&finite(v.master,0,100))masterOpacity=v.master;if(changed('hide'))hudHidden=!!v.hide;for(const [f,key] of [['unitLocked','unitAttached'],['gearLocked','gearAttached'],['deltaLinked','deltaAttached'],['layoutLocked','layoutLocked'],['descs','descs']])if(changed(f))editorPrefs[key]=!!v[f];if(changed('ui'))$('ui').checked=!!v.ui;visual=DDVisual.config({...visual,...DDVisual.sanitize(v),...(moved('rev')&&safePair(pos.rev)?{revX:clamp(pos.rev[0],0,1),revY:clamp(pos.rev[1],0,1)}:{}),...Object.fromEntries(['nit','slip','map'].flatMap(p=>moved(p)&&safePair(pos[p])?[[p+'X',clamp(pos[p][0],0,1)],[p+'Y',clamp(pos[p][1],0,1)]]:[]))});settings.design=design;cfg.locked=cfg.unitLocked=cfg.gearLocked=true;applyQuick();applySpeed();syncDesign();scaleTiming();saveSpeed();persistSettings();
 const nextBudget=DDPerformance.settings(v);
 const budgetChange=Object.keys(nextBudget).some(k=>nextBudget[k]!==b.values[k]);
 const linePrefs=racingLine&&DDRacingLine.settings(v);
 const saveLine=linePrefs&&Object.keys(linePrefs).some(k=>changed(k));
 await life.set({...(saveLine?{ddRacingLine:linePrefs}:{}),...(budgetChange?{ddPerformance:nextBudget,ddEcoDelta:nextBudget.deltaMode==='Eco'}:{}),ddSpeedHudV2:{...cfg},ddTimingHUDV1:{...settings},ddVisualV1:visual,ddHUDScale:hudScale,ddMasterOpacity:masterOpacity,ddHudHidden:hudHidden,ddEditorPrefs:editorPrefs,ddDiagnosticsUI:$('ui').checked,...(changed('key')&&typeof v.key==='string'&&v.key.length<=24?{ddRunAnalysisKey:DDPopup.key(v.key,'F')}:{}),...(msg.setupDone?{ddSetupGuideDone:true}:{})});
}

async function presetLibrary(){return DDPresets.library((await life.get(DDPresets.key))[DDPresets.key]||[])}
diagStatus=()=>({mode,racingLine:racingLine?.status(),highway:latest?.track===4000?highway?.status():null,lastInvalidation,deltaHUDStart:deltaHUDStart.slice(),domMode,detectorSource:mode==='running'||mode==='finished'?runStartMethod:mode==='armed'?armedSource:null,fallbackAllowed:fallbackGuard.allows(domGate),panelWatcher:!!domStop,panelHealth,domPhase:domGate?{joined:domGate.joinAt!==null,phase:domGate.phase,blocked:domGate.blocked,missing:domGate.missingAt!==null}:null,recording,samples:frames.length,rate,live:lastCar>0&&performance.now()-lastCar<3000,feedAgeMs:lastCar>0?Math.round(performance.now()-lastCar):null,bufferSamples:recent.count(performance.now()),bufferSeconds:recent.seconds(performance.now()),lastReason:recent.lastReason,joinPending:!!joinIntent,datasetReady:!!ld,carLoaded,editorOpen:!!editorFrame,direction:activeDir,manualExportReady:frames.length>0});
// The editor may be opening, closing or detached while the diagnostic timer ticks.
let diagNotifyFailedFrame=null;
diagNotify=(notice)=>{
 const frame=editorFrame;
 if(!life.active||!frame?.isConnected||!editorBaseline)return;
 try{
  const target=frame.contentWindow;if(!target)return;
  target.postMessage({ddEditor:'diagnostic-state',diagnostic:diagStatus(),...(notice?{notice}:{})},editorOrigin);
  diagNotifyFailedFrame=null;
 }catch(e){if(diagNotifyFailedFrame!==frame){diagNotifyFailedFrame=frame;life.report(e);}}
};
function diagnosticAction(action){let notice='';try{if(action==='dom-enable'||action==='dom-disable'){notice='Canyon and Highway panels and guarded telemetry fallback are always enabled.';}else if(action==='record')notice=startRecording()?'Recording started. Close Settings to drive.':'Recording unchanged.';else if(action==='stop'){stop();notice='Recording stopped.';}else if(action==='export')notice=exportRecording()?'Download requested.':'No manual samples yet.';else if(action==='missed')notice=reportMissed()?'Recent diagnostic download requested.':'';else return;diagNotify(notice);}catch(e){diagNotify('Diagnostic error: '+String(e?.message||e));}}
async function pushEditor(type,extra={}){if(!editorFrame)return;const data=editorState(),frame=editorFrame,presets=(await presetLibrary()).map(x=>x.name);if(life.active&&editorFrame===frame)frame.contentWindow?.postMessage({ddEditor:type,...data,activeRace:raceEditorActive(),diagnostic:diagStatus(),presets,systems:DDPresets.systems,...extra},editorOrigin)}
async function currentAppearance(){const r=await life.get(['ddMainMenuPos']);return DDPresets.appearance({...r,ddSpeedHudV2:{...cfg},ddTimingHUDV1:{...settings,design:{...design}},ddVisualV1:{...visual},ddMasterOpacity:masterOpacity,ddHUDScale:hudScale,ddHudHidden:hudHidden,ddEditorPrefs:{...editorPrefs}})}
// Resolve the same layout for a read-only Setup preview and an explicit application.
function appearanceState(a){
 const timing=a.ddTimingHUDV1;
 const design={...designDefaults,...timing.design,ddead:0};
 return {
   cfg:speedConfig(a),visual:DDVisual.config(a.ddVisualV1),design,
   settings:{...settings,deltaPos:timing.deltaPos||[.5,.10,'top'],sectorsPos:timing.sectorsPos||[.025,.30,'top'],design},
   hudScale:a.ddHUDScale??100,editorPrefs:a.ddEditorPrefs||{},masterOpacity:readMaster(a.ddMasterOpacity),hudHidden:a.ddHudHidden===true
 };
}
function previewSystemPreset(m){
 if(!DDPresets.systems.includes(m.name))return;
 const layout=editorLayout(appearanceState(DDPresets.system(m.name)));
 editorFrame.contentWindow?.postMessage({ddEditor:'preset-preview',name:m.name,request:m.request,...layout},editorOrigin);
}
async function applyAppearance(raw,units=cfg.units,system=false){
 const a=DDPresets.appearance(raw);
 // Presets and car profiles own layout and styling, never the global unit.
 a.ddSpeedHudV2={...a.ddSpeedHudV2,units};
 if(system&&racingLine){
  a.ddRacingLine=DDRacingLine.settings({...racingLine.settings(),lineEnabled:false,lineBar:false});
  racingLine.configure?.(a.ddRacingLine);
 }
 ({cfg,settings,design,visual,editorPrefs,hudScale,masterOpacity,hudHidden}=appearanceState(a));
 applySpeed();applyQuick();syncDesign();scaleTiming();effectDirty=true;paintRev();await life.set({...a,ddTimingHUDV1:settings,ddSpeedHudV2:{...cfg},ddVisualV1:visual,ddHUDScale:hudScale,ddHudHidden:hudHidden,ddMasterOpacity:masterOpacity,ddEditorPrefs:editorPrefs});}
async function presetAction(m){if(editorBusy)return;editorBusy=true;try{let list=await presetLibrary(),name=typeof m.name==='string'?m.name.trim():'';const i=list.findIndex(x=>x.name.toLowerCase()===name.toLowerCase());if(m.op==='save'){if(!name||name.length>60||['retro','clean racing'].includes(name.toLowerCase()))throw Error('Choose a unique preset name (1–60 characters).');if(i>=0&&!m.overwrite)throw Error('Preset already exists. Use Overwrite.');if(i<0&&list.length>=DDPresets.MAX)throw Error('Preset limit reached.');await commitEditor(m);const item={name,settings:await currentAppearance()};if(i>=0)list[i]=item;else list.push(item);await life.set({[DDPresets.key]:DDPresets.library(list)});await pushEditor('preset-result',{notice:'Saved '+name,refresh:true});}else if(m.op==='load'||m.op==='import'){let a=m.op==='import'?DDPresets.parse(m.file):m.system||name==='Retro'?DDPresets.system(name):list[i]?.settings;if(!a)throw Error('Preset not found');await applyAppearance(a,m.values?.units==='mph'?'mph':'kmh',m.system===true||name==='Retro');await pushEditor('preset-result',{notice:m.op==='import'?'Imported appearance · save it as a named preset.':'Applied '+name,refresh:true});}else if(m.op==='delete'){if(i<0)throw Error('Preset not found');list.splice(i,1);await life.set({[DDPresets.key]:list});await pushEditor('preset-result',{notice:'Deleted '+name});}else if(m.op==='export'){let a=name==='Retro'?DDPresets.retro():list[i]?.settings;if(!a)throw Error('Preset not found');await pushEditor('preset-result',{file:DDPresets.file(a),filename:'bayview-racers-hud-'+name.replace(/[^a-z0-9_-]/gi,'-')+'.json',notice:'Preset exported.'});}else if(m.op==='export-current'){await commitEditor(m);await pushEditor('preset-result',{file:DDPresets.file(await currentAppearance()),filename:'bayview-racers-hud-preset.json',notice:'Current HUD exported.',refresh:true});}}catch(e){if(editorFrame)editorFrame.contentWindow.postMessage({ddEditor:'preset-error',notice:e.message},editorOrigin)}finally{editorBusy=false}}
life.on(window,'message',async e=>{if(!editorFrame||e.source!==editorFrame.contentWindow||e.origin!==editorOrigin)return;const m=e.data;if(m?.ddEditor==='ready'){await pushEditor('init',{first:editorFirst});}else if(m?.ddEditor==='baseline'){editorBaseline=copy(m);}else if(m?.ddEditor==='preset-preview'){previewSystemPreset(m);}else if(m?.ddEditor==='preset'){await presetAction(m);}else if(m?.ddEditor==='diagnostic'){diagnosticAction(m.action);}else if(m?.ddEditor==='close'||m?.ddEditor==='action'){if(m.ddEditor==='action'&&['record','stop','export','missed'].includes(m.action)){diagnosticAction(m.action);return;}if(editorBusy)return;if(raceEditorActive()&&m.ddEditor==='action'&&m.action==='inherit'){editorFrame.contentWindow.postMessage({ddEditor:'preset-error',notice:'Advanced tools are available after the race.'},editorOrigin);return;}try{await commitEditor(m);await changeProfileMode(m.values?.profileMode,m.action==='resetCarProfile');}catch(e){L('msg').textContent='Settings save error: '+e.message;}hideEditor();if(m.action==='dashboard')$('timing').click();else if(['backup','hudPreset'].includes(m.action))life.send({type:'dd-open-tools'}).catch(life.report);else if(m.action==='inherit'){cfg.inherit=true;applySpeed();saveSpeed();}}});
$('toggle').onclick=()=>{if(!$('body').hidden){collapseLauncher();return;}life.guard(openEditor)();};

life.get(['ddHUDScale','ddSetupGuideDone']).then(s=>{hudScale=Number(s.ddHUDScale)||100;applySpeed();scaleTiming();setupOffered=!!s.ddSetupGuideDone;}).catch(life.report);
// First-use guide never interrupts a joined or active race. The launcher remains available.
life.interval(()=>{if(editorFrame&&editorFirst&&(raceEditorActive()||joinIntent))hideEditor();else if(editorFrame&&editorRaceState!==raceEditorActive()){editorRaceState=raceEditorActive();syncDriving();for(const h of [speedHost,lh,dh,revHost])h.style.visibility=editorRaceState?'':'hidden';editorFrame.contentWindow.postMessage({ddEditor:'race-state',active:editorRaceState},editorOrigin);}if(!setupOffered&&ld&&liveCar()&&!joinIntent&&mode==='idle'&&!editorFrame&&!recording&&Number(latest?.speed)<1){setupOffered=true;life.guard(openEditor)(true);}},750);

// Independent RPM HUD: no changes to timing state or recording.
const revHost=document.createElement('div');revHost.id='bvr-rpm-hud';life.own(revHost);revHost.style.cssText='position:fixed;pointer-events:none;z-index:2147483645;display:none;';const revRoot=revHost.attachShadow({mode:'closed'}),revNode=document.createElement('div');revRoot.append(revNode);life.mountOverlay(revHost);function paintRev(){const same=carInfo&&carInfo.carModel===latest?.carModel&&carInfo.carKey===latest?.carKey;const max=DDVisual.rpmScale(latest,same?carInfo:null);const on=visual.revEnabled&&liveCar()&&!hudHidden&&masterOpacity>0&&(!editorFrame||raceEditorActive())&&max!==null&&Number.isFinite(latest?.rpm);const display=on?'block':'none';if(revHost.style.display!==display)revHost.style.display=display;if(!on)return;const k=Math.min(uiScale(),Math.max(1,innerWidth-16)/visual.revWidth,Math.max(1,innerHeight-16)/visual.revHeight),w=visual.revWidth*k,h=visual.revHeight*k;revHost.style.left=Math.max(0,Math.min(innerWidth-w,visual.revX*innerWidth-w/2))+'px';revHost.style.top=Math.max(0,Math.min(innerHeight-h,visual.revY*innerHeight-h/2))+'px';revHost.style.opacity=masterOpacity/100;DDVisual.draw(revNode,visual,{rpm:latest.rpm,max,red:latest.rpmRedline,target:same?DDGearAssist.hint(carInfo,latest,cfg).target:null,speedFlashHz:cfg.flashHz,digit:(el,rpm,f)=>digits(el,rpm,f)},k)}life.get('ddVisualV1').then(s=>{visual=DDVisual.config(s.ddVisualV1);effectDirty=true;paintRev();syncDriving()}).catch(life.report);life.storageOn((c,a)=>{if(a==='local'&&c.ddVisualV1){visual=DDVisual.config(c.ddVisualV1.newValue);effectDirty=true;paintRev();syncDriving()}});

// Independent optional HUDs. No timing, persistence or game data writes per frame.
const extras={};for(const p of ['nit','slip']){const host=document.createElement('div');host.id='bvr-'+p+'-hud';host.style.cssText='position:fixed;z-index:2147483645;pointer-events:none;display:none';life.own(host);const root=host.attachShadow({mode:'closed'}),node=document.createElement('div');root.append(node);extras[p]={host,node};life.mountOverlay(host);}
let nitState=null,slipState=null,extraCar=null;
function smoothSlip(raw,previous,enabled){if(!enabled||!previous||!raw.available)return raw;const blend=(a,b)=>Object.fromEntries(['spin','lock','lateral'].map(k=>{const x=a?.[k]||0,y=b?.[k]||0;return [k,x===0&&y<.025?0:x>y?x:y*.65+x*.35]}));return {...raw,left:blend(raw.left,previous.left),right:blend(raw.right,previous.right),wheels:raw.wheels.map((w,i)=>w?{...w,scores:blend(w.scores,previous.wheels?.[i]?.scores)}:null)}}
function paintExtras(){const live=liveCar()&&latest?.state?.hudHidden!==true&&!hudHidden&&masterOpacity>0&&(!editorFrame||raceEditorActive()),same=carInfo?.carModel===latest?.carModel&&carInfo?.carKey===latest?.carKey;if(extraCar!==latest?.carKey||!live){nitState=slipState=null;extraCar=latest?.carKey}for(const [p,{host,node}] of Object.entries(extras)){let v=visual,show=live&&v[p+'Enabled'];const attached=p==='nit'?v.nitStyle==='Ring around speed':v.slipStyle==='Speed Side LEDs';if(attached&&!cfg.enabled)show=false;let value=null;if(show&&p==='nit'){value=DD1250Core.nitrous(latest,same?carInfo:null);show=value.available&&(value.installed||!v.nitHideEmptyCar);if(show&&value.installed&&v.nitSmooth&&nitState){value={...value,primary:nitState.primary+(value.primary-nitState.primary)*.5,secondary:nitState.secondary+(value.secondary-nitState.secondary)*.5}}nitState=value;}else if(show){value=DD1250Core.wheelSlip(latest,{selection:v.slipSelection.toLowerCase(),drivetrain:same?carInfo?.drivetrain:null,spinThreshold:v.slipSpin,lockThreshold:v.slipLock,lateralThreshold:v.slipLateral,fullScale:v.slipScale});value=smoothSlip(value,slipState,v.slipSmooth);slipState=value;show=value.available;}const display=show?'block':'none';if(host.style.display!==display)host.style.display=display;if(!show)continue;if(attached){v={...v};v[p+'Width']=Math.max(v[p+'Width'],cfg.size*(p==='nit'?2.5:2.8));v[p+'Height']=Math.max(v[p+'Height'],cfg.size*(p==='nit'?1.4:1));}const k=Math.min(uiScale(),(innerWidth-16)/v[p+'Width'],(innerHeight-16)/v[p+'Height']),w=v[p+'Width']*k,h=v[p+'Height']*k,g=attached?groupGeometry():null;host.style.left=Math.max(0,Math.min(innerWidth-w,(g?g.x+v[p+'DX']*k:v[p+'X']*innerWidth)-w/2))+'px';host.style.top=Math.max(0,Math.min(innerHeight-h,(g?g.y+v[p+'DY']*k:v[p+'Y']*innerHeight)-h/2))+'px';host.style.opacity=masterOpacity/100;if(p==='nit')DDExtra.drawNit(node,v,{...value,digit:digits},k);else DDExtra.drawSlip(node,v,value,k);}}
// Start timers only for visible groups. The car feed and timing clocks
// are independent and continue at their original cadence in every mode.
// The map never supplies samples or coordinates to the timing engine.
let mapCanvas,mapLast=null;
function hideMap(){
 if(mapCanvas)mapCanvas.style.display='none';
 mapLast=null;
}
function paintMap(){
 const v=visual,m=latest,q=displayBudget.mapMode;
 if(!mapZone||!v.mapEnabled||!v.mapOpacity||!liveCar()||document.hidden||hudHidden||
    !masterOpacity||(editorFrame&&!raceEditorActive())||!DDMinimap.supported(m))return hideMap();
 const k=Math.min(uiScale(),(innerWidth-16)/v.mapWidth,(innerHeight-16)/v.mapHeight);
 if(k<=0)return hideMap();
 const race=mode==='running'||mode==='armed',p=m.pos;
 const last=mapLast;
 if(last&&last.v===v&&last.q===q&&last.k===k&&last.race===race&&last.opacity===masterOpacity&&
    last.w===innerWidth&&last.h===innerHeight&&last.yaw===m.yaw&&last.speed===m.speed&&
    last.x===p[0]&&last.y===p[1]&&last.z===p[2])return;
 if(!mapCanvas){
  mapCanvas=document.createElement('canvas');mapCanvas.id='bvr-minimap';
  mapCanvas.style.cssText='position:fixed;pointer-events:none;z-index:2147483644;transform:translate(-50%,-50%);display:none';
  life.own(mapCanvas);life.mountOverlay(mapCanvas);
 }
 mapLast={v,q,k,race,opacity:masterOpacity,w:innerWidth,h:innerHeight,yaw:m.yaw,speed:m.speed,x:p[0],y:p[1],z:p[2]};
 if(!DDMinimap.draw(mapCanvas,v,m,k,race,q)){mapCanvas.style.display='none';return}
 const hw=v.mapWidth*k/2,hh=v.mapHeight*k/2;
 mapCanvas.style.left=clamp(v.mapX*innerWidth,hw,innerWidth-hw)+'px';
 mapCanvas.style.top=clamp(v.mapY*innerHeight,hh,innerHeight-hh)+'px';
 mapCanvas.style.opacity=v.mapOpacity*masterOpacity/10000;
 mapCanvas.style.display='block';
}
const drivingTimers=new Map();
syncDriving=()=>{
 const visible=!document.hidden&&!hudHidden&&masterOpacity>0&&(!editorFrame||raceEditorActive());
 const [speedMs,otherMs]=DDPerformance.drivingMs[displayBudget.drivingMode];
 function schedule(fn,enabled,ms){
  const before=drivingTimers.get(fn);
  if(before&&visible&&enabled&&before.ms===ms)return;
  if(before){life.cancelInterval(before.id);drivingTimers.delete(fn);}
  if(visible&&enabled)drivingTimers.set(fn,{id:life.interval(fn,ms),ms});
  if(before||visible&&enabled)fn();
 }
 mapZone=visual.mapEnabled&&visual.mapOpacity>0&&DDMinimap.supported(latest);
 schedule(paintMap,mapZone,Math.ceil(1000/DDPerformance.mapHz[displayBudget.mapMode]));
 schedule(paintSpeed,cfg.enabled||cfg.gearEnabled,speedMs);
 schedule(paintRev,visual.revEnabled,otherMs);
 schedule(paintExtras,visual.nitEnabled&&(cfg.enabled||visual.nitStyle!=='Ring around speed')||
  visual.slipEnabled&&(cfg.enabled||visual.slipStyle!=='Speed Side LEDs'),otherMs);
};
life.on(document,'visibilitychange',syncDriving);
syncDriving();

// Per-model appearance snapshots; comparison settings and race state are not part of profiles.
const profileKey='ddHUDProfilesV1',profileFields=['ddSpeedHudV2','ddTimingHUDV1','ddVisualV1','ddMasterOpacity','ddHUDScale','ddHudHidden','ddEditorPrefs'];
function profileModel(){const x=currentCar();return typeof x==='string'&&/^[A-Z0-9 ._-]{1,48}$/.test(x)?x:null}
async function snapshotProfile(){return currentAppearance()}
async function persistProfile(){if(profileState)await life.set({[profileKey]:profileState})}
async function applyProfile(a){await applyAppearance(a);profileDirty=false}
async function ensureProfile(){if(profileState)return;profileState={mode:'global',active:null,global:await snapshotProfile(),profiles:Object.create(null)}}
async function captureProfile(){if(!profileState)return;const a=await snapshotProfile();if(profileState.mode==='car'&&profileState.active)profileState.profiles[profileState.active]=a;else profileState.global=a;profileDirty=false}
async function changeProfileMode(label,reset=false){if(!profileReady||profileBusy)return;const wanted=label==='Each car keeps its own HUD settings'?'car':label==='One global HUD setting'?'global':profileState?.mode||'global';if(!profileState&&wanted==='global'&&!reset)return;if(raceEditorActive()){if(reset||wanted!==(profileState?.mode||'global'))throw Error('Change HUD profile mode after the race.');profileDirty=true;return;}profileBusy=true;try{await ensureProfile();await captureProfile();if(wanted!==profileState.mode){if(wanted==='car'){const car=profileModel();if(!car)throw Error('Enter a car before enabling individual HUD profiles.');profileState.mode='car';profileState.active=car;await applyProfile(profileState.profiles[car]||profileState.global);profileState.profiles[car]=await snapshotProfile()}else{profileState.mode='global';profileState.active=null;await applyProfile(profileState.global)}}if(reset&&profileState.mode==='car'&&profileState.active){await applyProfile(profileState.global);profileState.profiles[profileState.active]=await snapshotProfile()}await persistProfile()}finally{profileBusy=false}}
life.get([profileKey,'ddEditorPrefs']).then(r=>{editorPrefs=r.ddEditorPrefs||{};try{profileState=r[profileKey]?DDBackup.sanitize(r)[profileKey]:null}catch(e){life.report(e)}profileReady=true}).catch(life.report);
life.storageOn((c,a)=>{if(a!=='local')return;if(c.ddSettingsRevision){try{if(c[profileKey])profileState=c[profileKey].newValue?DDBackup.sanitize({[profileKey]:c[profileKey].newValue})[profileKey]:null;}catch(e){life.report(e)}profileDirty=false;return}if(!profileBusy&&profileState&&profileFields.some(k=>c[k]))profileDirty=true;});
async function profileTick(){if(!profileReady||!profileState||profileBusy||!ld||restoreLoading||restorePending||editorFrame||raceEditorActive()||!liveCar())return;const car=profileModel();if(!car)return;profileBusy=true;try{if(profileState.mode==='car'&&profileState.active!==car){await captureProfile();profileState.active=car;await applyProfile(profileState.profiles[car]||profileState.global);profileState.profiles[car]=await snapshotProfile();await persistProfile()}else if(profileDirty){await captureProfile();await persistProfile()}}finally{profileBusy=false}}
life.interval(profileTick,300);

life.onStop(()=>{
 const completed=[],rawPending=[];for(const r of pendingQueue.filter(r=>!r.durable)){try{completed.push(makeRun(r,r.t,r.estimated))}catch(e){rawPending.push({result:r,error:String(e?.message||e)})}}
 const unfinished=mode==='running'?{status:'interrupted',direction:activeDir,car:runCar,driver:runDriver,date:runDate,points:runPoints,telemetry:runTelemetry,telemetryColumns:columns}:null;
 const diagnostic=frames.length?{raceContext:recordContext,format:'deadfall-diagnostic-v2',captureVersion:DDFeed.version,started,ended:ended||{iso:new Date().toISOString(),perf:performance.now()},sampleLimitReached:maxReached,columns,samples:frames,events,liveTraceColumns:["receivedMs","gameTime","elapsed","delta","referenceTime","sector","reason"],liveTrace}:null;
 const data=completed.length||rawPending.length||unfinished||diagnostic?{format:'deadfall-recovery-v1',version:1,reason:'extension context invalidated',completed,rawPending,unfinished,diagnostic,recentDiagnostic:{...recent.export(performance.now(),columns,carInfo,diagStatus()),raceContext:raceDiagnostic(latest)}}:null;
 if(editorFrame){editorFrame.remove();editorFrame=null;}life.notice(data);
});
life.on(window,'beforeunload',e=>{if(pendingQueue.some(r=>!r.durable)){e.preventDefault();e.returnValue='';}});
function paintHighwayDelta(active,value,now=performance.now()){
 if(mode==='armed'||mode==='running'){highwayDeltaActive=false;highwayDeltaValue=null;return;}
 const changed=highwayDeltaActive!==active;highwayDeltaActive=active;highwayDeltaValue=value;
 if(changed)syncHUD();if(active||changed)showDelta(value,now,changed,'highway');
}
// The ribbon follows one actual personal best even when delta compares optimal sectors.
const lineIds=new WeakMap();
function lineSession(){
 const opacity=hudHidden?0:masterOpacity/100,mph=cfg.units==='mph';
 if((mode==='armed'||mode==='running')&&cmp&&activeDir&&provisionalFinish===null){
  if(mode==='running'&&runPairing!==pairing)return null;
  if(cmp.online)return {id:cmp.online.id,online:cmp.online,car:armedCar,direction:activeDir,refTime:lastMatch?.referenceTime,opacity,mph,editing:!!editorFrame};
  if(!lineIds.has(cmp)){
   const custom=cmp.mode==='selected'&&!cmp.defaultReference&&carRuns.find(r=>r.id===cmp.sources[0]&&r.source==='own'&&!r.failed&&!r.resetCount&&!r.estimated);
   lineIds.set(cmp,custom?.id??(Number.isFinite(cmp.pb)?runsFor(activeDir).find(r=>r.duration===cmp.pb)?.id:null));
  }
  const lineId=lineIds.get(cmp);
  if(!lineId)return null;
  const refTime=cmp.mode!=='optimal'&&cmp.sources[0]===lineId?lastMatch?.referenceTime:null;
  return {id:lineId,car:armedCar,direction:activeDir,refTime,opacity,mph,editing:!!editorFrame};
 }
 const ref=highway?.lineReference?.();
 const id=ref?.lineId??ref?.bestId;
 return id?{id,online:ref.online,car:ref.carModel,direction:'highway',opacity,mph,editing:!!editorFrame}:null;
}
try{racingLine=globalThis.DDRacingLineView?.install(life,lineSession);}catch(e){life.report(e);}
try{highway=DDHighwayRace.install({life,rivals,advanceGridLock,latest:()=>latest,info:()=>carInfo,compact,blocked:()=>mode==='armed'||mode==='running'||joinBlocked(latest),driver:()=>driverName,captureLink:()=>pairing.link,notify:(type,value)=>event(type,value),onDelta:paintHighwayDelta,onSectors:paintHighwaySectors});}catch(e){life.report(e);}
life.on(window,'keydown',e=>{if(e.repeat||e.isComposing||e.altKey||e.metaKey||e.composedPath().some(x=>x instanceof Element&&x.matches('input,textarea,select,[contenteditable=true],[role=textbox]')))return;if(e.ctrlKey&&e.shiftKey&&e.key.toUpperCase()==='K'){e.preventDefault();e.stopImmediatePropagation();mainPos=null;life.set({ddMainMenuPos:null}).catch(life.report);DDPopup.update({readyPos:null,analysisPos:null,announcementPos:null}).catch(life.report);refreshMenuLayout();}else if(!e.ctrlKey&&!e.shiftKey&&e.key.toUpperCase()===DDPopup.prefs.settingsKey.toUpperCase()&&!editorFrame){e.preventDefault();e.stopImmediatePropagation();openEditor(false).catch(life.report);}},true);
}
life.on(window,'beforeunload',e=>{if(recording){e.preventDefault();e.returnValue='';}});refresh();



})();
