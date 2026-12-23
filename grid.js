// Grid uses the worker's run inventory. Only the two selected traces are loaded.
(function(){
'use strict';
const query=new URLSearchParams(location.search);
const example=query.has('guide');
const root=document.getElementById('bvr-garage');
// A different pairing invalidates the whole view, including open dialogs,
// comparison traces and legacy deep links. Only this database tab is replaced.
let leavingProfile=false;
const boardLink=board=>board?.enabled===false?null:board?.profile?.link??null;
if(!example)chrome.storage.onChanged.addListener((changes,area)=>{
 const change=changes.bvrSeason1Board;
 if(area!=='local'||!change||leavingProfile||boardLink(change.oldValue)===boardLink(change.newValue))return;
 leavingProfile=true;
 document.documentElement.inert=true;
 document.documentElement.style.display='none';
 location.replace('database.html');
});
// Preserve the original measurement and expose nitrous changes only on Highway.
function bopSummary(r,value){
 const b=DDRaceContext.clean(value);
 return DDRaceContext.label(!b||r?.direction==='highway'||r?.dir==='highway'?b:{...b,nos:1});
}
// Existing deep links to a specific old analysis still work. Navigation, including
// the former guide and the database landing page, always opens the current Grid.
if(!example&&query.has('classic')&&query.get('run')){
const tooltip=document.createElement('div');
tooltip.id='bop-hint';tooltip.role='tooltip';tooltip.hidden=true;document.body.append(tooltip);
function legacyBopText(r){
 const b=DDRaceContext.clean(r?.bop);
 if(!b?.active)return '';
 return [bopSummary(r,b),...(r.bopChanges||[]).map(c=>'Frame '+c.frame+' · '+bopSummary(r,c.bop))].join('\n');
}
function legacyBadge(r){
 const label=legacyBopText(r);
 if(!label)return '';
 const b=document.createElement('button');
 b.type='button';b.className='bop-mark';b.textContent='BoP';
 b.dataset.tip=label;b.setAttribute('aria-label','BoP · '+label);
 return b.outerHTML;
}
globalThis.DDBadge={append:(host,r)=>{if(host)host.insertAdjacentHTML('beforeend',legacyBadge(r))}};
function reveal(e){
 const b=e.target.closest?.('.bop-mark');
 if(!b){tooltip.hidden=true;return}
 const box=b.getBoundingClientRect();tooltip.textContent=b.dataset.tip;tooltip.hidden=false;
 tooltip.style.left=Math.max(6,Math.min(box.left,innerWidth-tooltip.offsetWidth-8))+'px';
 tooltip.style.top=(box.bottom+tooltip.offsetHeight+12>innerHeight?Math.max(4,box.top-tooltip.offsetHeight-6):box.bottom+6)+'px';
}
for(const type of ['pointerover','focusin','click'])document.addEventListener(type,reveal,true);
for(const type of ['pointerout','focusout','scroll'])document.addEventListener(type,()=>tooltip.hidden=true,true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')tooltip.hidden=true});

 root.remove();document.body.classList.remove('garage-open');
 const back=document.createElement('a');back.href='database.html';back.textContent='← Database';back.className='toolslink';
 document.querySelector('.top').prepend(back);
 document.addEventListener('click',e=>{
   const trigger=e.target.closest('#guidebtn,#backhome');
   if(trigger){
    e.stopImmediatePropagation();
    location.href=trigger.id==='guidebtn'?'database.html?guide=1':'database.html';
   }
 },true);
 const s=document.createElement('script');s.src='database-ui.js';document.body.append(s);
 return;
}

for(const css of document.querySelectorAll('link[rel=stylesheet]'))if(!css.href.endsWith('/database-share.css'))css.disabled=true;
const style=document.createElement('link');style.rel='stylesheet';style.href='grid.css';document.head.append(style);
const grid=document.getElementById('gridView').content.cloneNode(true);
document.body.className=example?'grid-open tour-open':'grid-open';
document.body.replaceChildren(grid);
let guideStep;
const $=id=>document.getElementById(id), num=Number.isFinite, clamp=(n,a,b)=>Math.max(a,Math.min(n,b)), unique=a=>[...new Set(a)];
const esc=s=>String(s??'').replace(/[<>"'&]/g,k=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'})[k]);
const time=t=>num(t)?DeadfallTiming.formatTime(t).replace(/:(\d{2})$/,'.$1'):'—';
const signed=(t,unit='')=>num(t)?(Math.abs(t)<.005?'±0.00':(t>0?'+':'−')+Math.abs(t).toFixed(2))+unit:'—';
const tone=d=>!num(d)||Math.abs(d)<.005?'muted':d>0?'loss':'gain';
const speed=v=>num(v)?DDUnits.format(v):'—';
// Saved laps use the player's local clock. Weekly boundaries use the ladder clock.
const clockOptions={day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short'};
const runClock=new Intl.DateTimeFormat('en-GB',clockOptions);
const runDay=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'});
const ladderClock=new Intl.DateTimeFormat('en-GB',{...clockOptions,timeZone:'Europe/Prague'});
function stamp(r,full=false){
 const t=Date.parse(r.date);
 return Number.isFinite(t)?(full?runClock:runDay).format(t):'Unknown date';
}
const carName=c=>DD1250Core.carName(c,runs.find(r=>r.carModel===c)?.carName||c);
const courses={road:'Downhill · Without jump',jump:'Downhill · With jump',uphill:'Uphill',highway:'Highway Race',unknown:'Downhill · Unclassified'};
const short=c=>courses[c].replace('Downhill · ','');
const keyOf=r=>r.direction==='downhill'?DDRoute.classify(r,true):r.direction;
let runs=[],cache,TRACKS={},LAYOUTS={},loadId=0,selection=0;
const prefs={refs:Object.create(null),web:Object.create(null),unit:'kmh',power:'kw'};
const call=example?async()=>{throw Error('Example laps are read-only')}:DBLive.call;
const shareSummary='Share publicly · All eligible unshared bests and analyses across cars and routes, including earlier weeks and runs before pairing.';
function showShareScope(board){
 const paired=board?.enabled && board.profile?.dev;
 const extra=paired && board.profile.shareRecords===true?' Includes full telemetry for supported runs.':'';
 const text=shareSummary+extra;
 $('shareScope').textContent=text;
 for(const btn of document.querySelectorAll('button[data-act=share]'))btn.disabled=false;
 for(const note of document.querySelectorAll('.share-scope, [data-act=share] small'))note.textContent=text;
}
const view={design:'grid',period:'all',course:'road',car:'COROLLA',sort:'fastest',filter:'mine',id:null,ref:null,index:0,layer:'Overview',sector:0,zoom:1,pan:[0,0],chart:'Speed',scope:'Both',loop:true,rate:1,playing:false,progress:0,inspect:null};
const byId=id=>runs.find(r=>r.id===id);
const same=r=>r.course===view.course&&r.carModel===view.car;
const group=()=>runs.filter(same).sort((a,b)=>a.duration-b.duration);
const own=()=>group().filter(r=>r.kind==='mine'&&inPeriod(r));
const ranked=()=>own().filter(r=>r.valid);
const prefKey=()=>view.car+'/'+view.course;
function prepare(r){
 const course=r.direction==='downhill'?(r.routeClass||'unknown'):r.direction;
 const kind=r.defaultReference?'benchmark':r.source==='own'?'mine':'import';
 const parts=course==='highway'?(r.highwayParts||[]):r.splits||[];
 const valid=!r.failed&&!r.resetCount&&!r.estimated&&course!=='unknown'&&
  (kind!=='mine'||DDWeek.clean(r))&&(course==='highway'?r.finishMethod!=='Confirmed official time':parts.length===5&&parts.every(x=>x>0));
 return {...r,course,parts,kind,valid};
}
function optimal(all=ranked()){
 if(!all.length||view.course==='highway')return null;
 const eligible=all.filter(r=>r.duration<=all[0].duration+10);
 const src=all[0].parts.map((_,i)=>eligible.reduce((b,r)=>r.parts[i]<b.parts[i]?r:b));
 const parts=src.map((r,i)=>r.parts[i]);
 return {id:'optimal',src,parts,duration:parts.reduce((s,n)=>s+n,0)};
}
const offsets=r=>r.parts.reduce((out,n)=>[...out,out.at(-1)+n],[0]);
function synthetic(opt){
 let pts=[],tel=[],cuts=[];const ends=offsets(opt),cols=DDFeed.columns;
 opt.src.forEach((s,i)=>{
  const edges=offsets(s),shift=ends[i]-edges[i];
  const within=t=>t>=edges[i]&&(i===4?t<=edges[i+1]+.0001:t<edges[i+1]);
  if(i&&opt.src[i-1]!==s)cuts.push(ends[i]);
  for(const p of s.points)if(within(p[0]))pts.push([p[0]+shift,...p.slice(1)]);
  for(const p of s.telemetry||[])if(within(p[0]/1000))tel.push([p[0]+shift*1000,...p.slice(1)]);
 });
 return {...opt,points:pts,telemetry:tel,telemetryColumns:cols,direction:opt.src[0].direction,carModel:view.car,resetCount:0,course:view.course,cuts,valid:true};
}
// A game tab can hand over its last rival once. It is not a database row.
let guest,rivalPort;
function disconnect(){
 const p=rivalPort;guest=rivalPort=null;
 if(p)p.disconnect();
}
function receiveRival(row){
 const from=Number(query.get('from'));
 if(!Number.isSafeInteger(from)||from<=0||row.kind!=='mine')return;
 history.replaceState(null,'','database.html?run='+encodeURIComponent(row.id));
 return new Promise(resolve=>{
  let pending=true;
  const p=rivalPort=chrome.tabs.connect(from,{name:'bvr-analysis-'+row.id,frameId:0});
  const timer=setTimeout(()=>{if(pending){pending=false;disconnect();resolve()}},2500);
  p.onDisconnect.addListener(()=>{
   void chrome.runtime.lastError;clearTimeout(timer);
   if(p!==rivalPort)return;
   const loaded=guest;guest=rivalPort=null;
   if(pending){pending=false;resolve()}
   else if(loaded){home();toast('One-race reference expired')}
  });
  p.onMessage.addListener(run=>{
   if(!pending||p!==rivalPort)return;
   clearTimeout(timer);pending=false;
   if(run?.source==='remote'&&run.carModel===row.carModel&&run.direction===row.direction){
    guest={...prepare(run),kind:'online',target:row.id};
    if(guest.course!==row.course){disconnect();resolve();return}
    const order=DDFeed.columns.map(k=>run.telemetryColumns.indexOf(k));
    guest.telemetry=run.telemetry.map(p=>order.map(i=>p[i]??null));
    guest.telemetryColumns=DDFeed.columns;
   }
   resolve(guest?.id);
  });
 });
}
window.addEventListener('pagehide',()=>{if(view.filter==='board'){view.filter='mine';clearBoard();selection++;closeDialog()}
 if(rivalPort||guest){disconnect();home()}});
function refs(r){
 const choices=group().filter(x=>x.id!==r.id&&x.valid);
 return guest?.target===r.id?[guest,...choices]:choices;
}
function fallback(r,list){
 const pool=list.filter(x=>!DDWeek.competitive(r)||DDWeek.competitive(x));
 return pool.find(personalLap)||pool[0];
}
function defaultRef(r){
 const pref=prefs.refs[prefKey()],options=refs(r);
 if(pref==='optimal'&&optimal())return pref;
 return (options.find(x=>x.id===pref)||options.find(x=>x.kind==='mine'&&weekOf(x)===weekOf(r))||fallback(r,options))?.id||'none';
}
function web(r){return r.kind==='mine'&&Object.hasOwn(prefs.web,r.id)?prefs.web[r.id]:'local'}

const stateKey='bvrGridView';
const loaded=new Set();
let refreshPending=false;
function problem(e){toast(e?.message||'Database unavailable')}
async function hydrate(row){
 if(!row||row.points)return;
 const {run,template}=await call('dd-detail',{id:row.id});
 if(!run?.points?.length||run.id!==row.id)throw Error('Missing run data');
 if(template)LAYOUTS[row.direction]=template.layout;
 const cols=DDFeed.columns,order=cols.map(k=>run.telemetryColumns?.indexOf(k)??-1);
 row.telemetryColumns=cols;
 const data=run.telemetry||[];
 row.telemetry=order.every((v,i)=>v===i)?data:data.map(p=>order.map(i=>p[i]??null));
 row.points=run.points;
 loaded.add(row);
}
async function loadPair(r,ref){
 const choices=refs(r),set=[r];
 if(ref==='optimal')set.push(...(optimal()?.src||[]));
 else set.push(ref?choices.find(x=>x.id===ref):coachRef(r)||fallback(r,choices));
 await Promise.all([...new Set(set)].map(hydrate));
}
function release(){
 for(const row of loaded){delete row.points;delete row.telemetry;delete row.telemetryColumns}
 loaded.clear();traceOverride=null;cache=null;
}
function save(){
 return chrome.storage.local.set({[stateKey]:{car:view.car,course:view.course}}).catch(problem);
}
async function selectHUD(v){
 const r=byId(v),mode=r?'custom':v;
 if(r&&(!same(r)||!r.valid))throw Error('Incompatible reference');
 if(view.course==='highway')await call('dd-highway-select',{car:view.car,id:r?.id});
 else {
  const direction=['road','jump'].includes(view.course)?'downhill':view.course;
  const policy=direction==='downhill'?{jump:view.course==='jump'}:{};
  await call('dd-session-ref',{car:view.car,direction,mode,id:r?.id,...policy});
  if(direction==='downhill'){
   for(const c of ['road','jump'])delete prefs.refs[view.car+'/'+c];
  }
 }
 prefs.refs[prefKey()]=v;
}
async function bootGuide(){
 const demo=await GridGuide.load();
 TRACKS=demo.tracks;LAYOUTS=demo.layouts;runs=demo.runs.map(prepare);
 view.course='uphill';view.car='COROLLA';
 DDUnits.select(query.get('units')==='mph'?'mph':'kmh');
 document.querySelector('header .preview').textContent='Example laps';
 render();
 guideStep=GridGuide.start({view,render,openLap:ref=>openRun(byId('u-own'),ref),closeLap:home});
}
async function boot(first=true){
 const token=++loadId;
 const [list,s]=await Promise.all([call('dd-list'),chrome.storage.local.get([stateKey,'ddPowerUnit','bvrSeason1Board','ddSpeedHudV2','ddSpeedHudV1','ddHighwayRefs','ddIncludeJump'])]);
 if(token!==loadId)return;
 showShareScope(s.bvrSeason1Board);
 refreshPending=false;release();TRACKS=list.config?.tracks||{};
 runs=[...(list.runs||[]),...(list.highwayRuns||[])].filter(r=>r.id&&num(r.duration)).map(prepare);
 prefs.refs=Object.create(null);prefs.web=Object.create(null);
 for(const r of runs){
  const key=r.carModel+'/'+r.course;
  const next=list.nextRefs?.['deadfall|'+r.carModel+'|'+r.direction];
  if(r.course==='highway'){if(s.ddHighwayRefs?.[r.carModel]===r.id)prefs.refs[key]=r.id}
  else if(next?.mode==='custom'&&next.id===r.id)prefs.refs[key]=r.id;
  else if(next?.mode==='optimal')prefs.refs[key]='optimal';
 }
 prefs.unit=(s.ddSpeedHudV2||s.ddSpeedHudV1)?.units==='mph'?'mph':'kmh';
 DDUnits.select(prefs.unit);
 if(first){
  const last=s[stateKey];
  prefs.power=(s.ddPowerUnit??last?.power)==='bhp'?'bhp':'kw';
  if(!s.ddPowerUnit&&last?.power==='bhp')await chrome.storage.local.set({ddPowerUnit:prefs.power});
  const recent=runs.filter(r=>r.kind==='mine').sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))[0];
  const initial=runs.find(r=>r.carModel===last?.car&&r.course===last?.course)||recent||runs.find(r=>r.kind==='import');
  if(initial){view.course=initial.course;view.car=initial.carModel;if(initial.kind==='mine'&&weekOf(initial)===0&&!absolute())view.period='0'}
 }
 const target=first?query.get('run'):view.id;
 if(target&&byId(target)){
  const row=byId(target);view.car=row.carModel;view.course=row.course;
  const reference=first?await receiveRival(row):null;
  await openRun(row,reference);
 }
 else render();
 refreshUploads();
}
let uploadTicket=0;
async function refreshUploads(){
 const token=++uploadTicket;
 
 try{
  const history=await DBLive.uploads();
  if(token!==uploadTicket)return;
  setAccount(history?'paired':'unpaired',history?.nickname);
  prefs.web=Object.create(null);
  $('notice').textContent='Local run history';
  if(history)for(const r of runs){
   const code=history.status({...r,course:r.direction==='downhill'?'downhill-'+(r.course==='road'?'no-jump':'with-jump'):r.direction});
   if(code)prefs.web[r.id]=code;
  }
 }catch{
  if(token!==uploadTicket)return;
  setAccount('offline');
  prefs.web=Object.create(null);
  $('notice').innerHTML='Upload status unconfirmed · '+button('retryUploads','Retry');
 }
 if(!$('dialog').open)render();
 else refreshPending=true;
}
async function exportRun(r){
 const {file}=await call('dd-export',{id:r.id});
 if(leavingProfile)return;
 const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(file)],{type:'application/json'}));
 link.href=url;link.download='bayview-racers-run-'+r.direction+'-'+Date.now()+'.json';
 link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
async function importFile(file){
 const stream=file.name.endsWith('.gz')?file.stream().pipeThrough(new DecompressionStream('gzip')):file.stream();
 const doc=await new Response(stream).json();
 if(leavingProfile)return;
 if(doc?.format==='deadfall-backup')throw Error('Open Backup to restore a full backup.');
 if(doc?.format!=='deadfall-run'||!Array.isArray(doc.runs))throw Error('Select an exported Bayview Racers run.');
 const report=await call('dd-import',{file:doc});
 disconnect();closeDialog();view.id=null;await boot(false);
 const row=runs.find(r=>r.kind==='import'&&doc.runs.some(s=>s.id===r.id));
 if(row){view.course=row.course;view.car=row.carModel}
 view.period='all';view.filter='import';render();
 toast('Import checked · Duplicates skipped');
}
let refreshTimer;
function refresh(){
 refreshPending=true;clearTimeout(refreshTimer);
 refreshTimer=setTimeout(()=>{if(refreshPending&&(!view.id||byId(view.id)?.pendingUntil)&&!document.querySelector('dialog[open]'))boot(false).catch(problem)},150);
}
if(!example){
document.addEventListener('grid-uploads',refreshUploads);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshUploads()});
chrome.storage.onChanged.addListener((c,area)=>{
 if(area==='local'&&c.ddPowerUnit){
  prefs.power=c.ddPowerUnit.newValue==='bhp'?'bhp':'kw';
 }
 if(area==='local'&&c.ddRunRevision&&view.filter==='board'){
   clearBoard();selection++;if(guest)home();else closeDialog();
 }
 if(!leavingProfile&&area==='local'&&c.bvrSeason1Board)showShareScope(c.bvrSeason1Board.newValue);
 if(!leavingProfile&&area==='local'&&(c.ddRunRevision||c.bvrSeason1Board||c.bvrSeason1Offline||c.ddSpeedHudV2||c.ddSpeedHudV1))refresh();
});
document.addEventListener('close',()=>{if(refreshPending)refresh()},true);
}

;
const setupFor=r=>DDRaceContext.clean(r?.bop);
const weekOf=r=>DDWeek.of(r);
const weekName=n=>n===0?'Week 0 (Beta)':'Week '+n;
const weekLabel=r=>r.kind==='online'?(r.bopStable!==undefined?'Leaderboard · '+weekName(r.weekId):'This race only'):weekName(weekOf(r));
const currentWeek=()=>view.filter==='board'?(serverWeek??DDWeek.now()):DDWeek.now();
const period=()=>view.period==='all'?null:view.period==='current'?currentWeek():Number(view.period);
const inPeriod=r=>(period()===null?(r.kind!=='mine'||DDWeek.competitive(r)):weekOf(r)===period());
const personal=()=>group().filter(r=>r.kind==='mine'&&r.valid);
const absolute=()=>personal().find(DDWeek.competitive);
const sectorPB=(r,i)=>r.kind==='mine'&&r.valid&&DDWeek.competitive(r)&&num(r.parts[i])&&r.parts[i]===Math.min(...personal().filter(DDWeek.competitive).map(x=>x.parts[i]));
const weekBest=r=>personal().find(x=>weekOf(x)===weekOf(r))===r;
function nextPool(list=personal(),current=DDWeek.now()){
 const eligible=list.filter(x=>x.valid&&x.kind==='mine'&&(current===0||DDWeek.competitive(x))&&weekOf(x)<=current);
 const latest=Math.max(-1,...eligible.map(weekOf));
 return eligible.filter(x=>weekOf(x)===latest);
}
function nextRef(){
 const pref=prefs.refs[prefKey()],selected=byId(pref);
 if(selected&&same(selected)&&selected.valid)return selected;
 const pool=nextPool();
 if(pref==='optimal'&&pool.length&&view.course!=='highway')return {...optimal(pool),weekId:weekOf(pool[0])};
 return pool[0];
}
function periodText(w){
 if(w===null)return 'All time';
 const end=ladderClock.format(DDWeek.start(w+1));
 return w===0?'Up to '+end:ladderClock.format(DDWeek.start(w))+' – '+end;
}
function periodBar(){
 const n=currentWeek(),w=period(),weeks=unique([n,0,...archiveWeeks(),...runs.filter(r=>r.kind!=='benchmark').map(weekOf)]).sort((a,b)=>b-a);
 const choices=weeks.map(k=>option(String(k),weekName(k)+(k===n?' · Current':''),String(w??n))).join('');
 return `<div class="periodBar">${seg('period',[['all','All time'],['current','Weekly']],w===null?'all':'current','periods')}
 ${w===null?'':pick('weeks','Week archive',choices)+`<small>${periodText(w)}</small>`}
 </div>`;
}
function bopText(r,profile=false){
 if(!r)return '';
 const b=setupFor(r);
 // The profile already names this metric. Keep the full label on hover.
 const summary=value=>{
  const label=bopSummary(r,value);
  return profile?label.replace(/^BoP (.)/,(_,first)=>first.toUpperCase()):label;
 };
 if(!b?.active)return profile?summary(b):'';
 const sections=profile?[]:['Balance of Performance'];
 sections.push(summary(b).split(' · ').join('\n'));
 for(const step of DDRaceContext.history(b,r.bopChanges))sections.push('Frame '+step.frame+' · '+summary(step.bop));
 return sections.join('\n');
}
function bopBadge(r){
 const label=bopText(r);
 if(!label)return '';
 return `<button type="button" class="bop" data-act="bop" data-tip="${esc(label)}" aria-label="${esc(label.replaceAll('\n',', '))}">${icon('gear',13)}BoP</button>`;
}
function rankBadge(code){
 const pb=code==='PB',text=pb?'PERSONAL BEST':'WEEKLY BEST';
 return `<button type="button" class="rankmark ${pb?'record':'weekly'}" data-act="rankTip" data-tip="${text}" aria-label="${text}">${code}</button>`;
}
function runMark(r){
 return r===absolute()?rankBadge('PB'):weekBest(r)?rankBadge('WB'):'';
}
function weekDate(r){
 const saved=stamp(r,true);
 return `<span class="date" title="${saved} · ${weekLabel(r)}">${saved}${period()===null&&r.kind!=='benchmark'?`<small>${weekOf(r)?'W'+weekOf(r):'Week 0 (Beta)'}</small>`:''}</span>`;
}
let tipOwner=null;
function hideTip(){
 $('hover').hidden=true;tipOwner=null;
}
function showTip(el){
 if(!el||!el.dataset.tip)return;
 const tip=$('hover'),rect=el.getBoundingClientRect();
 tipOwner=el;tip.textContent=el.dataset.tip;tip.hidden=false;
 const left=clamp(rect.left+(rect.width-tip.offsetWidth)/2,8,Math.max(8,innerWidth-tip.offsetWidth-8));
 const below=rect.bottom+8;
 tip.style.left=left+'px';
 tip.style.top=(below+tip.offsetHeight<=innerHeight-8?below:Math.max(8,rect.top-8-tip.offsetHeight))+'px';
}
for(const type of ['pointerover','focusin'])document.addEventListener(type,ev=>{
 const el=ev.target.closest('[data-tip]');if(el&&tipOwner!==el)showTip(el);
});
for(const type of ['pointerout','focusout'])document.addEventListener(type,ev=>{
 if(tipOwner&&tipOwner.contains(ev.target)&&!tipOwner.contains(ev.relatedTarget)&&ev.pointerType!=='touch')hideTip();
});
document.addEventListener('pointerdown',ev=>{if(!ev.target.closest('[data-tip]'))hideTip()});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&tipOwner){hideTip();ev.stopImmediatePropagation()}},true);
window.addEventListener('resize',hideTip);
window.addEventListener('scroll',hideTip,true);
let observedWeek=DDWeek.now();
function weekChanged(){
 const now=DDWeek.now();
 if(now===observedWeek)return;
 observedWeek=now;
 if(!view.id&&!$('dialog').open&&runs.length)render();
}
function watchWeek(){
 weekChanged();
 setTimeout(watchWeek,clamp(DDWeek.start(observedWeek+1)-Date.now()+80,250,604801000));
}
watchWeek();
document.addEventListener('visibilitychange',weekChanged);

;
// Compare the factors read from the car, never rounded text, lap times or
// lobby names. Missing metadata is distinct from a recorded neutral setup.
const bopFields=['active','engine','mass','yaw','nos','governorOff'];
const equalSetup=(a,b)=>!!a&&!!b&&bopFields.every(k=>a[k]===b[k]);
function fixedSetup(r){
 if(r.kind==='online'&&r.bopStable!==undefined&&r.bopStable!==true)return {state:r.bopStable===false?'changed':'unknown'};
 const value=setupFor(r);
 if(!value)return {state:'unknown'};
 const changes=r.original?.bopChanges??r.bopChanges??[];
 if(!Array.isArray(changes)||changes.length>16)return {state:'unknown'};
 for(const entry of changes){
  const step=DDRaceContext.clean(entry?.bop);
  if(!step||!Number.isSafeInteger(entry.frame)||entry.frame<0)return {state:'unknown'};
  if(!equalSetup(value,step))return {state:'changed'};
 }
 return {state:'stable',value};
}
const personalLap=r=>r.kind==='mine'||r.kind==='import'&&r.fromHistory===true;
const usableLap=r=>r.valid&&!r.failed&&!r.resetCount&&!r.estimated&&!r.src&&
 r.course!=='unknown'&&r.carModel&&r.carModel!=='UNKNOWN'&&num(r.duration)&&r.duration>0;
function coachRef(r,history=runs){
 if(r.course==='highway'||!usableLap(r))return;
 const setup=fixedSetup(r).value;
 if(!setup)return;
 let fastest;
 for(const x of history){
  if(!DDWeek.competitive(x)&&DDWeek.competitive(r))continue;
  if(x.id===r.id||x.course!==r.course||x.carModel!==r.carModel||!personalLap(x)||!usableLap(x))continue;
  if(fastest&&x.duration>=fastest.duration)continue;
  if(equalSetup(setup,fixedSetup(x).value))fastest=x;
 }
 return fastest;
}
function comparisonMode(r,b,choice,manualRef){
 if(!b)return 'solo';
 if(b.src||!usableLap(r)||!usableLap(b)||r.id===b.id||r.course!==b.course||r.carModel!==b.carModel)return 'manual';
 const current=fixedSetup(r),other=fixedSetup(b);
 if(current.state==='changed'||other.state==='changed')return 'changed';
 if(!current.value||!other.value)return 'unknown';
 if(!equalSetup(current.value,other.value))return 'different';
 // A fallback for visual comparison alone must not silently enable coaching.
 return manualRef||b===choice?'same':'manual';
}
const modeNames={same:'Same BoP',different:'Different BoP',unknown:'BoP unknown',changed:'BoP changed',manual:'Telemetry only',solo:'Solo'};
const modeNotes={
 same:'Fastest other run with the same BoP across all weeks.',
 different:'Different setups can change how the car responds. Only your recorded inputs are reviewed.',
 changed:'BoP changed during a run. Only your recorded inputs are reviewed.',
 unknown:'BoP was not fully recorded. Only your recorded inputs are reviewed.',
 manual:'Choose a single valid run with matching BoP for coaching.',
 solo:'Select a reference for a side-by-side replay.'
};
function modeNote(a){
 if(a.mode==='same'&&a.manualRef)return a.b.kind==='import'?
  'Full coaching against the imported run you selected.':'Full coaching against the run you selected.';
 return modeNotes[a.mode];
}
// A direct input check, independent of how fast either car accelerates.
// Never infer that overlap was accidental or assign it a time cost.
function pedalOverlap(r,start,end){
 const throttle=r.telemetryColumns.indexOf('throttle'),brake=r.telemetryColumns.indexOf('brake');
 let first=null,last=null,longest=0;
 for(const p of r.telemetry){
  if(p[0]<start*1000)continue;
  if(p[0]>end*1000)break;
  if(!num(p[throttle])||!num(p[brake])||p[throttle]<.3||p[brake]<.3){first=null;continue}
  if(first===null||p[0]-last>125||p[0]<=last)first=p[0];
  last=p[0];longest=Math.max(longest,last-first);
 }
 return longest>=300?longest/1000:0;
}
// The minimum applies to the measured section, before rounding. A later
// split can inform the advice but cannot turn a small delta into a pick.
const COACH_MIN=.10;
const significant=e=>!!e&&!e.skip&&num(e.delta)&&Math.abs(e.delta)>=COACH_MIN;
const relevant=e=>significant(e)&&(e.mode==='same'||!!e.overlap);
const reviewOrder=(a,b)=>b.score-a.score||(a.mode==='same'?Math.abs(b.delta)-Math.abs(a.delta):a.t-b.t);
function at(arr,t){
 if(!arr?.length||!num(t))return null;
 let lo=0,hi=arr.length-1;
 while(lo<hi){const m=(lo+hi)>>1;if(arr[m][0]<t)lo=m+1;else hi=m}
 const a=arr[lo-1],b=arr[lo];
 if(!a||t>=b[0]||b[0]<=a[0])return b;
 const f=(t-a[0])/(b[0]-a[0]);
 return a.map((v,i)=>num(v)&&num(b[i])?v+f*(b[i]-v):null);
}
function channel(r,t,k){
 if(!r?.telemetry?.length||!num(t))return null;
 const a=r.telemetry,ms=t*1000;let l=0,h=a.length-1;
 while(l<h){let m=(l+h)>>1;if(a[m][0]<ms)l=m+1;else h=m}
 return Math.abs(a[l][0]-ms)<140?a[l][r.telemetryColumns.indexOf(k)]??null:null;
}
function span(r,a,b){return [at(r.points,a),...r.points.filter(p=>p[0]>a&&p[0]<b),at(r.points,b)]}
const distance=(p,q)=>Math.hypot(p[1]-q[1],p[2]-q[2],p[3]-q[3]);
function direction(r,t){
 const a=at(r.points,t-.18),b=at(r.points,t+.18);
 return Math.atan2(b[2]-a[2],b[1]-a[1]);
}
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))*180/Math.PI;
function matchGate(r,b,t,around){
 const p=at(r.points,t),a=direction(r,t);
 const g={center:p.slice(1,4),normal:[Math.cos(a),Math.sin(a)],width:38};
 let best=null,err=Infinity;
 for(let i=1;i<b.points.length;i++){
  const q=b.points[i];
  if(q[0]<around-2.2)continue;
  if(q[0]>around+2.2)break;
  const cross=DeadfallTiming.cross(b.points[i-1],q,g);
  if(!num(cross))continue;
  const pt=at(b.points,cross),e=distance(p,pt);
  if(e<16&&e<err&&Math.abs(pt[3]-p[3])<6&&angle(a,direction(b,cross))<32){best=cross;err=e}
 }
 return best;
}
function dirty(r,x,y,hits){
 if(!r?.valid||r.failed||r.resetCount)return 'Incomplete run or reset';
 if(!hits)return 'No contact data';
 if(hits.some(p=>p.t>=x-1.6&&p.t<=y+.6))return 'Contact near this section';
 if(r.cuts?.some(t=>t>x&&t<y))return 'Optimal lap switches runs here';
 const path=span(r,x,y);
 if(path.some((p,i)=>i&&(p[0]-path[i-1][0]>.25||p[6]!==path[i-1][6]||distance(p,path[i-1])>32)))return 'Position data interrupted';
 if(path.some(p=>p[5]))return 'Airborne through this section';
 if(path.some((p,i)=>i&&p[4]<path[i-1][4]-3.4))return 'Sudden speed change';
 if(path.some(p=>p[4]<3)&&x>2)return 'Near stop';
 const samples=r.telemetry.filter(p=>p[0]>=x*1000&&p[0]<=y*1000);
 const idx=r.telemetryColumns.indexOf('brake');
 if(!samples.length||samples[0][0]-x*1000>200||y*1000-samples.at(-1)[0]>200||samples.some((p,i)=>!num(p[idx])||!num(p[16])||i&&p[0]-samples[i-1][0]>250))return 'Missing input data';
 return '';
}
function eventFor(r,b,entry,hits,otherHits,mode){
 const a=entry.own,other=entry.ref,t=a.t;
 const start=Math.max(r.points[0][0]+.02,t-1.05),end=Math.min(r.duration-.03,Math.max(a.end+.95,t+2.55));
 const e={t,start,end,a,other,offset:entry.offset,mode,sector:1+r.parts.map((_,i)=>offsets(r)[i+1]).filter(x=>x<=t).length,score:0};
 e.sector=Math.min(r.parts.length||1,e.sector);
 e.skip=dirty(r,start,end,hits);
 if(!b||!other||!num(entry.offset)||Math.abs(entry.offset)>62)e.skip||=b?'No matching input here':'No reference selected';
 if(!e.skip){
  const guess=other.t+entry.offset/Math.max(20,other.startSpeed/3.6);
  e.rs=matchGate(r,b,start,guess+start-t);
  e.re=matchGate(r,b,end,guess+end-t);
  if(!num(e.rs)||!num(e.re)||e.re<=e.rs||other.t<e.rs-.05||other.t>e.re||other.end>e.re+.2)e.skip='Different entry or exit';
  else e.skip=dirty(b,e.rs,e.re,otherHits);
 }
 if(!e.skip){
  const headings=[0,.25,.5,.75,1].map(f=>direction(r,start+f*(end-start)));
  if(Math.max(...headings.map(h=>angle(h,headings[0])))<22)e.skip='No clear corner';
  const dv=(at(r.points,start)[4]-at(b.points,e.rs)[4])*3.6;
  if(Math.abs(dv)>20)e.skip='Different approach speeds';
  if(b.src?.[e.sector-1]?.id===r.id)e.skip='Same lap in this sector';
  if(!e.skip){
   e.delta=(end-start)-(e.re-e.rs);
   e.entry=dv;e.exit=(at(r.points,end)[4]-at(b.points,e.re)[4])*3.6;
   e.extra=a.duration-other.duration;
   if(mode!=='same'){
    if(significant(e)&&mode!=='manual'){
     e.overlap=pedalOverlap(r,a.t,a.end);
     e.score=e.overlap;
    }
    return e;
   }
   // Follow the exit until the next input. Don't recommend a line that
   // just trades a better split for a slower approach to the next turn.
   const next=Math.min(r.duration-.03,end+1.6);
   const refNext=matchGate(r,b,next,e.re+next-end);
   const clear=(q,lo,hi)=>!q.telemetry.some(v=>v[0]>lo*1000&&v[0]<hi*1000&&v[10]>.1);
   if(next-end>1&&num(refNext)&&refNext-e.re>.8&&clear(r,end,next)&&clear(b,e.re,refNext)
      &&!dirty(r,end,next,hits)&&!dirty(b,e.re,refNext,otherHits)){
    e.after=(next-start)-(refNext-e.rs);
   }
   if(relevant(e)){
    e.score=Math.abs(e.delta)+(e.delta>0?1:0);
    if(num(e.after)&&Math.sign(e.delta)!==Math.sign(e.after))e.score*=.35;
   }
  }
 }
 if(e.skip){e.rs=null;e.re=null}
 return e;
}
function cue(e){
 if(!e)return ['Explore the lap','Pick a sector or inspect the speed trace.'];
 if(e.skip)return [e.skip,'Solo replay only. This section is excluded from coaching.'];
 if(!relevant(e))return null;
 if(e.mode!=='same')return ['Check the pedal overlap','Throttle and brake were both at least 30% for '+e.overlap.toFixed(2)+' s. Was that intentional?'];
 const s=n=>Math.abs(n).toFixed(2)+' s',adv=e.exit>0?'faster':'slower',ex=`Your exit was ${speed(Math.abs(e.exit))} ${adv}.`;
 const earlier=e.offset<0,dist=Math.round(Math.abs(e.offset));
 const gap=dist>=2?`You braked ${dist} m ${earlier?'earlier':'later'}.`:'You braked at nearly the same spot.';
 if(num(e.after)&&Math.sign(e.delta)!==Math.sign(e.after))return ['Check the run out',gap+' The advantage changed hands after the exit.'];
 if(e.delta<0&&e.exit< -5)return ['Watch the exit speed',`You gained ${s(e.delta)} here, but exited ${speed(-e.exit)} slower. Check the next straight.`];
 if(e.delta<0)return ['Keep this line in mind',gap+' '+ex];
 if(e.exit>5)return ['Balance entry and exit',`You lost ${s(e.delta)} here but exited ${speed(e.exit)} faster. Check the next straight before moving your brake point.`];
 if(e.entry< -6)return ['Check the approach',`You were already ${speed(-e.entry)} slower on entry. Review the previous exit.`];
 if(e.extra>.075&&e.exit< -2)return ['Try releasing sooner',`You held the brake ${s(e.extra)} longer. ${ex}`];
 if(earlier&&dist>=6&&e.extra>.1)return ['Try braking a little later',gap+` You held the brake ${s(e.extra)} longer.`];
 if(dist>5&&e.exit<0)return [earlier?'Try braking a little later':'Try braking a little earlier',gap+' '+ex];
 if(e.exit< -4)return ['Focus on the exit',gap+' '+ex];
 return ['Review the corner entry',gap+' Compare both lines before changing your braking point.'];
}
function evaluateLap(r,b,{choice=coachRef(r),manualRef=false}={}){
 const highway=r.course==='highway';
 const t=highway?{impacts:DDCrash.detect(r)}:DDRunAnalysis.telemetry(r);
 const u=highway||!b?{}:DDRunAnalysis.telemetry(b);
 const stats=DDHighway.stats(r),other=b?DDHighway.stats(b):null;
 let pairs=[],rows=[];
 if(!highway&&r.parts.length===5){
  const gates=TRACKS[r.direction].gates;
  const cmp=DeadfallTiming.comparison([],gates,b?'selected':'best',b);
  const a=DDRunAnalysis.calculate(r,gates,{layout:LAYOUTS[r.direction]},b?[b]:[],cmp);
  pairs=a.brakePairs;rows=a.rows;
 }else if(!highway)pairs=(t.brakes||[]).map(own=>({own}));
 const matcher=b?DDHighway.deltaMatcher({path:DDHighway.referencePath(b),duration:b.duration}):null;
 let arc=0;
 const trace=r.points.map((p,i)=>{
  if(i)arc+=distance(p,r.points[i-1]);
  const diff=matcher?.step(p),rt=num(diff)?p[0]-diff:null;
  const q=num(rt)?at(b.points,rt):null,ok=q&&distance(p,q)<(highway?35:18);
  return [p[0],arc,p[4]*3.6,ok?rt:null,ok?q[4]*3.6:null,channel(r,p[0],'throttle'),ok?channel(b,rt,'throttle'):null];
 });
 // Highway uses measured paths and input bands only. No burst pairing.
 if(highway)return {r,b,trace,stats,other,events:[],rows,pairs,t,u,highway};
 const mode=comparisonMode(r,b,choice,manualRef);
 const events=pairs.filter(p=>p.own).map((p,i)=>({...eventFor(r,b,p,t.impacts,u.impacts,mode),i}));
 const matched=events.filter(e=>!e.skip).sort(reviewOrder);
 const best=matched.find(relevant),first=best||matched[0]||events[0];
 return {r,b,trace,stats,other,events,best,first,choice,mode,manualRef,rows,pairs,t,u,highway};
}
function loadAnalysis(r,ref){
 const k=JSON.stringify([r.id,ref]);
 if(cache?.key===k)return cache;
 const options=refs(r),choice=coachRef(r)??null;
 const autoRef=choice||fallback(r,options);
 const manualRef=ref!=='';
 const b=!manualRef?autoRef:ref==='optimal'&&optimal()?synthetic(optimal()):options.find(x=>x.id===ref);
 cache={...evaluateLap(r,b,{choice,manualRef}),autoRef,key:k};
 return cache;
}

;
const glyphs={
menu:'M3 6h18M3 12h18M3 18h18',right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',down:'M5 9l7 7 7-7',back:'M21 12H3m8-8-8 8 8 8',close:'M5 5l14 14M19 5 5 19',plus:'M4 12h16M12 4v16',minus:'M4 12h16',fit:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
clock:'M9 2h6m-3 0v3M5 6 3 4m16 2 2-2M12 13l4-4M20 13a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
cup:'M6 3h12v5a6 6 0 1 1-12 0zM6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 2v6m-5 1h10',
car:'M4 10l2-5h12l2 5 2 2v6H2v-6l2-2zm0 0h16M5 14h2m10 0h2M4 18v2m16-2v2',
cloud:'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1 0 9M9 13l2.5 2.5L16 11',
local:'M3 4h18v13H3zM8 21h8m-4-4v4',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
pin:'M12 22V2m1 1h7l-2 4 2 4h-7M6 22h12',share:'M12 15V2m-5 5 5-5 5 5M4 13v8h16v-8',download:'M12 2v13m-5-5 5 5 5-5M4 15v6h16v-6',
folder:'M2 5h8l2 3h10v12H2zM12 10v7m-3-3 3 3 3-3',trash:'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7',
route:'M5 18h11a4 4 0 0 0 0-8H8a3 3 0 0 1 0-6h10m-3-2 3 2-3 3M5 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
pulse:'M2 12h5l3-9 4 18 3-9h5',mount:'M2 19 10 5l5 8 3-5 5 11H2Zm5-9 3 2 3-2',
road:'M7 3 2 21M17 3l5 18M12 3v3m0 4v4m0 4v3',sort:'M4 5h16M4 12h11M4 19h6',refresh:'M20 10a8 8 0 1 0-1 7m1-14v7h-7',
target:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0m5 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0m7-3 7-7',
guide:'M3 4h6q3 0 3 3 0-3 3-3h6v15h-6q-3 0-3 2 0-2-3-2H3zM12 7v14',
play:'M6 3l14 9-14 9Z',pause:'M8 4v16m8-16v16',loop:'M5 17a6 6 0 0 1 0-10h13m-3-3 3 3-3 3M19 7a6 6 0 0 1 0 10H6l3-3m-3 3 3 3',
compare:'M3 7h17l-4-4M21 17H4l4 4',chart:'M4 20V9m8 11V3m8 17v-7',check:'M4 12l5 5L20 6',dots:'M4 12h.2M12 12h.2M20 12h.2',
stack:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
coach:'M2 18l6-12h5L7 18zm9 0 6-12h5l-6 12z',gear:'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4'
};
const icon=(k,n=18)=>`<svg class="icon" aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="${['coach','play'].includes(k)?'currentColor':'none'}" stroke="currentColor" stroke-width="${k==='dots'?4:k==='pause'?3:1.75}" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[k]}"/></svg>`;
function scene(){
 const city=view.course==='highway',warm=view.course==='jump',up=view.course==='uphill';
 const glow=warm?'#ff9572':up?'#7ecaff':'#55eaff',mid=warm?'#944054':up?'#315e98':'#15759b';
 let seed=5;const noise=()=>((seed=seed*16807%2147483647)/2147483647);
 const trees=(x,y,n,dir)=>Array.from({length:n},(_,i)=>{
  let h=(noise()*.78+.23)*(1+i/n)*36;
  return `<path transform="translate(${x+(i*9+noise()*5)*dir},${y-i*.9}) scale(${h/60})" d="M0 -60l-6 22h3l-7 16h4L-14 0h28L6-22h4L3-38h3Z"/>`
 }).join('');
 const blocks=Array.from({length:42},(_,i)=>{
  let x=260+i*13,h=15+noise()*85;
  return `<g transform="translate(${x} ${152-h})"><path d="M0 0h17v${h}H0Z"/><path d="M3 3v${h-6}m7 0V4" stroke="${glow}" stroke-opacity=".6" stroke-dasharray="2 5"/></g>`
 }).join('');
 return `<svg class="scene" viewBox="0 0 900 250" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
 <defs>
 <radialGradient id="sky" cx="66%" cy="55%" r="66%"><stop stop-color="${glow}"/><stop offset=".42" stop-color="${mid}"/><stop offset="1" stop-color="#081426"/></radialGradient>
 <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#f8ffff"/><stop offset="1" stop-color="${glow}"/></linearGradient>
 <linearGradient id="tarmac" x2=".6" y2="1"><stop stop-color="${mid}"/><stop offset=".6" stop-color="#16324b"/><stop offset="1" stop-color="#060e1a"/></linearGradient>
 <linearGradient id="shade"><stop stop-color="#101c2a"/><stop offset=".25" stop-color="#101c2a" stop-opacity=".85"/><stop offset=".63" stop-color="#0b1626" stop-opacity="0"/></linearGradient>
 <filter id="light"><feGaussianBlur stdDeviation="3"/></filter></defs>
 <path fill="url(#sky)" d="M0 0h900v250H0z"/>
 ${Array.from({length:64},()=>`<circle cx="${noise()*900}" cy="${noise()*120}" r="${noise()*.9}" fill="white" opacity=".65"/>`).join('')}
 <circle cx="595" cy="90" r="52" fill="url(#sun)" opacity=".94"/>
 <path d="M425 80l139-5-4 2zm229-20 177-12-47 8zm-120 38 216-7-80 6z" fill="#edffff" opacity=".58"/>
 <path fill="${mid}" opacity=".72" d="M20 143 320 39l58 46 28-13 57 31 30-7 47 25 36-9 44 14 60-27 31 3L854 52l46 83v70H20z"/>
 <path fill="#12364f" d="M0 55 320 30l40 23 25-2 55 41 22-4 65 42 39 5 52 15 73-43 35 5 63-55L900 0v200H0z"/>
 ${city?`<g fill="#0b2031">${blocks}</g>`:`<path fill="#0c2538" d="M0 25 266 0l132 88 30 5 50 42 115 24 61-16 76-25 34-28 42-19 62-71h32v210H0Z"/><g fill="#081b2a">${trees(529,154,34,-1)}${trees(673,148,28,1)}</g>`}
 <path d="M0 18 425 133l147 24 110-5 116-36 102-34v168H0z" fill="#081521"/>
 <path d="M555 151Q823 154 646 178T876 257H138Q317 199 550 178T555 151" fill="url(#tarmac)"/>
 <g fill="none" stroke-linecap="round">
 <path d="M567 152Q838 154 661 178T912 249M574 151Q730 156 528 176T80 250" stroke="#6eaebe" stroke-width="2"/>
 <path d="M566 151Q765 155 585 179T281 253" stroke="white" stroke-width="2.5" stroke-dasharray="29 22 17 20 10 18" opacity=".65"/>
 <path d="M573 152Q803 155 620 180T670 252" stroke="${glow}" stroke-width="8" filter="url(#light)"/>
 <path d="M573 152Q803 155 620 180T670 252" stroke="#bafcff" stroke-width="1.8"/>
 <path d="M573 152Q803 155 620 180T586 252" stroke="${glow}" stroke-width="1.6"/>
 <path d="M532 180Q389 203 32 247" stroke="#fd6979" stroke-width="6" filter="url(#light)"/><path d="M559 176Q376 208 32 247" stroke="#ff9089" stroke-width="2"/>
 <path d="M900 209Q630 191 694 174M900 217Q597 191 694 175" stroke="#305269" stroke-width="3"/>
 ${[712,752,816,889].map((x,i)=>`<path stroke="#7491a0" stroke-width="${2+i}" d="M${x} ${183+i*5}v${8+i*4}"/><path stroke="#d7fafd" stroke-width="3" d="M${x} ${183+i*5}v2"/>`).join('')}
 </g><path fill="url(#shade)" d="M0 0h900v250H0z"/></svg>`;
}
function projection(pts,w,h,pad=20,rotate=false){
 let angle=0,score=0;
 if(rotate)for(let i=-12;i<=12;i++){
  const a=i*Math.PI/24,c=Math.cos(a),s=Math.sin(a);
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  for(let j=0;j<pts.length;j+=10){
   const p=pts[j],x=p[1]*c+p[2]*s,y=p[1]*s-p[2]*c;
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
  }
  const fit=Math.min((w-2*pad)/(r-l),(h-2*pad)/(b-t));
  if(fit>score){angle=a;score=fit}
 }
 const cos=Math.cos(angle),sin=Math.sin(angle);
 const xf=p=>[p[1]*cos+p[2]*sin,p[1]*sin-p[2]*cos];
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 for(const p of pts){const [x,y]=xf(p);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}
 const scale=Math.min((w-2*pad)/Math.max(x1-x0,1),(h-2*pad)/Math.max(y1-y0,1));
 return p=>{const [x,y]=xf(p);return [+(w/2+(x-(x0+x1)/2)*scale).toFixed(2),+(h/2+(y-(y0+y1)/2)*scale).toFixed(2)]};
}
function line(pts,xy,step=1){return pts.filter((p,i)=>!(i%step)||i===pts.length-1).map((p,i)=>(i?'L':'M')+xy(p).join(' ')).join('')}

;
const button=(act,body,v='',cls='',label='')=>`<button data-act="${act}" data-v="${esc(v)}" class="${cls}" ${label?`aria-label="${esc(label)}" title="${esc(label)}"`:''}>${body}</button>`;
const ib=(act,k,label,v='',cls='')=>button(act,icon(k),v,'square '+cls,label);
const option=(v,text,selected)=>`<option value="${esc(v)}" ${selected===v?'selected':''}>${esc(text)}</option>`;
const pick=(id,label,options,lead='',cls='')=>`<label class="picker ${cls}">${lead}<select id="${id}" aria-label="${label}">${options}</select>${icon('down',13)}</label>`;
const seg=(act,list,value,cls='')=>`<div class="seg ${cls}">${list.map(([k,t])=>button(act,t,k,k===value?'selected':'')).join('')}</div>`;
const available=()=>Object.keys(courses).filter(c=>c!=='unknown'||runs.some(r=>r.course===c));
const variants=()=>available().filter(c=>c!=='highway');
const units=()=>button('unit',DDUnits.label,'','quiet','Switch speed units');
function badge(r){
 if(r.kind!=='mine')return `<span class="badge">${icon(r.kind==='benchmark'?'target':'folder',15)}${r.kind==='benchmark'?'Benchmark':'Imported'}</span>`;
 const state=web(r),[k,label]={best:['cloud','Best upload'],uploaded:['cloud','Uploaded'],rejected:['close','Rejected'],private:['lock','Private'],local:['local','Local only']}[state];
 return `<span class="badge ${state}">${icon(k,16)}${label}</span>`;
}
function breadcrumb(){
 const hw=view.course==='highway';
 return `<div class="crumb">${button('races',icon(hw?'road':'mount',19)+(hw?'Highway Race':'Deadfall Junction')+icon('down',13),'','flat')}${hw?'':icon('right',14)+button('routes',courses[view.course]+icon('down',13),'','flat strong')}</div>`;
}
function carPicker(){
 let cars=unique([view.car,...runs.filter(r=>r.course===view.course).map(r=>r.carModel)]);
 if(view.filter==='board'){
  // A single entry per leaderboard, retaining the selected local spelling.
  const seen=new Set();
  cars=cars.filter(c=>{
   const key=DD1250Core.modelKey(c);
   if(!key)return true;
   if(seen.has(key))return false;
   seen.add(key);
   return true;
  });
  for(const key of Object.keys(DD1250Core.models))if(!seen.has(key))cars.push(key.toUpperCase());
 }
 return pick('cars','Car',cars.map(c=>option(c,carName(c),view.car)).join(''),icon('car'));
}
function hero(pb,opt){
 const pref=prefs.refs[prefKey()],next=nextRef(),week=period(),isAll=week===null;
 const refLabel=pref==='optimal'?'Optimal':byId(pref)?time(next?.duration):next?weekLabel(next)+' · '+time(next.duration):'Best';
 const all=absolute();
 return `<section class="banner">${scene()}<div class="heroCopy">
 <div class="over ${isAll?'record':'weekly'}">${icon('cup',18)} ${isAll?'Personal best':'Weekly best · '+weekName(week)}</div>
 <div class="records"><div>${button(pb?'run':'period',pb?time(pb.duration):'No time yet',pb?.id??'all','heroTime')}</div>
 ${!isAll&&all?`<div><div class="over record">Personal best</div>${button('run',time(all.duration),all.id,'optTime')}</div>`:''}
 ${opt&&(isAll||!pb||opt.duration<pb.duration-.005)?`<div><div class="over">Optimal lap</div>${button('optimal',time(opt.duration)+icon('target',17),'','optTime','Best eligible sector times · Set optimal reference')}</div>`:''}</div>
 <div class="heroFoot">${pb?button('run','View best lap '+icon('right',15),pb.id,'primary'):button('period','View all time','all','primary')}
 ${button('refMenu',icon('pin',15)+'Reference · '+refLabel+icon('down',12),'','ghost')}</div>
 </div></section>`;
}
function dots(r,pb,opt){
 const base=r===pb?opt:pb;
 const n=view.course==='highway'?3:5;
 return `<span class="dots">${Array.from({length:n},(_,i)=>{
 const t=r.parts[i],d=t-base?.parts[i];
 const record=sectorPB(r,i);
 const label=`S${i+1} · ${num(t)?t.toFixed(3)+' s':'—'}${record?' · Sector record':num(d)?' · '+signed(d,' s'):''}`;
 return `<i title="${label}" aria-label="${label}" class="${record?'record':tone(d)}"></i>`;
 }).join('')}</span>`;
}
// DD-279. Remote rankings never become local runs or HUD selections.
let account='unpaired',boardKey='',boardList=[],boardStatus='',boardEpoch=0,selectedResult=null,serverWeek;
const paired=()=>account==='paired';
const archiveWeeks=()=>view.filter==='board'?Array.from({length:(serverWeek??DDWeek.now())+1},(_,i)=>i):[];
const lockedText='Connect your BVR account to unlock online leaderboards.';
function setAccount(next,nickname){
 const keep=next===account&&paired()&&($('dialog').open||guest);
 account=next;
 const status=document.querySelector('header .preview');
 status.textContent=paired()?'Online':'Offline';
 status.dataset.tip=paired()?(nickname||'Connected to Bayview Racers'):account==='offline'?'Connection unavailable':'Account not connected';
 status.tabIndex=0;
 document.body.dataset.account=account;
 if(keep)return;
 if(!paired())serverWeek=undefined;
 clearBoard();
 if(!paired()&&view.filter==='board'){
  view.filter='mine';selection++;disconnect();release();paint=null;view.id=null;view.playing=false;closeDialog();
 }
}
function clearBoard(){
 boardKey='';boardList=[];boardEpoch++;selectedResult=null;
}
function boardFilter(){
 const course={road:'downhill-no-jump',jump:'downhill-with-jump',uphill:'uphill',highway:'highway'}[view.course];
 return {course,carKey:DD1250Core.modelKey(view.car),weekId:period()};
}
function refreshBoard(){
 const filter=boardFilter(),key=JSON.stringify(filter);
 if(boardKey===key)return;
 clearBoard();boardKey=key;
 if(!filter.course||!filter.carKey){boardStatus='Choose a supported car and route.';return}
 boardStatus='Loading leaderboard…';
 const token=boardEpoch;
 call('dd-leaderboard',filter).then(data=>{
  if(token!==boardEpoch||leavingProfile||!paired())return;
  serverWeek=data.currentWeek;
  boardList=data.rows.map(r=>({...r,id:String(r.id),duration:r.timeMs/1000,name:r.driver,
   week:r.weekId,direction:view.course==='highway'?'highway':view.course==='uphill'?'uphill':'downhill',
   shared:r.hasReference,gap:(r.timeMs-data.rows[0].timeMs)/1000}));
  boardStatus='No results for this combination.';
  if(!view.id&&view.filter==='board')render();
 }).catch(()=>{
  if(token!==boardEpoch||leavingProfile)return;
  setAccount('offline');render();toast('Leaderboard unavailable. Local runs are still available.');
 });
}
function boardRows(){return boardList}
const webLink='<a class="connectLink" href="https://bvracers.xyz/" target="_blank" rel="noopener noreferrer" aria-label="Connect account on bvracers.xyz in a new tab">Connect account ↗</a>';
function libraryTabs(mine,shared,others){
 const tab=(v,title,n)=>button('filter',title+(n==null?'':' <em>'+n+'</em>'),v,view.filter===v?'selected':'');
 if(example)return seg('filter',[['mine','My runs <em>'+mine.length+'</em>'],['web','On web <em>'+shared.length+'</em>'],['import','Imported <em>'+others.length+'</em>']],view.filter,'tabs');
 const state=account==='offline'?'Offline · Reconnect to load leaderboards.':lockedText;
 const online=paired()?tab('board',icon('cup',16)+'Leaderboards'):
  `<button type="button" class="lockedBoard" aria-disabled="true" data-act="locked" data-tip="${state}" aria-label="Leaderboards. ${state}">${icon('lock',15)}Leaderboards</button>`;
 return `<div class="seg tabs dbTabs">${tab('mine','My runs',mine.length)}${tab('web','On web',shared.length)}${tab('import','Imported',others.length)}${online}</div>
 ${paired()?'':account==='offline'?button('linkAccount','Retry connection','','connectLink'):webLink}`;
}
function boardBanner(){
 const list=boardRows(),top=list[0],me=list.find(x=>x.mine);
 const title=period()===null?'World record':'Weekly best · '+weekName(period());
 return `<section class="banner boardHero">${scene()}<div class="heroCopy">
 <div class="over amber">${icon('cup',18)} ${title}</div>
 <div class="records"><div>${top?button('driver',time(top.duration),top.id,'heroTime'):'—'}</div>
 ${me?`<div><div class="over cyan">Your rank</div>${button('findMe','#'+me.rank+' / '+list.length+icon('target',16),'','optTime')}</div>`:''}</div>
 <div class="heroFoot">${top?button('driver',esc(top.name)+icon('right',16),top.id,'ghost'):''}
 ${me?button('findMe','You · '+time(me.duration),'','primary'):'<small>No ranked time for you</small>'}</div></div></section>`;
}
function standings(tabs){
 const list=boardRows();
 return `<section class="card library boardList">
 <div class="tools">${tabs}</div>
 <div class="boardGrid boardHead"><span>#</span><span>Driver</span><span>Time</span><span>To first</span><span class="lbWeek">Week</span><span></span></div>
 ${list.map(r=>`<div class="boardGrid resultLine ${r.mine?'myRank':''}" data-act="driver" data-v="${r.id}">
 <span class="place p${r.rank}">${r.rank===1?icon('cup',18):r.rank}</span>
 <div class="driver">${button('driver',esc(r.name),r.id,'flat')}${r.mine?'<b>YOU</b>':r.shared?'<span class="traceMark" data-tip="Shared telemetry">'+icon('pulse',15)+'<span>Telemetry</span></span>':''}</div>
 <div class="timeCell">${button('driver',time(r.duration),r.id,'flat lbTime')}${bopBadge(r)}</div>
 <span class="gap">${r.gap?'+'+r.gap.toFixed(2):'—'}</span><span class="lbWeek">W${r.week}</span>${icon('right',15)}
 </div>`).join('')||'<div class="empty">'+boardStatus+'</div>'}
 <div class="key"><small>${list.length} drivers</small></div></section>`;
}
function driverCard(id){
 if(!paired())return;
 const rows=boardRows(),r=rows.find(x=>x.id===id);
 if(!r)return;
 selectedResult=r;
 const local=r.mine&&eligibleRuns().find(x=>weekOf(x)===r.week&&Math.round(x.duration*1000)===r.timeMs&&['best','uploaded'].includes(web(x)));
 const me=rows.find(x=>x.mine);
 dialog(esc(r.name)+(r.mine?' · You':''),`<p>${courses[view.course]} · ${esc(carName(view.car))}</p>
 <div class="lbSummary"><span class="cyan">#${r.rank}</span><strong>${time(r.duration)}</strong><small>${weekName(r.week)}</small></div>
 <p>BoP · ${esc(bopText(r,true))}</p>
 ${r.gap?'<p>Gap to first <b>+'+r.gap.toFixed(2)+' s</b></p>':'<p class="amber">Fastest in this leaderboard</p>'}
 ${me&&!r.mine?'<p>Your time <b>'+time(me.duration)+'</b> · <span class="'+tone(me.duration-r.duration)+'">'+signed(me.duration-r.duration,' s')+'</span></p>':''}
 ${r.mine?(local?nav('run','pulse','Open your run',local.id):'<p>Not in this local library.</p>'):r.shared?runPicker(r):'<p class="privateLap">'+icon('lock',15)+' Telemetry not shared</p>'}
 <p class="hint">Temporary comparison · Nothing is imported.</p>`);
}
function eligibleRuns(){
 return runs.filter(r=>r.course===view.course&&DD1250Core.modelKey(r.carModel)===boardFilter().carKey&&r.kind==='mine'&&r.valid&&!r.failed&&!r.estimated&&!r.resetCount);
}
function runPicker(row){
 const choices=eligibleRuns(),high=view.course==='highway';
 return `<div class="over">${icon('pulse',17)} Shared telemetry</div>
 <h3>${high?'Compare speed traces':'Compare in Race Coach'}</h3>
 <p>Choose your run · All weeks</p>
 <div class="compareChoices">${choices.map(r=>{
  const same=row.bopStable===true&&equalSetup(fixedSetup(r).value,row.bop);
  const label=row.bopStable===false?'BoP changed':!row.bopStable||!fixedSetup(r).value?'BoP unknown':same?'Same BoP':'Different BoP';
  return button('compareShared',`<span><b>${time(r.duration)}</b><small>${weekLabel(r)} · ${stamp(r)}</small></span><span class="${same?'gain':'amber'}">${label}</span>${icon('right',16)}`,r.id,'compareChoice');
 }).join('')||'<p>No matching runs for this car and route.</p>'}</div>
 <small>${high?'Map and speed trace only.':'Braking and exit advice requires matching BoP.'}</small>`;
}
async function compareShared(id){
 const rival=selectedResult,current=eligibleRuns().find(x=>x.id===id);
 if(!paired()||view.filter!=='board'||!$('dialog').open||!current||!rival?.shared||rival.mine)return;
 const token=++selection,epoch=boardEpoch,filter=boardFilter();
 const active=()=>!leavingProfile&&token===selection&&epoch===boardEpoch&&paired()&&$('dialog').open&&selectedResult===rival;
 try{
  const data=await call('dd-leaderboard-reference',{...filter,id:Number(rival.id)});
  if(!active())return;
  const r=data.row;
  if(r.timeMs!==rival.timeMs||r.weekId!==rival.week||r.driver!==rival.name||r.mine||String(r.id)!==rival.id)
   throw Error('Result changed. Select the driver again.');
  const packet=DDRival.decode({...data,...r,scope:'leaderboard'},
    {...filter,car:current.carModel,direction:current.direction,gates:TRACKS[current.direction]?.gates,board:{weekId:r.weekId}},r,'leaderboard');
  const order=DDFeed.columns.map(k=>packet.telemetryColumns.indexOf(k));
  disconnect();
  guest={...prepare({...packet,bop:r.bop,weekId:r.weekId}),kind:'online',target:id,
    title:r.driver+' · '+weekName(r.weekId),bopStable:r.bopStable,
    telemetryColumns:DDFeed.columns,telemetry:packet.telemetry.map(p=>order.map(i=>p[i]??null))};
  await openRun(current,guest.id);
  if(view.id!==id&&guest?.target===id)disconnect();
 }catch(e){
  if(!active())return;
  closeDialog();clearBoard();render();problem(e);
 }
}
function boardAction(k,v){
 switch(k){
 case 'locked':return true;
 case 'linkAccount':refreshUploads();return true;
 case 'compareShared':compareShared(v).catch(problem);return true;
 case 'driver':driverCard(v);return true;
 case 'findMe':document.querySelector('.myRank button')?.focus();document.querySelector('.myRank')?.scrollIntoView({block:'center'});return true;
 case 'filter':if(v==='board'&&!paired())return true;clearBoard();break;
 }
 return false;
}

function results(pb,opt){
 const list=group().filter(inPeriod),mine=own(),others=list.filter(r=>r.kind!=='mine');
 const shared=mine.filter(r=>web(r)!=='local');
 const tabs=libraryTabs(mine,shared,others);
 if(view.filter==='board'&&paired())return standings(tabs);
 const set={mine,import:others,web:shared}[view.filter];
 const sorted=[...set].sort((a,b)=>view.sort==='recent'?Date.parse(b.date)-Date.parse(a.date):a.duration-b.duration);
 const ids=ranked().map(r=>r.id);
 return `<section class="card library">
 <div class="tools">${tabs}
 <div class="flex">${pick('sort','Sort',option('fastest','Fastest',view.sort)+option('recent','Most recent',view.sort),icon('sort',16))}
 ${ib('import','folder','Import a run or backup')}</div></div>
 <div class="table" role="table" aria-label="Run times"><div class="row heading" role="row"><span>#</span><span>Time</span><span>To best</span><span>Sectors</span><span>Date</span><span>Web</span><span></span></div>
 ${sorted.map((r,i)=>{
 const rank=ids.indexOf(r.id)+1,isPB=r===absolute(),isWB=!isPB&&r===pb,d=r.duration-pb?.duration;
 const delta=!r.valid?(r.resetCount?'Reset':r.failed?'Failed':'Unranked'):isPB?'PB':isWB?'WB':signed(d);
 return `<div class="row lap" role="row" data-run="${esc(r.id)}">
 <span class="rank">${isPB?icon('cup',19):rank||'–'}</span>
 <div class="rowTime">${button('run',time(r.duration)+(r.id===prefs.refs[prefKey()]?icon('pin',13):''),r.id,'lapTime','Open '+time(r.duration))}${bopBadge(r)}</div>
 <span class="${isPB?'pb':isWB?'weekly':r.valid?tone(d):'muted'}">${isPB||isWB?rankBadge(delta):delta}</span>
 ${dots(r,pb,opt)}${weekDate(r)}${badge(r)}
 <div class="actions">${ib('options','dots','Manage '+time(r.duration),r.id)}${ib('run','right','Open lap',r.id,'quiet')}</div></div>`;
 }).join('')||`<div class="empty">${view.filter==='mine'&&view.period==='all'&&group().some(x=>x.kind==='mine'&&!DDWeek.competitive(x))?button('period','Open Week 0 (Beta)','0'):view.filter==='web'?'No uploads for this route.':view.filter==='import'?'Import a run to compare it.':'No recorded runs for this route.'}${view.filter==='web'?button('share','Share best times')+'<small class="share-scope">'+esc($('shareScope').textContent)+'</small>':button('import','Import run')}</div>`}
 </div>
 <div class="key"><span class="record">Sector best</span><span class="gain">Faster</span><span class="loss">Slower</span><span class="muted">Equal / N/A</span><small>${view.filter==='import'?'Benchmarks & imports are excluded from records.':'Select a time to review the run.'}</small></div></section>`;
}
function homeScreen(){
 if(view.filter==='board'&&paired())refreshBoard();
 const pb=ranked()[0],opt=optimal();
 return `<div class="home"><div class="maincol">
 <div class="lineup">${breadcrumb()}${carPicker()}</div>
 ${view.filter==='board'&&paired()?boardBanner():hero(pb,opt)}
 ${results(pb,opt)}</div></div>`;
}
function render(){
 cancelAnimationFrame(frame);
 $('root').className='frame '+view.design;
 hideTip();$('periods').innerHTML=view.id?'':periodBar();$('periods').hidden=!!view.id;
 $('menu').innerHTML=icon('menu')+'<span>Menu</span>';$('menu').setAttribute('aria-label','Menu');
 if(view.id&&!byId(view.id))view.id=null;
 $('root').innerHTML=view.id?analysisScreen():homeScreen();
 if(view.id)attachAnalysis();
 guideStep?.();
}

;
let frame=0,paint,sceneTime=0;
function eventNow(a){
 if(num(view.inspect)){const t=view.inspect;return {t,start:Math.max(0,t-1.6),end:Math.min(a.r.duration,t+2),skip:'Manual inspection',sector:Math.max(1,offsets(a.r).filter(x=>x<=t).length)}}
 return a.events[view.index]||{start:0,end:Math.min(a.r.duration,4),t:0,skip:'No recorded points'};
}
function runTitle(a){
 const {r,b}=a;
 const auto=a.autoRef;
 const autoOption=a.highway?'':option('',auto?'Auto · '+time(auto.duration)+' · '+weekLabel(auto):'Auto · No reference',view.ref);
 const opts=autoOption+refs(r).map(x=>option(x.id,time(x.duration)+' · '+(x.kind==='online'?x.title:weekLabel(x)+' · '+(x.kind==='benchmark'?'Benchmark':x.kind==='import'?'Import':x===absolute()?'PB':weekBest(x)?'WB':stamp(x,true))),view.ref)).join('');
 return `<div class="detailTitle"><div class="flex">
 ${ib('home','back','All runs')}<div><small>${courses[view.course]} &nbsp; / &nbsp; ${esc(carName(view.car))} &nbsp; / &nbsp; ${weekLabel(r)}</small>
 <div class="flex"><h1 class="${absolute()===r?'record':''}">${time(r.duration)}</h1>${runMark(r)}${bopBadge(r)}${b?`<strong class="${tone(r.duration-b.duration)}">${signed(r.duration-b.duration,' s')}</strong>`:''}${badge(r)}</div>
 <small class="muted" data-time-source>${DDRaceContext.timeSource(r)}</small></div></div>
 <div class="flex wrap"><div class="compare">${icon('compare')}${pick('refs','Compare with',opts+(optimal()?option('optimal','Optimal · '+time(optimal().duration),view.ref):'')+option('none','No reference',view.ref),'<span>vs</span>')}</div>
 ${units()}${ib('options','dots','Run actions',r.id)}</div></div>`;
}
function sectors(a){
 return `<div class="sectors">${a.r.parts.map((v,i)=>{
 const d=v-a.b?.parts[i],pb=sectorPB(a.r,i),color=pb?'record':tone(d);
 return button('sector',`<span class="${color}">S${i+1}</span> <b class="${color}">${v.toFixed(2)}</b><small class="${tone(d)}">${signed(d)}</small>`,i+1,(view.sector===i+1?'selected ':'')+'sector-'+color,'Sector '+(i+1)+(pb?' · Personal best':'')+' · '+signed(d,' s'));
 }).join('')}</div>`;
}
function sectorColor(a,i){
 const r=a.r;
 if(sectorPB(r,i))return 'var(--violet)';
 const d=r.parts[i]-a.b?.parts[i];
 return !num(d)||Math.abs(d)<.005?'var(--soft)':d<0?'var(--gain)':'var(--loss)';
}
function track(a){
 const {r,b,events,t,stats,trace}=a,e=eventNow(a);
 const bounds=offsets(r),sector=view.sector,[start,end]=sector?[bounds[sector-1],bounds[sector]]:[0,r.duration];
 const pts=sector?span(r,start,end):r.points;
 const height=a.highway?330:206,project=projection(pts,510,height,23,!a.highway);
 const xy=p=>{const [x,y]=project(p);return [x,y-(height-206)/2]};
 const path=(p,c,w,extra='',steps=5)=>`<path d="${line(p,xy,steps)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
 const ends=(a.highway?[r.points[0]]:[r.points[0],r.points.at(-1)]).filter(p=>p[0]>=start&&p[0]<=end+.001);
 const marker=(p,body,act,v,title)=>{
  const [x,y]=xy(p);
  return `<g class="pin" role="button" aria-label="${esc(title)}" tabindex="0" data-act="${act}" data-v="${v}" data-tip="${esc(title)}" transform="translate(${x} ${y})"><g class="fixed"><path class="leader" stroke="#bfd3de"/><g class="face">${body}</g></g></g>`;
 };
 const layer=view.layer;
 let overlay='';
 if(['Overview','Gains','Losses','Throttle','Sectors'].includes(layer)){
  const step=Math.max(10,Math.round(trace.length/70));
  for(let i=0;i<trace.length-1;i+=step){
   const j=Math.min(trace.length-1,i+step),u=trace[i],v=trace[j];
   let col=null;
   if(layer==='Throttle')col=num(u[5])?(u[5]>.9?'var(--cyan)':u[5]>.1?'var(--amber)':'#748798'):null;
   else if(layer==='Sectors')col=sectorColor(a,bounds.filter(x=>x<=u[0]).length-1);
   else if(num(u[3])&&num(v[3])){
    const d=(v[0]-u[0])-(v[3]-u[3]);
    col=d<-.025&&layer!=='Losses'?'var(--gain)':d>.025&&layer!=='Gains'?'var(--loss)':null;
   }
   if(col)overlay+=path(r.points.slice(i,j+1),col,3.8,`data-act="inspect" data-v="${u[0]}" style="cursor:pointer"`);
  }
 }
 if(layer==='Nitrous')for(const [s,k] of [[r,stats],[b,a.other]])if(s)for(const [x,y] of k.bursts)overlay+=path(span(s,x,y),s===r?'var(--cyan)':'var(--reference)',s===r?4:7,s===b?'stroke-dasharray="3 4"':'');
 const impacts=(t.impacts||[]).filter(h=>h.t>=start&&h.t<=end);
 const visibleHits=['Contacts','Overview'].includes(layer);
 if(visibleHits)overlay+=impacts.map(h=>marker(at(r.points,h.t),`<circle r="${e.t===h.t?10:7}" fill="#9d303c" stroke="${e.t===h.t?'white':'#ff9b9f'}" stroke-width="1.5"/><path d="M-2.5 -2.5l5 5m0-5-5 5" stroke="white" stroke-width="1.5" stroke-linecap="round"/>`,'contact',h.t,'Contact · '+time(h.t)+'\n'+DDCrash.describe(h))).join('');
 if(['Overview','Brakes','Nitrous'].includes(layer))overlay+=events.filter(z=>z!==e&&z.t>=start&&z.t<=end).map(z=>marker(at(r.points,z.t),`<circle r="8" fill="#102031" stroke="${z.skip?'#758699':'#bed7ec'}" stroke-width="1.25"/><text y="3.3" text-anchor="middle" fill="${z.skip?'#b4c3d0':'white'}" font-size="9.5">${z.i+1}</text>`,'event',z.i,'Brake '+(z.i+1))).join('');
 if(!a.highway&&e.t>=start&&e.t<=end&&!(visibleHits&&impacts.some(h=>h.t===e.t))&&layer!=='Contacts')overlay+=marker(at(r.points,e.t),`<circle r="17" fill="var(--cyan)" opacity=".18"/><circle r="10.5" fill="var(--cyan)" stroke="#071823" stroke-width="1.6"/><text text-anchor="middle" y="4" font-size="12" font-weight="800" fill="#071624">${e.i==null?'•':e.i+1}</text>`,'inspect',e.t,'Inspect position');
 const layers=['Overview','Gains','Losses',a.highway?'Nitrous':'Brakes','Throttle','Contacts','Sectors'];
 if(a.highway){
  a.mapXY=xy;
  overlay+=`<g id="mapProbe" visibility="hidden" pointer-events="none"><g class="fixed"><circle r="13" fill="#55eef9" opacity=".22"/><circle r="6" fill="var(--cyan)" stroke="#071823" stroke-width="2"/></g></g>`;
 }
 return `<section class="card plot map"><div class="panelHead"><h3>${icon('route')} Track map</h3>${pick('layer','Map layer',layers.map(k=>option(k,k,layer)).join(''))}</div>
 <div class="mapBox"><svg id="map" viewBox="0 ${(206-height)/2} 510 ${height}"><g id="mapPan">${path(r.points,'#233447',11)}${path(r.points,'#758ca4',3.5)}
 ${b?path(b.points,'var(--reference)',2,'opacity=".65" stroke-dasharray="4 5"'):''}${overlay}
 ${ends.map(p=>`<g class="endPin" transform="translate(${xy(p).join(' ')})"><g class="fixed"><circle r="4" fill="white"/><text y="${p===r.points[0]?-9:16}" text-anchor="middle" font-size="10" fill="white">${a.highway?'S/F':p===r.points[0]?'GO':'FIN'}</text></g></g>`).join('')}</g></svg>
 <div class="zoom">${ib('zoom','plus','Zoom in',1.4)}${ib('zoom','minus','Zoom out',1/1.4)}${ib('zoom','fit','Full lap',0)}</div></div>
 <div class="key mapKey">${layer==='Throttle'?'<span class="cyan">Full</span><span class="amber">Partial</span><span class="muted">Lift</span>':layer==='Contacts'?(t.impacts?'<span class="loss">'+impacts.length+' contacts</span>':'No contact data'):layer==='Nitrous'?legend(a):layer==='Sectors'?'<span class="record">Sector PB</span><span class="gain">Gain</span><span class="loss">Loss</span>':`<span class="gain">Gain</span><span class="loss">Loss</span>${a.highway?'':'<span class="cyan">Brake point</span>'}${visibleHits&&impacts.length?'<span class="hitKey">× Contact</span>':''}`}${a.highway?'<small id="location"></small>':''}</div></section>`;
}
function legend(a,paired=true){
 return `<span class="cyan">Current</span>${a.b&&paired?'<span class="reference">Reference</span>':''}`;
}
let traceOverride=null;
function chart(a){
 const e=eventNow(a),data=a.trace,maxArc=data.at(-1)[1]||1,thr=view.chart==='Throttle',delta=view.chart==='Delta';
 const value=(p,ref)=>delta?(num(p[3])?p[0]-p[3]:null):p[thr?(ref?6:5):(ref?4:2)];
 let vals=data.flatMap(p=>[value(p,false),value(p,true)]).filter(num);
 const peak=vals.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
 const top=thr?1:delta?Math.max(.5,peak):Math.ceil(Math.max(100,peak)/50)*50;
 const height=a.highway?314:206,bottom=height-22;
 const x=d=>44+d/maxArc*627,y=n=>delta?(bottom+18)/2-n/top*(bottom-18)/2:bottom-n/top*(bottom-18);
 const dx=t=>x(at(data,t)[1]);
 const label=v=>thr?Math.round(v*100)+'%':delta?signed(v):DDUnits.number(v);
 const path=ref=>{
  let d='',pen=false;
  for(let i=0;i<data.length;i+=Math.max(1,Math.floor(data.length/1100))){
   const p=data[i],v=value(p,ref);
   if(!num(v)){pen=false;continue}
   d+=(pen?'L':'M')+x(p[1]).toFixed(1)+' '+y(v).toFixed(1);pen=true;
  }
  return `<path d="${d}" fill="none" stroke-width="2.1" stroke-linejoin="round" stroke="${ref?'var(--reference)':'var(--cyan)'}" ${ref?'stroke-dasharray="6 3"':''}/>`;
 };
 const intervals=(ref)=>{
  if(thr||delta||ref&&!a.b)return '';
  let first=null,bars='';
  for(const p of data){
   const on=channel(ref?a.b:a.r,p[ref?3:0],a.highway?'nitrousOn':'brake')>.08;
   if(on&&first===null)first=x(p[1]);
   if(first!==null&&(!on||p===data.at(-1))){
    bars+=`<rect x="${first}" y="${bottom-(ref?4:10)}" height="4" width="${Math.max(x(p[1])-first,1)}" rx="1" fill="${ref?'var(--reference)':'var(--cyan)'}"/>`;
    first=null;
   }
  }
  return bars;
 };
 const alt=pick('traceRef','Compare trace separately',option('sync','Follow reference',view.traceRef)+refs(a.r).map(r=>option(r.id,time(r.duration),view.traceRef)).join('')+(optimal()?option('optimal','Optimal',view.traceRef):'')+option('none','Solo',view.traceRef),'','tracePick');
 return `<section class="card plot speed"><div class="panelHead"><h3>${icon('pulse')} Speed trace</h3>
 ${seg('chart',[['Speed','Speed'],['Throttle','Throttle'],['Delta','Delta']],view.chart)}</div>
 <div class="traceBox"><svg id="trace" viewBox="0 0 686 ${height}" preserveAspectRatio="none">
 ${[0,.25,.5,.75,1].map(f=>{let v=top*(delta?2*f-1:f);return `<text x="34" y="${y(v)+4}" text-anchor="end">${label(v)}</text><path d="M44 ${y(v)}H671" stroke="#304050" stroke-dasharray="3 4"/>`}).join('')}
 ${offsets(a.r).slice(0,-1).map((t,i)=>`<path d="M${dx(t)} 12V${bottom+2}" stroke="#334453"/><text x="${dx(t)+5}" y="${height-4}">S${i+1}</text>`).join('')}
 ${a.highway?'':`<rect x="${dx(e.start)}" width="${Math.max(2,dx(e.end)-dx(e.start))}" height="174" y="10" fill="var(--cyan)" opacity=".13"/>`}
 ${a.b&&!delta?path(true):''}${path(false)}${intervals(false)}${intervals(true)}<path id="needle" visibility="${a.highway?'hidden':'visible'}" d="M0 10V${bottom+1}" stroke="white" opacity=".8"/>
 </svg><div id="tip" hidden></div></div>
 <div class="key">${delta?'Delta · seconds':legend(a)}${alt}<small>${thr?'Throttle':delta?'By position':DDUnits.label} · Click to inspect</small></div></section>`;
}
function racecar(id,c){
 return `<g id="${id}" fill="${c}" stroke="#091421" stroke-width="1"><path d="M-10-4L-6-5H5L10-3V3L5 5H-6L-10 4Z"/><path d="M0-3L4-3 5 0 4 3H0M-5-3v6" fill="#142837"/><path d="M8-3v2m0 2v2" stroke="white"/><path id="${id}lamp" d="M-9-4v8" stroke="#ff5465" stroke-width="3"/></g>`;
}
function replay(a){
 const e=eventNow(a),pair=!e.skip&&a.b,sp=span(a.r,e.start,e.end),rp=pair?span(a.b,e.rs,e.re):[];
 const all=sp.concat(rp);
 const d=sp.at(-1),v=sp[0],ang=Math.atan2(d[2]-v[2],d[1]-v[1]);
 const axis=p=>[0,p[1]*Math.cos(ang)+p[2]*Math.sin(ang),p[2]*Math.cos(ang)-p[1]*Math.sin(ang)];
 const split=pair&&view.scope==='Split';
 const fit=projection(all.map(axis),split?260:540,165,23);
 const xy=p=>fit(axis(p));
 const path=(s,c,w,o='')=>`<path d="${line(s,xy,2)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
 const both=pair&&(view.scope==='Both'||split),showA=!pair||both||view.scope==='Current',showB=pair&&(both||view.scope==='Reference');
 const lineFor=(p,ref)=>{
  const z=ref?e.other:e.a,col=ref?'var(--reference)':'var(--cyan)';
  const hi=z&&span(ref?a.b:a.r,Math.max(p[0][0],z.t),Math.min(p.at(-1)[0],z.end));
  return path(p,col,2.4,ref?'stroke-dasharray="5 4"':'')+(hi?path(hi,col,5)+`<circle cx="${xy(hi[0])[0]}" cy="${xy(hi[0])[1]}" r="4" fill="${col}" stroke="white"/>`:'');
 };
 paint=f=>{
  const elapsed=f*(pair?Math.max(e.end-e.start,e.re-e.rs):e.end-e.start);
  const ta=Math.min(e.end,e.start+elapsed),tb=Math.min(e.re,e.rs+elapsed);
  for(const [id,r,t,start,end] of [['you',a.r,ta,e.start,e.end],['ghost',a.b,tb,e.rs,e.re]]){
   const el=$(id);if(!el)continue;
   const p=at(r.points,t),q=xy(p),next=xy(at(r.points,Math.min(end,t+.07))),prev=xy(at(r.points,Math.max(start,t-.07)));
   el.setAttribute('transform',`translate(${q.join(' ')}) rotate(${Math.atan2(next[1]-prev[1],next[0]-prev[0])*180/Math.PI})`);
   const active=channel(r,t,'brake')>.08;
   $(id+'lamp').style.opacity=active?1:0;
   $(id+'speed').textContent=speed(p[4]*3.6)+(active?' · Brake':'');
  }
  $('scrub').value=String(f*1000);
  if($('timingCursor'))$('timingCursor').style.left=(f*100)+'%';
  $('needle').setAttribute('transform','translate('+(44+at(a.trace,ta)[1]/Math.max(1,a.trace.at(-1)[1])*627)+' 0)');
 };
 sceneTime=pair?Math.max(e.end-e.start,e.re-e.rs):e.end-e.start;
 const strip=(ev,start,col,label)=>{
  const left=clamp(100*(ev.t-start)/sceneTime,0,100),right=clamp(100*(ev.end-start)/sceneTime,0,100);
  return `<div class="strip ${col}" title="${label} · ${ev.duration.toFixed(2)} s"><i style="left:${left}%;width:${right-left}%"></i></div>`;
 };
 return `<section class="replay">
 <div class="readouts">${showA?'<span class="cyan">Current <b id="youspeed"></b></span>':''}${showB?'<span class="reference">Reference <b id="ghostspeed"></b></span>':''}</div>
 <svg class="localMap" viewBox="0 0 540 165">${path(sp,'#334555',39)}${path(sp,'#1b2b3a',36)}
 ${showB?`<g transform="translate(${split?280:0} 0)">${split?path(rp,'#334555',39)+path(rp,'#1b2b3a',36):''}${lineFor(rp,true)+racecar('ghost','var(--reference)')}</g>`:''}${showA?lineFor(sp,false)+racecar('you','var(--cyan)'):''}</svg>
 ${e.a?`<div class="timings"><small>Brake</small><div class="tracks">${showA?strip(e.a,e.start,'cyan','Current'):''}${showB?strip(e.other,e.rs,'reference','Reference'):''}<i id="timingCursor"></i></div></div>`:''}
 <div class="player">${ib('play',view.playing?'pause':'play','Play or pause','','primary')}<input id="scrub" aria-label="Replay position" type="range" min="0" max="1000" value="0">
 ${button('rate',view.rate+'×','','quiet') }${ib('loop','loop','Loop','','quiet '+(view.loop?'cyan':''))}
 ${pair?pick('scope','Replay visibility',['Both','Split','Current','Reference'].map(k=>option(k,k,view.scope)).join('')):''}</div></section>`;
}
function coachPanel(a){
 const e=eventNow(a),manual=num(view.inspect);
 const cueText=cue(e.a?e:null);
 const contact=manual?a.t.impacts?.find(h=>h.t===e.t):null;
 const near=(hits,lo,hi)=>hits?.filter(h=>h.t>=lo-1.6&&h.t<=hi+.6).sort((x,y)=>y.loss-x.loss)[0];
 const currentHit=contact||(!manual&&e.skip==='Contact near this section'&&near(a.t.impacts,e.start,e.end));
 const otherHit=!manual&&e.skip==='Contact near this section'&&e.other&&near(a.u.impacts,e.other.t-1.05,e.other.end+1.6);
 const hit=currentHit||otherHit;
 const advice=relevant(e),full=a.mode==='same';
 const status=button('coachInfo',modeNames[a.mode]+icon('down',12),'','setupStatus '+(full?'gain':a.mode==='different'||a.mode==='changed'?'amber':'muted'));
 const back=a.choice&&a.choice!==a.b?button('coachAuto','Auto · '+time(a.choice.duration),'','quiet cyan'):'';
 const title=hit?(currentHit?'Contact':'Reference contact'):manual?'Track position':cueText?.[0]||'';
 const detail=manual?'Choose a numbered point to resume.':cueText?.[1]||'';
 const inputs=!cueText&&!manual&&!hit;
 const held='Brake';
 const readout=inputs?`<div class="measures"><span>${held} · Current <b class="cyan">${seconds(e.a.duration)}</b></span><span>Reference <b class="reference">${seconds(e.other.duration)}</b></span></div>`:'';
 const which='Brake point';
 const choices=a.events.map(z=>button('event',String(z.i+1),z.i,(z===e?'selected ':'')+(z.skip?'skipped':full&&relevant(z)?tone(z.delta):'muted'),which+' '+(z.i+1)+' · '+(z.skip||signed(z.delta,' s')))).join('');
 return `<section class="advice"><div class="panelHead"><div class="over ${hit?'loss':'cyan'}">${icon(hit?'pulse':'coach',17)} ${hit?'Contact analysis':'Race coach'}</div>${status}
 ${a.best&&a.best!==e?button('event','Coach pick '+icon('target',14),a.best.i,'quiet cyan'):back}</div>
 <div class="step"><div class="flex">${a.events.length?ib('prev','left','Previous point'):''}
 <b>${manual?'Inspect · '+time(e.t):e.a?which+' '+(e.i+1)+' / '+a.events.length:'Lap overview'}</b>
 ${a.events.length?ib('next','right','Next point'):''}</div>
 ${advice&&full?`<b class="${tone(e.delta)}">${signed(e.delta,' s')}</b>`:''}</div>
 ${hit?`<div class="contactData"><h2 class="loss">−${speed(hit.loss)}</h2><p>${title} · ${DDUnits.number(hit.preSpeed)} → ${speed(hit.postSpeed)}${hit.impactWith?' · '+esc(hit.impactWith):''}</p></div>`:inputs?readout:`<h2>${title}</h2><p>${detail}</p>`}
 ${inputs&&!full?`<small class="limited">${a.mode==='manual'?'Choose a valid run with the same BoP for coaching.':'Coach needs matching BoP to assess braking and exits.'}</small>`:''}
 <div class="points">${choices}</div>
 <div class="under"><small>${e.sector?'S'+e.sector+' · ':''}${time(e.t)} ${e.skip?'· Solo':'· Matched section'}</small>${button('why',advice?'Why?':'Details','','flat')}</div></section>`;
}
function analysisScreen(){
 const r=byId(view.id),a=loadAnalysis(r,view.ref);
 const map=track(a),trace=chart(traceOverride||a);
 if(a.highway)return `<article class="detail highway">${runTitle(a)}<div class="plots">${map}${trace}</div></article>`;
 const video=replay(a),tips=coachPanel(a);
 return `<article class="detail">${runTitle(a)}${sectors(a)}
 <div class="plots">${map}${trace}</div><div class="card review">${video}${tips}</div>
 <div class="deep">${button('stats',icon('chart')+'Driving profile') }${button('mini',icon('stack')+'Minisectors')}${button('events',icon('pulse')+'All inputs & contacts')}</div></article>`;
}
function animate(last){
 cancelAnimationFrame(frame);
 if(!view.id||cache?.highway||!view.playing||document.hidden||$('dialog').open||$('gridTour')||$('ddBestTimes'))return;
 frame=requestAnimationFrame(now=>{
  view.progress+=Math.min(.075,(now-(last||now))/1000)*view.rate/Math.max(.1,sceneTime);
  if(view.progress>=1){
   if(view.loop)view.progress%=1;
   else{view.progress=1;view.playing=false;document.querySelector('[data-act=play]').innerHTML=icon('play')}
  }
  paint(view.progress);animate(now);
 });
}
// All geometry remains in world coordinates. Reflow the annotations at
// their actual screen positions so close calls separate as we zoom in.
function applyMap(){
 const map=$('map'),layer=$('mapPan');if(!layer)return;
 const [x,y]=view.pan,k=view.zoom,mat=map.getScreenCTM();if(!mat)return;
 layer.setAttribute('transform',`translate(${x+255} ${y+103}) scale(${k}) translate(-255 -103)`);
 const pixel=1/(k*mat.a),size=Math.max(.80,1-.08*Math.log2(k));
 const used=[];
 $('mapProbe')?.querySelector('.fixed').setAttribute('transform','scale('+pixel+')');
 for(const node of layer.querySelectorAll('.endPin,.pin')){
  const p=node.transform.baseVal.getItem(0).matrix;
  const px=(p.e-255)*k+x+255,py=(p.f-103)*k+y+103;
  const fixed=node.querySelector('.fixed');
  fixed.setAttribute('transform','scale('+pixel*size+')');
  const cx=px*mat.a/size,cy=py*mat.a/size;
  if(node.classList.contains('endPin')){used.push([cx,cy],[cx,cy+(node.querySelector('text').getAttribute('y')<0?-10:14)]);continue}
  let dx=0,dy=0;
  for(let n=0;n<65;n++){
   const radius=n?23+Math.floor((n-1)/12)*12:0;
   dx=Math.round(Math.cos(n*2.4)*radius);dy=Math.round(Math.sin(n*2.4)*radius);
   if(used.every(([a,b])=>Math.hypot(cx+dx-a,cy+dy-b)>21))break;
  }
  used.push([cx+dx,cy+dy]);
  node.querySelector('.leader').setAttribute('d',dx||dy?'M0 0L'+dx+' '+dy:'');
  node.querySelector('.face').setAttribute('transform',`translate(${dx} ${dy})`);
 }
}
function zoom(f,point){
 const old=view.zoom;
 view.zoom=f?clamp(old*f,1,6):1;
 const ratio=view.zoom/old;
 view.pan=view.pan.map((x,i)=>{
  const half=i?103:255,limit=i&&cache.highway?165:half,origin=(point?(i?point.y:point.x):half)-half,max=limit*(view.zoom-1);
  return clamp(origin+(x-origin)*ratio,-max,max);
 });
 hideTip();applyMap();
}
window.addEventListener('resize',()=>{if(view.id)applyMap()});
function roadProbe(t){
 const a=cache,data=(traceOverride||a).trace,point=num(t)?at(data,t):null;
 $('mapProbe').setAttribute('visibility',point?'visible':'hidden');
 $('needle').setAttribute('visibility',point?'visible':'hidden');
 $('location').textContent=point?time(t)+' · '+speed(point[2]):'';
 if(!point)return;
 $('mapProbe').setAttribute('transform','translate('+a.mapXY(at(a.r.points,t)).join(' ')+')');
 $('needle').setAttribute('transform','translate('+(44+point[1]/Math.max(1,data.at(-1)[1])*627)+' 0)');
}
function attachAnalysis(){
 if(cache.highway)roadProbe(view.inspect);
 else{paint(view.progress);animate()}
 applyMap();
 const trace=$('trace'),map=$('map'),tip=$('tip');
 function sample(ev){
  const rect=trace.getBoundingClientRect(),data=(traceOverride||cache).trace;
  const target=clamp(((ev.clientX-rect.left)*686/rect.width-44)/627,0,1)*data.at(-1)[1];
  return data.find(p=>p[1]>=target)||data.at(-1);
 }
 trace.onpointermove=ev=>{
  const p=sample(ev);tip.hidden=false;
  if(cache.highway)roadProbe(p[0]);
  tip.style.left=clamp(ev.clientX-trace.getBoundingClientRect().left-75,0,Math.max(0,trace.clientWidth-194))+'px';
  const fmt=(v,k)=>view.chart==='Throttle'?(num(k)?Math.round(100*k)+'%':'—'):speed(v);
  tip.textContent=time(p[0])+'  ·  '+(view.chart==='Delta'?signed(num(p[3])?p[0]-p[3]:null,' s'):fmt(p[2],p[5])+((traceOverride||cache).b?' / '+fmt(p[4],p[6]):''));
 };
 trace.onpointerleave=()=>{tip.hidden=true;if(cache.highway)roadProbe(view.inspect)};
 trace.onclick=ev=>inspect(sample(ev)[0]);
 map.onwheel=ev=>{ev.preventDefault();zoom(ev.deltaY>0?1/1.2:1.2,new DOMPoint(ev.clientX,ev.clientY).matrixTransform(map.getScreenCTM().inverse()))};
 map.onpointerdown=ev=>{
  if(view.zoom<=1||ev.target.closest('[data-act]'))return;
  map.setPointerCapture(ev.pointerId);
  let [x,y]=view.pan;
  map.onpointermove=p=>{
   const f=1/map.getScreenCTM().a;
   const dy=(cache.highway?165:103)*(view.zoom-1);
   view.pan=[clamp(x+(p.clientX-ev.clientX)*f,-255*(view.zoom-1),255*(view.zoom-1)),clamp(y+(p.clientY-ev.clientY)*f,-dy,dy)];applyMap();
  };
  map.onlostpointercapture=()=>map.onpointermove=null;
 };
 if(cache.highway)return;
 $('scrub').oninput=ev=>{view.playing=false;cancelAnimationFrame(frame);view.progress=ev.target.value/1000;paint(view.progress);document.querySelector('[data-act=play]').innerHTML=icon('play')};
}

;
let toastTimer;
function toast(s){
 $('toast').hidden=false;$('toast').textContent=s;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200);
}
function closeDialog(){selectedResult=null;if($('dialog').open)$('dialog').close()}
function dialog(title,html,style=''){
 const el=$('dialog');el.className=style;
 el.innerHTML=`<div class="modalTitle"><h2>${title}</h2>${ib('close','close','Close')}</div>${html}`;
 if(!el.open)el.showModal();
 el.scrollTop=0;cancelAnimationFrame(frame);
}
function nav(act,k,title,v='',sub='',cls=''){
 return button(act,icon(k,19)+`<span>${title}${sub?`<small>${sub}</small>`:''}</span>`+icon('right',15),v,'nav '+cls);
}
function menu(){
 dialog('Menu',`<div class="over">My database</div>
 ${nav('home','clock','Run database') }${nav('share','cloud','Share best times','',esc($('shareScope').textContent||shareSummary))}
 ${nav('refMenu','pin','Next race reference') }${nav('import','folder','Import & backup')}
 <div class="over">Preferences</div>${nav('unit','pulse','Speed · '+DDUnits.label)}
 ${nav('power','gear','Power · '+(prefs.power==='kw'?'kW':'BHP'))}
 ${nav('guide','guide','Database guide') }
 <div class="hint">Bayview Racers · Local database</div>`,'drawer');
 $('dialog').querySelector('[data-act=share]').disabled=$('shareBestTimes').disabled;
}
function share(){if(leavingProfile||$('shareBestTimes').disabled)return;closeDialog();return DDGarageShare.open()}
function referenceMenu(){
 const pool=nextPool(),can=optimal(pool);
 dialog('Next race reference',`<p>${courses[view.course]} · ${esc(carName(view.car))}</p>
 ${nav('setRef','cup','Weekly best · Auto','best',pool.length?weekLabel(pool[0])+' · '+time(pool[0].duration):'No eligible run yet')}
 ${can?nav('setRef','target','Optimal lap','optimal',time(can.duration)+' · Combined best sectors'):''}
 ${group().filter(r=>r.valid).map(r=>nav('setRef','pin',time(r.duration),r.id,(r.kind==='mine'?'Recorded':r.kind==='benchmark'?'Benchmark':'Imported')+' · '+weekLabel(r))).join('')}
 <p class="hint">Auto keeps the last available week until your first valid run this week. A manual selection takes priority.</p>`);
}
function rows(head,items){
 return `<div class="scroll"><table><thead><tr>${head.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${items.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
}
function stats(){
 const a=cache;
 const sec=n=>num(n)?n.toFixed(2)+' s':'—';
 function values(r,s){
  if(!r)return [];
  const u=DDInputStats.measure(r);
  return [time(r.duration),r.src?'Combined':weekLabel(r),r.src?'—':esc(bopText(r,true)),...Array.from({length:a.highway?3:5},(_,i)=>sec(r.parts[i])),sec(s.launch),speed(s.average),speed(s.top),sec(u?.throttle.seconds),sec(u?.brake.seconds),...(a.highway?[sec(s.nitrous),num(s.nitrous)?s.bursts.length:'—',sec(s.longest)]:[]),num(r.powerW)?(r.powerW/(prefs.power==='kw'?1000:745.7)).toFixed(1)+(prefs.power==='kw'?' kW':' BHP'):'—',esc(r.captureVersion||'—'),r.telemetryColumns?.length||0,stamp(r)];
 }
 const left=values(a.r,a.stats),right=values(a.b,a.other);
 const names=['Lap','Period','BoP',...Array.from({length:a.highway?3:5},(_,i)=>'Sector '+(i+1)),'Launch · '+DDUnits.range(1,200),'Average speed','Top speed','Throttle','Braking',...(a.highway?['Nitrous','Activations','Longest burst']:[]),'Power','Capture','Channels','Date'];
 dialog('Driving profile',rows(['Metric','Current','Reference'],names.map((n,i)=>[n,left[i],right[i]??'—'])),'wide driving-profile');
}
const seconds=v=>num(v)?v.toFixed(3)+' s':'—';
function mini(){
 const a=cache;
 const list=a.rows.filter(q=>!view.sector||q.sector===view.sector);
 dialog('Minisectors',
 `<p>${view.sector?'Sector '+view.sector:'All sectors'} · Open a time to inspect the trace.</p>`+rows(['Section','Current','Reference','Delta','Entry','Exit'],list.map(q=>[q.id,num(q.time)?button('inspect',seconds(q.time),q.start):'—',seconds(q.ref?.time),`<span class="${tone(q.delta)}">${signed(q.delta)}</span>`,speed(q.entry),speed(q.exit)])),'wide');
}
function allEvents(){
 const a=cache;
 dialog('Inputs & contacts',`<h4>Brake points</h4>`+rows(['Point','Start','Held','Reference','Offset','Status'],a.events.map(z=>[button('event','#'+(z.i+1),z.i),time(z.t),seconds(z.a.duration),seconds(z.other?.duration),num(z.offset)?Math.round(z.offset)+' m':'—',z.skip||'Matched']))+
 `<h4>Contacts</h4>`+rows(['Lap','Time','Before','After','Speed loss'],[[a.t,'Current'],[a.u,'Reference']].flatMap(([s,name])=>s.impacts?.map(h=>[name,s===a.t?button('inspect',time(h.t),h.t):time(h.t),speed(h.preSpeed),speed(h.postSpeed),`<span class="loss">−${speed(h.loss)}</span>`])||[]))+
 (!a.highway?`<h4>Reference only · Unmatched</h4>`+rows(['Start','Held','Speed'],a.pairs.filter(p=>!p.own&&p.ref).map(p=>[time(p.ref.t),seconds(p.ref.duration),speed(p.ref.startSpeed)])):'')+'<p>Missing samples are never inferred. Negative offset means an earlier input.</p>','wide');
}
function coachInfo(){
 const {r,b,choice,mode}=cache;

 const summary=s=>esc(bopSummary(s,setupFor(s)));
 const detail=s=>`<div class="setupLine"><span class="${s===r?'cyan':'reference'}">${s===r?'Current':'Reference'}</span><b>${time(s.duration)}</b>
 <span>${s.src?'Optimal':weekLabel(s)}</span><small>${s.src?'Combined sectors':summary(s)}${fixedSetup(s).state==='changed'?' · Changed during run':''}</small></div>`;
 dialog('Race coach',`<h4 class="${mode==='same'?'gain':'amber'}">${modeNames[mode]}</h4>
 <p>${modeNote(cache)}</p>${detail(r)}${b?detail(b):''}
 ${choice&&choice!==b?nav('coachAuto','coach','Use automatic reference · '+time(choice.duration),'','Fastest matching BoP · '+weekLabel(choice)):''}
 <p>Auto looks across all weeks for your fastest matching run. Select an import with the same BoP to get full coaching. This does not change your HUD reference.</p>
`);
}
function why(){
 const e=eventNow(cache);
 dialog('Section data',`<p>${e.skip?e.skip+'. Solo playback only.':'Both cars cross the same entry and exit. Replay starts together at entry. The colored lines follow measured positions.'}</p>
 ${e.skip?'':rows(['Section','Current','Reference'],[['Elapsed',seconds(e.end-e.start),seconds(e.re-e.rs)],['Input duration',seconds(e.a.duration),seconds(e.other.duration)],['Entry',speed(at(cache.r.points,e.start)[4]*3.6),speed(at(cache.b.points,e.rs)[4]*3.6)],['Exit',speed(at(cache.r.points,e.end)[4]*3.6),speed(at(cache.b.points,e.re)[4]*3.6)]])}
 ${num(e.after)?`<p>Delta 1.6 s beyond the exit <strong class="${tone(e.after)}">${signed(e.after,' s')}</strong></p>`:''}
 <p class="hint">${modeNames[cache.mode]} · ${modeNote(cache)}</p>
 <p>Full coaching requires matching BoP and starts at ${COACH_MIN.toFixed(2)} s gained or lost between the same two gates. Coach checks the route, approach speed, input, direction, contacts and sample coverage. Braking also requires a corner. Grey points stay available for manual review.</p>
 <p class="hint">A measured difference is a clue. Lines, speed and other inputs can affect it. Road width is illustrative. ${cache.events.filter(z=>z.skip).length} of ${cache.events.length} points excluded.</p>`);
}
async function openRun(r,ref){
 if(!r)return;
 const token=++selection;
 const chosen=ref??(r.course==='highway'?defaultRef(r):'');
 try{await loadPair(r,chosen)}catch(e){problem(e);return}
 if(token!==selection||leavingProfile)return;
 if(guest?.bopStable!==undefined&&(!$('dialog').open||!selectedResult)){disconnect();return}
 traceOverride=null;view.traceRef='sync';
 view.course=r.course;view.car=r.carModel;
 view.id=r.id;
 // Changing a HUD preference never selects the coach comparison.
 // An empty selection means Auto. Keeping it distinct from a run ID
 // lets the user explicitly select even the displayed fallback run.
 view.ref=ref??(r.course==='highway'?defaultRef(r):'');
 const a=loadAnalysis(r,view.ref);
 Object.assign(view,{index:a.first?.i??0,inspect:null,sector:0,zoom:1,pan:[0,0],scope:'Both',layer:'Overview',progress:0,playing:!a.highway&&!matchMedia('(prefers-reduced-motion: reduce)').matches});
 closeDialog();render();window.scrollTo(0,0);
}
function chooseEvent(i){
 const n=cache.events.length;if(!n)return;
 view.index=(i+n)%n;view.inspect=null;view.progress=0;view.scope='Both';
 view.playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(view.sector&&cache.events[view.index].sector!==view.sector)view.sector=0;
 view.zoom=1;view.pan=[0,0];closeDialog();render();
}
function inspect(t){if(view.sector&&!(offsets(cache.r)[view.sector-1]<=t&&t<=offsets(cache.r)[view.sector])){view.sector=0;zoom(0)}view.inspect=t;view.progress=0;view.playing=!cache.highway;closeDialog();render()}
function home(){if(view.filter==='board')clearBoard();disconnect();selection++;release();paint=null;if(refreshPending)refresh();view.id=null;view.playing=false;closeDialog();render();window.scrollTo(0,0)}
function changeCourse(c){
 view.course=c;if(view.filter!=='board')view.filter='mine';
 if(view.filter!=='board'&&!runs.some(r=>same(r)))view.car=runs.find(r=>r.course===c)?.carModel||'COROLLA';
 save();home();
}
function confirmBox(title,body,act,v,action,red=false){
 dialog(title,`<p>${body}</p><div class="confirm">${button('close','Cancel')}${button(act,action,v,red?'danger':'primary')}</div>`);
}
let importing=false;
async function act(k,v){
 if(importing)return;
 if(example&&!['run','period','bop','rankTip','sector','chart','zoom','event','inspect','prev','next','play','rate','loop','contact','close','mini','stats','events','coachInfo','coachAuto','why'].includes(k))return;
 if(boardAction(k,v))return;
 const r=byId(v);
 switch(k){
 case 'close':return closeDialog();
 case 'home':if(!view.id&&view.filter==='board')view.filter='mine';return home();
 case 'menu':return menu();
 case 'period':view.period=v;break;
 case 'coachInfo':return coachInfo();
 case 'coachAuto':disconnect();return openRun(cache.r);
 case 'bop':case 'rankTip':return;
 case 'contact':return inspect(+v);
 case 'routes':return dialog('Deadfall Junction',variants().map(c=>nav('course','route',courses[c],c)).join(''));
 case 'races':return dialog('Choose race',nav('routes','mount','Deadfall Junction','','Downhill & Uphill')+nav('course','road','Highway Race','highway'));
 case 'course':return changeCourse(v);
 case 'run':return openRun(r);
 case 'filter':view.filter=v;break;
 case 'options':return dialog(time(r.duration),`<p>${courses[r.course]} · ${stamp(r)} &nbsp; ${badge(r)}</p>
 ${nav('run','pulse','Run analysis',r.id)}${r.valid?nav('setRef','pin','Set as reference',r.id):''}${nav('export','download','Export time',r.id)}
 ${r.kind==='benchmark'?'':nav('delete','trash','Delete time',r.id,'','red')}`);
 case 'delete':return confirmBox('Delete '+time(r.duration)+'?', 'This permanently deletes the local run. Existing backups and website results stay unchanged.','remove',v,'Delete time',true);
 case 'remove':
  await call('dd-delete',{id:r.id});disconnect();closeDialog();view.id=null;await boot(false);toast('Local time deleted.');return;
 case 'export':await exportRun(r);closeDialog();return;
  case 'refMenu':return referenceMenu();
 case 'optimal':return confirmBox('Use optimal lap?','Next race uses the best eligible sectors from the most recent valid week. Analysis can compare the selected period separately.','setRef','optimal','Use optimal');
 case 'setRef':
  await selectHUD(v);await save();closeDialog();
  render();
  return toast('Reference selected · '+(v==='optimal'?'Optimal':v==='best'?'Best':time(r.duration)));
 case 'share':return share();
 case 'retryUploads':return refreshUploads();
 case 'import':return dialog('Import & backup',`<p>Open an exported time to compare it without changing personal records.</p>
 ${nav('file','folder','Import time','','.json or .json.gz')}<div id="importStatus" role="status"></div>
 ${nav('backup','download','Backup','','Settings, backup and restore')}`);
 case 'backup':location.href='dashboard.html?tools=1';return;
 case 'file':return $('file').click();
 case 'guide':closeDialog();cancelAnimationFrame(frame);return GridGuide.open(prefs.unit);
 case 'unit':{
  prefs.unit=prefs.unit==='kmh'?'mph':'kmh';
  const s=await chrome.storage.local.get(['ddSpeedHudV2','ddSpeedHudV1']);
  await chrome.storage.local.set({ddSpeedHudV2:{...(s.ddSpeedHudV2||s.ddSpeedHudV1||{}),units:prefs.unit}});
  DDUnits.select(prefs.unit);if($('dialog').open)menu();break;
 }
  case 'power':prefs.power=prefs.power==='kw'?'bhp':'kw';await chrome.storage.local.set({ddPowerUnit:prefs.power});return menu();
 case 'sector':view.sector=view.sector===+v?0:+v;view.zoom=1;view.pan=[0,0];
  if(view.sector){let first=cache.events.filter(e=>e.sector===view.sector&&!e.skip).sort(reviewOrder)[0]||cache.events.find(e=>e.sector===view.sector);if(first)return chooseEvent(first.i);return inspect(offsets(cache.r)[view.sector-1]+.1)}
  break;
 case 'chart':view.chart=v;break;
 case 'zoom':if(!+v){view.sector=0;view.zoom=1;view.pan=[0,0];break}return zoom(+v);
 case 'event':return chooseEvent(+v);
 case 'inspect':return inspect(+v);
 case 'prev':case 'next':return chooseEvent(view.index+(k==='prev'?-1:1));
 case 'play':view.playing=!view.playing;if(view.progress>=1)view.progress=0;break;
 case 'rate':view.rate=view.rate===1?.5:view.rate===.5?.25:1;break;
 case 'loop':view.loop=!view.loop;break;
 case 'stats':return stats();
 case 'mini':return mini();
 case 'events':return allEvents();
 case 'why':return why();
 default:return;
 }
 render();
}
document.addEventListener('click',ev=>{
 const btn=ev.target.closest('[data-act]'),row=ev.target.closest('[data-run]');
 if(['bop','rankTip'].includes(btn?.dataset.act))showTip(btn);
 else if(btn)act(btn.dataset.act,btn.dataset.v).catch(problem);
 else if(row)act('run',row.dataset.run).catch(problem);
 else if(ev.target===$('dialog')){
  const q=ev.target.getBoundingClientRect();
  if(ev.clientX<q.left||ev.clientX>q.right||ev.clientY<q.top||ev.clientY>q.bottom)closeDialog();
 }
});
document.addEventListener('change',async ev=>{
 const {id,value}=ev.target;
 if(example&&!['refs','layer','scope','traceRef'].includes(id))return;
 if(id==='weeks'){view.period= +value===currentWeek()?'current':value;return render()}
 if(id==='refs'){if(guest&&guest.id!==value)disconnect();return openRun(byId(view.id),value)}
 if(id==='traceRef'){
  const token=++selection;try{if(value!=='sync')await loadPair(cache.r,value)}catch(e){return problem(e)}if(token!==selection)return;
  view.traceRef=value;
  const alt=value==='optimal'?synthetic(optimal()):refs(cache.r).find(x=>x.id===value);
  traceOverride=value==='sync'?null:evaluateLap(cache.r,alt);
 }else if(id==='cars'){view.car=value;save()}
 else if(['layer','scope','sort'].includes(id))view[id]=value;
 else return;
 render();
});
document.addEventListener('keydown',ev=>{
 if(document.querySelector('dialog[open]'))return;
 if(ev.target.matches('g[data-act]')&&ev.key==='Enter')return act(ev.target.dataset.act,ev.target.dataset.v);
 if(!view.id||ev.target.matches('input,select'))return;
 if(ev.key==='Escape')return home();
 if(!cache||cache.highway)return;
 if(ev.key==='ArrowRight'||ev.key==='ArrowLeft'){ev.preventDefault();act(ev.key==='ArrowRight'?'next':'prev')}
 if(ev.code==='Space'&&!ev.target.closest('button')){ev.preventDefault();act('play')}
});
$('dialog').onclose=()=>{if(view.id)animate()};
document.onvisibilitychange=()=>{if(view.id)animate()};
async function receive(f){
 if(!f||importing||example)return;
 if(!$('importStatus'))act('import');
 importing=true;
 $('importStatus').textContent='Checking file…';
 try{await importFile(f)}catch(err){if($('importStatus'))$('importStatus').textContent=err.message;else toast(err.message)}
 finally{importing=false}
}
$('dialog').oncancel=e=>{if(importing)e.preventDefault()};
$('file').onchange=ev=>{receive(ev.target.files[0]);ev.target.value=''};
document.ondragover=ev=>ev.preventDefault();
document.ondrop=ev=>{ev.preventDefault();receive(ev.dataTransfer.files[0])};
document.addEventListener('close',e=>{if(e.target.id==='gridTour'||e.target.id==='ddBestTimes')animate()},true);
(example?bootGuide():boot()).catch(err=>{
 $('root').textContent='Could not open '+(example?'the guide. ':'database. ')+err.message;
 if(example){
  const exit=document.createElement('button');exit.textContent='Exit guide';exit.onclick=GridGuide.finish;
  $('root').append(exit);
 }
 console.error(err);
});

})();
