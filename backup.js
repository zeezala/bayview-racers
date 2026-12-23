/* Portable, versioned backup. Settings are explicitly whitelisted; never import arbitrary storage keys. */
const DDBackup=(()=>{
 const keys=['ddDriverName','ddSelectedRefs','ddTimingHUDV1','ddSpeedHudV2','ddSpeedHudV1','ddMainMenuPos','ddDiagnosticsUI','ddMasterOpacity','ddHudHidden','ddRetention','ddPowerUnit','ddRunAnalysisKey','ddHUDScale','ddEditorPrefs','ddVisualV1','ddHUDPresetsV1','ddHUDProfilesV1','ddEcoDelta','ddPerformance','ddRacingLine','ddSetupGuideDone','ddIncludeJump','ddPopupPrefs','ddHighwayRefs'];
 const hudKeys=keys.filter(k=>!['ddDriverName','ddSelectedRefs','ddRunAnalysisKey','ddDiagnosticsUI','ddHudHidden','ddRetention','ddPowerUnit','ddHUDPresetsV1','ddHUDProfilesV1','ddEcoDelta','ddPerformance','ddRacingLine','ddSetupGuideDone','ddIncludeJump','ddPopupPrefs','ddHighwayRefs','ddMainMenuPos'].includes(k));
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const bool=x=>typeof x==='boolean', str=x=>typeof x==='string', color=x=>str(x)&&/^#[0-9a-f]{6}$/i.test(x), range=(a,b)=>x=>Number.isFinite(x)&&x>=a&&x<=b, one=(...a)=>x=>a.includes(x);
 const pos=x=>Array.isArray(x)&&x.length===2&&x.every(range(0,100000));
 const hudPos=x=>Array.isArray(x)&&(x.length===2||x.length===3)&&range(0,1)(x[0])&&range(0,x[2]?.endsWith?.('Px')?100000:1)(x[1])&&(x.length===2||one('top','bottom','topPx','bottomPx','topNorm','bottomNorm')(x[2]));
 function fields(x,schema,label){if(!object(x))throw Error('Invalid '+label);const out={};for(const [k,v] of Object.entries(x)){if(!Object.hasOwn(schema,k))continue;const test=schema[k];if(!test(v))throw Error('Invalid setting: '+label+'.'+k);out[k]=v;}return out;}
 const speed={};for(const k of ['enabled','locked','showUnit','gearEnabled','gearLocked','unitLocked','snap','inherit','assist','up','down'])speed[k]=bool;
 for(const k of ['color','gearColor','flashColor'])speed[k]=color;
 for(const k of ['x','y','gx','gy'])speed[k]=range(0,1);
 for(const k of ['unitDX','unitDY','gearDX','gearDY'])speed[k]=range(-4000,4000);speed.groupLayout=one(1);
 for(const k of ['size','gearSize'])speed[k]=range(10,260);
 for(const k of ['opacity','gearOpacity'])speed[k]=range(0,100);
 for(const k of ['upRpm','downRpm'])speed[k]=range(1000,20000);
 speed.shiftMode=one('auto','manual');
 for(let gear=1;gear<=5;gear++)speed['shiftRpm'+gear]=v=>v===0||(Number.isInteger(v)&&v>=1000&&v<=20000);
 Object.assign(speed,{font:one('1','2','3','4','5','6'),gearFont:one('1','2','3','4','5','6'),units:one('kmh','mph'),snapSide:one('left','right'),flashHz:range(.5,10),menuPos:pos});
 const design={};for(const k of ['dframe','dcenter','dtextshadow','dHideText','dHideBar','sframe','ssummary'])design[k]=bool;
 for(const k of ['dbg','positive','negative','sbg','sl','spb','stext'])design[k]=color;
 for(const k of ['dopacity','dbackground','sopacity','sbackground'])design[k]=range(0,100);
 for(const [k,a,b] of [['dw',100,1000],['dh',3,60],['df',14,160],['dr',0,16],['dscale',.5,10],['sw',220,850],['sf',10,64],['sg',2,36],['sr',0,16]])design[k]=range(a,b);
 for(const k of ['dtextDX','dtextDY'])design[k]=range(-4000,4000);
 const font=one('mono','system','arial','condensed','impact');Object.assign(design,{dpos:one('top','bottom'),orientation:one('plus-left','minus-left'),dfont:font,sfont:font});
 const timing={direction:one('auto','uphill','downhill'),comparison:one('best','optimal','selected'),autoMigration:bool,autoArm:bool,menuPos:pos,sectorsPos:hudPos,deltaPos:hudPos};
 function sanitize(settings,onlyHud=false){if(!object(settings))throw Error('Invalid backup settings');const out={};for(const k of (onlyHud?hudKeys:keys)){if(!Object.hasOwn(settings,k))continue;const v=settings[k];switch(k){case 'ddHUDProfilesV1':{if(!object(v)||!one('global','car')(v.mode)||!object(v.profiles)||Object.keys(v.profiles).length>300)throw Error('Invalid HUD profiles');const profile=x=>{const a=sanitize(x,true);if(!a.ddSpeedHudV2||!a.ddTimingHUDV1||!a.ddVisualV1)throw Error('Incomplete HUD profile');delete a.ddRunAnalysisKey;if(typeof x.ddHudHidden==='boolean')a.ddHudHidden=x.ddHudHidden;return a};const profiles=Object.create(null);for(const [id,x] of Object.entries(v.profiles)){if(!/^[A-Z0-9 ._-]{1,48}$/.test(id))throw Error('Invalid car profile');profiles[id]=profile(x)}out[k]={mode:v.mode,active:typeof v.active==='string'&&/^[A-Z0-9 ._-]{1,48}$/.test(v.active)?v.active:null,global:profile(v.global),profiles};break}case 'ddHUDPresetsV1':if(!Array.isArray(v)||v.length>50)throw Error('Invalid preset library');{const seen=new Set();out[k]=v.map(x=>{const name=typeof x?.name==='string'?x.name.trim():'';if(!name||name.length>60||['retro','clean racing'].includes(name.toLowerCase())||seen.has(name.toLowerCase()))throw Error('Invalid preset name');seen.add(name.toLowerCase());const a=sanitize(x.settings,true);delete a.ddRunAnalysisKey;if(typeof x.settings.ddHudHidden==='boolean')a.ddHudHidden=x.settings.ddHudHidden;if(!a.ddSpeedHudV2||!a.ddTimingHUDV1||!a.ddVisualV1)throw Error('Incomplete HUD preset');return {name,settings:a}});}break;case 'ddPerformance':out[k]=fields(v,{deltaMode:one('Eco','Medium','High'),drivingMode:one('Eco','Normal'),mapMode:one('Eco','Medium','High')},k);break;
 case 'ddRacingLine':if(!object(v))throw Error('Invalid racing line settings');out[k]=DDRacingLine.settings(v);break;
 case 'ddEcoDelta':case 'ddSetupGuideDone':case 'ddIncludeJump':if(!bool(v))throw Error('Invalid boolean preference');out[k]=v;break;case 'ddPopupPrefs':out[k]=fields(v,{announcementPos:x=>x===null||Array.isArray(x)&&x.length===2&&x.every(range(0,1)),announcementSeconds:range(2,12),announcementOpacity:range(10,100),announcementLocked:bool,hideAnnouncement:bool,raceOpacity:range(10,100),analysisOpacity:range(10,100),raceLocked:bool,analysisLocked:bool,hideAnalysis:bool,safeZone:bool,snapToGrid:bool,readyPos:x=>x===null||Array.isArray(x)&&x.length===2&&x.every(range(0,1)),analysisPos:x=>x===null||Array.isArray(x)&&x.length===2&&x.every(range(0,1)),settingsKey:x=>str(x)&&x.length>0&&x.length<=24,referenceKey:x=>str(x)&&x.length>0&&x.length<=24},k);for(const [id,fallback] of [['settingsKey','K'],['referenceKey','B']])if(/^F(?:8|9|10|11|12)$/i.test(out[k][id]||''))out[k][id]=fallback;break;case 'ddHighwayRefs':if(!object(v))throw Error('Invalid Highway refs');out[k]=Object.fromEntries(Object.entries(v).filter(([id,x])=>/^[A-Z0-9 ._-]{1,48}$/.test(id)&&str(x)&&x.length<=150));break;case 'ddVisualV1':out[k]=DDVisual.sanitize(v);break;case 'ddRunAnalysisKey':if(!str(v)||v.length>24||!v.length)throw Error('Invalid shortcut');out[k]=/^F(?:8|9|10|11|12)$/i.test(v)?'F':v;break;case 'ddHUDScale':if(!range(50,250)(v))throw Error('Invalid HUD scale');out[k]=v;break;case 'ddEditorPrefs':out[k]=fields(v,{descs:bool,unitAttached:bool,gearAttached:bool,deltaAttached:bool,layoutLocked:bool},k);break;case 'ddPowerUnit':if(!one('kw','bhp')(v))throw Error('Invalid power unit');out[k]=v;break;case 'ddRetention':out[k]=fields(v,{auto:bool,maxMB:range(32,100000)},k);break;case 'ddSpeedHudV2':out[k]=fields(v,speed,k);break;case 'ddSpeedHudV1':out[k]=fields(v,{...speed,font:one('sport','digital','classic','clean','1','2','3','4','5','6')},k);break;case 'ddTimingHUDV1':out[k]=fields(v,timing,k);if(Object.hasOwn(v,'design'))out[k].design={...fields(v.design,design,k+'.design'),ddead:0};if(onlyHud)for(const prop of ['direction','comparison','autoMigration','autoArm'])delete out[k][prop];break;case 'ddMainMenuPos':if(v!==null&&!pos(v)&&!(Array.isArray(v)&&v.length===3&&['relative','safe51'].includes(v[2])&&v.slice(0,2).every(range(0,1))))throw Error('Invalid menu position');out[k]=v;break;case 'ddMasterOpacity':if(!range(0,100)(v))throw Error('Invalid master opacity');out[k]=v;break;case 'ddHudHidden':case 'ddDiagnosticsUI':if(!bool(v))throw Error('Invalid setting: '+k);out[k]=v;break;case 'ddDriverName':if(!str(v)||v.length>64)throw Error('Invalid driver name');out[k]=v;break;case 'ddSelectedRefs':if(!object(v))throw Error('Invalid reference list');out[k]={};for(const [key,id] of Object.entries(v)){if(!/^[A-Z0-9 ._-]{1,48}\|(uphill|downhill)$/.test(key)||!str(id)||!id||id.length>150)throw Error('Invalid reference entry');out[k][key]=id;}break;}}return out;}
 async function readSettings(onlyHud=false){
  const values=await chrome.storage.local.get(onlyHud?hudKeys:[...keys,'bvrGridView']);
  if(!onlyHud&&!values.ddPowerUnit&&values.bvrGridView?.power==='bhp')values.ddPowerUnit='bhp';
  const safe=sanitize(values,onlyHud);
  if(onlyHud&&!Object.keys(safe).length)safe.ddMasterOpacity=100;
  return safe;
 }
 function check(file,mode){if(!object(file)||![1,2].includes(file.version)||file.track!=='Deadfall Junction')throw Error('Unsupported backup format');if(mode==='preset'||mode==='hud'){if(mode==='preset'&&(file.format!=='deadfall-hud-preset'||file.version!==2))throw Error('Select a HUD preset file');if(mode==='hud'&&file.format!=='deadfall-backup')throw Error('Select a full backup file');const settings=sanitize(file.settings,true);if(!Object.keys(settings).length)throw Error('This file contains no saved HUD settings. Keep the original file.');if(mode==='hud'&&typeof file.settings.ddHudHidden==='boolean')settings.ddHudHidden=file.settings.ddHudHidden;return {settings,rows:[]};}if(!['deadfall-backup','deadfall-run'].includes(file.format)||!Array.isArray(file.runs))throw Error('Select a backup or run file');if(mode==='restore'&&file.format!=='deadfall-backup')throw Error('Restore requires your full backup');if(mode==='restore'&&file.version===2&&!object(file.settings))throw Error('Full backup is missing settings');const settings=mode==='restore'?sanitize(file.settings??{}):{};return {settings,rows:file.runs};}
 async function planSettings(settings,mode,version,idMap={},expectedLink,library){const onlyHud=mode==='preset'||mode==='hud',scope=onlyHud?(mode==='hud'?[...hudKeys,'ddHudHidden']:hudKeys):keys;const safe={...settings};let missing=0;
 // A paired restore must not replace the legacy offline driver's name.
 if(expectedLink)delete safe.ddDriverName;
 // An appearance import must not change the player's global speed units.
 // Full backup restoration still restores the original unit.
 if(onlyHud&&(safe.ddSpeedHudV2||safe.ddSpeedHudV1)){
  const prev=await chrome.storage.local.get(['ddSpeedHudV2','ddSpeedHudV1']);
  const units=(prev.ddSpeedHudV2||prev.ddSpeedHudV1)?.units==='mph'?'mph':'kmh';
  for(const key of ['ddSpeedHudV2','ddSpeedHudV1'])if(safe[key])safe[key]={...safe[key],units};
 }
 if(onlyHud&&safe.ddTimingHUDV1){const previous=(await chrome.storage.local.get('ddTimingHUDV1')).ddTimingHUDV1||{};const merged={};for(const k of ['direction','comparison','autoMigration','autoArm'])if(Object.hasOwn(previous,k))merged[k]=previous[k];safe.ddTimingHUDV1={...merged,...safe.ddTimingHUDV1};}if(!onlyHud){
  const old=await chrome.storage.local.get(['ddHighwayRefs','ddSelectedRefs']);
  if(library&&!safe.ddPowerUnit&&version===2)safe.ddPowerUnit='kw';
  for(const key of ['ddSelectedRefs','ddHighwayRefs']){
   const highway=key==='ddHighwayRefs', supplied=Object.hasOwn(safe,key);
   if(!supplied&&(!library||!old[key])&&(highway||version===1))continue;
   const refs={};
   for(const [k,id] of Object.entries(safe[key]??(highway||version===1?old[key]:{})??{})){
    const mapped=supplied?idMap[id]:id;
    const r=mapped?(library?library.get(mapped):await DDDB.get(mapped)):null;
    const compatible=highway?r?.direction==='highway'&&r.carModel===k:
     r&&k===r.carModel+'|'+r.direction&&r.splits?.length===5&&r.splits.every(t=>Number.isFinite(t)&&t>0);
    if(compatible&&!r.failed&&!r.resetCount)refs[k]=mapped;else missing++;
   }
   safe[key]=refs;
  }
 }
 // Resolve references first, then confirm the same active profile immediately
 // before changing preferences. A null link explicitly represents offline mode.
 if(expectedLink!==undefined){
  if(typeof DDDB!=='undefined'&&DDDB.scope)await DDDB.scope({expectedLink});
  else{
   const board=(await chrome.storage.local.get('bvrSeason1Board')).bvrSeason1Board;
   const link=board?.enabled===false?null:board?.profile?.link??null;
   if(link!==expectedLink)throw Error('Profile changed. Start again from Backup.');
  }
 }
 // v1 backups did not include every setting. Retain absent legacy values.
 const absent=version===2&&!onlyHud?scope.filter(k=>
  !(expectedLink&&k==='ddDriverName')&&
  !['ddHUDPresetsV1','ddHUDProfilesV1','ddEcoDelta','ddPerformance','ddRacingLine','ddSetupGuideDone','ddIncludeJump','ddPopupPrefs','ddHighwayRefs'].includes(k)&&
  !Object.hasOwn(safe,k)):[];
 // Prefer the imported legacy speed config over a stale V2 config.
 if(safe.ddSpeedHudV1&&!safe.ddSpeedHudV2&&!absent.includes('ddSpeedHudV2'))absent.push('ddSpeedHudV2');
 return {keys:[...Object.keys(safe),...absent,'ddSettingsRevision'],async apply(){
  if(absent.length)await chrome.storage.local.remove(absent);
  await chrome.storage.local.set({...safe,ddSettingsRevision:crypto.randomUUID()});
  const actual=await chrome.storage.local.get([...Object.keys(safe),...absent]);
  const canon=v=>Array.isArray(v)?v.map(canon):object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
  for(const [k,v] of Object.entries(safe)){
   if(JSON.stringify(canon(actual[k]))!==JSON.stringify(canon(v)))throw Error('Settings verification failed: '+k);
  }
  if(absent.some(k=>Object.hasOwn(actual,k)))throw Error('Could not clear obsolete settings.');
  return missing;
 }};
 }
 async function applySettings(...args){
  const change=await planSettings(...args);
  return change.apply();
 }
 return {keys,hudKeys,sanitize,readSettings,check,applySettings,planSettings};
})();
