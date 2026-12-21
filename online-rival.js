// DD-168. Records are a one-race overlay. Never put a rival in the run store.
globalThis.DDRival=(()=>{
'use strict';
const fields=['receivedMs','x','y','z','speed','throttle','brake','resets','impacts','impactDv','impactSpeed','impactWith','nitrousOn'];
function decode(data,state,row,scope){
 const {car,direction,course,carKey,board}=state;
 const {version,points,telemetry}=data?.reference||{};
 const series=(a,n)=>Array.isArray(a)&&a.length>=2&&a.length<=16000&&a.every((p,i)=>
   Array.isArray(p)&&p.length===n&&p.slice(0,5).every(Number.isFinite)&&p[0]>=0&&(!i||p[0]>=a[i-1][0]));
 if(version!==1||!series(points,7)||!series(telemetry,13)||data.id!==row.id||data.timeMs!==row.timeMs||
    data.weekId!==board.weekId||data.scope!==scope||data.carKey!==carKey||data.course!==course||
    Math.round(points.at(-1)[0])!==row.timeMs||points.some((p,i)=>p[6]!==0||(i&&p[0]<=points[i-1][0])))throw Error('Record changed');
 const r={id:'online-'+crypto.randomUUID(),source:'remote',defaultReference:true,carModel:car,direction,
   duration:points.at(-1)[0]/1000,points:points.map(([t,...rest])=>[t/1000,...rest]),resetCount:0,
   telemetry,telemetryColumns:fields,driver:String(data.driver).slice(0,64),scope,
   title:(scope==='weekly'?'Weekly Best':'World Record')+' · '+String(data.driver).slice(0,40)};
 if(direction==='highway'){
  if(!DDHighway.complete(r))throw Error('Incomplete lap');
  r.highwayParts=DDHighway.sectorTimes(r.points,r.duration)?.map(x=>x/1000);
 }else{
  if(direction==='downhill'){
   r.routeClass=DDRoute.classify(r,true);
   if(r.routeClass!==(course==='downhill-no-jump'?'road':'jump'))throw Error('Different route');
  }
  const split=DeadfallTiming.sectors(r,state.gates);
  if(!split.valid)throw Error('Incomplete lap');
  r.splits=split.splits;
 }
 return r;
}
function install(life){
 let link=null,session=null,host,held,port,revision=0;
 function clear(){
  held=null;
  if(port){port.disconnect();port=null}
 }
 function hold(id,run){
  clear();if(run&&link)held={id,run};
 }
 // An extension page may take this reference once. Disconnect when the race changes.
 function connect(p){
  if(!held||p.name!=='bvr-analysis-'+held.id||p.sender?.id!==chrome.runtime.id||
   !p.sender.url?.startsWith(life.getURL('database.html')+'?'))return;
  port=p;const {run}=held;held=null;
  p.onDisconnect.addListener(()=>{if(port===p)port=null});
  p.postMessage(run);
 }
 if(globalThis.chrome?.runtime?.onConnect){
  chrome.runtime.onConnect.addListener(connect);
  life.cleanup(()=>chrome.runtime.onConnect.removeListener(connect));
 }
 function hide(track){
  if(!session||(track==='highway')!==(session.direction==='highway'))return;
  DDPopup.attachRecords(session.direction,null);
  session=null;host=title=summary=content=null;
 }
 function configure(b){
  const next=b?.enabled&&b.profile?.dev&&b.profile?.readRecords?b.profile.link:null;
  if(next===link)return;
  link=next;clear();
  if(session){const s=session;hide(s.direction);if(s.selected)s.change(null)}
 }
 life.get('bvrSeason1Board').then(b=>{if(!revision)configure(b.bvrSeason1Board)}).catch(life.report);
 life.storageOn((c,a)=>{if(a==='local'&&c.bvrSeason1Board){revision++;configure(c.bvrSeason1Board.newValue)}});
 life.cleanup(()=>{clear();if(session)hide(session.direction)});
 function element(tag,label,cls){
  const el=document.createElement(tag);el.textContent=label;if(cls)el.className=cls;return el;
 }
 let expanded=true,summary,title,content;
 function mount(s){
  host=document.createElement('div');host.id='bvr-records';
  const shadow=host.attachShadow({mode:'closed'});
  const css=element('style',`
   :host{box-sizing:border-box;position:absolute;inset-inline:0;top:100%;pointer-events:auto;
    font:600 clamp(12px,.8vw,16px)/1.35 system-ui;color:#e5e9ef;display:flex;flex-direction:column;
    background:#171c24f5;border:1px solid #ffffff36;border-top:0;border-radius:0 0 12px 12px;
    box-shadow:0 10px 15px -6px #0008;overflow:hidden}
   :host([data-up]){top:auto;bottom:100%;flex-direction:column-reverse;border-radius:12px 12px 0 0;
    border-bottom:0;border-top:2px solid #70df98;box-shadow:0 -8px 15px -6px #0006}
   *{box-sizing:border-box}
   button{display:flex;align-items:center;justify-content:space-between;gap:8px;
    color:inherit;font:inherit;width:100%;border:1px solid #ffffff36;border-radius:7px;
    padding:7px 10px;background:#303844;cursor:pointer}
   button:enabled:hover{border-color:#9eb4cc;background:#39485a}
   button:focus-visible{outline:2px solid #8ebeff;outline-offset:-2px}
   button:disabled{background:transparent;cursor:default;border-color:transparent}
   button[aria-pressed=true]:enabled{background:#30523e;border-color:#70df98}
   button.toggle{flex:none;padding:10px 14px;border:0;background:transparent}
   .toggle::after{content:'';flex:none;width:6px;height:6px;border:solid #a9bfd5;border-width:0 1.5px 1.5px 0;transform:rotate(45deg) translate(-1px,-1px)}
   .toggle[aria-expanded=true]::after,:host([data-up]) .toggle[aria-expanded=false]::after{transform:rotate(225deg) translate(-1px,-1px)}
   :host([data-up]) .toggle[aria-expanded=true]::after{transform:rotate(45deg) translate(-1px,-1px)}
   .toggle b{font:700 10px system-ui;letter-spacing:2px;color:#91a9bf}
   .toggle span{color:#c5cfdb;font-size:.95em}
   section{padding:0 13px 10px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
   :host([data-up]) section{padding-block:11px 0}
   strong{display:block;color:#dac2ff;font-size:1em;margin-bottom:4px}
   strong.world{margin-top:9px;color:#ffd782}
   span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   time{flex:none;font:750 1.16em ui-monospace,monospace;font-variant-numeric:tabular-nums}
   button+button{margin-top:4px}
   p{color:#a9bfd5;font-weight:500;font-size:.93em;margin:0}
   [role=status]{margin-top:8px}
   [role=status]:first-child{margin:0}
   .selected{color:#86e6aa;font-weight:700}
  `);
  summary=element('button','','toggle');summary.setAttribute('aria-controls','rows');
  summary.setAttribute('aria-expanded',String(expanded));
  title=element('span','');summary.append(element('b','LADDER'),title);
  content=element('section','');content.id='rows';content.hidden=!expanded;
  summary.onclick=()=>{
   expanded=!expanded;content.hidden=!expanded;
   summary.setAttribute('aria-expanded',String(expanded));
  };
  shadow.append(css,summary,content);
  for(const k of ['pointerdown','mousedown','click','keydown'])shadow.addEventListener(k,e=>e.stopPropagation());
  return DDPopup.attachRecords(s.direction,host);
 }
 function draw(s){
  if(session!==s)return;
  const variant=s.direction==='downhill'?(s.jump?'With jump':'No jump'):s.direction==='uphill'?'Uphill':'Highway';
  const type=s.selected?.scope==='weekly'?'WB':'WR';
  title.textContent=DD1250Core.carName(s.car)+' · '+variant+(s.selected?' · '+type:'');
  content.replaceChildren();
  if(s.board){
   for(const scope of ['weekly','allTime']){
    const week=s.board.weekId;
    content.append(element('strong',scope==='weekly'?(week===0?'Weekly Best · Week 0 (Beta)':'Weekly Best (Week '+week+')'):'World Record',scope==='allTime'?'world':''));
    const rows=s.board[scope];
    if(!rows.length)content.append(element('p','No time yet'));
    for(const row of rows){
     const b=element('button',''),t=row.timeMs;
     const selected=s.selected?.scope===scope&&s.winner===row.id;
     b.append(element('span',row.driver),element('time',Math.floor(t/60000)+':'+String(Math.floor(t/1000)%60).padStart(2,'0')+'.'+String(t%1000).padStart(3,'0')));
     b.setAttribute('aria-pressed',String(selected));
     b.disabled=!row.hasReference;
     b.title=row.driver+' · '+(b.disabled?'Reference not shared':selected?'Clear selection':'Use only for this race');
     b.onclick=()=>selected?local():choose(s,scope,row);content.append(b);
    }
   }
  }
  const msg=element('p',s.message||(s.selected?'✓ '+type+' reference selected for this race':s.board?.weekly.concat(s.board.allTime).some(v=>v.hasReference)?'Select a time for this race only':'No shared reference available'));
  if(!s.message&&s.selected)msg.className='selected';
  msg.setAttribute('role','status');content.append(msg);
 }
 function local(){
  const s=session;if(!s)return;
  s.request++;s.loading=false;s.message='';const prev=s.selected;s.selected=null;
  if(prev)s.change(null);draw(s);
 }
 async function choose(s,scope,row){
  if(session!==s)return;
  const ticket=++s.request;s.loading=true;s.message='Loading reference…';draw(s);
  try{
   const data=await life.send({type:'dd-record-read',course:s.course,carKey:s.carKey,id:row.id,weekId:s.board.weekId,scope});
   if(session!==s||ticket!==s.request)return;
   const candidate=decode(data,s,row,scope);
   s.selected=candidate;s.winner=row.id;s.message='';s.change(candidate);
  }catch{if(session!==s||ticket!==s.request)return;s.message='Unavailable · Reference unchanged'}
  s.loading=false;draw(s);
 }
 async function load(s,course){
  s.course=course;s.message='Loading records…';s.board=null;draw(s);
  const ticket=++s.request;
  try{
   const data=await life.send({type:'dd-record-list',course,carKey:s.carKey});
   if(session!==s||ticket!==s.request)return;
   if(data?.course!==course||data.carKey!==s.carKey||!Number.isSafeInteger(data.weekId)||
      !Array.isArray(data.weekly)||!Array.isArray(data.allTime))throw Error();
   s.board=data;s.message='';
  }catch{if(session!==s||ticket!==s.request)return;s.message='Records unavailable · Local reference active'}
  draw(s);
 }
 function ready(car,direction,jump,change,gates){
  if(!link||!car)return;
  if(session?.car===car&&session.direction===direction&&session.jump===jump)return;
  const carKey=DD1250Core.modelKey(car);
  if(session)hide(session.direction);
  clear();if(!carKey)return;
  session={car,direction,jump,change,gates,carKey,request:0};
  if(!mount(session)){session=null;return}
  load(session,direction==='downhill'?(jump?'downhill-with-jump':'downhill-no-jump'):direction);
 }
 return {ready,hide,local,clear,hold,selected:(car,dir)=>session?.car===car&&session.direction===dir?session.selected:null,
  available:id=>held?.id===id};
}
return {install,decode};
})();
