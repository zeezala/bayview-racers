/* Read-only visible Canyon and Highway race panel adapter (operator approval reported by project owner).
 * No game globals, network, canvas or input injection. */
(function(root){'use strict';
const PANEL_LIMIT=400;
// Keep localized text out of the timing state machine. Require the expected title
// and a player counter or a stand-alone clock, never a bare page countdown.
const canyonWord=/canyon|cañ[oó]n|cânion|canion|kan[ijy]?on|kaňon|φαράγγι|ущель|кань[оё]н|каньйон|캐니언|캐년|협곡|峽谷|峡谷|渓谷|キャニオン|แคนยอน|หุบเขา/iu;
const highwayWord=/highway|autorout|autobahn|autostrad|autopista|autovía|snelweg|autosnelweg|motorväg|motorvej|고속도로|高速公路|高速道路|ハイウェイ|шоссе|автомагистр|ทางหลวง|ทางด่วน|rodovia|autoestrada|otoyol|autópály|шосе|автомагістр|dálnic|diaľnic|αυτοκινητόδρομ/iu;
const players=/^(?:players?|joueurs?|spieler(?:innen)?|giocator[ei]|jugador(?:es)?|spelers?|spelare|spillere?|jogador(?:es)?|gracz(?:y|e)?|oyuncu|játékos|игрок(?:а|ов)?|грав(?:ець|ці|ців)|hráč(?:i|ů|ov)?|παίκτ(?:ης|ες)|명(?:의\s*플레이어)?|플레이어|(?:位|名|個)?玩家|人(?:のプレイヤー)?|プレイヤー|ผู้เล่น|คน)/iu;
const units=/^(?:s(?:ec(?:ond[es]?s?)?)?|saniye|sek(?:und(?:en|er|y)?)?|seg(?:undos?)?|с(?:ек(?:унд[уыи]?)?)?|δ(?:ευτ)?|초|秒|วินาที)\.?(?:\s|$|(?=\p{L}))/iu;
function localized(raw,info,reject,heading){
 const text=raw.normalize('NFKC').replace(/\s+/g,' ').trim();
 const head=/^([^\d:]{2,64}?)(?=\d)/u.exec(text);
 if(!head||!heading.test(head[1])||/chat|https?/iu.test(head[1]))return reject('unexpected-header');
 const rest=text.slice(head[0].length);
 const count=/^(\d{1,4})\s*/.exec(rest);
 const label=count&&players.exec(rest.slice(count[0].length));
 const suffixCount=/(?:ผู้เล่น|プレイヤー|玩家|플레이어)\s*$/u.test(head[1]);
 const body=label||suffixCount?rest.slice(count[0].length+(label?.[0].length||0)).trim():rest;
 if(info)info.layout='localized';
 if(canyonWord.test(body)||highwayWord.test(body))return reject('multiple-races');
 const clock=/^(\d{1,2}):([0-5]\d)[.,](\d{1,3})(?!\d)/.exec(body);
 if(clock){
   if(/\d+\s*:\s*\d+/.test(body.slice(clock[0].length)))return reject('multiple-phases');
   return {phase:'live',seconds:+clock[1]*60 + +clock[2]+Number('0.'+clock[3]),precision:10**(-clock[3].length)};
 }
 if(!label&&!suffixCount)return reject('missing-player-label');
 if(/\d+\s*:\s*\d+/.test(body))return reject('labelled-clock');
 const timer=/^([^\d:]{0,40}?):?\s*(\d{1,3})\s*(.*)$/u.exec(body);
 if(timer&&units.test(timer[3])){
   if(+timer[2]>90)return reject('countdown-range');
   if(/\d+\s*(?:s\b|秒|초)/iu.test(timer[3]))return reject('multiple-phases');
   return {phase:'waiting',seconds:+timer[2]};
 }
 if(/^[¡!…\s]*(?:get ready|prep[áa]r|listos?|prêt|prépar|bereit|mach dich|preparati|pront|klaar|maak je|gör dig|gør dig|준비|準備|用意|まもなく|приготов|готов|пригот|เตรียม|prepare|a postos|przygot|gotow|hazır|kész|připrav|priprav|pozor|ετοιμ|έτοιμ)/iu.test(body))
   return {phase:'ready'};
 // A translated transition may keep the same panel visible after the final
 // second. It cannot confirm Ready or GO on its own.
 if(/^\p{L}|^[¡!]/u.test(body)&&!/\d/.test(body.split(/[:：]/)[0]))return {phase:'transition'};
 return reject('unknown-format');
}
function panel(text,info){return parsePanel(text,info,false);}
function highwayPanel(text,info){return parsePanel(text,info,true);}
function parsePanel(text,info,highway){
 const reject=reason=>{if(info)info.reason=reason;return null;};
 // Layout changes may add independent rows, key caps or inline settings.
 // Keep the title scoped and interpret only one unambiguous timing signal.
 const raw=String(text||'').replace(/[\u200b\u2060]/g,'').trim();
 if(raw.length>PANEL_LIMIT)return reject('too-long');
 if((highway?canyonWord:highwayWord).test(raw))return reject('wrong-course');
 const header=/^(?:Enter\s+to\s+leave\s*)?(?:Canyon|Highway)\s+race\s*(?:[·|–-]\s*)?(?:\d{1,4}\s*players?\s*)?/i.exec(raw);
 if(highway&&header){
   const legacy=raw.slice(header[0].length).trim();
   if(/^(?:[0-5]\s*s?|Get\s+ready[!.]?\s*\d\s*s?)$/i.test(legacy))return {phase:'ready'};
 }
 if(!header||/^\d+\s*\p{L}/u.test(raw.slice(header[0].length)))
   return localized(raw,info,reject,highway?highwayWord:canyonWord);
 const content=raw.slice(header[0].length).replace(/\s*Enter\s+to\s+leave$/i,'').trim();
 if(/(?:canyon|highway)\s+race/i.test(content))return reject('multiple-races');
 // A labelled statistic such as "Best lap: 1:59.97" is not a race clock.
 const body=content.split(/[\r\n]+/).filter(line=>
   !/^(?!starts?\s+in|get\s+ready)[a-z][a-z -]{1,32}:\s*\S/i.test(line.trim())
 ).join('\n').trim();
 const signal=/Starts?\s+in|Get\s+ready|\d+:\d+/gi;
 const first=signal.exec(body);
 if(!first)return reject('missing-phase');
 if(signal.test(body))return reject('multiple-phases');
 // innerText preserves block boundaries but inline siblings can run together.
 // Ignore labelled option fields after the phase, including "Ghost cars: Always 9".
 const start=first.index;
 if(start>0&&!/[\r\n]\s*$/.test(body.slice(0,start)))return reject('inline-prefix');
 const row=body.slice(start);
 if(/:\s*$/.test(body.slice(0,start)))return reject('labelled-clock');
 const match=/^(?:Starts?\s+in\s*:?\s*(\d{1,3})\s*s(?:ec(?:onds?)?)?|Get\s+ready(?:\.{1,3}|[!…])?|(\d{1,2}):([0-5]\d)\.(\d{1,3}))/i.exec(row);
 if(!match)return reject('unknown-format');
 const tail=row.slice(match[0].length);
 if(tail&&!/^(?:[ \t]*[\r\n]|\s*[a-z][a-z -]{1,32}:)/i.test(tail))return reject('unexpected-suffix');
 const [,countdown,minutes,seconds,fraction]=match;
 if(countdown!==undefined)return +countdown<=90?{phase:'waiting',seconds:+countdown}:reject('countdown-range');
 if(minutes===undefined)return {phase:'ready'};
 return {phase:'live',seconds:+minutes*60+ +seconds+Number('0.'+fraction),precision:10**(-fraction.length)};
}
const PANEL_GAP_MS=350;
class Gate{
 constructor(){this.blocked=false;this.suspended=false;this.reset();}
 reset(){this.lobby=null;this.interruption=null;this.phase='idle';this.joinAt=null;this.waitAt=null;this.waitSeconds=null;this.readyAt=null;this.liveAt=null;this.liveSeconds=null;this.precision=null;this.missingAt=null;this.consumed=false;}
 baseline(s){this.blocked=!!s;}
 suspend(){if(this.suspended)return false;this.suspended=true;this.resumeAt=null;if(this.phase==='live')this.reset();return true;}
 // Remember only a panel-confirmed grid. An overlay or a temporary loss of
 // car physics must never supply a missing join, a start or a new reference.
 rememberLobby(m,grid){
  if(this.joinAt===null||!grid||!m||m.car===false)return;
  this.lobby={track:m.track,grid,model:m.carModel,key:m.carKey,resets:m.events?.resets,participating:m.mode?.canyon?.on===true};
 }
 // Panel redraws can briefly remove the element between Get ready and GO.
 // A longer gap is recoverable only while the feed confirms participation.
 pauseMissing(now){
  if(!this.suspended&&this.missingAt!==null&&now-this.missingAt>PANEL_GAP_MS&&this.lobby?.participating&&
     (this.phase==='waiting'||this.phase==='ready')){
   this.interruption='panel hidden';this.suspend();
  }
 }
 interruptionReason(m,s,now){
  if(!this.lobby||this.consumed)return null;
  const st=m.state||{},on=m.mode?.canyon?.on===true;
  if(on)this.lobby.participating=true;
  // Canyon can report raceHidden even while Get ready is visible. Only a
  // previously observed flag can coexist with a normal panel redraw at GO.
  if(s?.phase==='ready'&&this.phase==='ready'&&!this.suspended)
   this.lobby.hiddenReady=this.lobby.track===7007&&on&&m.hud?.raceHidden===true&&!st.hudHidden;
  if(st.menu||st.paused)return 'menu';
  if(st.photo||st.drone||st.skate)return 'camera';
  if(st.driving===false&&!st.countdown&&!st.cutscene)return 'driving paused';
  if(!s&&(st.hudHidden||m.hud?.raceHidden||on&&(this.interruption||this.missingAt!==null&&now-this.missingAt>PANEL_GAP_MS)))return 'panel hidden';
  if(on&&m.car===false)return 'car unavailable';
  return null;
 }
 lobbyFrame(m,s,now,grid,reason){
  const entering=!this.interruption,st=m.state||{},b=this.lobby;
  const absent=m.car===false&&m.mode?.canyon?.on===true&&reason;
  // Recheck the same lobby through the first live frame. This does not
  // create a GO: observe() and frame() still require the near-zero clock.
  const redraw=b?.hiddenReady&&entering&&!this.suspended&&m.mode?.canyon?.on===true&&
    !st.hudHidden&&m.car!==false&&(
      (!s&&this.phase==='ready'&&this.missingAt!==null&&now-this.missingAt<=PANEL_GAP_MS&&
       (!reason||reason==='panel hidden')) ||
      (b.redraw&&!reason&&s?.phase==='live'&&this.phase==='live'));
  if(!b||m.track!==b.track||st.world===false||st.finished||st.replay||st.autopilot||
     (!absent&&(!grid||grid!==b.grid||m.car===false||m.carModel!==b.model||m.carKey!==b.key||
       m.events?.resets!==b.resets||!Number.isFinite(m.speed)||m.speed<0||m.speed>8))||
     (b.participating&&m.mode?.canyon?.on===false)||(b.redraw&&m.mode?.canyon?.on!==true)||
     (!redraw&&(s?.phase==='live'||this.phase==='live'))||
     now-this.joinAt>95000||(this.readyAt!==null&&now-this.readyAt>8500)){
   this.suspended=false;this.reset();this.baseline(s);return 'cancelled';
  }
  b.redraw=!!redraw;
  if(redraw)return null;
  if(reason){
   if(!entering)return null;
   this.interruption=reason;this.suspend();return 'suspended';
  }
  const change=this.resume(s,now);
  if(!this.suspended)this.interruption=null;
  return change;
 }
 resume(s,now){if(!this.suspended)return null;if(!s&&this.joinAt!==null){if(this.resumeAt===null)this.resumeAt=now;if(now-this.resumeAt<=3000)return null;}this.suspended=false;this.resumeAt=null;
  // Only a freshly visible waiting/ready panel may restore the pending state.
  // A return to the same countdown must not create another join or change the reference.
  if(this.interruption&&s?.phase==='waiting'){
   if(this.phase==='waiting'&&s.seconds<=this.waitSeconds+2){
    this.missingAt=null;this.waitAt=now;this.waitSeconds=s.seconds;return 'resumed-waiting';
   }
  }else if(s?.phase==='waiting'){this.reset();this.blocked=false;return this.observe(s,now);}
  if(s?.phase==='ready'&&this.joinAt!==null&&!this.consumed&&now-this.joinAt<=95000){
   this.missingAt=null;this.phase='ready';if(!this.interruption||this.readyAt===null)this.readyAt=now;return 'resumed-ready';
  }
  this.reset();this.blocked=!!s;return 'cancelled';
 }
 observe(s,now){
  if(this.missingAt!==null)this.pauseMissing(now);
  if(this.suspended)return null;
  if(!s){if(this.blocked){this.blocked=false;this.reset();return 'baseline-cleared';}if(this.joinAt!==null&&this.missingAt===null){this.missingAt=now;return 'panel-missing';}return null;}
  if(this.blocked)return null;
  if(s.phase==='waiting'){
   const fresh=this.phase!=='waiting'||this.missingAt!==null||this.waitSeconds===null||s.seconds>this.waitSeconds+2;
   if(fresh){this.reset();this.joinAt=now;this.phase='waiting';}
   this.waitAt=now;this.waitSeconds=s.seconds;return fresh?'joined':null;
  }
  if(this.joinAt===null||this.consumed||now-this.joinAt>95000)return null;
  if(this.missingAt!==null){if(now-this.missingAt>PANEL_GAP_MS){this.reset();return 'cancelled';}this.missingAt=null;}
  if(s.phase==='ready'&&this.phase==='waiting'){
   // A previous waiting panel is required; unscoped Get ready is never enough.
   this.phase='ready';this.readyAt=now;return 'ready';
  }
  if(s.phase==='live'&&(this.phase==='ready'||this.phase==='waiting')){
   const full=this.readyAt!==null&&now-this.readyAt>=500&&now-this.readyAt<=8000;
   const missedReady=this.readyAt===null&&this.waitSeconds<=1&&now-this.waitAt>=400&&now-this.waitAt<=7500;
   // Mandatory near-zero live clock and either observed final countdown or plausible terminal lobby transition.
   if(!(full||missedReady)||s.seconds>0.5){this.reset();this.blocked=true;return 'live-rejected';}
   this.phase='live';this.liveAt=now;this.liveSeconds=s.seconds;this.precision=s.precision;return 'live';
  }
  // Repeated clock changes must not move the start anchor.
  return null;
 }
 expire(now){
  if(this.joinAt===null||this.consumed)return false;
  if(this.missingAt!==null)this.pauseMissing(now);
  if(this.suspended&&!this.interruption)return false;
  if(now-this.joinAt>95000||(this.liveAt!==null&&now-this.liveAt>500)||(this.readyAt!==null&&now-this.readyAt>8500)||
     (!this.suspended&&this.missingAt!==null&&now-this.missingAt>PANEL_GAP_MS)){
   this.suspended=false;this.reset();return true;
  }
  return false;
 }
 frame(m,now,track=7007){if(this.suspended||this.phase!=='live'||this.consumed||this.missingAt!==null||this.liveAt===null||now-this.liveAt>500)return null;
  if(m.car===false||m.track!==track||m.state?.world===false||m.state?.countdown===true||m.airborne||![m.speed,m.rpm,m.gear].every(Number.isFinite)||m.speed<0||m.speed>8||m.rpm<=0||m.gear<0)return null;
  const goAt=this.liveAt-this.liveSeconds*1000;if(now-goAt>750)return null;
  this.consumed=true;return {panel:true,liveClock:true,telemetry:true,ready:this.readyAt!==null,goAt,liveSeconds:this.liveSeconds,precision:this.precision,feedDelayMs:now-this.liveAt};
 }
}
// A recognized panel owns its attempt, including a rejected or disappearing panel.
// A new physical join after a cleared panel can open a fresh fallback attempt.
class FallbackGuard {
 constructor(){this.claimed=false;this.snapshot=null;this.absentAt=null;}
 observe(snapshot,now){this.snapshot=snapshot;if(snapshot){this.claimed=true;this.absentAt=null;}else if(this.absentAt===null)this.absentAt=now;}
 begin(now,gate){if(this.snapshot||gate?.suspended)return false;if(this.claimed&&(this.absentAt===null||now-this.absentAt<=PANEL_GAP_MS||(gate?.joinAt!=null&&!gate.consumed)))return false;this.claimed=false;return true;}
 allows(gate){return !this.claimed&&!this.snapshot&&!gate?.suspended;}
 veto(now){this.claimed=true;if(!this.snapshot)this.absentAt=now;}
}
// Run termination is independent of start evidence and does not alter timing math.
const CLOCK_GRACE_MS=2000;
class RunGuard {
 constructor(){this.start(false);}
 start(panelOwned){
  this.panelOwned=!!panelOwned;this.missingAt=null;this.deltaSince=null;this.lastDeltaAt=null;
  this.lastClock=null;this.lastTickAt=null;this.progressAt=null;
 }
 panel(snapshot,now,elapsed,suspended){
  if(suspended){this.missingAt=null;return null;}
  if(snapshot?.phase==='live'){
   const seconds=snapshot.seconds;
   if(Number.isFinite(seconds)&&Number.isFinite(elapsed)&&Math.abs(seconds-elapsed)<=1.5){
    this.panelOwned=true;
    // Both recorders may inspect the very same snapshot many times.
    // Only successive, advancing race clock readings can confirm a slow run.
    if(seconds!==this.lastClock){
     // Measure a redraw from disappearance, not from the last clock tick.
     const resumed=this.missingAt!==null && now-this.missingAt<CLOCK_GRACE_MS &&
       this.recentProgress(this.missingAt);
     if(this.lastTickAt!==null && seconds>this.lastClock && now>this.lastTickAt &&
        (now-this.lastTickAt<=CLOCK_GRACE_MS || resumed))this.progressAt=now;
     this.lastClock=seconds;this.lastTickAt=now;
    }
   }
   this.missingAt=null;return null;
  }
  if(!this.panelOwned)return null;
  if(this.missingAt===null)this.missingAt=now;
  return this.clockLoss(now);
 }
 recentProgress(at){return this.progressAt!==null && at-this.progressAt<CLOCK_GRACE_MS;}
 clockLoss(now){return this.missingAt!==null && now-this.missingAt>=CLOCK_GRACE_MS?'canyon-clock-ended':null;}
 delta(value,now,elapsed,referenceDuration,matched){
  // A slow driver with a running race clock is still in the race. During
  // a brief redraw, let panel() enforce the same loss timeout at any pace.
  if(this.recentProgress(this.missingAt??now)){
   this.deltaSince=null;this.lastDeltaAt=null;
   // A telemetry frame can arrive before the next panel check.
   return this.clockLoss(now);
  }
  // The reference finish +45 is a lower bound on the final delta for an unfinished run.
  if(Number.isFinite(referenceDuration)&&referenceDuration>0&&elapsed>=referenceDuration+45)return 'reference-time-limit';
  if(!matched||!Number.isFinite(value)||value<45){this.deltaSince=null;this.lastDeltaAt=null;return null;}
  if(this.deltaSince===null||this.lastDeltaAt===null||now-this.lastDeltaAt>250)this.deltaSince=now;
  this.lastDeltaAt=now;return now-this.deltaSince>=1000?'delta-limit':null;
 }
}
function watch(doc,callback,clock=()=>performance.now(),report=null,parser=panel,pattern=canyonWord,limit=PANEL_LIMIT){
 // Never keep or export panel text, chat, user names or markup.
 const rejected=new Map(),terminal=new WeakSet();
 let lastReport='',budgetReached=false;
 let active=true,lastKey=null;const candidates=new Set(),rootEl=doc.body||doc.documentElement;
 const excluded=el=>!!el.closest('[id^="bvr-"],[id^="deadfall-"],script,style,template,noscript,iframe,input,textarea,select,button,[contenteditable="true"],[role="log"],[role="textbox"]');
 function visible(el){if(!el.isConnected||!el.getClientRects().length||excluded(el))return false;for(let p=el;p&&p!==doc.documentElement;p=p.parentElement){if(p.hidden||p.getAttribute('aria-hidden')==='true')return false;const s=doc.defaultView.getComputedStyle(p);if(s.visibility==='hidden'||s.display==='none'||s.opacity==='0')return false;}return true;}
 // Index only small elements containing a race heading. Keep malformed and
 // hidden panels in the index too: the next change may complete the panel.
 const scopes=new Set();
 const marker=pattern;
 const maxRaw=limit*2;
 function forget(el){
  scopes.delete(el);rejected.delete(el);candidates.delete(el);
 }
 function inspect(el,raw){
  forget(el);
  if(!raw||raw.length>maxRaw||!marker.test(raw)||excluded(el))return;
  // An ancestor must not promote excluded chat text to a race clock when
  // the real panel is hidden or removed.
  if(el.querySelector('[role="log"],[role="textbox"],[contenteditable="true"]'))return;
  scopes.add(el);
  if(!pattern.test(raw))return;
  const info={};
  if(raw.length>limit)info.reason='too-long';
  else {
   const value=parser(el.innerText??raw,info);
   if(value&&(value.phase!=='transition'||terminal.has(el))){
    candidates.add(el);return;
   }
   if(value)info.reason='unconfirmed-transition';
  }
  if(report&&rejected.size<24)rejected.set(el,info.reason);
 }
 // Search text nodes, not every element and all of its descendants' text.
 // Once an ancestor exceeds the cap no higher ancestor can qualify.
 function discover(node,seen,budget){
  function visit(text){
   // Titles can span multiple adjacent elements (also in localized UI).
   // Numeric clocks are already handled by their indexed panel.
   if(!/\p{L}/u.test(text.data))return;
   for(let el=text.parentElement;el;el=el.parentElement){
    if(seen.has(el))break;
    seen.add(el);
    const raw=el.textContent;
    if(raw.length>maxRaw){forget(el);break;}
    if(marker.test(raw)||scopes.has(el))inspect(el,raw);
    if(el===rootEl)break;
   }
  }
  if(node.nodeType===3){visit(node);return;}
  if(node.nodeType!==1||excluded(node))return;
  const walk=doc.createTreeWalker(node,4); // SHOW_TEXT
  let text;
  while((text=walk.nextNode())){
   if(--budget.n<0){budgetReached=true;return;}
   visit(text);
  }
 }
 function publish(initial=false){if(!active)return;const found=[];for(const e of candidates){if(!e.isConnected){candidates.delete(e);continue;}if(!visible(e))continue;const s=parser(e.innerText??e.textContent);if(s)found.push([e,s]);}
  // Prefer the smallest matching panel. Multiple independent panels are ambiguous; fail closed.
  const leaves=found.filter(([e])=>!found.some(([f])=>e!==f&&e.contains(f)));const s=leaves.length===1?leaves[0][1]:null;
  if(s?.phase==='waiting'){
   const element=leaves[0][0];
   if(s.seconds<=1)terminal.add(element);else terminal.delete(element);
  }
  if(report){
   const reasons={};
   for(const [el,reason] of rejected){
    if(!el.isConnected||excluded(el)){rejected.delete(el);continue;}
    reasons[reason]=(reasons[reason]||0)+1;
   }
   const state=s?'recognized':leaves.length>1?'ambiguous':candidates.size?'hidden':
     rejected.size?'unrecognized':pattern===canyonWord?'no-canyon-heading':'no-highway-heading';
   const summary={state,phase:s?.phase??null,visiblePanels:leaves.length,
     layout:s?(/(?:canyon|highway)\s*race/i.test(leaves[0][0].textContent)?'english':'localized'):null,
     matched:candidates.size,reasons,budgetReached};
   const signature=JSON.stringify(summary);
   if(signature!==lastReport){lastReport=signature;report(summary,clock());}
  }
  const key=JSON.stringify(s);if(initial||key!==lastKey){lastKey=key;callback(s,clock(),initial);}}
 // A formerly oversized container can shrink without adding a title.
 // Coalesce only this secondary search outside the known panels.
 const pending=new Set();
 let timer=null,overflow=false;
 function flush(){
  timer=null;if(!active)return;
  const seen=new Set();
  if(overflow)discover(rootEl,seen,{n:20000});
  for(const node of pending){
   if(!node.isConnected)continue;
   for(let el=node,i=0;el&&i<6;el=el.parentElement,i++){
    if(seen.has(el))break;
    seen.add(el);
    if(scopes.has(el))break; // Already processed in the observer.
    const raw=el.textContent;
    if(raw.length>maxRaw)break;
    if(marker.test(raw))inspect(el,raw);
    if(el===rootEl)break;
   }
  }
  pending.clear();overflow=false;
  for(const scope of scopes)if(seen.has(scope)){publish();break;}
 }
 function queue(el){
  if(pending.has(el))return;
  if(pending.size<400)pending.add(el);else overflow=true;
  if(timer===null)timer=setTimeout(flush,50);
 }
 discover(rootEl,new Set(),{n:20000});publish(true);
 const observer=new MutationObserver(records=>{
  if(!active)return;
  const dirty=new Set(),seen=new Set(),budget={n:20000};
  let changed=false;
  // Collect before publishing so two panels in one batch stay ambiguous.
  for(const el of scopes){
   if(!el.isConnected||!rootEl.contains(el)){forget(el);changed=true;}
  }
  for(const r of records){
   const el=r.target.nodeType===1?r.target:r.target.parentElement;
   if(!el||!el.isConnected)continue;
   const attr=r.type==='attributes';
   let known=false;
   for(const scope of scopes){
    if(scope===el||scope.contains(el)||(attr&&el.contains(scope))){
     dirty.add(scope);known=true;
    }
   }
   // Unrelated class/style churn cannot introduce new text.
   if(attr)continue;
   if(r.type==='characterData')discover(r.target,seen,budget);
   else for(const n of r.addedNodes)if(n.isConnected)discover(n,seen,budget);
   if(!known&&!seen.has(el))queue(el);
  }
  for(const el of dirty)if(!seen.has(el))inspect(el,el.textContent);
  // Never wait for the background search or backdate a live clock to the
  // timestamp of an unrelated DOM mutation.
  if(changed||dirty.size)publish();
  else for(const scope of scopes)if(seen.has(scope)){publish();break;}
 });
 observer.observe(rootEl,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','aria-hidden']});
 const poll=setInterval(()=>publish(),150);
 return ()=>{
  active=false;observer.disconnect();clearInterval(poll);clearTimeout(timer);
  pending.clear();scopes.clear();candidates.clear();rejected.clear();
 };
}
const api={Gate,FallbackGuard,RunGuard,panel,highwayPanel,highwayWord,watch};if(typeof module!=='undefined')module.exports=api;else root.DDRaceDOM=api;
})(globalThis);
