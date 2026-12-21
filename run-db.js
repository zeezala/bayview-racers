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
  const data=await chrome.storage.local.get([boardKey,bookKey]);
  const profile=profileOf(data[boardKey]), link=profile?.link??null;
  if(expectedLink!==undefined && expectedLink!==link)throw Error('Profile changed. Reopen the database.');
  const book=data[bookKey]||{}, guest=book.guest||firstGuest;
  const owner=profile?identityOf(profile):guest;
  const capture=link??(guest===firstGuest?null:guest);
  // Pre-upgrade rows have no verifiable owner. They remain local, never
  // authorise an upload and do not follow a switch to another account.
  const legacy=book.legacy===undefined || book.legacy===(profile?owner:null);
  const owns=row=>row.localScope
    ? row.localScope===owner || book.claims?.[row.localScope]===owner
    : legacy;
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
  const {localScope,...data}=row;
  if(!localScope)delete data.demoCourse;
  return data;
 }
 function portable(row){const {localScope,demoCourse,...run}=row;return run;}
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
  return rows.map(row=>visible(row,view)).filter(Boolean);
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
   if(out.bop&&r.bopChanges){
    const changes=DDRaceContext.history(out.bop,r.bopChanges);
    if(changes.length)out.bopChanges=changes;
   }
  }
  return out;
 }
 function clean(r,source){const error=runError(r);if(error)throw Error('Invalid run: '+error+' ('+String(r?.id).slice(0,100)+')');const schema=typeof DDFeed!=='undefined'?DDFeed:null;const hasTelemetry=schema?schema.validate(r.telemetry,r.telemetryColumns):Array.isArray(r.telemetry)&&r.telemetry.length<=60000&&r.telemetry.every(p=>Array.isArray(p)&&p.length===28&&p.every(v=>v===null||Number.isFinite(v)));return {...raceFields(r),...(r.integrity!==undefined?{integrity:r.integrity}:{}),estimated:r.estimated===true,captureVersion:typeof r.captureVersion==='string'?r.captureVersion.slice(0,40):null,powerW:Number.isFinite(r.powerW)&&r.powerW>0?r.powerW:null,carInfo:schema?schema.info(r.carInfo):null,analysisComparison:comparison(r.analysisComparison),id:r.id,carModel:model(r.carModel),carKey:Number.isFinite(r.carKey)?r.carKey:null,direction:r.direction,duration:r.duration,points:r.points,failed:!!r.failed,resetCount:Number.isFinite(r.resetCount)?Math.max(0,r.resetCount):0,source,carName:typeof r.carName==='string'?r.carName.slice(0,80):'',driver:typeof r.driver==='string'?r.driver.slice(0,80):'',date:typeof r.date==='string'?r.date.slice(0,40):null,startMethod:String(r.startMethod||'').slice(0,100),finishMethod:String(r.finishMethod||'').slice(0,100),telemetry:hasTelemetry?r.telemetry:undefined,telemetryColumns:hasTelemetry?r.telemetryColumns:undefined};}
 // One read/write transaction serializes imports and live saves. Old rows were indexed
 // during migration without deleting or changing their IDs. Existing duplicates are not removed.
 async function addMany(rows,{restore=false,replace=false,expectedLink}={}){
  if(typeof DDIntegrity!=='undefined')for(const r of rows)if(await DDIntegrity.verify(r)==='mismatch')
    throw Error('Integrity mismatch: '+r.id+' — import cancelled; existing runs unchanged.');
  const view=await scope({expectedLink});
  const prepared=rows.filter(r=>!/^default-corolla-(uphill|downhill)-v1$/.test(r.id)).map(r=>{
   const row={...portable(r),localScope:view.owner,fingerprint:fingerprint(r)};
   delete row.dataBytes;
   row.dataBytes=new TextEncoder().encode(JSON.stringify(row)).byteLength;
   return row;
  });
  return tx('readwrite',s=>{
   const report={added:0,duplicates:0,conflicts:0,promoted:0,idMap:Object.create(null)};
   const idx=s.index('fingerprint');
   let i=0;
   const same=(a,b)=>a.direction===b.direction&&a.duration===b.duration&&identity(a)===identity(b);
   function duplicate(r,old){
    report.duplicates++;
    report.idMap[r.id]=old.id;
    if(restore&&r.source==='own'&&old.source==='imported'){
     report.promoted++;
     const promoted={...old,source:'own',driver:r.driver||old.driver,carModel:r.carModel==='UNKNOWN'?old.carModel:r.carModel,carName:r.carName||old.carName};
     s.put(promoted).onsuccess=next;
    }else next();
   }
   function next(){
    if(i>=prepared.length)return;
    const r=prepared[i++];
    const q=s.get(r.id);
    q.onsuccess=()=>{
     const old=q.result;
     if(old){
      if(view.owns(old)&&same(r,old))duplicate(r,old);
      else if(replace)s.transaction.abort();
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
   if(replace){
    const scan=s.openCursor();
    scan.onsuccess=()=>{
     const c=scan.result;
     if(!c){next();return;}
     if(view.owns(c.value))c.delete();
     c.continue();
    };
   }else next();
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
 async function saveLive(r,captureLink){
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
  if(switched)delete row.demoCourse;
  delete row.dataBytes;
  row.dataBytes=new TextEncoder().encode(JSON.stringify(row)).byteLength;
  return tx('readwrite',s=>{
   let result={saved:false,confirmed:false};
   const q=s.get(row.id);
   q.onsuccess=()=>{
    const old=q.result;
    if(old){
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
 return {scope,changePairing,confirmOwner,pickerEntries,list,portable,demoCandidates,get,forCar,clean,addMany,assign,model,metadata,nameOwn,remove,retention,saveLive};
})();
