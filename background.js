importScripts('week.js','race-context.js','integrity.js','feed-schema.js','timing-engine.js','retention.js','route-classify.js','highway-core.js','racing-line.js','run-db.js','launch-analysis.js','car-telemetry.js','release-policy.js','pairing.js','result-sharing.js');
chrome.runtime.onInstalled?.addListener(DDShareDemo.preparePairing);
chrome.runtime.onStartup?.addListener(DDShareDemo.preparePairing);
// A previous Backup tab may have closed mid-restore. The library also
// checks before every access in case this worker was already running.
chrome.runtime.onStartup?.addListener(()=>DDDB.scope().catch(e=>console.error('Backup recovery failed',e)));
DDShareDemo.resumeRetries();
let openQueue=Promise.resolve();function openPage(p){const task=openQueue.catch(()=>{}).then(async()=>{const url=chrome.runtime.getURL(p);if(!p.startsWith('database.html'))return chrome.tabs.create({url});const base=chrome.runtime.getURL('database.html');const tabs=await chrome.tabs.query({});let tab=tabs.find(t=>t.url===base||t.url?.startsWith(base+'?'));if(!tab&&chrome.runtime.getContexts){const contexts=await chrome.runtime.getContexts({contextTypes:['TAB']});const ctx=contexts.find(c=>c.documentUrl===base||c.documentUrl?.startsWith(base+'?'));if(ctx)tab={id:ctx.tabId,windowId:ctx.windowId,url:ctx.documentUrl};}if(!tab)return chrome.tabs.create({url});await chrome.tabs.update(tab.id,{active:true,...(p.includes('?')&&tab.url!==url?{url}:{})});if(tab.windowId!=null)await chrome.windows.update(tab.windowId,{focused:true});return tab;});openQueue=task;return task;}
chrome.action.onClicked.addListener(()=>openPage('database.html').catch(e=>console.error('Dashboard open failed:',e)));
let initial,trackInitial;
const defaults = new Map();
async function loadDefaults(data){const raw=await(await fetch(chrome.runtime.getURL('default-references.json'))).json();for(const x of raw){const r=DDDB.clean(x,'imported');const s=DeadfallTiming.sectors(r,data.config.tracks[r.direction].gates);if(!s.valid||r.carModel!=='COROLLA')throw Error('Invalid bundled reference');defaults.set(r.id,{...r,splits:s.splits,defaultReference:true});}}
const lookup=async id=>defaults.get(id)||await DDDB.get(id);
function defaultMetadata(r){const {points,telemetry,telemetryColumns,...meta}=r;return {...meta,routeClass:r.direction==='downhill'?DDRoute.classify(r):null,sampleCount:telemetry?.length||0,pointCount:points.length};}
async function loadTrack(){if(!trackInitial)trackInitial=(async()=>{const response=await fetch(chrome.runtime.getURL('timing-data.json'));if(response.ok===false)throw Error('Missing timing-data.json');return response.json();})().catch(e=>{trackInitial=null;throw e;});return trackInitial;}
async function init(){if(!initial)initial=(async()=>{const data=await loadTrack();await loadDefaults(data);const s=await chrome.storage.local.get(['ddDbSeedV1','ddConfirmedRunsV1']);if(!s.ddDbSeedV1){const rows=[];for(const r of s.ddConfirmedRunsV1||[]){try{rows.push(DDDB.clean({...r,carModel:r.carModel||'UNKNOWN'},'own'));}catch(e){console.warn('Legacy run retained in old storage',r.id);}}for(const r of rows)r.splits=DeadfallTiming.sectors(r,data.config.tracks[r.direction].gates).splits;await DDDB.addMany(rows);await chrome.storage.local.set({ddDbSeedV1:true});}return data;})().catch(e=>{initial=null;throw e;});return initial;}
const sessionRefs=async()=>{try{return (await chrome.storage.session.get('ddSessionRefs')).ddSessionRefs||{}}catch{return {}}};
const changed=()=>chrome.storage.local.set({ddRunRevision:crypto.randomUUID()});
async function saveCapture(r,data,evidence,captureLink){const check=DeadfallTiming.sectors({...r,estimated:false},data.config.tracks[r.direction].gates);if(!check.complete||r.failed||!check.splits.every(t=>t>0))throw Error('Invalid capture sectors');r.splits=check.splits;
 return storeCapture(r,data,evidence,captureLink);
}
async function storeCapture(r,data,evidence,captureLink,pendingUntil){
 // Only an original recorder save can acquire a marker, never a correction.
 if(evidence){
   try{
     const course=DDShareDemo.courseFor(r,evidence);
     if(course)r.demoCourse=course;
   }catch(e){console.warn('Sharing unavailable',e);}
 }
 r.integrity=await DDIntegrity.seal(r);const saved=await DDDB.saveLive(r,captureLink,pendingUntil);if(saved.conflict||!saved.saved)throw Error('Run ID conflict');
 if(pendingUntil&&saved.changed)setTimeout(()=>changed().catch(console.warn),Math.max(0,pendingUntil-Date.now())+100);
 // A previously slow run may become the best eligible result in its own week.
 // Keep the entire history, including when a legacy cleanup preference is set.
 if(saved.changed)await changed();
 let share=null,record=null;
 const autoShare={state:'ineligible'};
 if(saved.changed&&saved.confirmed&&saved.shareable&&r.demoCourse){
   // A storage error in the demo cannot fail or trigger a retry of the local run.
   try{
     // The run is already durable. A slow reference transfer must not keep the
     // achievement or analysis waiting. Deliver once, only for this capture.
     let finish;
     const receipt=new Promise(resolve=>{finish=resolve});
     const upload=DDShareDemo.saved(r,result=>{record=result},finish,autoShare);
     // Keep the entire request window for the authenticated result. Its own
     // network timeout handles an unreachable server without inventing a rank.
     share=await Promise.race([upload,receipt]);
     if(record && share?.shared && share.ladder)record.ladder=share.ladder;
   }catch(e){console.warn('Run saved, check Best Times in Database',e);}
 }
 return {saved:true,confirmed:saved.confirmed,share,record,autoShare,cleanup:null};}
function correctEstimate(r,t){if(!Number.isFinite(t)||Math.abs(t-r.duration)>1)throw Error('Official time must be within 1 second of the estimate');const points=r.points.filter(p=>p[0]<t);const c=r.telemetryColumns||[],ix=['receivedMs','x','y','z','speed','airborne'].map(k=>c.indexOf(k));let tail=r.points.find(p=>p[0]>=t);if(!tail&&ix.every(i=>i>=0)){const extra=(r.telemetry||[]).filter(v=>ix.every(i=>Number.isFinite(v[i]))&&v[ix[0]]/1000>r.duration&&v[ix[0]]/1000<=t).map(v=>[v[ix[0]]/1000,...ix.slice(1).map(i=>v[i]),r.resetCount||0]);points.push(...extra);if(points.at(-1)?.[0]===t)points.pop();}tail=tail||points.at(-1)||r.points.at(-1);points.push([t,...tail.slice(1)]);return {...r,estimated:false,duration:t,points,finishMethod:'Confirmed official time'};}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
 if(m?.type==='dd-bvr-driver-name'){
   if(sender.origin!=='https://bvracers.xyz'||sender.frameId!==0||!sender.tab?.id||!sender.documentId||
      typeof m.name!=='string'||!/^[A-Za-z0-9_-]{2,20}$/.test(m.name))return;
   DDShareDemo.serial(()=>DDShareDemo.syncDriver(m.name,m.owner)).then(reply).catch(()=>reply({}));
   return true;
 }
 if(m?.type==='dd-bvr-open-pair'){
   if(sender.origin!=='https://bvracers.xyz'||sender.frameId!==0||!sender.tab?.id||!sender.documentId||
      !/^[-a-f0-9]{36}$/.test(m.ticket))return;
   const args=new URLSearchParams({tab:sender.tab.id,doc:sender.documentId,ticket:m.ticket});
   chrome.windows.create({url:chrome.runtime.getURL('bvr-pair.html')+'#'+args,type:'popup',width:490,height:650,focused:true})
     .then(()=>reply({opened:true})).catch(()=>reply({opened:false}));
   return true;
 }
 if(m?.type==='dd-grid-offer'){
   if(sender.id!==chrome.runtime.id||sender.frameId!==0||!sender.url?.startsWith('https://nfsu2.xyz/'))return;
   DDShareDemo.serial(()=>DDShareDemo.gridOffer(m)).then(reply).catch(()=>reply({error:true}));
   return true;
 }
 if(m?.type==='dd-bvr-confirm-pair'){
   if(!sender.url?.startsWith(chrome.runtime.getURL('bvr-pair.html')+'#')||sender.id!==chrome.runtime.id||
      sender.frameId!==0||!Number.isSafeInteger(m.owner)||m.owner<=0||!/^DEV-[A-F0-9]{20}$/.test(m.code)||
      !/^[a-zA-Z0-9_-]{2,20}$/.test(m.name)||m.consent!==true||typeof m.automatic!=='boolean')return;
   DDShareDemo.serial(()=>DDShareDemo.request({type:'dd-share-settings',dev:true,confirmed:true,withAnalysis:true,
     consentScope:m.consentScope,pairCode:m.code,expectedOwner:m.owner,expectedName:m.name,automatic:m.automatic,allOnline:m.allOnline===true}))
     .then(result=>reply({paired:!!result.link,automatic:result.automatic,referenceScope:result.referenceScope})).catch(e=>reply({paired:false,blocked:e.message==='DRIVER_BLOCKED'}));
   return true;
 }
 if(m?.type==='dd-bvr-picker'){
   if(sender.origin!=='https://bvracers.xyz'||sender.frameId!==0||!sender.tab?.id||!sender.documentId||
      !Object.hasOwn(DD1250Core.models,m.car)||!['uphill','downhill-no-jump','downhill-with-jump','highway'].includes(m.course)||
      !Number.isSafeInteger(m.ms)||m.ms<=0||m.ms>3600000||!/^[-a-f0-9]{36}$/.test(m.ticket))return;
   const args=new URLSearchParams({tab:sender.tab.id,doc:sender.documentId,car:m.car,course:m.course,ms:m.ms,ticket:m.ticket});
   chrome.windows.create({url:chrome.runtime.getURL('bvr-picker.html')+'#'+args,type:'popup',width:510,height:620,focused:true})
     .then(()=>reply({opened:true})).catch(()=>reply({opened:false}));
   return true;
 }
 if(m?.type==='open-timing'){openPage('database.html').then(()=>reply({ok:true})).catch(e=>reply({error:String(e.message||e)}));return true;}
 if(!['dd-leaderboard','dd-leaderboard-reference','dd-auto-retry-wake','dd-record-list','dd-record-read','dd-share-reference','dd-share-revoke-reference','dd-share-private','dd-share-analysis','dd-share-list','dd-share-available','dd-share-withdraw','dd-share-settings','dd-share-best','get-timing-data','dd-car-runs','dd-list','dd-finish-pending','dd-save','dd-import','dd-assign','dd-select','dd-export','dd-detail','dd-delete','dd-post-analysis','dd-open-analysis','dd-storage','dd-confirm-estimate','dd-session-ref','dd-session-reset','dd-launch-history','dd-open-tools','dd-highway-save','dd-highway-reference','dd-racing-line','dd-highway-select'].includes(m?.type))return;
 const dashboard=['dashboard.html','database.html'].some(p=>sender.url?.startsWith(chrome.runtime.getURL(p)));
 const game=sender.url?.startsWith('https://nfsu2.xyz/');const editor=sender.url===chrome.runtime.getURL('hud-editor.html')&&m.type==='dd-share-settings';
 if(!dashboard&&!game&&!editor)return;
 (async()=>{
 if(m.type==='dd-auto-retry-wake'){
   if(!game)throw Error('Game only');
   // The tab can wake this worker, never choose a run or shorten its deadline.
   await DDShareDemo.resumeRetries();
   return {};
 }
 if(m.type==='dd-leaderboard'||m.type==='dd-leaderboard-reference'){
   if(!dashboard||!sender.url.startsWith(chrome.runtime.getURL('database.html')))throw Error('Database only');
   return DDShareDemo.leaderboard(m);
 }
 if(m.type==='dd-record-list'||m.type==='dd-record-read'){
   if(!game)throw Error('Game only');
   return DDShareDemo.records(m);
 }
 if(m.type.startsWith('dd-share-')){
   if(m.type==='dd-share-available'){
     if(!dashboard)throw Error('Database only');
     return DDShareDemo.batch();
   }
   if((m.consentScope||m.extendReferences)&&!editor)throw Error('Settings only');
   if(m.allOnline&&!editor&&!dashboard)throw Error('Settings only');
   if(m.recordOption&&!editor)throw Error('Use HUD settings');
   if(['dd-share-reference','dd-share-revoke-reference'].includes(m.type)&&!dashboard)throw Error('Database only');
   if(!editor&&(Object.hasOwn(m,'pairCode')||Object.hasOwn(m,'unpair')))throw Error('Use HUD settings');
   if(!dashboard&&['dd-share-private','dd-share-analysis'].includes(m.type))throw Error('Database only');
   if(!dashboard&&!editor&&(m.type==='dd-share-list'||m.type==='dd-share-withdraw'||Object.hasOwn(m,'connect')))throw Error('Database only');
   return DDShareDemo.serial(()=>DDShareDemo.request(m));
 }
 if(m.type==='get-timing-data'){const data=await loadTrack();return {data:{config:data.config,runs:[]}};}if(m.type==='dd-session-reset'){if(!game)throw Error('Game only');await chrome.storage.session.remove('ddSessionRefs');return {}}if(m.type==='dd-open-tools'){await openPage('dashboard.html?tools=1');return {}}const data=await init();switch(m.type){
 case 'dd-car-runs':{const car=DDDB.model(m.car),modes=await sessionRefs(),selected=Object.fromEntries(Object.entries(modes).filter(([k,v])=>v.mode==='custom').map(([k,v])=>[k,v.id])),all=car?await DDDB.forCar(car):[],out=new Map();for(const dir of ['downhill','uphill']){const own=all.filter(r=>r.direction===dir&&r.source==='own'),g=data.config.tracks[dir].gates,eligible=own.filter(r=>DDWeek.canyon(r,g)),weekly=DDWeek.pool(eligible),road=dir==='downhill'?DDWeek.pool(eligible.filter(r=>DDRoute.allowed(r,false))):[],c=DeadfallTiming.comparison(weekly,g,'optimal'),b=DeadfallTiming.comparison(weekly,g,'best');const recent=own.filter(r=>r.date).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];for(const id of [...c.sources,...b.sources,...(dir==='downhill'?DeadfallTiming.comparison(road,g,'optimal').sources:[]),...(dir==='downhill'?DeadfallTiming.comparison(road,g,'best').sources:[]),selected[car+'|'+dir],recent?.id]){const r=all.find(x=>x.id===id);if(r){const {telemetry,telemetryColumns,...lite}=r;out.set(id,lite);}}}for(const r of defaults.values())if(r.carModel===car){const {telemetry,telemetryColumns,...lite}=r;out.set(r.id,lite);}return {runs:[...out.values()],selected,modes};}
 case 'dd-storage':if(!dashboard)throw Error('Dashboard only');{const st=await chrome.storage.local.get(['ddRetention','ddSelectedRefs','ddRetentionLast']);const policy={...DDRetention.policy(st.ddRetention),auto:false};const usage=await DDDB.retention(data.config,{policy,selected:[...Object.values(st.ddSelectedRefs||{}),...Object.values(await sessionRefs()).map(v=>v.id)]});return {policy,usage,last:st.ddRetentionLast||null};}
 case 'dd-list':{if(!dashboard)throw Error('Dashboard only');const meta=await DDDB.metadata(data.config);return {highwayRuns:meta.filter(r=>r.direction==='highway'),runs:[...meta.filter(r=>!defaults.has(r.id)&&r.direction!=='highway'),...Array.from(defaults.values(),defaultMetadata)],config:data.config,selected:(await chrome.storage.local.get('ddSelectedRefs')).ddSelectedRefs||{},nextRefs:Object.fromEntries(Object.entries(await sessionRefs()).map(([k,v])=>['deadfall|'+k,v]))};}
 case 'dd-save':if(!game)throw Error('Game only');if(m.run?.direction==='highway')throw Error('Use isolated Highway save');return DDShareDemo.serial(()=>saveCapture(DDDB.clean(m.run,'own'),data,
    m.run.failed===false&&m.run.estimated===false&&m.run.resetCount===0?m.shareCapture:null,m.captureLink));
 case 'dd-finish-pending':{
   if(!game)throw Error('Game only');
   const r=DDDB.clean(m.run,'own');
   if(r.estimated||r.failed||r.resetCount||DDRaceContext.timeSource(r)!=='Backup time')throw Error('Invalid gate');
   if(r.direction==='highway'){
    if(!DDHighway.measured(r,m.after))throw Error('Invalid Highway gate');
   }else{
    const check=DeadfallTiming.sectors(r,data.config.tracks[r.direction].gates);
    if(!check.complete||!check.splits.every(t=>t>0))throw Error('Invalid capture sectors');
    r.splits=check.splits;
   }
   const until=Date.now()+DDRaceContext.finishWait*1000;
   return DDShareDemo.serial(()=>storeCapture(r,data,null,m.captureLink,until));
 }
 case 'dd-highway-save':{
   if(!game||m.run?.direction!=='highway')throw Error('Highway capture only');
   const r=DDDB.clean(m.run,'own');
   if(r.failed||r.resetCount||!DDHighway.complete(r))throw Error('Incomplete Highway run');
   const evidence=m.run.failed===false&&m.run.estimated===false&&m.run.resetCount===0&&
     DDHighway.measured(r,m.after,m.finishEvidence)&&r.telemetry?.length?m.shareCapture:null;
   return DDShareDemo.serial(()=>storeCapture(r,data,evidence,m.captureLink));
 }
 case 'dd-racing-line':{
   if(!game||typeof m.id!=='string'||!m.id||m.id.length>150)throw Error('Game reference only');
   const r=await DDDB.get(m.id);
   if(!r||r.source!=='own'||r.failed||r.resetCount||r.estimated||
      r.carModel!==DDDB.model(m.car)||r.direction!==m.direction)return {path:null};
   const zones=[];
   const path=DDRacingLine.compact(r,zones);
   return {path,zones};
 }
 case 'dd-highway-reference':{const car=DDDB.model(m.car);if(!car)throw Error('Invalid car');const all=(await DDDB.forCar(car)).filter(r=>r.direction==='highway'&&!r.failed&&!r.resetCount);const ids=(await chrome.storage.local.get('ddHighwayRefs')).ddHighwayRefs||{};let r=all.find(r=>r.id===ids[car]);let custom=!!r;const best=DDWeek.pool(all).sort((a,b)=>a.duration-b.duration)[0];r=r||best;return {reference:r?{bestId:best?.id,lineId:custom&&r.source==='own'&&!r.estimated?r.id:best?.id,id:r.id,duration:r.duration,carModel:r.carModel,custom,estimated:r.estimated,stats:DDHighway.stats(r),path:DDHighway.referencePath(r)}:null};}
 case 'dd-highway-select':{if(!dashboard)throw Error('Dashboard only');const car=DDDB.model(m.car);if(!car)throw Error('Invalid car');const ids=(await chrome.storage.local.get('ddHighwayRefs')).ddHighwayRefs||{};if(m.id){const r=await DDDB.get(m.id);if(!r||r.direction!=='highway'||r.carModel!==car||r.failed||r.resetCount)throw Error('Incompatible Highway reference');ids[car]=r.id;}else delete ids[car];await chrome.storage.local.set({ddHighwayRefs:ids});await changed();return {};}

 case 'dd-confirm-estimate':{
   if(!dashboard)throw Error('Dashboard only');
   return DDShareDemo.serial(async()=>{
     const r=await DDDB.get(m.id);
     if(!r||r.source!=='own'||!r.estimated)throw Error('Unconfirmed run not found');
     if(r.direction==='highway')throw Error('Legacy Highway runs are read-only');
     return saveCapture(DDDB.clean(correctEstimate(r,m.time),'own'),data);
   });
 }
 case 'dd-post-analysis':{if(!game)throw Error('Game only');const car=DDDB.model(m.car),dir=m.direction;if(!car||!data.config.tracks[dir]||!Array.isArray(m.ids)||m.ids.length>5)throw Error('Invalid analysis request');const template={layout:data.layouts[dir]};const refs=(await Promise.all(m.ids.map(id=>typeof id==='string'?lookup(id):null))).filter(r=>r&&r.carModel===car&&r.direction===dir);return {template,refs};}
 case 'dd-open-analysis':{if(!game)throw Error('Game only');const r=await DDDB.get(m.id);if(!r)throw Error('Confirm & save the run first');const path='database.html?run='+encodeURIComponent(r.id);if(m.remote===true&&Number.isSafeInteger(sender.tab?.id))await chrome.tabs.create({url:chrome.runtime.getURL(path+'&from='+sender.tab.id)});else await openPage(path);return {};}
 case 'dd-detail':if(!dashboard)throw Error('Dashboard only');{const r=await lookup(m.id);if(!r)throw Error('Run not found');if(r.direction==='highway')return {run:r,stats:DDHighway.stats(r)};const gates=data.config.tracks[r.direction].gates;const template={layout:data.layouts[r.direction]};return {run:r,sectors:DeadfallTiming.sectors(r,gates),template};}
 case 'dd-delete':if(!dashboard)throw Error('Dashboard only');{if(defaults.has(m.id))throw Error('Built-in reference cannot be deleted');const r=await DDDB.get(m.id);if(!r)throw Error('Run not found');await DDDB.remove(r.id);const st=(await chrome.storage.local.get('ddSelectedRefs')).ddSelectedRefs||{};for(const k of Object.keys(st))if(st[k]===r.id)delete st[k];await chrome.storage.local.set({ddSelectedRefs:st});const ss=await sessionRefs();for(const k of Object.keys(ss))if(ss[k].id===r.id)delete ss[k];await chrome.storage.session.set({ddSessionRefs:ss});await changed();return {};}
 case 'dd-assign':if(!dashboard)throw Error('Dashboard only');await DDDB.assign(m.id,m.car);await changed();return {};
 case 'dd-import':if(!dashboard)throw Error('Dashboard only');{const {link:expectedLink}=await DDDB.scope();const file=m.file;if(!file||file.version!==1||!['deadfall-backup','deadfall-run'].includes(file.format)||file.track!=='Deadfall Junction'||!Array.isArray(file.runs)||file.runs.length>1000)throw Error('Unsupported file format');for(const r of file.runs)if(await DDIntegrity.verify(r)==='mismatch')throw Error('Integrity mismatch: '+r.id+' — import cancelled');const rows=file.runs.map(r=>DDDB.clean(r,m.restore&&r.source==='own'?'own':'imported'));for(const r of rows)if(r.direction!=='highway')r.splits=DeadfallTiming.sectors(r,data.config.tracks[r.direction].gates).splits;const report=await DDDB.addMany(rows,{restore:!!m.restore,expectedLink});await changed();return report;}
 case 'dd-session-ref':{const car=DDDB.model(m.car),dir=m.direction,mode=m.mode;if(!car||!data.config.tracks[dir]||!['best','optimal','custom'].includes(mode))throw Error('Invalid reference request');const refs=await sessionRefs(),key=car+'|'+dir;const jump=dashboard&&dir==='downhill'&&typeof m.jump==='boolean'?m.jump:undefined;if(mode==='custom'){const r=await lookup(m.id);if(!r||r.carModel!==car||r.direction!==dir||!DeadfallTiming.sectors(r,data.config.tracks[dir].gates).valid||(dir==='downhill'&&(jump??(await chrome.storage.local.get('ddIncludeJump')).ddIncludeJump)===false&&!DDRoute.allowed(r,false)))throw Error('Reference incompatible or invalid');refs[key]={mode,id:r.id};}else refs[key]={mode};if(jump!==undefined)await chrome.storage.local.set({ddIncludeJump:jump});await chrome.storage.session.set({ddSessionRefs:refs});await changed();return {};}
 case 'dd-launch-history':{const car=DDDB.model(m.car),dir=m.direction;if(!car||!data.config.tracks[dir])throw Error('Invalid car/track');const r=await DDDB.forCar(car);const eligible=r.filter(x=>x.source==='own'&&x.direction===dir&&!x.failed&&!x.resetCount&&x.id!==m.id);const signature=x=>JSON.stringify([x.carInfo?.gears??null,x.carInfo?.gearRatios??null,x.carInfo?.finalDrive??null,Number.isFinite(x.powerW)?Math.round(x.powerW/1000):null]);let samples=[];for(const x of eligible){if(signature(x)!==m.signature)continue;const t=DDLaunch.calculate(x).total;if(Number.isFinite(t))samples.push({t,date:x.date});}samples.sort((a,b)=>String(b.date).localeCompare(String(a.date)));return {samples:samples.slice(0,20).map(x=>x.t)};}
 case 'dd-select':if(!dashboard)throw Error('Dashboard only');{const car=DDDB.model(m.car),dir=m.direction;if(!car||car==='UNKNOWN'||!data.config.tracks[dir])throw Error('Invalid car/track');const key=car+'|'+dir,st=(await chrome.storage.local.get('ddSelectedRefs')).ddSelectedRefs||{};if(m.id){const r=await DDDB.get(m.id);if(!r||r.carModel!==car||r.direction!==dir||!DeadfallTiming.sectors(r,data.config.tracks[dir].gates).valid)throw Error('Reference incompatible or invalid');st[key]=r.id;}else delete st[key];const pref=(await chrome.storage.local.get('ddTimingHUDV1')).ddTimingHUDV1||{};await chrome.storage.local.set({ddSelectedRefs:st,ddTimingHUDV1:{...pref,comparison:m.id?'selected':'best'}});const ss=await sessionRefs();ss[key]=m.id?{mode:'custom',id:m.id}:{mode:'best'};await chrome.storage.session.set({ddSessionRefs:ss});await changed();return {};}
 case 'dd-export':if(!dashboard)throw Error('Dashboard only');{const runs=m.id?[await lookup(m.id)].filter(Boolean).map(DDDB.portable):await DDDB.list();if(!runs.length)throw Error('No runs');return {file:{format:m.id?'deadfall-run':'deadfall-backup',version:1,track:'Deadfall Junction',exportedAt:new Date().toISOString(),runs}};}
 }})().then(reply).catch(e=>reply(e.message==='DRIVER_BLOCKED'?{blocked:true,error:e.message}:{error:String(e.message||e)}));return true;
});
