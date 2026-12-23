/* Bayview Racers results, consent and racing references. */
const DDShareDemo = (() => {
  'use strict';
  const key = 'bvrSeason1Offline';
  const nickname = 'Nova';
  const boardKey = 'bvrSeason1Board';
  // The comparison picker loads only the pure analysis helpers, never the vault.
  const vault = typeof createPairingVault === 'function' ? createPairingVault(boardKey) : null;
  const bestKey = boardKey + 'BestsV1';
  const conflictKey = boardKey + 'OwnerConflictV1';
  const bvr = null;
  const dev = 'https://bvracers.xyz/extension/';
  const endpoint = profile => profile?.dev === true ? dev : bvr;
  function analysisTrace(run, durations) {
    const cols = run.telemetryColumns || [];
    const highway=run.direction==='highway';
    const [ts,gas,brake,nitrous] = ['receivedMs','throttle','brake','nitrousOn'].map(k=>cols.indexOf(k));
    const feed = (run.telemetry || []).filter(r=>Number.isFinite(r[ts]));
    let i=0, total=0, last=0;
    const splits=(highway?[run.duration]:durations).map(s=>{
      total+=s;
      const end=Math.round(total*1000), duration=end-last;
      last=end;
      return duration;
    });
    const points=[];
    const step=Math.max(90,Math.ceil(last/1800));
    for(const [seconds,x,y,,speed] of run.points){
      const t=Math.round(seconds*1000), prev=points.at(-1);
      if(t<0||t>last||t<=prev?.[0])continue;
      while(i+1<feed.length && Math.abs(feed[i+1][ts]-t)<Math.abs(feed[i][ts]-t))i++;
      const r=feed[i];
      const mode=r && Math.abs(r[ts]-t)<=150 && Number.isFinite(r[gas]) && Number.isFinite(r[brake])
        ? Number(r[gas]>0.1)+2*Number(r[brake]>0.1) : -1;
      const nos=highway && r && Math.abs(r[ts]-t)<=150 && [0,1].includes(r[nitrous]) ? r[nitrous] : -1;
      if(prev && t!==last && t-prev[0]<step && prev[4]===mode && (!highway||prev[5]===nos))continue;
      const point=[t,Math.round(x*10),Math.round(y*10),Math.round(speed*3.6),mode];
      if(highway)point.push(nos);
      points.push(point);
    }
    if(points.at(-1)?.[0]!==last)throw Error('Incomplete analysis');
    // Keep the finish and the start even for unusually frequent pedal changes.
    const sampled=points.length<=2400?points:Array.from({length:2400},(_,i)=>
      points[Math.round(i*(points.length-1)/2399)]);
    return highway?{points:DDHighway.anchorTrace(run,sampled)}:{points:sampled,splits};
  }

  async function traceFor(run) {
    if(run.direction==='highway')return analysisTrace(run);
    const data=await loadTrack();
    const sectors=DeadfallTiming.sectors(run,data.config.tracks[run.direction].gates);
    if(!sectors.valid)throw Error('Missing sectors');
    return analysisTrace(run,sectors.splits);
  }

  async function checkBlock(response) {
    if(response.status===403 && (await response.json().catch(()=>null))?.reason==='DRIVER_BLOCKED')
      throw Error('DRIVER_BLOCKED');
  }

  const uploadPaused = code => code==='UPLOADS_PAUSED' || code==='PUBLIC_CONSENT_REQUIRED';

  // DD-243. A positive offset means the device is ahead of Website. This
  // sample is diagnostic only. Never change a finish timestamp or race week.
  const validTime=ms=>Number.isSafeInteger(ms)&&ms>0&&ms<8640000000000000;
  function clockError(wait){
    return Object.assign(Error('CLOCK_SKEW'),{reason:'CLOCK_SKEW',transient:true,retryAfter:wait});
  }

  async function boardRequest(method, payload, value, resource='results', checkDriver=false, timeout=10000) {
    if(value.ownerConflict && method!=='GET')throw Error('Profile changed.');
    const headers = {'X-Demo-Player': 'local'};
    const options = {method, headers, credentials:'omit', redirect:'error',
      cache:'no-store', signal:AbortSignal.timeout(2500)};
    if (!value.profile?.dev) throw Error('Offline');
    let path;
    if (value.profile) {
      path = endpoint(value.profile) + resource;
      if(value.profile.dev) options.signal=AbortSignal.timeout(timeout);
      delete headers['X-Demo-Player'];
      headers['X-Delta-Device'] = await vault.deviceFor(value.profile);
    }
    if (method === 'POST') {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(payload);
    } else if (method === 'DELETE') {
      if (!Number.isSafeInteger(payload.id) || payload.id < 1 ||
          !/^[a-zA-Z0-9_-]{1,100}$/.test(payload.runId)) throw Error('Invalid result');
      path += '/' + payload.id;
      headers['X-Run-Id'] = payload.runId;
    }
    const sampleClock=value.profile?.dev&&method==='GET'&&resource==='results';
    const sentAt=sampleClock?Date.now():0;
    const start=sampleClock?performance.now():0;
    let response;
    try{response=await fetch(path, options)}
    catch(e){
      if(e.name==='TimeoutError'||e.name==='AbortError'||e.name==='TypeError'){
        e=Object.assign(Error('Leaderboard unavailable'),{transient:true,reason:e.name==='TypeError'?'NETWORK':'TIMEOUT'});
      }
      throw e;
    }
    if(sampleClock)value.bopDiagnostics=response.ok&&response.headers?.get?.('X-BVR-Bop-Diagnostics')==='1';
    if(sampleClock&&response.ok){
      const header=response.headers?.get?.('X-BVR-Server-Now-Ms');
      const serverNowMs=Number(header);
      if(/^\d+$/.test(header)&&validTime(serverNowMs)){
        const halfTrip=(performance.now()-start)/2;
        value.clock={serverNowMs,clockSkewMs:Math.round(sentAt+halfTrip-serverNowMs),
          clockUncertaintyMs:Math.ceil(halfTrip)};
      }
    }
    // Ordinary validation errors must not generate more attempts. Only a
    // specific, consistent refusal for this finish can defer an upload.
    if(response.status===400&&method==='POST'&&value.profile?.dev&&
       (resource==='results'||resource==='private')&&validTime(payload?.finishedAt)){
      const failure=await response.json().catch(()=>null);
      if(failure?.code==='CLOCK_SKEW'&&validTime(failure.serverNowMs)&&
         failure.retryAfterMs>0&&failure.retryAfterMs===payload.finishedAt-failure.serverNowMs)
        throw clockError(failure.retryAfterMs);
    }
    if (response.status===503) {
      const failure=await response.json().catch(()=>null);
      if(failure?.reason==='UPLOADS_PAUSED')
        throw Error(failure.code==='PUBLIC_CONSENT_REQUIRED' ? failure.code : 'UPLOADS_PAUSED');
    }
    if (checkDriver)await checkBlock(response);
    if (!response.ok) {
      const status=response.status;
      const wait=Number(response.headers.get('Retry-After'));
      throw Object.assign(Error('Local leaderboard unavailable'),{
        reason:'HTTP_'+status,transient:status===408||status===429||status>=500,
        retryAfter:Number.isFinite(wait)?Math.min(wait*1000,86400000):0
      });
    }
    if (method === 'DELETE') {
      if (response.status !== 204) throw Error('Withdrawal not confirmed');
      return;
    }
    try{return await response.json()}
    catch(e){
      if(e.name==='AbortError'||e.name==='TimeoutError'||e.name==='TypeError')
        throw Object.assign(Error('Incomplete response'),{transient:true,reason:e.name==='TypeError'?'NETWORK':'TIMEOUT'});
      throw e;
    }
  }

  const gridOfferKey=boardKey+'GridOfferV1';
  function canExtendReferences(board){
    const p=board?.profile;
    return !!(board?.enabled && board.automatic && board.withAnalysis && board.weeklyConsent &&
      board.highwayConsent && p?.dev && p.link && p.readRecords && p.shareRecords && !p.referenceScope);
  }
  function preparePairing(details) {
    // Retry on first use after an interrupted upgrade. No network request.
    return serial(async()=>{
      await vault.maintain();
      if(details?.reason!=='update')return;
      const data=await chrome.storage.local.get([boardKey,gridOfferKey]),board=data[boardKey];
      if(canExtendReferences(board)&&data[gridOfferKey]?.link!==board.profile.link)
        await chrome.storage.local.set({[gridOfferKey]:{link:board.profile.link,pending:true}});
    }).catch(() => {});
  }

  // Serialized across game tabs. A pending invitation is not a grant. Recheck
  // the live connection after the game establishes that the car is stationary.
  async function gridOffer(message){
    const data=await chrome.storage.local.get([boardKey,gridOfferKey]);
    const board=data[boardKey],offer=data[gridOfferKey];
    if(!canExtendReferences(board)||offer?.link!==board.profile.link||offer.link!==message.link)
      return {show:false};
    if(message.action==='claim'&&offer.pending===true){
      await chrome.storage.local.set({[gridOfferKey]:{link:offer.link,pending:false}});
      return {show:true};
    }
    if(message.action==='allow'&&offer.pending===false&&message.confirmed===true){
      const result=await settings({extendReferences:true,link:offer.link,confirmed:true,consentScope:broadScope});
      return {accepted:result.referenceScope===broadScope};
    }
    return {show:false};
  }
  const courses = new Set(['uphill', 'downhill-no-jump', 'downhill-with-jump','highway']);

  // Serialize captures, manual confirmations and preferences in this worker.
  // A failed operation must not block a later save.
  let pending = Promise.resolve();
  function serial(fn) {
    const next = pending.then(fn);
    pending = next.catch(() => {});
    return next;
  }

  function courseFor(run, evidence) {
    if (evidence !== 'panel-gate' || run.source !== 'own' || run.estimated ||
        run.failed || run.resetCount !== 0 || !Number.isFinite(run.carKey) ||
        run.carModel === 'UNKNOWN' || !run.captureVersion ||
        !run.points.every(p => p[6] === 0)) return null;
    if (run.direction === 'highway') return 'highway';
    if (run.direction === 'uphill') return 'uphill';
    if (run.direction !== 'downhill') return null;
    const variant = DDRoute.classify(run, true);
    if (variant === 'road') return 'downhill-no-jump';
    if (variant === 'jump') return 'downhill-with-jump';
    return null;
  }

  // Model only, irrespective of the numerical car key, power or setup.
  function modelKey(model, reported) {
    return DD1250Core.modelKey(model) || DD1250Core.modelKey(reported) || DD1250Core.carName(model).toLowerCase();
  }
  // A local preview keeps its old six-field result. Its storage key carries
  // the week, with unsuffixed keys reserved for the original Week 0.
  const slot = item => item.course + '|' + item.carKey + (item.weekId ? '|' + item.weekId : '');
  const receiptWeek = row => Number.isSafeInteger(row?.weekId) && row.weekId>=0 ? row.weekId : 0;

  // Receipts and moderation belong to this particular pairing, never a nickname.
  const lifetimeSlot = item => item.course + '|' + item.carKey + '|all';
  const confirmedMs = (value,item) => value.confirmed?.[slot(item)] ?? Infinity;
  function includeTime(times,item) {
    const key=slot(item);
    times[key]=Math.min(times[key]??Infinity,item.timeMs);
    if(item.weekId>0){
      const all=lifetimeSlot(item);
      times[all]=Math.min(times[all]??Infinity,item.timeMs);
    }
  }

  const sameIds=(a,b)=>a.size===b.size && [...a].every(id=>b.has(id));
  async function remember(value,times,rejected=value.rejected,privateRuns=value.privateRuns) {
    const previous=value.confirmed;
    if(previous && Object.keys(times).length===Object.keys(previous).length &&
       Object.keys(times).every(key=>previous[key]===times[key]) &&
       sameIds(value.rejected,rejected) && sameIds(value.privateRuns,privateRuns))return;
    Object.assign(value,{confirmed:times,rejected,privateRuns});
    // Storage failure must not turn a successful upload into a retry.
    try {
      await chrome.storage.local.set({[bestKey]:{link:value.profile.link,times,
        rejected:[...rejected],privateRuns:[...privateRuns]}});
    } catch { /* Rebuild from the next successful history read. */ }
  }

  // Called in the same queue as pairing and save. A complete history replaces
  // stale entries, including results that are no longer public.
  const validOwner=id=>Number.isSafeInteger(id)&&id>0;
  // Negotiate only on authenticated history reads. Never add a request or
  // block a private save just to report an optional diagnostic.
  let diagnosticLink;
  async function historyFor(value,{checkDriver=false,timeout=10000,report}={}){
    const {results,owner}=await boardRequest('GET',null,value,'results',checkDriver,timeout);
    if(!Array.isArray(results))throw Error('Missing receipts');
    if(value.profile?.dev && value.profile.link){
      // Older servers omit owner. An explicit conflict blocks all transfers
      // on that link, including direct analysis uploads, until reverified.
      if(owner===undefined && value.ownerConflict)throw Error('Profile changed.');
      if(owner!==undefined){
        if(!validOwner(owner)||(value.profile.owner!==undefined&&value.profile.owner!==owner)){
          if(!value.ownerConflict)await chrome.storage.local.set({[conflictKey]:value.profile.link});
          throw Error('Profile changed.');
        }
        if(value.profile.owner===undefined){
          // Seal the same device against the newly verified owner. Commit the
          // new pointer together with the library mapping, never ahead of it.
          const previous = value.profile;
          value.profile = await vault.save({...previous, owner}, await vault.deviceFor(previous),
            next => DDDB.confirmOwner(previous, owner, next.credentialId));
        }
        if(value.ownerConflict){
          await chrome.storage.local.set({[conflictKey]:null});
          value.ownerConflict=false;
        }
      }
      if(value.clock&&report){
        const {clockSkewMs,clockUncertaintyMs}=value.clock;
        Object.assign(report,{clockSkewMs,clockUncertaintyMs});
      }
      const times={}, rejected=new Set(), privateRuns=new Set();
      for(const row of results){
        // A decision can change without a new upload or a change to the best time.
        // Old servers omit the flag. Only explicit restoration clears a known rejection.
        if(typeof row?.runId==='string'){
          if(row.rejected===true || (row.rejected===undefined && value.rejected.has(row.runId)))
            rejected.add(row.runId);
          if(row.private)privateRuns.add(row.runId);
        }
        if(row?.active!==true || row.private || rejected.has(row.runId) || !courses.has(row.course) ||
           !Object.hasOwn(DD1250Core.models,row.carKey) ||
           !Number.isSafeInteger(row.timeMs) || row.timeMs<=0)continue;
        includeTime(times,{...row,weekId:receiptWeek(row)});
      }
      await remember(value,times,rejected,privateRuns);
      diagnosticLink=value.bopDiagnostics?value.profile.link:undefined;
    }
    return results;
  }

  // A direct re-pair may invalidate the old device immediately. Try to
  // identify an active legacy connection before replacing it. An unavailable
  // server must never prevent a disconnect or transfer the old garage.
  async function identifyBeforeDisconnect(value){
    if(value.profile?.dev && value.profile.link && value.profile.owner===undefined){
      try{await historyFor(value,{timeout:1500})}catch{}
    }
  }

  function candidate(row,course=row.demoCourse) {
    if (!courses.has(course) || row.source !== 'own' || row.failed ||
        row.estimated || row.resetCount !== 0 || !row.integrity?.digest) return null;
    const timeMs = Math.round(row.duration * 1000);
    if (!Number.isSafeInteger(timeMs) || timeMs <= 0) return null;
    const carKey=modelKey(row.carModel,row.carName);
    // Older, undated captures can only be eligible for the archive.
    const weekId = row.finishedAt==null ? 0 : DDWeek.of(row);
    if (row.finishedAt!=null && (!Number.isSafeInteger(row.finishedAt) || row.finishedAt<=0 ||
        row.finishedAt>=8640000000000000)) return null;
    return {
      runId: row.id, course, carKey, weekId,
      carName: Object.hasOwn(DD1250Core.models,carKey) ? DD1250Core.models[carKey] : DD1250Core.carName(row.carModel), timeMs, measurement: 'auto',
      captureVersion: row.captureVersion, nickname
    };
  }

  let releasePolicy;
  async function releases(){
    if(!releasePolicy){
      const response=await fetch(chrome.runtime.getURL('releases.json'));
      if(!response.ok)throw Error('Missing release policy');
      releasePolicy=await response.json();
    }
    return releasePolicy;
  }

  async function state(independent = false) {
    const data = await chrome.storage.local.get([key, boardKey, bestKey, conflictKey, retryKey, 'ddRunRevision']);
    const board = data[boardKey]?.enabled === true && data[boardKey]?.profile?.dev === true;
    const value = data[board ? boardKey : key];
    if (board && value.profile && Object.hasOwn(value.profile, 'device')) {
      // Reads of records and the batch entry point may run outside the write queue.
      if (independent) return serial(() => state());
      try { value.profile = await vault.migrate(value.profile); }
      catch {
        // Leave the original intact for a retry. Preserve local ownership, but
        // do not send plaintext credentials or write this temporary view back.
        const {device, credentialId, ...profile} = value.profile;
        value.profile = profile;
      }
    }
    // Older offline previews used lower-case display names as category keys.
    const posted = {};
    if (!board) for (const [key, entry] of Object.entries(value?.posted || {})) {
      const canonical = DD1250Core.modelKey(entry?.carKey);
      const weekId = Number(key.split('|')[2]) || 0;
      const id = canonical ? slot({...entry,carKey:canonical,weekId}) : key;
      if (!posted[id] || entry.timeMs < posted[id].timeMs) posted[id] = entry;
    }
    const needsConsent=board && !!value.profile?.dev && value.automatic===true &&
      (value.withAnalysis!==true || value.weeklyConsent!==true);
    const cache=board && value.profile?.dev && value.profile.link && data[bestKey]?.link===value.profile.link
      ? data[bestKey] : null;
    const rejected=new Set(cache?.rejected),privateRuns=new Set(cache?.privateRuns);
    const ownerConflict=board && !!value.profile?.link && data[conflictKey]===value.profile.link;
    return {board,queued:data[retryKey],ownerConflict,revision:data.ddRunRevision,highwayConsent:value?.highwayConsent===true, policy:board?await releases():null, profile:board ? value.profile : undefined, automatic:value?.automatic===true && !needsConsent, needsConsent, posted, confirmed:cache?.times, rejected, privateRuns};
  }

  async function settings(message) {
    const value = await state();
    if (Object.hasOwn(message,'connect') || (!value.board && !Object.hasOwn(message,'pairCode') && Object.hasOwn(message,'automatic')))
      throw Error('Connect your Bayview Racers profile first.');
    const link = value.profile?.link;
    const target = link ? {link,referenceScope:value.profile.referenceScope,stableOwner:validOwner(value.profile.owner),readRecords:!!value.profile.readRecords,shareRecords:!!value.profile.shareRecords,nickname:value.profile.nickname,dev:!!value.profile.dev,needsConsent:value.needsConsent,highwayConsent:value.highwayConsent} : {};
    if (link && !value.profile.credentialId && message.unpair !== true &&
        (message.recordOption || message.extendReferences || Object.hasOwn(message,'automatic') || Object.hasOwn(message,'pairCode')))
      throw Error('Device unavailable. Retry Website connection.');
    // A one-click choice in Website connection, never part of startup or an update.
    // Leave pairing, automatic uploads, receipts and the retry queue untouched.
    if(message.extendReferences===true){
      if(!link||link!==message.link||!target.dev||value.ownerConflict||!value.automatic||
         !target.highwayConsent||!target.readRecords||!target.shareRecords||
         message.confirmed!==true||message.consentScope!==broadScope||
         ['unpair','automatic','pairCode','recordOption','connect','allOnline'].some(k=>Object.hasOwn(message,k)))
        throw Error('Check Website connection before sharing more references.');
      if(target.referenceScope!==broadScope)await consentForBoard(value);
      return {...target,board:true,automatic:true,connected:true,referenceScope:broadScope};
    }
    if(message.recordOption){
      const option=message.recordOption;
      if(!['readRecords','shareRecords'].includes(option)||!link||link!==message.link||!target.dev||
        typeof message.enabled!=='boolean'||(message.enabled&&message.confirmed!==true))throw Error('Confirm website preference');
      const saved=(await chrome.storage.local.get(boardKey))[boardKey];
      if(saved?.profile?.link!==link)throw Error('Connection changed');
      saved.profile[option]=message.enabled;
      await chrome.storage.local.set({[boardKey]:saved});
      return settings({probe:message.probe});
    }
    if (Object.hasOwn(message, 'pairCode')) {
      const online = /^DEV-[A-F0-9]{20}$/.test(message.pairCode);
      if (!online || message.confirmed !== true || message.dev!==true)
        throw Error('Check the code.');
      await identifyBeforeDisconnect(value);
      const automatic=online && (!!message.expectedOwner || message.allOnline===true) && message.automatic===true && message.withAnalysis===true;
      const reply = await fetch((online?dev:bvr)+'pair', {
        method:'POST', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(online?10000:3000),
        headers:{'Content-Type':'application/json'},body:JSON.stringify({code:message.pairCode,...(message.expectedOwner?{expectedOwner:message.expectedOwner,expectedName:message.expectedName}:{})})
      });
      if(online)await checkBlock(reply);
      if (!reply.ok) throw Error('Code expired or invalid.');
      const {device,nickname,owner} = await reply.json();
      if (typeof device!=='string' || typeof nickname!=='string' ||
          !/^[A-Za-z0-9_-]{43}$/.test(device) || !/^[A-Za-z0-9_-]{2,20}$/.test(nickname))
        throw Error('Invalid profile.');
      const profile = {nickname,link:crypto.randomUUID(),dev:online};
      if(automatic && message.allOnline===true)profile.readRecords=profile.shareRecords=true;
      if(online){
        if(owner!==undefined&&!validOwner(owner))throw Error('Invalid profile.');
        if(message.expectedOwner!==undefined && (nickname!==message.expectedName ||
           (owner!==undefined && owner!==message.expectedOwner)))throw Error('Driver changed.');
        // Legacy web pairing already checks expectedOwner on the server.
        // Never deduce an owner from a nickname or from the code itself.
        const confirmed=owner??message.expectedOwner;
        if(validOwner(confirmed))profile.owner=confirmed;
      }
      await vault.save(profile, device, secured => DDDB.changePairing({
        enabled:true,automatic,withAnalysis:automatic,highwayConsent:automatic,weeklyConsent:automatic,
        profile:secured
      },{[bestKey]:null,[retryKey]:null,[statusKey]:null}));
      schedule([]);
      if(automatic&&message.allOnline&&message.consentScope===broadScope){
        try{await consentForBoard(await state(true))}catch{ /* Keep the narrower scope until the driver chooses to retry. */ }
      }
      return settings({probe:true});
    }
    if (message.unpair === true) {
      if (!link || link!==message.link || message.confirmed!==true) throw Error('Profile changed.');
      await identifyBeforeDisconnect(value);
      const device = await vault.deviceFor(value.profile).catch(() => null);
      await DDDB.changePairing({enabled:false,automatic:false},{[bestKey]:null,[retryKey]:null,[statusKey]:null});
      schedule([]);
      diagnosticLink=undefined;
      await vault.prune();
      // Always allow offline disconnect. The web profile can revoke an unreachable device.
      try {
        if (device) await fetch(endpoint(value.profile)+'pair', {method:'DELETE',credentials:'omit',redirect:'error',
          signal:AbortSignal.timeout(2500),headers:{'X-Delta-Device':device}});
      } catch {}
      return settings({});
    }
    if (Object.hasOwn(message, 'connect')) {
      if (link) throw Error('Disconnect Bayview Racers in HUD settings first.');
      if (typeof message.connect !== 'boolean' || (message.connect && message.confirmed !== true))
        throw Error('Confirm local leaderboard first.');
      await chrome.storage.local.set({[boardKey]: {enabled:message.connect, automatic:false}});
      return settings({});
    }
    if (Object.hasOwn(message, 'automatic')) {
      if (link !== message.link || value.board !== (message.board === true)) throw Error('Sharing destination changed');
      if (typeof message.automatic !== 'boolean' ||
          (message.automatic && (message.confirmed !== true || (value.profile?.dev && message.withAnalysis!==true)))) {
        throw Error('Confirm automatic sharing first.');
      }
      if(message.allOnline===true){
        if(!link||!value.profile?.dev)throw Error('Pair with your profile first.');
        target.readRecords=value.profile.readRecords=message.automatic;
        target.shareRecords=value.profile.shareRecords=message.automatic;
        if(!message.automatic){delete value.profile.referenceScope;delete target.referenceScope}
      }
      value.automatic = message.automatic;
      if(link){
        target.highwayConsent=value.automatic;
        target.needsConsent=false;
      }
      await chrome.storage.local.set(value.board ?
        {...(!value.automatic?{[retryKey]:null,[statusKey]:null}:{}),[boardKey]: {enabled:true, automatic:value.automatic, highwayConsent:value.automatic, weeklyConsent:value.automatic, withAnalysis:!!value.profile?.dev && value.automatic, ...(link?{profile:value.profile}:{})}} :
        {[key]: {automatic:value.automatic, posted:value.posted}});
      if(value.board&&!value.automatic)schedule([]);
      if(message.allOnline&&value.automatic&&message.consentScope===broadScope){
        try{await consentForBoard(value);target.referenceScope=value.profile.referenceScope=broadScope}
        catch{ /* No acknowledgement means no broader consent. */ }
      }
    }
    if (message.probe === true && value.board) {
      try {
        await historyFor(value);
        if(link)target.stableOwner=validOwner(value.profile.owner);
        return {...target,board:true,automatic:value.automatic,connected:true};
      } catch {
        return {...target,board:true,automatic:value.automatic,connected:false};
      }
    }
    return {...target,automatic: value.automatic, board:value.board};
  }

  // Shared slots never regress, including when the player deletes a local PB.
  function eligible(item, value) {
    if(value.rejected.has(item.runId))return null;
    if(item.course==='highway'&&!value.profile?.dev)return null;
    if (value.board) {
      if (value.policy?.uploadBuilds && !value.policy.uploadBuilds.includes(item.captureVersion)) return null;
      if (!Object.hasOwn(DD1250Core.models,item.carKey) || !DDRelease.accepts(value.policy,item.captureVersion) ||
          item.timeMs > 3600000 || !/^[a-zA-Z0-9_-]{1,100}$/.test(item.runId)) return null;
      return {...item, nickname:value.profile?.nickname || 'Delta', link:value.profile?.link, dev:!!value.profile?.dev, board:true, automatic:value.automatic && (item.course!=='highway'||value.highwayConsent), shared:false};
    }
    const old = value.posted[slot(item)];
    if (old && old.timeMs <= item.timeMs && old.runId !== item.runId) return null;
    return {...item, shared: old?.runId === item.runId, automatic: value.automatic};
  }

  function exclusion(row, item, policy) {
    if(row.resetCount || row.failed)return 'Reset or unfinished run';
    if(row.estimated || /Confirmed official/i.test(row.finish))return 'Estimated or manually confirmed time';
    if(!DDRelease.accepts(policy,row.captureVersion) || (policy?.uploadBuilds && !policy.uploadBuilds.includes(row.captureVersion)))return 'Unsupported capture version';
    if(!row.hasKey)return 'Missing car identifier';
    if(!DD1250Core.modelKey(row.carModel)&&!DD1250Core.modelKey(row.carName))return 'Unknown model · '+row.carModel;
    if(!row.integrity?.digest)return 'Original capture missing';
    if(!row.demoCourse){
      if(/Guarded|fallback/i.test(row.start))return 'Backup start · no confirmed race clock';
      if(row.direction==='downhill'){
        if(!['jump','road'].includes(row.route))return 'Jump or road could not be determined';
        const route=row.route==='road'?'No jump':'With jump';
        return route+' detected · original sharing confirmation missing. Record a new clean run.';
      }
      return 'No original sharing marker · start, finish or telemetry not confirmed';
    }
    return item?'Unsupported time or run ID':'Incomplete result';
  }

  function skippedRun(row,reason) {
    const key=modelKey(row.carModel,row.carName);
    const carName=Object.hasOwn(DD1250Core.models,key)?DD1250Core.models[key]:DD1250Core.carName(row.carModel,row.carName);
    return {runId:row.id,weekId:DDWeek.of(row),carName,course:row.demoCourse||row.direction,
      timeMs:Math.round(row.duration*1000),reason,date:row.date};
  }

  function latestExclusions(excluded) {
    excluded.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    const latest=new Map();
    for(const row of excluded){
      const key=row.carName+'|'+row.course+'|'+row.weekId;
      if(!latest.has(key))latest.set(key,row);
    }
    return [...latest.values()];
  }

  function matchesReceipt(item,receipt) {
    return receipt && receiptWeek(receipt)===item.weekId && receipt.course===item.course &&
      receipt.carKey===item.carKey && receipt.timeMs===item.timeMs;
  }

  // Metadata is enough to order contenders, but a digest being present does
  // not mean the underlying capture still matches it. Verify only contenders
  // and reuse the result within this one scan, never across worker calls.
  async function intact(row,checks) {
    if(checks.has(row.id))return checks.get(row.id);
    const run=await DDDB.get(row.id);
    const valid=!!run && run.duration===row.duration && run.demoCourse===row.demoCourse &&
      run.integrity?.digest===row.integrity?.digest && await DDIntegrity.verify(run)==='matched' &&
      courseFor(run,'panel-gate')===(row.demoCourse||row.localCourse);
    checks.set(row.id,valid);
    return valid;
  }

  async function bests(value, model, {newlySavedId, excluded, explainHistory, attempts, savedRows, checks=new Map()}={}) {
    const selected = new Map();
    // Unknown internal IDs may still carry a recognized display name.
    const sameModel = model ? other => !DD1250Core.modelKey(other) || modelKey(other) === model : null;
    const candidates = savedRows ?? await DDDB.demoCandidates(sameModel, !!excluded);
    const rows = model ? candidates.filter(r => modelKey(r.carModel,r.carName) === model) : candidates;
    const current=newlySavedId && rows.find(row=>row.id===newlySavedId);
    if(newlySavedId&&!current)return [];
    const currentWeek=current && DDWeek.of(current);
    if(!savedRows)rows.sort((a,b)=>a.duration-b.duration);
    for (const row of rows) {
      if(row.demoCourse==='highway'&&!value.profile?.dev)continue;
      if(current && (row.demoCourse!==current.demoCourse || DDWeek.of(row)!==currentWeek ||
         Math.round(row.duration*1000)>Math.round(current.duration*1000)))continue;
      // Private history (including archived beta results) may still be a
      // local PB. It cannot be promoted or block a new public submission.
      if(value.privateRuns.has(row.id) || value.rejected.has(row.id)){
        if(explainHistory && excluded)excluded.push(skippedRun(row,value.rejected.has(row.id)?'Rejected by the leaderboard':'Already in private history'));
        continue;
      }
      const item = candidate(row);
      const previous = item && selected.get(slot(item));
      if(!attempts && previous && previous.timeMs<item.timeMs)continue;
      if (!item || (value.board && !eligible(item,value)) || !await intact(row,checks)) {
        if(excluded)excluded.push(skippedRun(row,checks.get(row.id)===false?'Original capture no longer matches':exclusion(row,item,value.policy)));
        continue;
      }
      if(attempts)attempts.push({...eligible(item,value),date:row.date});
      if(current && row.id!==newlySavedId)return [];
      // The first set time wins millisecond ties, even after a worker restart.
      const posted = value.posted[slot(item)]?.runId;
      if (!previous || item.timeMs < previous.timeMs ||
          (item.timeMs === previous.timeMs && previous.runId !== posted &&
           (item.runId === posted || row.date < previous.date))) {
        selected.set(slot(item), {...item, date: row.date});
      }
    }
    return [...selected.values()].map(({date, ...item}) => eligible(item, value)).filter(Boolean);
  }

  // Independent of the lightweight, mandatory public analysis. Only a
  // second, explicitly authorised request can contain the full trajectory.
  const refColumns=['receivedMs','x','y','z','speed','throttle','brake','resets','impacts','impactDv','impactSpeed','impactWith','nitrousOn'];
  function fullReference(run){
    const idx=refColumns.map(k=>run.telemetryColumns.indexOf(k));
    if(run.points.length>16000||run.telemetry.length>16000)throw Error('Recording too large');
    return {version:1,points:run.points.map(([t,...rest])=>[t*1000,...rest]),
      telemetry:run.telemetry.map(row=>idx.map((i,j)=>j===12&&run.direction!=='highway'?null:row[i]??null))};
  }
  function referenceSupported(value,run){
    return value.policy?.referenceBuilds?.includes(run.captureVersion) ??
      (run.captureVersion===chrome.runtime.getManifest().version);
  }
  const broadScope='leaderboard-v1';
  async function consentForBoard(value){
    const reply=await boardRequest('POST',{consent:true,consentScope:broadScope},value,'reference/consent');
    if(reply?.confirmed!==true)throw Error('Telemetry consent not confirmed. Retry in Website connection.');
    const saved=(await chrome.storage.local.get(boardKey))[boardKey];
    if(!value.profile?.link||saved?.profile?.link!==value.profile.link||!saved.profile.shareRecords)
      throw Error('Connection changed');
    saved.profile.referenceScope=broadScope;
    await chrome.storage.local.set({[boardKey]:saved});
  }
  function stableBop(run){
    const first=DDRaceContext.clean(run.bop);
    if(!first)return null;
    const steps=run.bopChanges??[];
    if(!Array.isArray(steps)||steps.length>16)return null;
    for(const entry of steps){
      const step=DDRaceContext.clean(entry?.bop);
      if(!step||!Number.isSafeInteger(entry.frame)||entry.frame<0)return null;
      if(['active','engine','mass','yaw','nos','governorOff'].some(k=>first[k]!==step[k]))return false;
    }
    return true;
  }
  async function leaderboard(message){
    const value=await state(true),profile=value.profile;
    if(!profile?.dev||!profile.link||value.ownerConflict)throw Error('Connect account first.');
    const {course,carKey,weekId,id}=message,detail=message.type==='dd-leaderboard-reference';
    const positive=n=>Number.isSafeInteger(n)&&n>0;
    const week=n=>Number.isSafeInteger(n)&&n>=0;
    if(!courses.has(course)||!Object.hasOwn(DD1250Core.models,carKey)||
      !(weekId===null||week(weekId))||detail&&!positive(id))throw Error('Invalid leaderboard selection');
    const filter={course,carKey,weekId};
    let data;
    try{
      data=await boardRequest('POST',detail?{...filter,id}:filter,value,detail?'leaderboard/reference':'leaderboard');
    }catch(e){
      if(['HTTP_409','HTTP_404'].includes(e.reason))throw Error('Result changed or telemetry no longer shared.');
      throw Error('Leaderboard unavailable. Check your connection.');
    }
    const current=await state(true);
    if(current.ownerConflict||current.profile?.link!==profile.link||!current.profile.dev)throw Error('Connection changed');
    if(data?.course!==course||data.carKey!==carKey||data.weekId!==weekId||!week(data.currentWeek)||data.currentWeek>10000)
      throw Error('Leaderboard changed');
    function clean(r){
      if(!positive(r?.id)||!positive(r.rank)||!positive(r.timeMs)||!week(r.weekId)||
         (weekId===null?r.weekId===0:r.weekId!==weekId)||typeof r.driver!=='string'||
         typeof r.mine!=='boolean'||typeof r.hasReference!=='boolean')throw Error('Invalid leaderboard row');
      return {id:r.id,driver:r.driver.slice(0,40),timeMs:r.timeMs,rank:r.rank,weekId:r.weekId,
        mine:r.mine,hasReference:r.hasReference,bop:DDRaceContext.clean(r.bop),
        bopStable:typeof r.bopStable==='boolean'?r.bopStable:null};
    }
    if(!detail)return {...filter,currentWeek:data.currentWeek,rows:data.rows.map(clean)};
    const row=clean(data.row);
    if(row.id!==id||!row.hasReference||!data.reference)throw Error('Result changed or telemetry no longer shared.');
    return {...filter,currentWeek:data.currentWeek,row,reference:data.reference};
  }
  async function sendReference(value,item,run,id){
    const {runId,course,carKey}=item;
    const reference=fullReference(run);
    if(JSON.stringify(reference).length>1450000)throw Error('Recording too large');
    const reply=await boardRequest('POST',{id,runId,course,carKey,consent:true,reference,
      ...(value.profile.referenceScope===broadScope?{consentScope:broadScope,bopStable:stableBop(run)}:{})},value,'reference/share');
    if(reply.shared!==true||reply.id!==id)throw Error('Reference not confirmed');
  }
  async function records(message){
    const value=await state(true);
    const profile=value.profile;
    if(!profile?.dev||!profile.link||!profile.readRecords)return {disabled:true};
    const {course,carKey,id,weekId,scope}=message;
    if(!courses.has(course)||!Object.hasOwn(DD1250Core.models,carKey))throw Error('Invalid category');
    const read=message.type==='dd-record-read';
    if(read&&(!Number.isSafeInteger(id)||!Number.isSafeInteger(weekId)||!['weekly','allTime'].includes(scope)))throw Error('Invalid selection');
    const result=await boardRequest('POST',read?{course,carKey,id,weekId,scope}:{course,carKey},value,read?'reference':'records');
    const current=(await state(true)).profile;
    if(current?.link!==profile.link||!current.readRecords)return {disabled:true};
    if(result.course!==course||result.carKey!==carKey||!Number.isSafeInteger(result.weekId)||
       read&&(result.id!==id||result.weekId!==weekId||result.scope!==scope))throw Error('Changed category');
    return result;
  }

  // Only the authenticated result receipt can establish a global standing.
  // Never guess a placement from the local database or the two Ready leaders.
  function standing(ladder, weekId) {
    if (!ladder || ladder.weekId!==weekId || !Number.isSafeInteger(weekId) || weekId<1) return;
    const valid = row => row && Number.isSafeInteger(row.rank) && Number.isSafeInteger(row.total)
      && row.rank>0 && row.total>=row.rank && typeof row.record==='boolean'
      && (!row.record || row.rank===1)
      ? {rank:row.rank,total:row.total,record:row.record} : null;
    const weekly=valid(ladder.weekly), allTime=valid(ladder.allTime);
    if (weekly || allTime) return {weekId,weekly,allTime};
  }

  async function post(item, value, run, resource='results', onReceipt) {
    if (item.shared) return;
    const {runId, course, carKey, timeMs, measurement, captureVersion} = item;
    const result = {runId, course, carKey, timeMs, measurement, captureVersion};
    if (value.board) {
      if(value.profile?.dev){
        result.trace=await traceFor(run);
        // A delayed upload always belongs to the original finish. Legacy
        // captures have no finish timestamp and keep the seven-field body.
        if(run.finishedAt!=null){
          if(DDWeek.id(run.finishedAt)!==item.weekId)throw Error('Incorrect capture week');
          result.finishedAt=run.finishedAt;
          result.weekId=item.weekId;
          result.bop=DDRaceContext.clean(run.bop);
          if(!result.bop&&value.bopDiagnostics&&DDRaceContext.missingReason(run.bopReason))
            result.bopReason=run.bopReason;
        }
      }
      const reply = await boardRequest('POST', result, value, resource);
      if(value.profile?.dev && reply.hasTrace!==true)throw Error('Analysis not confirmed');
      if (reply.active !== true || !Number.isSafeInteger(reply.id)) throw Error('Not active');
      if(resource==='results' && value.profile?.dev && value.profile.link){
        const times={...value.confirmed};
        includeTime(times,item);
        await remember(value,times);
        // A manual recovery or faster finish supersedes any queued attempt.
        if(value.queued?.some(q=>q.slot===slot(item)&&q.timeMs>=item.timeMs)){
          const queue=await readQueue().catch(()=>[]);
          await writeQueue(queue.filter(q=>q.slot!==slot(item)||q.timeMs<item.timeMs)).catch(()=>{});
        }
      }
      const ladder=resource==='results' && value.profile?.dev && standing(reply.ladder,item.weekId);
      const receipt=ladder ? {ladder} : {};
      onReceipt?.(receipt);
      if(resource==='results'&&value.profile?.dev&&value.profile.shareRecords===true&&
         referenceSupported(value,run)){
        try{await sendReference(value,item,run,reply.id)}
        catch{ return {...receipt,referenceFailed:true}; }
      }
      return receipt;
    }
    value.posted[slot(item)] = result;
    await chrome.storage.local.set({[key]: {automatic:value.automatic,posted:value.posted}});
  }

  async function uploadCandidate(value,current,run,rows,checks) {
    if (!value.board) return null;
    const best = (await bests(value, current.carKey, {
      newlySavedId:run.id, savedRows:rows, checks
    })).find(item => item.runId === run.id);
    return best?.shared ? null : best;
  }

  // A retry is tied to one failed automatic capture. Never turn a reconnect,
  // an update or a manual upload into an upload of the rest of the garage.
  const retryKey=boardKey+'AutoRetryV1', statusKey=boardKey+'AutoStatusV1';
  const delays=[5000,12000,24000];
  let retryTimer;
  function schedule(queue){
    clearTimeout(retryTimer);
    const next=queue[0];
    if(next)retryTimer=setTimeout(()=>serial(retryNext).catch(()=>{}),Math.max(0,next.due-Date.now()));
  }

  async function readQueue(){
    const list=(await chrome.storage.local.get(retryKey))[retryKey];
    return Array.isArray(list)?list.filter(job=>job && typeof job.link==='string' &&
      typeof job.runId==='string' && Number.isFinite(job.due) && job.expires>Date.now() &&
      Number.isInteger(job.attempt) && job.attempt>=0 && job.attempt<delays.length):[];
  }
  async function writeQueue(queue,status){
    queue.sort((a,b)=>a.due-b.due);
    await chrome.storage.local.set({[retryKey]:queue,...(status?{[statusKey]:status}:{})});
    schedule(queue);
  }
  function resumeRetries(){
    // MV3 may discard a sleeping worker. Load persisted deadlines once on wake.
    return serial(async()=>schedule(await readQueue())).catch(()=>{});
  }
  function failureCode(e){
    return uploadPaused(e?.message)?e.message:e?.message==='DRIVER_BLOCKED'?'BLOCKED':
      e?.message==='Profile changed.'?'PROFILE_CHANGED':e?.reason||'UNCONFIRMED';
  }
  function defer(job,error,report){
    if(!error.transient||job.attempt>=delays.length)return false;
    const wait=Math.max(delays[job.attempt],error.retryAfter||0);
    job.due=Date.now()+wait;
    if(job.due>=job.expires)return false;
    if(error.reason==='CLOCK_SKEW'){
      // Website explicitly refused this POST. A receipt found before the
      // next attempt belongs to a separate successful recovery.
      job.stage='clock';
      job.waitForFinish=true;
    }
    report.retryAfterMs=wait;
    return true;
  }
  async function enqueue(item,value,error,stage,report){
    if(!value.profile?.dev||!item.link||!item.automatic||!error.transient)return false;
    const queue=await readQueue(), now=Date.now();
    const job={link:item.link,owner:value.profile.owner,runId:item.runId,slot:slot(item),
      timeMs:item.timeMs,reference:value.profile.shareRecords===true,stage,
      attempt:0,expires:now+86400000};
    if(!defer(job,error,report))return false;
    const rest=queue.filter(q=>q.link===job.link&&q.slot!==job.slot);
    await writeQueue([...rest,job]);
    return true;
  }

  async function retryResult(job,status){
    const value=await state(), profile=value.profile;
    if(!profile?.dev||profile.link!==job.link||!value.automatic||value.ownerConflict||
       (job.owner!==undefined&&job.owner!==profile.owner))return 'cancelled';
    // Lookup by original ID in the active owner's garage. No track samples,
    // pairing credentials or other driver's data are copied into the queue.
    const run=await DDDB.get(job.runId), current=run&&candidate(run);
    if(!current||slot(current)!==job.slot||current.timeMs!==job.timeMs||
       !eligible(current,value)?.automatic||await DDIntegrity.verify(run)!=='matched')return 'cancelled';
    const receipts=await historyFor(value,{checkDriver:true,report:status});
    const known=receipts.find(r=>r.runId===job.runId);
    if(known){
      if(!known.active||known.private||known.rejected||known.timeMs!==current.timeMs||
         (known.finishedAt!==undefined&&known.finishedAt!==run.finishedAt)||
         slot({...known,weekId:receiptWeek(known)})!==job.slot)return 'cancelled';
      // A POST may have reached Website even though its reply timed out.
      // Complete only the missing optional reference, never POST the time twice.
      // The history query returns SQLite EXISTS (0/1), newer responses may use booleans.
      if(job.stage==='upload'&&job.reference&&profile.shareRecords&&(known.hasTrace===true||known.hasTrace===1)&&
         !known.hasReference&&Number.isSafeInteger(known.id)&&referenceSupported(value,run)){
        try{await sendReference(value,current,run,known.id)}catch{return 'reference-failed'}
      }
      return 'shared';
    }
    if(current.timeMs>=confirmedMs(value,current))return 'superseded';
    const best=await uploadCandidate(value,current,run);
    if(!best?.automatic)return 'superseded';
    // The local clock may jump forward. Only defer again for a
    // previously confirmed CLOCK_SKEW, and only after checking receipts.
    if(job.stage==='clock'&&value.clock?.serverNowMs<run.finishedAt)
      throw clockError(run.finishedAt-value.clock.serverNowMs);
    if(!job.reference)value.profile={...value.profile,shareRecords:false};
    // retryNext owns removal. Avoid a second queue write before the reference completes.
    value.queued=null;
    job.stage='upload';
    const result=await post(best,value,run);
    return result?.referenceFailed?'reference-failed':'shared';
  }

  async function retryNext(){
    const queue=await readQueue(), job=queue[0];
    if(!job||job.due>Date.now()){schedule(queue);return}
    queue.shift();
    const status={runId:job.runId,attempt:job.attempt+1};
    try{status.state=await retryResult(job,status)}
    catch(e){
      status.reason=failureCode(e);
      status.state='failed';
      job.attempt++;
      if(defer(job,e,status)){queue.push(job);status.state='retrying'}
    }
    await writeQueue(queue,status);
  }

  async function saved(run, onRecord, onReceipt, report={}) {
    const current = candidate(run);
    if (!current) return null;
    const value = await state().catch(()=>null);
    report.state=value?.profile?.dev ? (value.automatic?'checking':'manual') : 'offline';
    let unavailable;
    if(value?.profile?.dev && value.profile.link){
      // A previous winner may have been rejected, restored or moved into
      // private history, even if it is no longer present in IndexedDB.
      // Refresh before reading the garage: this can also confirm a legacy owner.
      // Even the first finish of a new week can be affected by a decision
      // about last week's All time best. This is a read, not upload consent.
      const started=performance.now();
      try { await historyFor(value,{checkDriver:true,report}); }
      catch(e) { unavailable=e;report.reason=failureCode(e); }
      report.historyMs=Math.round(performance.now()-started);
      if(value.rejected.has(run.id) || current.timeMs>=confirmedMs(value,current)){report.state='not-faster-or-rejected';return null;}
    }
    const rows = await DDDB.demoCandidates(other => !DD1250Core.modelKey(other) || modelKey(other)===current.carKey,false,true);
    // The worker has just sealed and persisted this capture.
    const checks=new Map([[run.id,true]]);
    let previousMs = value ? confirmedMs(value,current) : Infinity;
    let allTimeMs = value?.confirmed?.[lifetimeSlot(current)] ?? Infinity;
    rows.sort((a,b)=>a.duration-b.duration);
    for (const row of rows) {
      const course=row.demoCourse||row.localCourse;
      if(row.id===run.id || course!==current.course || value?.rejected.has(row.id))continue;
      const prior=candidate(row,course);
      if(prior?.carKey!==current.carKey)continue;
      const weekly=prior.weekId===current.weekId && prior.timeMs<previousMs;
      const lifetime=current.weekId>0 && prior.weekId>0 && prior.timeMs<allTimeMs;
      if(!(weekly||lifetime) || !await intact(row,checks))continue;
      if(weekly)previousMs=prior.timeMs;
      if(lifetime)allTimeMs=prior.timeMs;
    }
    const best=value && await uploadCandidate(value,current,run,rows,checks);
    if(current.timeMs<previousMs)onRecord?.({
      timeMs:current.timeMs,weekly:true,allTime:current.weekId>0&&current.timeMs<allTimeMs,
      gainMs:Number.isFinite(previousMs)?previousMs-current.timeMs:null
    });
    if(!best){if(report.state==='checking')report.state='not-eligible';return null;}
    if(best.automatic){
      report.state='uploading';
      try {
        if(unavailable)throw unavailable;
        Object.assign(best,await post(best, value, run, 'results', receipt=>{
          report.state='shared';
          onReceipt?.({...best,...receipt,shared:true});
        }));
        best.shared = true;
        report.state=best.referenceFailed?'reference-failed':'shared';
      } catch (e) {
        best.autoFailed = true;
        report.state='failed';report.reason=failureCode(e);
        if(await enqueue(best,value,e,unavailable?'history':'upload',report).catch(()=>false)){
          best.retrying=true;report.state='retrying';
        }
        if(uploadPaused(e.message)||e.reason==='CLOCK_SKEW')best.error=e.message;
      }
    }else if(report.state==='checking')report.state='manual';
    return best;
  }

  // The all-time best is also the best in its original week. Keep every week
  // separate, even when a historical best is slower than a later one.
  async function shareAvailable(value) {
    const link=value.profile?.link;
    if(!value.board || !value.profile?.dev || !link)return {ok:false,error:'NOT_PAIRED'};
    const failure=e=>e.message==='NOT_PAIRED' || e.reason==='CLOCK_SKEW' || uploadPaused(e.message) ? e.message :
      e.message==='DRIVER_BLOCKED' ? 'BLOCKED' : 'OFFLINE';
    const items=[],excluded=[];
    let alreadyShared=0,revision=value.revision,currentBests;
    try {
      const results=await serial(async()=>{
        const active=await state();
        if(active.profile?.link!==link)throw Error('NOT_PAIRED');
        return historyFor(value,{checkDriver:true});
      });
      const known=new Map(results.map(r=>[r.runId,r]));
      // Only a manual request needs explanations. Scan once and never infer
      // success just because no eligible run remains to send.
      for(const item of await bests(value,null,{excluded,explainHistory:true})){
        const receipt=known.get(item.runId);
        if(matchesReceipt(item,receipt) && receipt.active===true && !receipt.private && !receipt.rejected){
          alreadyShared++;
        }else if(receipt || item.timeMs>=confirmedMs(value,item)){
          const reason=receipt ? (receipt.active===false?'Previously withdrawn':'Upload does not match this run') :
            'An equal or faster time is already on the leaderboard';
          const {runId,weekId,carName,course,timeMs}=item;
          excluded.push({runId,weekId,carName,course,timeMs,reason});
        }else items.push(item);
      }
    } catch(e) { return {ok:false,error:failure(e)}; }
    const shared=[];
    let failed=0,error;
    // Allow normal captures and disconnects to run between two uploads.
    for(const item of items){
      try {
        await serial(async()=>{
          const active=await state();
          if(active.profile?.link!==link)throw Error('NOT_PAIRED');
          if(active.privateRuns.has(item.runId)||active.rejected.has(item.runId)||item.timeMs>=confirmedMs(active,item))return;
          // A race may have finished during this batch. Never publish a superseded
          // result or substitute a new run the driver did not click to send.
          if(active.revision!==revision){
            currentBests=new Set((await bests(active)).map(r=>r.runId));
            revision=active.revision;
          }
          if(currentBests && !currentBests.has(item.runId))throw Error('Best time changed');
          const run=await DDDB.get(item.runId);
          const fresh=run && candidate(run);
          if(!fresh || slot(fresh)!==slot(item) || fresh.timeMs!==item.timeMs ||
             !eligible(fresh,active) || await DDIntegrity.verify(run)!=='matched')
            throw Error('Original capture required');
          const extra=await post(item,active,run);
          const {runId,course,carKey,carName,timeMs,weekId}=item;
          shared.push({runId,course,carKey,carName,timeMs,weekId,...extra});
        });
      } catch(e) {
        failed++;
        if(e.reason==='CLOCK_SKEW')error=failure(e);
        if(['NOT_PAIRED','DRIVER_BLOCKED'].includes(e.message) || uploadPaused(e.message) ||
            e.name==='TimeoutError' || e.name==='TypeError'){
          error=failure(e);
          if(!shared.length)return {ok:false,error};
          failed=items.length-shared.length;
          break;
        }
      }
    }
    return {ok:true,shared,failed,available:items.length,alreadyShared,excluded:latestExclusions(excluded),...(error?{error}:{})};
  }

  const pendingBatches=new Map();
  async function batch() {
    const value=await state(true);
    const link=value.profile?.link;
    if(!pendingBatches.has(link)){
      const job=shareAvailable(value).finally(()=>pendingBatches.delete(link));
      pendingBatches.set(link,job);
    }
    return pendingBatches.get(link);
  }

  async function request(message) {
    if (message.type === 'dd-share-settings') return settings(message);
    const value = await state();
    if (!value.board) {
      if (message.type === 'dd-share-list') return {items:[],automatic:false,offline:true};
      throw Error('Connect your Bayview Racers profile first.');
    }
    if (message.type === 'dd-share-list') {
      // The garage needs a receipt for each upload, not a scan of eligible local runs.
      if (message.uploadsOnly === true) {
        if (!value.profile?.dev) return {offline:true};
        const results=await historyFor(value);
        const uploads = results.filter(r=>r.active===true).map(row=>{
          const {id,runId,course,carKey,timeMs}=row;
          return {id,runId,course,carKey,timeMs,weekId:receiptWeek(row),private:!!row.private,rejected:value.rejected.has(runId)};
        });
        return {nickname:value.profile.nickname, uploads};
      }
      const excluded=value.board?[]:null;
      const attempts=value.profile?.dev?[]:null;
      const results=value.board?await historyFor(value):null;
      const items = await bests(value,null,{excluded,attempts});
      if (!value.board) return {items, automatic:value.automatic};
      const history = new Map(results.map(row => [row.runId, row]));
      for (const item of items) {
        const previous = history.get(item.runId);
        if(matchesReceipt(item,previous)){
          item.shared = previous.active === true;
          item.withdrawn = previous.active === false;
          item.private = !!previous.private;
        }
      }
      const link = value.profile?.link;
      const bestIds=new Set(items.map(item=>item.runId));
      const personal=attempts?.filter(item=>!bestIds.has(item.runId)&&!history.has(item.runId))
        .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
      return {items,personal, excluded:latestExclusions(excluded), board:true, link, nickname:value.profile?.nickname,dev:!!value.profile?.dev,
        active:results.filter(row => row.active && !value.rejected.has(row.runId)).map(row=>({
          id:row.id,runId:row.runId,course:row.course,carKey:row.carKey,timeMs:row.timeMs,
          weekId:receiptWeek(row),private:!!row.private,hasTrace:!!row.hasTrace,link,dev:!!value.profile?.dev})), automatic:value.automatic};
    }
    if (value.profile?.link !== message.link || value.board !== (message.board === true)) throw Error('Sharing destination changed');
    if(message.type==='dd-share-revoke-reference'&&value.profile?.dev&&message.confirmed===true){
      return boardRequest('POST',{id:message.id,runId:message.runId},value,'reference/revoke');
    }
    if(message.type==='dd-share-reference'&&value.profile?.dev&&message.confirmed===true){
      const run=await DDDB.get(message.runId);
      const item=run&&candidate(run);
      if(!item||run.captureVersion!==chrome.runtime.getManifest().version||!eligible(item,value)||
        await DDIntegrity.verify(run)!=='matched')throw Error('Original capture required');
      await sendReference(value,item,run,message.id);
      return {shared:true};
    }
    if (message.type === 'dd-share-withdraw' && value.board && !value.profile?.dev) {
      await boardRequest('DELETE', message, value);
      return {withdrawn:true};
    }
    if(message.type==='dd-share-private' && value.profile?.dev && value.board && message.confirmed===true && typeof message.runId==='string'){
      const run=await DDDB.get(message.runId);
      const item=run && candidate(run);
      if(!item||!eligible(item,value)||await DDIntegrity.verify(run)!=='matched')throw Error('Original capture required');
      const records=await bests(value,item.carKey);
      if(records.some(best=>best.runId===run.id))throw Error('Best time changed. Refresh the list.');
      value.bopDiagnostics=!!diagnosticLink&&diagnosticLink===value.profile.link;
      await post(item,value,run,'private');
      return {saved:true};
    }
    if(message.type==='dd-share-analysis' && value.profile?.dev && message.confirmed===true && typeof message.runId==='string'){
      const run=await DDDB.get(message.runId);
      const item=run && candidate(run);
      if(!item||!eligible(item,value)||await DDIntegrity.verify(run)!=='matched')throw Error('Original capture required');
      const {runId,course,carKey,timeMs}=item;
      return boardRequest('POST',{runId,course,carKey,timeMs,trace:await traceFor(run)},value,'analysis');
    }
    if (message.type !== 'dd-share-best' || typeof message.runId !== 'string')
      throw Error('Invalid sharing request.');
    const run = await DDDB.get(message.runId);
    if (!run?.demoCourse || await DDIntegrity.verify(run) !== 'matched')
      throw Error('This run is no longer available.');
    if(value.profile?.dev && message.withAnalysis!==true)throw Error('Reload Bayview Racers to share with analysis.');
    // Check the pairing before selecting a best, since a code upgrade can
    // restore access to an older, faster capture.
    const results=value.profile?.dev && value.profile.link?await historyFor(value):null;
    const item = (await bests(value, modelKey(run.carModel,run.carName))).find(best => best.runId === run.id);
    if (!item) throw Error('Best time changed. Check the Database.');
    if(results){
      if(results.some(row=>row.runId===item.runId && row.active && !row.private &&
         slot({...row,weekId:receiptWeek(row)})===slot(item) && row.timeMs===item.timeMs))
        return {shared:true};
      if(item.timeMs>=confirmedMs(value,item))return {notFaster:true};
    }
    const extra=await post(item, value, run);
    return {shared:true,...extra};
  }

  // Only a server-confirmed profile can follow a nickname change.
  async function syncDriver(name,owner){
    const board=(await chrome.storage.local.get(boardKey))[boardKey],profile=board?.profile;
    if(!board?.enabled||!profile?.dev||!profile.link||!Number.isSafeInteger(profile.owner)||
       profile.owner<1||profile.nickname===name)return {};
    if(owner===undefined)return {checkProfile:true};
    if(owner!==profile.owner)return {};
    if (Object.hasOwn(profile,'device')) {
      await vault.migrate(profile);
      return syncDriver(name,owner);
    }
    await chrome.storage.local.set({[boardKey]:{...board,profile:{...profile,nickname:name}}});
    return {};
  }

  return {serial, preparePairing, gridOffer, resumeRetries, courseFor, request, saved, batch, analysisTrace, syncDriver, records, leaderboard, fullReference};
})();
