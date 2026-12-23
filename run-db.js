/* Extension-origin IndexedDB; all writes are validated and idempotent. */
const DDDB=(()=>{
 // The identity excludes author, ownership, UUID and car assignment. Exact point
 // equality is checked on hash hits, so a hash collision cannot discard a run.
 const identity=r=>JSON.stringify([r.direction,r.duration,r.points]);
 function fingerprint(r){const str=identity(r);let a=2166136261,b=0x9e3779b9;for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,0x85ebca6b);}return `${str.length}:${a>>>0}:${b>>>0}`;}
 const open=()=>new Promise((res,rej)=>{const r=indexedDB.open('deadfall-delta-runs',2);r.onupgradeneeded=()=>{const db=r.result,t=r.transaction;const s=db.objectStoreNames.contains('runs')?t.objectStore('runs'):db.createObjectStore('runs',{keyPath:'id'});if(!s.indexNames.contains('car'))s.createIndex('car','carModel');if(!s.indexNames.contains('fingerprint')){s.createIndex('fingerprint','fingerprint');const q=s.openCursor();q.onsuccess=()=>{const c=q.result;if(!c)return;const row=c.value;row.fingerprint=fingerprint(row);c.update(row);c.continue();};}};r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();res(db);};r.onerror=()=>rej(r.error);r.onblocked=()=>rej(Error('Close other Bayview Racers dashboard tabs and retry.'));});
 async function tx(mode,fn){const db=await open();return new Promise((res,rej)=>{const t=db.transaction('runs',mode),s=t.objectStore('runs');let value;try{value=fn(s);}catch(e){t.abort();db.close();rej(e);return;}t.oncomplete=()=>{db.close();res(value?.result);};t.onabort=t.onerror=()=>{db.close();rej(t.error||Error('Database transaction failed'));};});}
 const model=x=>typeof x==='string'&&/^[A-Z0-9 ._-]{1,48}$/i.test(x.trim())?x.trim().toUpperCase():null;
 // Ownership is private installation metadata. Only a confirmed web pairing
 // can establish a stable ID. A nickname, imported file or game message cannot.
 // The build's board key also separates the development and beta namespaces.
 const boardKey='bvrSeason1Board', bookKey=boardKey+'LibrariesV1';
 const guestPrefix=boardKey+':offline:', firstGuest=guestPrefix+'first';
 function profileOf(board){return board?.enabled && board.profile?.link ? board.profile : null;}
 function identityOf(profile){
  return Number.isSafeInteger(profile.owner)&&profile.owner>0&&profile.dev
    ? boardKey+':driver:'+profile.owner : boardKey+':pair:'+profile.link;
 }
 async function scope({expectedLink}={}){
  const data=await chrome.storage.local.get([boardKey,bookKey,pendingKey]);
  if(data[pendingKey]){await locked(recoverLocked);return scope({expectedLink})}
  const profile=profileOf(data[boardKey]), link=profile?.link??null;
  if(expectedLink!==undefined && expectedLink!==link)throw Error('Profile changed. Reopen the database.');
  const book=data[bookKey]||{}, guest=book.guest||firstGuest;
  const owner=profile?identityOf(profile):guest;
  const capture=link??(guest===firstGuest?null:guest);
  // Pre-upgrade rows have no verifiable owner. They remain local, never
  // authorise an upload and do not follow a switch to another account.
  const legacy=book.legacy===undefined || book.legacy===(profile?owner:null);
  const owns=row=>typeof row.id==='string' && (row.localScope
    ? row.localScope===owner || book.claims?.[row.localScope]===owner
    : legacy);
  return {owner,link,owns,book,guest,capture};
 }
 // An older manual pairing has a session link but no confirmed driver number.
 // Upgrade only that authenticated connection. Remap its guest periods too,
 // without rewriting telemetry or clearing its settings and selected references.
 async function confirmOwner(profile,owner,credentialId){
  if(!profile?.dev||!profile.link||!Number.isSafeInteger(owner)||owner<=0||
     !credentialId||credentialId===profile.credentialId)throw Error('Invalid profile');
  const data=await chrome.storage.local.get([boardKey,bookKey]);
  const board=data[boardKey], current=profileOf(board);
  if(!current?.dev||current.link!==profile.link||!profile.credentialId||
     current.credentialId!==profile.credentialId ||
     current.owner!==undefined)throw Error('Profile changed');
  const from=identityOf(current), next={...current,owner,credentialId}, to=identityOf(next);
  const book={...data[bookKey]};
  for(const field of ['claims','previous']){
   const map={...book[field]};
   for(const key of Object.keys(map))if(map[key]===from)map[key]=to;
   book[field]=map;
  }
  book.claims[from]=to;
  if(book.legacy===undefined || book.legacy===from)book.legacy=to;
  await chrome.storage.local.set({[boardKey]:{...board,profile:next},[bookKey]:book,ddRunRevision:crypto.randomUUID()});
 }

 // One atomic local settings write binds a guest library just once. A later
 // disconnect starts a new guest period without moving the previous runs.
 async function changePairing(board,extra={}){
  const old=await scope();
  const next=profileOf(board);
  const book={...old.book};
  // Keep old local-only history visible to the first paired driver. When
  // switching directly, that is the outgoing account, never the incoming one.
  if(book.legacy===undefined)book.legacy=old.link?old.owner:next?identityOf(next):null;
  if(old.link){
   // Pairing links are random local identifiers, never device credentials.
   // Keep the mapping across several switches while a save is still pending.
   book.previous={...book.previous,[old.link]:old.owner};
   if(!next){
    book.guest=guestPrefix+crypto.randomUUID();
    board={...board,guestLink:book.guest};
   }
  }else if(next){
   book.claims={...book.claims,[old.guest]:identityOf(next)};
  }
  const different=old.link && (!next||identityOf(next)!==old.owner);
  if(different){
   await chrome.storage.session.remove('ddSessionRefs');
   extra.ddSelectedRefs={};
   extra.ddHighwayRefs={};
  }
  await chrome.storage.local.set({...extra,[bookKey]:book,[boardKey]:board,ddRunRevision:crypto.randomUUID()});
 }

 // Return only the visible row. Never expose the local ownership key in
 // telemetry, messages, the comparison picker or a portable backup.
 function visible(row,view){
  if(!row||!view.owns(row))return;
  const {localScope,pendingUntil,...data}=row;
  // The sealed gate time survives a closed tab. Only the live view is provisional.
  if(pendingUntil>Date.now())data.pendingUntil=pendingUntil;
  if(!localScope)delete data.demoCourse;
  return data;
 }
 function portable(row){const {localScope,demoCourse,pendingUntil,...run}=row;return run;}
 async function list(opts){
  const view=await scope(opts);
  const rows=await tx('readonly',s=>s.getAll());
  return rows.filter(view.owns).map(portable);
 }
 async function get(id){
  const view=await scope();
  return visible(await tx('readonly',s=>s.get(id)),view);
 }
 async function forCar(car){
  const view=await scope();
  const rows=await tx('readonly',s=>s.index('car').getAll(car));
  return rows.map(row=>visible(row,view)).filter(r=>r&&!r.pendingUntil);
 }
 // Canyon's panel clock can precede the first feed frame by up to 750 ms
 // (DDRaceDOM.Gate.frame). Keep the real sample time, including on restore.
 // This check never grants a share marker or changes the measured duration.
 function runError(r){
  if(!r||typeof r.id!=='string'||!r.id.length||r.id.length>150)return 'id';
  if(!model(r.carModel))return 'car model';
  if(!['uphill','downhill','highway'].includes(r.direction))return 'direction';
  if(!Number.isFinite(r.duration)||r.duration<=0||r.duration>3600)return 'duration';
  if(!Array.isArray(r.points)||r.points.length<2||r.points.length>60000)return 'sample count';
  let last=-1;
  for(const p of r.points){
   if(!Array.isArray(p)||p.length!==7||!p.every(Number.isFinite))return 'sample format';
   if(p[0]<last||p[0]<0)return 'sample order';
   if(p[4]<0)return 'negative speed';
   last=p[0];
  }
  const first=r.points[0][0];
  const panel=r.direction!=='highway'&&r.startMethod==='Visible Canyon live clock + corroborating panel sequence and telemetry';
  if(first>=.1&&(!panel||first>.75||first>=r.duration))return 'first sample at '+first+' s';
  if(Math.abs(last-r.duration)>=.1)return 'finish sample';
  if(r.direction==='highway'&&(r.duration<25||!DDHighway.complete(r)))return 'incomplete Highway';
  return null;
 }
 function comparison(c){if(!c||!Array.isArray(c.sources))return undefined;return {sources:c.sources.slice(0,5).map(v=>typeof v==='string'?v.slice(0,150):null),splits:Array.from({length:5},(_,i)=>Number.isFinite(c.splits?.[i])?c.splits[i]:null),duration:Number.isFinite(c.duration)?c.duration:null,pb:Number.isFinite(c.pb)?c.pb:null,label:String(c.label||'').slice(0,120),mode:['best','optimal','selected'].includes(c.mode)?c.mode:'best'};}
 // Optional metadata. Never infer a finish instant from a legacy display
 // date, or let absent/invalid feed fields discard a valid local capture.
 function raceFields(r){
  const out={};
  if(Number.isSafeInteger(r.finishedAt)&&r.finishedAt>0&&r.finishedAt<8640000000000000){
   out.finishedAt=r.finishedAt;
  }
  const week=out.finishedAt&&typeof DDWeek!=='undefined'?DDWeek.id(out.finishedAt):undefined;
  if(Number.isSafeInteger(week)&&week>=0)out.weekId=week;
  if(r.bop!==undefined){
   out.bop=typeof DDRaceContext!=='undefined'?DDRaceContext.clean(r.bop):null;
   if(!out.bop && typeof DDRaceContext!=='undefined' && DDRaceContext.missingReason(r.bopReason))
    out.bopReason=r.bopReason;
   if(out.bop&&r.bopChanges){
    const changes=DDRaceContext.history(out.bop,r.bopChanges);
    if(changes.length)out.bopChanges=changes;
   }
  }
  return out;
 }
 function clean(r,source){const error=runError(r);if(error)throw Error('Invalid run: '+error+' ('+String(r?.id).slice(0,100)+')');const schema=typeof DDFeed!=='undefined'?DDFeed:null;const hasTelemetry=schema?schema.validate(r.telemetry,r.telemetryColumns):Array.isArray(r.telemetry)&&r.telemetry.length<=60000&&r.telemetry.every(p=>Array.isArray(p)&&p.length===28&&p.every(v=>v===null||Number.isFinite(v)));return {...raceFields(r),...(r.integrity!==undefined?{integrity:r.integrity}:{}),estimated:r.estimated===true,captureVersion:typeof r.captureVersion==='string'?r.captureVersion.slice(0,40):null,powerW:Number.isFinite(r.powerW)&&r.powerW>0?r.powerW:null,carInfo:schema?schema.info(r.carInfo):null,analysisComparison:comparison(r.analysisComparison),id:r.id,carModel:model(r.carModel),carKey:Number.isFinite(r.carKey)?r.carKey:null,direction:r.direction,duration:r.duration,points:r.points,failed:!!r.failed,resetCount:Number.isFinite(r.resetCount)?Math.max(0,r.resetCount):0,source,carName:typeof r.carName==='string'?r.carName.slice(0,80):'',driver:typeof r.driver==='string'?r.driver.slice(0,80):'',date:typeof r.date==='string'?r.date.slice(0,40):null,startMethod:String(r.startMethod||'').slice(0,100),finishMethod:String(r.finishMethod||'').slice(0,100),telemetry:hasTelemetry?r.telemetry:undefined,telemetryColumns:hasTelemetry?r.telemetryColumns:undefined};}
 // DD-257. A run ID must be a string. This private array key cannot collide
 // with a run, appear in a car index, or enter a portable backup. Keep DB v2.
 const undoKey=['bvr-backup-undo'], pendingKey='bvrRestorePending';
 const locked=fn=>navigator.locks.request('bvr-library-restore',fn);
 async function recoverLocked(){
  const local=chrome.storage.local;
  const pending=(await local.get(pendingKey))[pendingKey];
  if(!pending)return;
  const undo=await tx('readonly',s=>s.get(undoKey));
  if(undo){
   // Rollback is idempotent, including another interruption during recovery.
   const missing=undo.keys.filter(k=>!Object.hasOwn(undo.before,k));
   if(missing.length)await local.remove(missing);
   if(Object.keys(undo.before).length)await local.set(undo.before);
   await tx('readwrite',s=>s.delete(undoKey));
  }else if(pending.replace&&chrome.storage.session){
   // Do not carry a temporary Canyon pick across an exact replacement.
   const {ddSessionRefs:refs}=await chrome.storage.session.get('ddSessionRefs');
   if(refs){
    const keep=Object.entries(refs).filter(([,v])=>v.mode!=='custom'||pending.kept.includes(v.id));
    if(keep.length!==Object.keys(refs).length)await chrome.storage.session.set({ddSessionRefs:Object.fromEntries(keep)});
   }
  }
  await local.remove(pendingKey);
 }
 async function protectedChange(fn){
  return locked(async()=>{await recoverLocked();return fn()});
 }
 async function snapshot(view){
  const current=new Map(),foreign=new Set();
  await tx('readonly',s=>{
   const scan=s.openCursor();
   scan.onsuccess=()=>{
    const c=scan.result;if(!c)return;
    if(view.owns(c.value))current.set(c.key,c.value);
    else foreign.add(c.key);
    c.continue();
   };
  });
  return {current,foreign};
 }
 function prepareRow(r,view){
  const row={...portable(r),localScope:view.owner,fingerprint:fingerprint(r)};
  delete row.dataBytes;
  row.dataBytes=new TextEncoder().encode(JSON.stringify(row)).byteLength;
  return row;
 }
 const builtIn=r=>/^default-corolla-(uphill|downhill)-v1$/.test(r.id);
 async function planRestore(rows,view,replace){
  const {current,foreign}=await snapshot(view);
  const next=replace?new Map():new Map(current),groups=new Map();
  const report={added:0,duplicates:0,conflicts:0,promoted:0,kept:0,removed:0,idMap:Object.create(null)};
  function index(r){
   const key=r.fingerprint||fingerprint(r);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(r);
  }
  if(!replace)for(const r of current.values())index(r);
  for(const input of rows){
   if(builtIn(input))continue;
   const r=prepareRow(input,view),old=current.get(r.id);
   const idMatch=next.get(r.id);
   if(foreign.has(r.id)||idMatch&&identity(idMatch)!==identity(r)){
    report.conflicts++;
    continue;
   }
   const match=idMatch||groups.get(r.fingerprint)?.find(x=>identity(x)===identity(r));
   if(match){
    report.duplicates++;
    report.idMap[r.id]=match.id;
    if(r.source==='own'&&match.source==='imported'){
     report.promoted++;
     next.set(match.id,{...match,source:'own',driver:r.driver||match.driver,
       carModel:r.carModel==='UNKNOWN'?match.carModel:r.carModel,carName:r.carName||match.carName});
    }
    continue;
   }
   // Only the locally stored original may retain its private eligibility.
   // Matching the file's ID alone (or its unkeyed digest alone) is insufficient.
   const original=old&&old.localScope&&old.source==='own'&&r.source==='own'&&
    old.integrity?.digest&&old.integrity.digest===r.integrity?.digest&&
    old.bopReason===r.bopReason&&await DDIntegrity.verify(old)==='matched';
   const chosen=original?old:r;
   next.set(r.id,chosen);index(chosen);
   report.added++;report.idMap[r.id]=r.id;
  }
  const kept=[];
  for(const [id,r] of current)if(next.get(id)===r)kept.push(id);
  report.kept=kept.length;
  report.removed=current.size-kept.length;
  report.newRuns=next.size-kept.length;
  if(replace&&current.size&&!next.size&&!report.conflicts)
   throw Error('Empty backup. Your existing runs cannot be replaced with zero usable runs.');
  return {current,next,kept,report};
 }
 // Check the preview against the actual library inside the final write
 // transaction. If a race was saved in between, cancel rather than erase it.
 async function commitRestore(view,{current,next},journal){
  return tx('readwrite',s=>{
   let count=0;
   const scan=s.openCursor();
   scan.onsuccess=()=>{
    const c=scan.result;
    if(c){
     if(view.owns(c.value)){
      const old=current.get(c.key);
      if(!old||JSON.stringify(old)!==JSON.stringify(c.value))return s.transaction.abort();
      count++;
      if(!next.has(c.key))c.delete();
      else if(next.get(c.key)!==old)c.update(next.get(c.key));
     }
     c.continue();return;
    }
    if(count!==current.size)return s.transaction.abort();
    for(const [id,r] of next)if(!current.has(id))s.add(r);
    // Atomic commit point. If aborted or interrupted the undo entry survives.
    if(journal)s.delete(undoKey);
   };
  });
 }
 async function restoreLibrary(rows,{replace=false,expectedLink,approve,preferences}={}){
  for(const r of rows)if(await DDIntegrity.verify(r)==='mismatch')
   throw Error('Integrity mismatch: '+r.id+' — import cancelled; existing runs unchanged.');
  return protectedChange(async()=>{
   const view=await scope({expectedLink});
   const plan=await planRestore(rows,view,replace),{report,next,kept}=plan;
   if(replace&&report.conflicts)throw Error('Database transaction failed. Conflicting IDs: '+report.conflicts+'. No changes made.');
   if(approve&&!approve(report))return null;
   const change=preferences?await preferences(report,next):null;
   const check=await scope({expectedLink:view.link});
   if(view.owner!==check.owner)throw Error('Profile changed. Start again from Backup.');
   if(!change&&!replace){await commitRestore(view,plan,false);return report}
   report.missing=await journal(change,()=>commitRestore(view,plan,true),replace,kept);
   return report;
  });
 }
 async function restoreAppearance(expectedLink,prepare){
  return protectedChange(async()=>{
   await scope({expectedLink});
   const change=await prepare();
   return journal(change,()=>tx('readwrite',s=>s.delete(undoKey)));
  });
 }
 async function journal(change,commit,replace=false,kept=[]){
   const local=chrome.storage.local;
   const keys=change?.keys||[],before=keys.length?await local.get(keys):{};
   await local.set({[pendingKey]:{replace:false}});
   let missing=0;
   try{
    await tx('readwrite',s=>s.put({id:undoKey,localScope:'internal',keys,before}));
    if(replace)await local.set({[pendingKey]:{replace,kept}});
    if(change)missing=await change.apply();
    await commit();
   }catch(e){
    await recoverLocked();
    throw e;
   }
   await recoverLocked();
   return missing;
 }
 // Ordinary file imports never change settings or promote ownership.
 async function addMany(rows,options={}){
  if(options.restore||options.replace)return restoreLibrary(rows,options);
  if(typeof DDIntegrity!=='undefined')for(const r of rows)if(await DDIntegrity.verify(r)==='mismatch')
    throw Error('Integrity mismatch: '+r.id+' — import cancelled; existing runs unchanged.');
  const view=await scope({expectedLink:options.expectedLink});
  const prepared=rows.filter(r=>!builtIn(r)).map(r=>prepareRow(r,view));
  return tx('readwrite',s=>{
   const report={added:0,duplicates:0,conflicts:0,promoted:0,idMap:Object.create(null)};
   const idx=s.index('fingerprint');
   let i=0;
   const same=(a,b)=>a.direction===b.direction&&a.duration===b.duration&&identity(a)===identity(b);
   function duplicate(r,old){
    report.duplicates++;
    report.idMap[r.id]=old.id;
    next();
   }
   function next(){
    if(i>=prepared.length)return;
    const r=prepared[i++];
    const q=s.get(r.id);
    q.onsuccess=()=>{
     const old=q.result;
     if(old){
      if(view.owns(old)&&same(r,old))duplicate(r,old);
      else{report.conflicts++;next();}
      return;
     }
     const f=idx.getAll(r.fingerprint);
     f.onsuccess=()=>{
      const match=f.result.find(x=>view.owns(x)&&same(x,r));
      if(match){duplicate(r,match);return;}
      s.add(r).onsuccess=()=>{report.added++;report.idMap[r.id]=r.id;next();};
     };
    };
   }
   next();
   return {get result(){return report;}};
  });
 }
 async function assign(id,car){
  const view=await scope();
  const r=await tx('readonly',s=>s.get(id));
  if(!r||!view.owns(r)||r.carModel!=='UNKNOWN'||!model(car)||model(car)==='UNKNOWN')throw Error('Cannot assign car');
  if(r.integrity!==undefined)throw Error('Cannot change the car of a sealed run.');
  r.carModel=model(car);
  return tx('readwrite',s=>s.put(r));
 }
 // A cursor keeps only small metadata in memory, even for large libraries.
 function storageRows(s,config,view,done){const rows=[];const q=s.openCursor();q.onsuccess=()=>{const c=q.result;if(!c){done(rows);return;}const r=visible(c.value,view);if(!r){c.continue();return;}const {points,telemetry,telemetryColumns,fingerprint,...meta}=r;const bytes=Number.isFinite(r.dataBytes)&&r.dataBytes>0?r.dataBytes:new TextEncoder().encode(JSON.stringify(r)).byteLength;const g=config?.tracks?.[r.direction]?.gates;let splits=r.splits;try{if(g&&(!Array.isArray(splits)||splits.length!==5))splits=DeadfallTiming.sectors(r,g).splits;}catch(e){splits=[];}rows.push({...meta,routeClass:r.direction==='downhill'?DDRoute.classify(r):null,splits,bytes});c.continue();};}
 async function retention(config,opts,prune=false){const view=await scope();return tx(prune?'readwrite':'readonly',s=>{let result;storageRows(s,config,view,rows=>{result=DDRetention.plan(rows,opts);if(prune)for(const id of result.remove)s.delete(id);});return {get result(){return result;}};});}
 async function metadata(config){const view=await scope();return tx('readonly',s=>{const out=[];const q=s.openCursor();q.onsuccess=()=>{const c=q.result;if(!c)return;const row=visible(c.value,view);if(!row){c.continue();return;}const {points,telemetry,telemetryColumns,fingerprint,...r}=row;if(config?.tracks?.[r.direction]?.gates&&points?.length&&(!Array.isArray(r.splits)||r.splits.length!==5)){r.splits=DeadfallTiming.sectors(c.value,config.tracks[r.direction].gates).splits;}out.push({...r,...(r.direction==='highway'?{highwayStats:DDHighway.stats(c.value),highwayParts:DDHighway.sectorTimes(c.value.points,c.value.duration)?.map(x=>x/1000)}:{}),routeClass:r.direction==='downhill'?DDRoute.classify(c.value,!!r.finishedAt):null,sampleCount:telemetry?.length||0,pointCount:points?.length||0});c.continue();};return {get result(){return out;}};});}async function nameOwn(name){const view=await scope();return tx('readwrite',s=>{const q=s.openCursor();q.onsuccess=()=>{const c=q.result;if(!c)return;const r=c.value;if(view.owns(r)&&r.source==='own'&&!r.driver){r.driver=name;c.update(r);}c.continue();};});}
 async function remove(id){
  const view=await scope();
  await tx('readwrite',s=>{
   const q=s.get(id);
   q.onsuccess=()=>{if(q.result&&view.owns(q.result))s.delete(id);};
  });
 }
 async function saveLive(r,captureLink,pendingUntil){
  const view=await scope();
  const switched=captureLink!==undefined && captureLink!==view.capture;
  // Resolve a delayed save using the pairing at the start. Only recognised
  // local links can select an earlier library, never the ID inside a run.
  let localScope=view.owner;
  if(switched){
   const key=captureLink===null?firstGuest:captureLink;
   if(typeof key!=='string')throw Error('Invalid capture link');
   if(Object.hasOwn(view.book.claims||{},key))localScope=key;
   else if(Object.hasOwn(view.book.previous||{},key))localScope=view.book.previous[key];
   else throw Error('Unknown capture link');
  }
  const row={...r,localScope,fingerprint:fingerprint(r)};
  if(pendingUntil){row.pendingUntil=pendingUntil;delete row.demoCourse;}
  if(switched)delete row.demoCourse;
  delete row.dataBytes;
  row.dataBytes=new TextEncoder().encode(JSON.stringify(row)).byteLength;
  return tx('readwrite',s=>{
   let result={saved:false,confirmed:false};
   const q=s.get(row.id);
   q.onsuccess=()=>{
    const old=q.result;
    if(old){
     if(old.pendingUntil && !pendingUntil && old.localScope===localScope &&
        old.source==='own' && old.carModel===row.carModel && old.carKey===row.carKey &&
        old.direction===row.direction && old.date===row.date && !row.estimated &&
        Math.abs(old.duration-row.duration)<=0.25 &&
        (identity(old)===identity(row)||row.finishMethod===DDRaceContext.gameMethod(old.duration))){
      // Only a new live checkpoint can be finalised. No imported flag survives clean().
      s.put(row).onsuccess=()=>{result={saved:true,confirmed:true,changed:true,shareable:!!row.demoCourse};};
      return;
     }
     if(switched || !view.owns(old) || old.source!=='own'||old.carModel!==row.carModel||
        old.direction!==row.direction||Math.abs(old.duration-row.duration)>1){result={conflict:true};return;}
     if(!old.estimated||row.estimated){
      if(!old.estimated&&!row.estimated&&identity(old)!==identity(row)){result={conflict:true};return;}
      result={saved:true,confirmed:!old.estimated,changed:false};return;
     }
     row.localScope=old.localScope;
     delete row.demoCourse;
    }
    s.put(row).onsuccess=()=>{result={saved:true,confirmed:!row.estimated,changed:true,shareable:!!row.demoCourse};};
   };
   return {get result(){return result;}};
  });
 }
 // Scan one model (including aliases) after a finish. Never collect full
 // histories in memory or pass the points to the sharing UI.
 async function demoCandidates(sameModel, explain=false, includeLocalRecords=false){
   const view=await scope();
   return tx('readonly',s=>{
     const rows=[],index=s.index('car');
     function scan(cursor){
       cursor.onsuccess=()=>{
         const c=cursor.result;if(!c)return;
         const raw=c.value, r=visible(raw,view);
         if(!r){c.continue();return;}
         // Pre-upgrade measurements still set a local PB. Never restore the
         // share marker removed by visible(), including for a manual upload.
         const localCourse=includeLocalRecords&&!raw.localScope?raw.demoCourse:undefined;
         if(r.demoCourse || localCourse || (explain && r.source==='own' && ['uphill','downhill','highway'].includes(r.direction))){
           const {id,demoCourse,carModel,carName,date,source,failed,estimated,resetCount,duration,captureVersion,integrity}=r;
           const {finishedAt,weekId,bop,bopChanges}=r;
           rows.push({finishedAt,weekId,bop,bopChanges,id,demoCourse,localCourse,carModel,carName,date,source,failed,estimated,resetCount,duration,captureVersion,integrity,
             ...(explain?{direction:r.direction,start:r.startMethod,finish:r.finishMethod,hasKey:Number.isFinite(r.carKey),
               route:r.direction==='downhill'&&!demoCourse?DDRoute.classify(r,true):null}:{})});
         }
         c.continue();
       };
     }
     if(!sameModel)scan(s.openCursor());
     else{
       const models=index.openKeyCursor(null,'nextunique');
       models.onsuccess=()=>{
         const c=models.result;if(!c)return;
         if(sameModel(c.key))scan(index.openCursor(c.key));
         c.continue();
       };
     }
     return {get result(){return rows;}};
   });
 }
 // Keep raw frames in IndexedDB. Retain only the compact entries for the chooser.
 async function pickerEntries(includeModel,select){
   const view=await scope();
   return tx('readonly',s=>{
     const entries=[],index=s.index('car');
     // Skip unrelated models before decoding their recordings.
     const keys=index.openKeyCursor(null,'nextunique');
     keys.onsuccess=()=>{
       const key=keys.result;
       if(!key)return;
       if(!includeModel(key.key)){key.continue();return}
       const cursor=index.openCursor(key.key);
       cursor.onsuccess=()=>{
         const c=cursor.result;
         if(!c){key.continue();return}
         const row=visible(c.value,view);
         const item=row&&select(row);
         if(item)entries.push(item);
         c.continue();
       };
     };
     return {get result(){return entries;}};
   });
 }
 return {scope,restoreAppearance,changePairing:(...args)=>protectedChange(()=>changePairing(...args)),
  confirmOwner:(...args)=>protectedChange(()=>confirmOwner(...args)),pickerEntries,list,portable,demoCandidates,get,forCar,clean,addMany,assign,model,metadata,nameOwn,remove,retention,saveLive};
})();
