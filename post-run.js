/* Post-run analysis uses the same fixed gates and reference selected before GO. */
(()=>{'use strict';
const life=globalThis.DDLifecycle;if(!life?.check()||globalThis.__ddStarted_post_run)return;globalThis.__ddStarted_post_run=true;
const E=globalThis.DeadfallTiming,M=globalThis.DDMini;
const finite=Number.isFinite,df=E.formatDelta,fmt=E.formatTime,split=x=>finite(x)?x.toFixed(2):'—';
function pointAt(p,t){let l=0,h=p.length-1;while(l<h){const m=(l+h)>>1;if(p[m][0]<t)l=m+1;else h=m;}const b=p[l],a=p[Math.max(0,l-1)],f=b[0]>a[0]?Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]))):0;return a.map((v,i)=>v+(b[i]-v)*f);} 
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function lerp(a,b,f){return a+(b-a)*f;}
function hexToRgb(h){const s=h.replace('#','');return [parseInt(s.slice(0,2),16),parseInt(s.slice(2,4),16),parseInt(s.slice(4,6),16)];}
function rgbToHex([r,g,b]){return '#'+[r,g,b].map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');}
function mixColor(a,b,f){const ra=hexToRgb(a),rb=hexToRgb(b);return rgbToHex([lerp(ra[0],rb[0],f),lerp(ra[1],rb[1],f),lerp(ra[2],rb[2],f)]);}
const C=DDRunAnalysisView.colors;
function miniColor(q){
  if(!finite(q?.delta))return C.base;
  const mag=clamp(Math.abs(q.delta)/0.30,0,1); // 0.30 s is already huge for a minisector
  if(q.pb) return mixColor('#7a5ea8',C.pb,0.35+mag*0.65);
  return q.delta<0?mixColor('#426254',C.fast,0.25+mag*0.75):mixColor('#6a4a50',C.slow,0.25+mag*0.75);
}
const {calculate,telemetry}=globalThis.DDRunAnalysis;
const host=document.createElement('div');host.id='bvr-run-analysis';life.own(host);host.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647;font-family:system-ui,sans-serif';
const root=DDRunAnalysisView.mount(host);
const $=id=>root.getElementById(id),el=(tag,text,cl)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cl)n.className=cl;return n;},svg=(tag,attr)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attr))n.setAttribute(k,v);return n;};
life.mountOverlay(host);for(const type of ['keydown','keyup','keypress'])root.addEventListener(type,e=>e.stopPropagation());
let generation=0,model=null,current=null,filter='overview',sector=null,active=false,dismissed=false,openedOnce=false,launcherDeadline=0,launcherTimer=null;const kinds={loss:'Losses',gain:'Gains',brake:'Braking',impact:'Contacts'};
const LAUNCHER_TIMEOUT_MS=45000;
const panel=$('panel');
// The game can stack its results and FPS above the entire HUD container.
// A manual popover lifts just the analysis, leaving the game interactive outside it.
function front(){
 if(panel.hidden||!panel.isConnected)return;
 if(typeof panel.showPopover==='function'){
  try{
   panel.popover='manual';
   if(!panel.matches(':popover-open'))panel.showPopover();
   if(panel.matches(':popover-open'))return;
  }catch{/* Fall back to the left edge if the browser refuses the top layer. */}
 }
 panel.removeAttribute('popover');
 const parent=host.parentNode;
 if(parent&&parent.lastElementChild!==host)parent.append(host);
}
function lowerPanel(){
 if(panel.hasAttribute('popover')&&panel.matches(':popover-open'))panel.hidePopover();
}
function hidePanel(){lowerPanel();panel.hidden=true;}
life.on(host.parentNode,'bvr-overlay-attached',front);
life.on(document,'fullscreenchange',()=>{
 // Fullscreen itself can be above an already open popover.
 if(!panel.hidden)life.raf(()=>{if(!panel.hidden){lowerPanel();front();}});
});
function clearLauncherTimer(){if(launcherTimer!==null){life.cancelTimeout(launcherTimer);launcherTimer=null;}}
// A saved record has its own global position. Keep the consent prompt
// separate and let the analysis shortcut work during the announcement.
const announcement=el('section');
announcement.id='recordAnnouncement';
announcement.hidden=true;
announcement.setAttribute('role','status');
announcement.setAttribute('aria-live','polite');
announcement.innerHTML=`<style>
#recordAnnouncement{position:fixed;box-sizing:border-box;pointer-events:auto;user-select:none;text-align:center;
 width:min(320px,90vw);border:1px solid #765ca3;border-top:2px solid #c9abff;border-radius:14px;
 background:radial-gradient(ellipse at 50% 0,#65409355,transparent 76%),linear-gradient(112deg,#271e3ef7,#121526fa);
 color:#f5edff;padding:17px 18px;box-shadow:0 10px 34px #06061677,0 0 22px #ac7cff26;
 font-family:system-ui,sans-serif}
#recordAnnouncement[hidden]{display:none}
#recordAnnouncement strong{display:flex;align-items:center;justify-content:center;gap:10px;font:800 12px system-ui;letter-spacing:.13em}
#recordAnnouncement strong::before,#recordAnnouncement strong::after{content:'';flex:1;height:1px;background:#a582d9}
#recordTime{display:block;color:#ccabff;margin:4px 0;font:800 clamp(26px,8vw,35px)/1.2 ui-monospace,Consolas,monospace;letter-spacing:-.035em;text-shadow:0 0 16px #b387ff44}
#recordGain{font:700 15px system-ui;color:#6ee6b2}

#recordRank{margin-top:8px;text-align:center}
#recordRank>b{display:block;color:#f5edff;font:800 18px/1.2 system-ui;font-variant-numeric:tabular-nums}
#recordRank>small{display:block;margin-top:2px;color:#c7badb;font:700 11px/1.3 system-ui;letter-spacing:.1em}
#recordAnnouncement[data-kind=weekly]{border-color:#85679c;border-top-color:#f6cb77;
 background:radial-gradient(ellipse at 50% 0,#e5af4438,transparent 58%),linear-gradient(112deg,#302043fa,#17172dfa);
 box-shadow:0 10px 34px #06061677,0 0 22px #ac7cff26}
#recordAnnouncement[data-kind=weekly] strong{color:#ffdc95}
#recordAnnouncement[data-kind=weekly] #recordTime{color:#d6adff}
#recordAnnouncement[data-kind=world]{border-color:#aa8030;border-top-color:#ffe9a7;
 background:radial-gradient(ellipse at 50% 0,#dfaa3961,transparent 78%),linear-gradient(112deg,#38270ffa,#211908fa);
 color:#fff1b6;box-shadow:0 10px 34px #06061677,0 0 26px #ffc3423d}
#recordAnnouncement[data-kind=world] #recordTime{color:#ffdc77;text-shadow:0 0 16px #ffc34266}
#recordAnnouncement[data-kind=world] #recordGain{color:#ffe8a6}
#recordAnnouncement:is([data-kind=weekly],[data-kind=world]) strong::before,
#recordAnnouncement:is([data-kind=weekly],[data-kind=world]) strong::after{background:#e2b65f}
@media(prefers-reduced-motion:no-preference){
 #recordAnnouncement:not([hidden]){animation:bvr-record-in .32s ease-out}
 @keyframes bvr-record-in{from{translate:0 -12px;scale:.96;opacity:0}to{translate:0 0;scale:1}}
}
</style><strong>NEW PERSONAL BEST</strong><b id="recordTime"></b><div id="recordGain" hidden></div><div id="recordRank" hidden></div>`;
root.append(announcement);
const placeAnnouncement=DDPopup.bind(announcement,announcement,'announcement');
let announcementTimer=null;
function hideRecord(){
 if(announcementTimer!==null)life.cancelTimeout(announcementTimer);
 announcementTimer=null;
 announcement.hidden=true;
}
function showRecord(record){
 if(!record||!Number.isSafeInteger(record.timeMs)||record.timeMs<=0||DDPopup.prefs.hideAnnouncement||
    active||!$('panel').hidden||resultKey()===previousRace||globalThis.__ddReadyVisible||globalThis.__ddHighwayBusy)return;
 // A local best never implies a ladder win. Only use the server's confirmed
 // result for this submission, and keep the original PB/WB split offline.
 const {weekly,allTime}=record.ladder||{};
 const world=record.ladder?.weekId>0&&allTime?.record===true;
 const week=record.ladder?weekly?.record===true:record.weekly===true&&record.allTime!==true;
 announcement.dataset.kind=world?'world':week?'weekly':'personal';
 const board=world?null:week?(record.ladder?.weekId>0?allTime:null):weekly;
 const rank=$('recordRank');
 rank.hidden=!(Number.isSafeInteger(board?.rank)&&Number.isSafeInteger(board?.total)&&board.rank>=1&&board.total>=board.rank);
 const weeklyPB=!rank.hidden&&!week&&!allTime&&record.weekly&&!record.allTime;
 announcement.querySelector('strong').textContent=world?'NEW WORLD RECORD':week?'NEW WEEKLY BEST':weeklyPB?'NEW WEEKLY PB':'NEW PERSONAL BEST';
 if(rank.hidden)rank.replaceChildren();
 else rank.replaceChildren(el('b',board.rank+' / '+board.total),el('small',week?'ALL-TIME POSITION':'WEEKLY POSITION'));
 $('recordTime').textContent=recordTime(record.timeMs);
 const gain=record.gainMs;
 $('recordGain').hidden=!(Number.isSafeInteger(gain)&&gain>0);
 $('recordGain').textContent=$('recordGain').hidden?'':'−'+(gain/1000).toFixed(3)+' s';
 announcement.hidden=false;
 placeAnnouncement();
 if(announcementTimer!==null)life.cancelTimeout(announcementTimer);
 announcementTimer=life.timeout(()=>{hideRecord();visibility()},DDPopup.prefs.announcementSeconds*1000);
}
function recordTime(ms){
 const pad=n=>String(n).padStart(2,'0');
 return pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60)+'.'+String(ms%1000).padStart(3,'0');
}
const shareCard=el('section');
shareCard.id='bestShare';
shareCard.hidden=true;
shareCard.setAttribute('aria-label','Share best time');
shareCard.innerHTML=`<style>
#bestShare{position:fixed;pointer-events:auto;width:min(338px,calc(100vw - 20px));max-height:calc(100vh - 20px);overflow:auto;overscroll-behavior:contain;color:#edf2fb;background:#151d29;border:1px solid #62557c;border-radius:12px;box-shadow:0 6px 24px #0007;padding:12px 14px;font:13px/1.45 system-ui,sans-serif;overflow-wrap:anywhere}
#content>#bestShare{position:static;width:auto;flex-shrink:0;box-shadow:none}
#bestShare .shareLine{display:flex;align-items:center;justify-content:space-between;gap:8px}
#bestShare .shareLine strong{letter-spacing:.09em;color:#d0adff;font-size:12px;text-transform:uppercase}
#shareTime{font-weight:750;font-size:20px;font-variant-numeric:tabular-nums}
#shareCar{font-weight:600;margin:3px 0}
#shareDetails,#shareTelemetry{font-size:12px;color:#b5c3d6}
#shareMessage{font-size:12px;color:#ffda80;margin-top:6px}
#bestShare[data-state="error"] #shareMessage{color:#ff9797}
#bestShare[data-state="done"] #shareMessage{color:#76e3b4}
#shareActions{margin-top:10px;display:flex;gap:7px}
#shareNow{flex:1;background:#ffd86f;color:#151c27;border-color:transparent;font-weight:700}
#shareNow:hover{background:#ffe5a0}
#shareActions button:disabled{opacity:.6;cursor:wait}
#shareActions button:focus-visible{outline:2px solid #8ebeff}
</style>
<div class="shareLine"><strong id="shareTitle">Share this run?</strong><span id="shareTime"></span></div>
<div id="shareRace"></div>
<div id="shareCar"></div>
<div id="shareDetails"></div>
<div id="shareMessage" role="status"></div>
<div id="shareTelemetry" hidden>If full references are on, supported runs also send detailed telemetry, even without a leaderboard record.</div>
<div id="shareActions"><button id="shareNow">Share best time</button><button id="shareLater">Later</button></div>`;
root.append(shareCard);
const shareCourses={highway:'Highway Race',uphill:'Uphill','downhill-no-jump':'Downhill (no jump)','downhill-with-jump':'Downhill (with jump)'};
let shareOffer=null,shareTimeout=null,previousRace=null,highwayKey=null;
const resultKey=()=>highwayKey??current?.key;
function closeShare(){
 if(shareTimeout!==null)life.cancelTimeout(shareTimeout);
 shareTimeout=null;
 shareOffer=null;
 shareCard.hidden=true;
}
function placeShare(){
 if(!shareOffer)return;
 if(active||resultKey()!==shareOffer.runId||globalThis.__ddHighwayBusy||globalThis.__ddReadyVisible){closeShare();return;}
 shareCard.hidden=!announcement.hidden;
 if(shareCard.hidden)return;
 if(!$('panel').hidden){
  if(shareCard.parentNode!==$('content'))$('content').prepend(shareCard);
  return;
 }
 if(shareCard.parentNode!==root)root.append(shareCard);
 const w=shareCard.offsetWidth,h=shareCard.offsetHeight;
 const [left,right]=DDPopup.bounds(w,h);
 const launch=$('launch').hidden?null:$('launch').getBoundingClientRect();
 const x=launch?launch.left+(launch.width-w)/2:(innerWidth-w)/2;
 let y=launch?launch.bottom+8:Math.max(62,innerHeight*.065);
 if(launch&&y+h>innerHeight)y=launch.top-h-8;
 shareCard.style.left=clamp(x,left,right)+'px';
 shareCard.style.top=clamp(y,0,Math.max(0,innerHeight-h))+'px';
}
function shareState(state,text,ms=LAUNCHER_TIMEOUT_MS){
 if(shareTimeout!==null)life.cancelTimeout(shareTimeout);
 shareCard.dataset.state=state;
 $('shareTitle').textContent=state==='waiting'?'Auto-share pending':'Share this run?';
 $('shareMessage').textContent=text;
 $('shareTelemetry').hidden=!shareOffer?.dev||!['offer','error'].includes(state);
 $('shareActions').hidden=state==='done';
 const closeOnly=state==='consent'||state==='waiting';
 $('shareNow').hidden=closeOnly;
 $('shareLater').textContent=closeOnly?'Close':'Later';
 $('shareNow').disabled=$('shareLater').disabled=state==='pending';
 $('shareNow').textContent=state==='pending'?'Sharing…':state==='error'?'Retry':'Share best time';
 shareTimeout=life.timeout(closeShare,ms);
 placeShare();
}

function shareFailed(code,retrying=false){
 if(code==='CLOCK_SKEW'){
  if(retrying)shareState('waiting','Run saved locally. Auto-share will retry when the server clock reaches your finish time.');
  else shareState('error','Run saved locally. The recorded race week has not started yet. Check your clock and try again later.');
  return;
 }
 if(retrying){
  shareState('error','Saved locally. Connection interrupted. Auto-share will retry.');
  return;
 }
 if(code==='PUBLIC_CONSENT_REQUIRED'){
  shareState('consent','Run saved locally. Select “Allow public sharing” in your profile on the Bayview Racers website, then use Database → Share best times.');
  return;
 }
 if(code==='UPLOADS_PAUSED'){
  shareState('error','Uploads are paused. Your run is saved locally. Try again later in Database → Share best times.');
  return;
 }
 shareState('error',shareOffer?.dev?'Your run is saved. Check bvracers.xyz and retry.':shareOffer?.board?'Your run is saved. Check the local server and retry.':'Demo sharing failed. Your run is saved. Retry here or in Database.');
}
function offerShare(share,record){
 if(!share||share.shared||active||share.runId===previousRace||share.runId!==resultKey()||!Object.hasOwn(shareCourses,share.course))return;
 shareOffer={...share,record};

 $('shareTime').textContent=recordTime(share.timeMs);
 $('shareRace').textContent=(share.course==='highway'?'':'Deadfall Junction · ')+shareCourses[share.course];
 $('shareCar').textContent=share.carName||share.carKey;
 $('shareDetails').textContent=share.nickname+(share.link?' · Bayview Racers':share.board?' · Local leaderboard':'')+' · Auto timing · v'+share.captureVersion;
 shareCard.hidden=false;

 if(share.autoFailed||share.retrying)shareFailed(share.error,share.retrying);
 else shareState('offer',share.dev?'Publish this weekly best on bvracers.xyz? Includes your name, time, finish date and time, race week, BoP when known, '+(share.course==='highway'?'NOS usage':'sectors')+', position, speed and gas/brake.':share.link?'Share this time directly with your local Bayview Racers profile?':share.board?'Share this time on this PC at 127.0.0.1:8765 or choose Later.':'Local demo · Simulation only. Enable the leaderboard in Website connection.');
}
$('shareLater').onclick=closeShare;
$('shareNow').onclick=async()=>{
 const pending=shareOffer;
 if(!pending||$('shareNow').disabled||$('shareNow').hidden||$('shareActions').hidden)return;
 shareState('pending',pending.dev?'Sending to bvracers.xyz…':'Saving to the local demo…');
 if(pending!==shareOffer)return;
 try{
  const result=await life.send({type:'dd-share-best',runId:pending.runId,...(pending.board?{board:true,link:pending.link,withAnalysis:!!pending.dev}:{})});
  if(pending!==shareOffer)return;
  if(result?.notFaster){
   hideRecord();
   shareState('done','Your time is saved locally. Your weekly time on the website is already as fast or faster.');
   return;
  }
  if(result?.shared===true){
   closeShare();
   if(result.ladder&&pending.record&&pending.runId===resultKey()){
    showRecord({...pending.record,ladder:result.ladder});
    visibility();
   }
  }
  else shareFailed(result?.error);
 }catch{if(pending===shareOffer)shareFailed();}
};
life.on(window,'resize',placeShare);
life.on(document,'fullscreenchange',placeShare);
const placeLaunch=DDPopup.bind($('launch'),$('launch'),'analysis');DDPopup.subscribe(()=>visibility());function releaseGuest(){
 if(current?.comparison?.transient)clearAnalysis();
}
function clearAnalysis(){
 generation++;if(current?.comparison?.transient)current.release?.();current=null;model=view=referenceBop=null;launchStats={};
 clearLauncherTimer();hidePanel();$('launch').hidden=true;
 for(const id of ['map','filters','launchSummary','sectors','confirm'])$(id).replaceChildren();
}
function pairingChanged(){
 clearAnalysis();hideRecord();closeShare();
 previousRace=highwayKey=null;isSaved=false;dismissed=true;launcherDeadline=finishAt=0;
 $('reminder').hidden=true;
 for(const id of ['metaText','bopHint','lap','lapDelta','status','recordTime','recordGain','recordRank',
                  'shareTime','shareRace','shareCar','shareDetails','shareMessage'])$(id).replaceChildren();
}
function visibility(){if(active||!$('panel').hidden||DDPopup.prefs.hideAnnouncement)hideRecord();if(!DDPopup.prefs.hideAnalysis&&!openedOnce&&launcherDeadline&&performance.now()>=launcherDeadline){dismissed=true;clearLauncherTimer();releaseGuest();}$('launch').hidden=!announcement.hidden||DDPopup.prefs.hideAnalysis||!current||active||dismissed||!$('panel').hidden;placeLaunch();placeShare();}
function scheduleLauncherExpiry(){clearLauncherTimer();if(DDPopup.prefs.hideAnalysis||!current||openedOnce||dismissed||!launcherDeadline)return;const key=current.key;launcherTimer=life.timeout(()=>{launcherTimer=null;if(current?.key===key&&!openedOnce){visibility();if(!dismissed)scheduleLauncherExpiry();}},Math.max(1,launcherDeadline-performance.now()));}
$('launch').onclick=()=>{if(dismissed||active)return;openedOnce=true;clearLauncherTimer();panel.hidden=false;front();if(model)draw();visibility();};
$('min').onclick=()=>{hidePanel();visibility();};
$('close').onclick=()=>{releaseGuest();dismissed=true;clearLauncherTimer();hidePanel();visibility();};
function renderConfirm(){const c=$('confirm');c.replaceChildren();if(!current?.confirm){c.hidden=true;return;}c.hidden=false;c.append(el('small','Confirm official time · estimate until confirmed'));const line=el('div'),value=el('span',fmt(current.run.duration));value.id='confirmValue';let t=Math.round(current.run.duration*100)/100;for(const d of [-.1,-.01,.01,.1]){const b=el('button',(d>0?'+':'')+d.toFixed(2));b.onclick=()=>{t=Math.round((t+d)*100)/100;value.textContent=fmt(t);};line.append(b);}c.append(value,line);const b=el('button','Confirm & save');b.onclick=async()=>{b.disabled=true;try{if(!await current.confirm(t))c.append(el('small',' Not saved. Check time or retry.'));}finally{b.disabled=false;}};c.append(b);} 
$('extended').onclick=async()=>{if(!current||!isSaved)return;const token=generation,b=$('extended');b.disabled=true;try{const res=await life.send({type:'dd-open-analysis',id:current.run.id,remote:!!current.comparison.transient});if(!res||res.error)throw Error(res?.error||'No response');}catch(e){if(token===generation)$('status').textContent=e.message;}finally{if(token===generation)b.disabled=!isSaved;}};
let referenceBop=null;
function referenceBalance(data,refs){
 // An optimal lap can combine several cars or setups. Never assign one run's BoP to it.
 const ids=new Set((data.comparison.sources||[]).filter(Boolean));
 if(ids.size!==1)return null;
 const [id]=ids;
 return refs.find(r=>r.id===id)?.bop||null;
}
function renderBalance(run){
 const balance=globalThis.DDRaceContext;
 const own=balance?.clean(run.bop),ref=balance?.clean(referenceBop);
 const details=[];
 if(own?.active||ref?.active){
  if(own)details.push('Your run · '+balance.label(own,run.direction));
  if(ref&&balance.label(ref,run.direction)!==balance.label(own,run.direction))details.push('Reference · '+balance.label(ref,run.direction));
 }
 $('bopBadge').hidden=!details.length;
 $('bopHint').textContent=details.join('\n');
}
$('bopBadge').onclick=()=>$('bopBadge').focus({preventScroll:true});
$('bopBadge').onkeydown=e=>{if(e.key==='Escape')$('bopBadge').blur()};
function saveStatus(run){
 const source=DDRaceContext.timeSource(run);
 return run.pendingUntil?source:source+(isSaved?' · Saved':' · Saving…');
}
function render(){if(!current)return;$('extended').disabled=!isSaved;$('extended').title=isSaved?'Open in Database':'Saving run…';const r=current.run,c=current.comparison;renderBalance(r);$('metaText').textContent=r.carModel+' · '+r.direction.toUpperCase()+' · '+(c.label||'Best Lap');$('lap').textContent=fmt(r.duration);const d=finite(c.duration)?r.duration-c.duration:null;$('lapDelta').textContent=df(d);$('lapDelta').className=finite(d)?d<0?'gain':d>0?'loss':'neutral':'neutral';$('status').textContent=saveStatus(r);$('status').className=!r.estimated&&!current.confirm&&finite(c.pb)&&r.duration<c.pb-.005?'pb':'';$('confirm').hidden=true;$('launchSummary').replaceChildren(DDLaunchView.render(r,launchStats));const s=E.sectors(r,current.gates);$('sectors').replaceChildren();for(let i=0;i<5;i++){const t=s.splits[i],delta=finite(t)&&finite(c.splits[i])?t-c.splits[i]:null,b=el('button',undefined,'sector');b.append(el('small','S'+(i+1)),el('strong',split(t)),el('span',df(delta),delta<0?'gain':delta>0?'loss':'neutral'));b.onclick=()=>{sector=sector===i+1?null:i+1;view=null;draw();};$('sectors').append(b);}draw();}
let view=null;
life.on(window,'resize',()=>{if(current&&model&&!$('panel').hidden)draw();});
function draw(){
  for(const [i,b] of [...$('sectors').children].entries())b.setAttribute('aria-pressed',String(sector===i+1));const map=$('map');map.replaceChildren();$('filters').replaceChildren();
  if(!model){map.append(el('small','Loading detailed telemetry…'));return;}
  for(const [id,label] of [['overview','Overview'],['loss','Losses'],['gain','Gains'],['brake','Brake Comparison'],['impact','Crash contacts']]){
    const b=el('button',label);b.setAttribute('aria-pressed',String(filter===id));b.onclick=()=>{filter=id;draw();};$('filters').append(b);
  }
  const reset=el('button','Full lap / reset');reset.onclick=()=>{sector=null;view=null;draw();};$('filters').append(reset);const minus=el('button','−');minus.setAttribute('aria-label','Zoom out');const plus=el('button','+');plus.setAttribute('aria-label','Zoom in');$('filters').append(minus,plus);
  const zoomLabel=el('span',undefined,'mapzoom');$('filters').append(zoomLabel);
  const r=current.run,p=r.points,s=model.sectors,rows=model.rows;
  const t0=sector?s.times[sector-1]:0,t1=sector?(s.times[sector]??r.duration):r.duration;
  const subset=p.filter(v=>v[0]>=t0&&v[0]<=t1),qPts=subset.length>1?subset:p;
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const v of p){minX=Math.min(minX,v[1]);maxX=Math.max(maxX,v[1]);minY=Math.min(minY,v[2]);maxY=Math.max(maxY,v[2]);}
  const pad=30,W=600,H=310,k=Math.min((W-pad*2)/Math.max(1,maxX-minX),(H-pad*2)/Math.max(1,maxY-minY)),cx=(maxX+minX)/2,cy=(maxY+minY)/2,xy=(x,y)=>[W/2+(x-cx)*k,H/2-(y-cy)*k];
  const focusPts=qPts.map(v=>xy(v[1],v[2]));
  const fx0=Math.min(...focusPts.map(v=>v[0])),fx1=Math.max(...focusPts.map(v=>v[0])),fy0=Math.min(...focusPts.map(v=>v[1])),fy1=Math.max(...focusPts.map(v=>v[1]));
  const focusZ=sector?clamp(Math.min((W-70)/Math.max(1,fx1-fx0),(H-58)/Math.max(1,fy1-fy0)),1.08,8):1;
  const rootSvg=svg('svg',{viewBox:`0 0 ${W} ${H}`,role:'group',tabindex:'0','aria-label':'Interactive run track insights. Plus/minus zoom, arrow keys pan, zero resets.'});map.append(rootSvg);
  const tooltip=el('div',undefined,'tooltip');tooltip.hidden=true;map.append(tooltip);
  let drag=null;const hideTip=()=>tooltip.hidden=true;
  function showTip(text,e,heading){if(drag)return;tooltip.replaceChildren();if(heading)tooltip.append(el('strong',heading));tooltip.style.whiteSpace="pre-line";tooltip.append(document.createTextNode(text));tooltip.hidden=false;const b=map.getBoundingClientRect();const x=e.clientX-b.left,y=e.clientY-b.top;tooltip.style.left=Math.max(4,Math.min(map.clientWidth-tooltip.offsetWidth-4,x+12))+'px';tooltip.style.top=Math.max(4,Math.min(map.clientHeight-tooltip.offsetHeight-4,y+12))+'px';}
  const pts=vs=>vs.map(v=>xy(v[1],v[2]).map(n=>n.toFixed(2)).join(',')).join(' ');
  function segPoints(a,b){return [pointAt(p,a),...p.filter(v=>v[0]>a&&v[0]<b),pointAt(p,b)];}
  const common={fill:'none','stroke-linejoin':'round','vector-effect':'non-scaling-stroke'};
  const baseTrack=svg('polyline',{...common,points:pts(p),stroke:C.track,'stroke-width':8,'stroke-linecap':'round','pointer-events':'none'});rootSvg.append(baseTrack);if(sector)rootSvg.append(svg('polyline',{...common,points:pts(qPts),stroke:C.track,'stroke-width':8,'stroke-linecap':'round','pointer-events':'none'}));const contextPaths=[];
  for(const row of rows){
    if(!finite(row.start)||!finite(row.end)||row.end<=row.start)continue;
    const path=svg('polyline',{...common,points:pts(segPoints(row.start,row.end)),stroke:miniColor(row),'stroke-width':5.5,'stroke-linecap':'butt','data-mini':row.id,'pointer-events':'stroke'});
    if(sector&&row.sector!==sector){path.dataset.context='true';contextPaths.push(path);}path.addEventListener('pointermove',e=>showTip(finite(row.delta)?df(row.delta)+' s':'—',e));path.addEventListener('pointerleave',hideTip);rootSvg.append(path);
  }
  const marks=[];
  function marker(note,color,length,width,boundary=false,label=''){
    const a=pointAt(p,Math.max(0,note.t-.12)),b=pointAt(p,Math.min(r.duration,note.t+.12));
    const [ax,ay]=xy(a[1],a[2]),[bx,by]=note.tangent?xy(a[1]+note.tangent[0],a[2]+note.tangent[1]):xy(b[1],b[2]),[x,y]=xy(note.x,note.y),d=Math.hypot(bx-ax,by-ay),nx=d>.0001?-(by-ay)/d:0,ny=d>.0001?(bx-ax)/d:1;
    const group=svg('g',{'data-marker':boundary?'boundary':note.kind,'pointer-events':boundary?'none':'auto'});
    const line=svg('line',{stroke:color,'stroke-width':width,'stroke-linecap':'round','vector-effect':'non-scaling-stroke','pointer-events':'none'});group.append(line);
    let target=null,tag=null;
    if(boundary&&label){tag=svg('text',{fill:'#eef2f8','font-size':9,'font-weight':600,'paint-order':'stroke',stroke:'#10141b','stroke-width':2,'pointer-events':'none'});tag.textContent=label;group.append(tag);}
    if(!boundary){group.dataset.noteTitle=note.title||'';group.setAttribute('tabindex','0');group.setAttribute('role','button');group.setAttribute('aria-label',note.title||'Track event');group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();const r=group.getBoundingClientRect();showTip(DDRunAnalysis.noteDetail(note),{clientX:r.left+r.width/2,clientY:r.top},note.title)}});target=svg('line',{stroke:'transparent','stroke-width':10,'vector-effect':'non-scaling-stroke','pointer-events':'stroke'});target.addEventListener('pointermove',e=>showTip(DDRunAnalysis.noteDetail(note),e,note.title));target.addEventListener('pointerleave',hideTip);target.addEventListener('click',e=>showTip(DDRunAnalysis.noteDetail(note),e,note.title));group.append(target);}
    rootSvg.append(group);marks.push({line,target,tag,x,y,nx,ny,length});
  }
  for(let i=0;i<5;i++){if(sector&&sector!==i+1)continue;const t=s.times[i];if(!finite(t))continue;const q=pointAt(p,t);marker({t,x:q[1],y:q[2]},'#f2f4f8',6,1.7,true,'S'+(i+1));}
  const finish=sector?(s.times[sector]??r.duration):r.duration;if(finite(finish)){const q=pointAt(p,finish);marker({t:finish,x:q[1],y:q[2]},'#f2f4f8',6,1.7,true,sector&&sector<5?'S'+(sector+1):'F');}
  for(const note of model.notes.filter(v=>filter===v.kind&&(!sector||v.id?.startsWith('S'+sector+'.'))))marker(note,note.kind==='brake'?C.brake:note.kind==='impact'?C.impact:note.kind==='gain'?C.fast:C.slow,6,2.4);
  if(!view)view=sector?{x:(fx0+fx1)/2-W/(2*focusZ),y:(fy0+fy1)/2-H/(2*focusZ),z:focusZ}:{x:0,y:0,z:1};
  function updateView(){
    view.z=clamp(view.z,1,12);view.x=clamp(view.x,0,W-W/view.z);view.y=clamp(view.y,0,H-H/view.z);rootSvg.setAttribute('viewBox',`${view.x} ${view.y} ${W/view.z} ${H/view.z}`);zoomLabel.textContent=Math.round(view.z*100)+'%';const contextOpacity=sector?1-.84*clamp((view.z-1)/Math.max(.08,focusZ-1),0,1):1;baseTrack.setAttribute('opacity',sector?contextOpacity:1);for(const path of contextPaths)path.setAttribute('opacity',contextOpacity);
    const matrix=rootSvg.getScreenCTM(),screenScale=matrix?Math.hypot(matrix.a,matrix.b)||view.z:view.z;const labelBounds=[];for(const m of marks){const l=m.length/screenScale;for(const e of [m.line,m.target].filter(Boolean)){e.setAttribute('x1',m.x-m.nx*l);e.setAttribute('y1',m.y-m.ny*l);e.setAttribute('x2',m.x+m.nx*l);e.setAttribute('y2',m.y+m.ny*l);}if(m.tag){m.tag.setAttribute('x',m.x+m.nx*(l+3/screenScale));m.tag.setAttribute('y',m.y+m.ny*(l+3/screenScale));m.tag.setAttribute('font-size',11/screenScale);m.tag.setAttribute('stroke-width',2/screenScale);m.tag.style.visibility='visible';const b=m.tag.getBoundingClientRect(),bounds=rootSvg.getBoundingClientRect();if(b.left<bounds.left||b.right>bounds.right||b.top<bounds.top||b.bottom>bounds.bottom||labelBounds.some(q=>b.left<q.right+4&&b.right>q.left-4&&b.top<q.bottom+3&&b.bottom>q.top-3))m.tag.style.visibility='hidden';else labelBounds.push(b);}}
  }
  function local(e){const matrix=rootSvg.getScreenCTM();return matrix?new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()):null;}
  function zoomTo(next,q){hideTip();next=clamp(next,1,12);if(next<=1.002){sector=null;view=null;draw();return}q=q||{x:view.x+W/(2*view.z),y:view.y+H/(2*view.z)};const ratio=view.z/next;view.x=q.x-(q.x-view.x)*ratio;view.y=q.y-(q.y-view.y)*ratio;view.z=next;updateView();}
  minus.onclick=()=>zoomTo(view.z/1.35);plus.onclick=()=>zoomTo(view.z*1.35);
  rootSvg.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?H:1);zoomTo(view.z*Math.exp(-d*.0018),local(e));},{passive:false});
  rootSvg.addEventListener('keydown',e=>{if(e.target!==rootSvg)return;const moves={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]};if(moves[e.key]){e.preventDefault();view.x+=moves[e.key][0]/view.z;view.y+=moves[e.key][1]/view.z;hideTip();updateView()}else if(['+','=','-','0','Escape'].includes(e.key)){e.preventDefault();if(e.key==='0'||e.key==='Escape')reset.click();else zoomTo(view.z*(e.key==='-'?1/1.35:1.35))}});
  rootSvg.addEventListener('pointerdown',e=>{if(e.button!==0||view.z<=1||e.target.closest('[data-marker]:not([data-marker=boundary])'))return;const matrix=rootSvg.getScreenCTM();if(!matrix)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,vx:view.x,vy:view.y,matrix:matrix.inverse()};rootSvg.setPointerCapture(e.pointerId);hideTip();e.preventDefault();});
  rootSvg.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const m=drag.matrix,dx=e.clientX-drag.x,dy=e.clientY-drag.y;view.x=drag.vx-(m.a*dx+m.c*dy);view.y=drag.vy-(m.b*dx+m.d*dy);updateView();});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])rootSvg.addEventListener(type,()=>{drag=null;});rootSvg.addEventListener('pointerleave',hideTip);
  updateView();
  $('caveat').textContent='Crash contacts: measured speed drop ≥'+DDUnits.limit(10)+' within 200 ms around a reported contact. Not proof of a wall hit.'+(model.t.impacts===null?' Contact/speed telemetry unavailable.':'');
}
async function present(data,preserve=false){const token=++generation;highwayKey=null;current=data;referenceBop=referenceBalance(data,data.refs||[]);model=null;filter='overview';sector=null;view=null;if(!preserve){hideRecord();closeShare();isSaved=false;launchStats={};finishAt=performance.now();reminderDismissed=false;$('reminder').hidden=true;dismissed=false;openedOnce=false;launcherDeadline=performance.now()+LAUNCHER_TIMEOUT_MS;hidePanel();}visibility();scheduleLauncherExpiry();render();try{const result=await life.send({type:'dd-post-analysis',car:data.run.carModel,direction:data.run.direction,ids:data.comparison.transient?[]:[...new Set(data.comparison.sources)]});if(token!==generation)return;if(result?.error)throw Error(result.error);const balance=referenceBalance(data,result.refs||[]);if(balance){referenceBop=balance;renderBalance(data.run)}if(!result?.template)throw Error('Fixed track template unavailable');const refs=new Map((data.refs||[]).map(r=>[r.id,r]));for(const r of result.refs||[])refs.set(r.id,r);model=calculate(data.run,data.gates,result.template,[...refs.values()],data.comparison);render();const signature=x=>JSON.stringify([x.carInfo?.gears??null,x.carInfo?.gearRatios??null,x.carInfo?.finalDrive??null,Number.isFinite(x.powerW)?Math.round(x.powerW/1000):null]);const ref=[...refs.values()].find(x=>x.id===data.comparison.sources[0]&&signature(x)===signature(data.run));if(ref)launchStats.reference=DDLaunch.calculate(ref).total;try{const history=await life.send({type:'dd-launch-history',car:data.run.carModel,direction:data.run.direction,id:data.run.id,signature:signature(data.run)});if(token!==generation)return;launchStats.samples=history?.samples||[];render()}catch{}}catch(e){if(token!==generation)return;$('map').replaceChildren(el('small','Detailed analysis unavailable: '+e.message));}}
function confirmed(data){if(current?.key!==data.key)return;present(data,true);if(!$('panel').hidden)front();visibility();}

let isSaved=false,launchStats={},finishAt=0,reminderDismissed=false,shortcut='F';
life.get('ddRunAnalysisKey').then(s=>{shortcut=DDPopup.key(s.ddRunAnalysisKey,'F');updateKey()}).catch(life.report);life.storageOn((c,a)=>{if(a==='local'&&c.ddRunAnalysisKey){shortcut=DDPopup.key(c.ddRunAnalysisKey.newValue,'F');updateKey()}});
function updateKey(){$('shortcut').textContent=shortcut;$('launchHint').textContent='Press '+shortcut+' to open or click here'}
life.on(window,'keydown',e=>{if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.key.toUpperCase()!==shortcut.toUpperCase()||e.composedPath().some(x=>x instanceof Element&&x.matches('input,textarea,select,[contenteditable=true],[role=textbox]'))||globalThis.__ddReadyVisible||globalThis.__ddHighwayBusy||globalThis.__ddHighwayLast||active||!current||dismissed)return;if(!$('panel').hidden){e.preventDefault();e.stopPropagation();$('min').click()}else if(!announcement.hidden||!$('launch').hidden||DDPopup.prefs.hideAnalysis){e.preventDefault();e.stopPropagation();$('launch').click()}},true);
$('dismissReminder').onclick=()=>{reminderDismissed=true;$('reminder').hidden=true};life.interval(()=>{if(!current&&!highwayKey)return;if(!announcement.hidden&&(globalThis.__ddHighwayBusy||globalThis.__ddReadyVisible))hideRecord();if(shareOffer&&(globalThis.__ddHighwayBusy||globalThis.__ddReadyVisible))closeShare();if(!current)return;const ms=Math.max(0,launcherDeadline-performance.now());$('launchProgress').style.width=(openedOnce?100:ms/450)+'%';if(!active&&!$('panel').hidden&&!reminderDismissed&&finishAt&&performance.now()-finishAt>=50000)$('reminder').hidden=false;},250);
function retryStatus({runId,state,reason}){
 if(runId!==shareOffer?.runId||!shareOffer?.retrying||shareCard.dataset.state==='pending')return;
 if(state==='shared'||state==='superseded'||state==='cancelled')closeShare();
 else if(state==='reference-failed')shareState('done','Time shared. Full reference unavailable.');
 else if(state==='retrying')shareFailed(reason,true);
 else if(state==='failed'){shareOffer.retrying=false;shareFailed(reason)}
}
globalThis.DDPostRun={present,confirmed,releaseGuest,pairingChanged,retryStatus,refreshUnits(){
  if(!current)return;
  $('launchSummary').replaceChildren(DDLaunchView.render(current.run,launchStats));
  if(model)draw();
 },highwaySaved(key,share,record){
  if(active||globalThis.__ddHighwayBusy||globalThis.__ddReadyVisible)return false;
  highwayKey=key;dismissed=true;clearLauncherTimer();
  hidePanel();$('reminder').hidden=true;
  hideRecord();closeShare();showRecord(record);offerShare(share,record);visibility();
  return !announcement.hidden||!!shareOffer;
 },saved(key,share,record){
 if(highwayKey||current?.key!==key||isSaved)return;
 isSaved=true;
 $('extended').disabled=false;
 $('extended').title='Open in Database';
 $('status').textContent=saveStatus(current.run);
 showRecord(record);
 offerShare(share,record);
 visibility();
},active(v){
 active=v;
 if(v){releaseGuest();
  // A delayed save from an earlier race must not prompt after a new start.
  previousRace=resultKey();highwayKey=null;
  hidePanel();
  $('reminder').hidden=true;
  dismissed=true;
  clearLauncherTimer();
 }
 visibility();
},calculate,telemetry};})();
