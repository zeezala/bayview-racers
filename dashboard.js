'use strict';
const $=id=>document.getElementById(id), E=DeadfallTiming;
const call=async(type,extra={})=>{
 const r=await chrome.runtime.sendMessage({type,...extra});
 if(!r||r.error)throw Error(r?.error||'No response');
 return r;
};
function status(text,error=false){
 $('status').textContent=text;
 $('status').classList.toggle('error',error);
}
function applyPowerUnit(v){$('powerUnit').value=v==='bhp'?'bhp':'kw'}
chrome.storage.local.get(['ddPowerUnit','bvrGridView']).then(s=>applyPowerUnit(s.ddPowerUnit??s.bvrGridView?.power));
$('powerUnit').onchange=async()=>{await chrome.storage.local.set({ddPowerUnit:$('powerUnit').value})};
const boardLink=board=>board?.enabled===false?null:board?.profile?.link??null;
async function activeProfile(){
 if(DDDB.scope)return DDDB.scope();
 return {link:boardLink((await chrome.storage.local.get('bvrSeason1Board')).bvrSeason1Board)};
}
let leavingProfile=false;
async function checkProfile(expectedLink){
 const current=await activeProfile();
 if(leavingProfile||current.link!==expectedLink)throw Error('Profile changed. Start again from Backup.');
}
chrome.storage.onChanged.addListener((c,a)=>{
 if(a!=='local')return;
 const change=c.bvrSeason1Board;
 if(change&&boardLink(change.oldValue)!==boardLink(change.newValue)){
  leavingProfile=true;
  $('file').value='';
  document.documentElement.style.display='none';
  location.replace('dashboard.html?tools=1');
  return;
 }
 if(c.ddPowerUnit)applyPowerUnit(c.ddPowerUnit.newValue);
});

// Backup is assembled on the extension page, not passed through service worker messages.
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
const backupReport=t=>{$('backupReport').textContent=t;};
async function backupOperation(fn){
 if(leavingProfile)return;
 for(const id of ['backup','preset','import'])$(id).disabled=true;
 try{
  const {link,book}=await activeProfile();
  if(!leavingProfile)await fn(link,book);
 }catch(e){status(e.message,true);backupReport(e.message);}
 finally{for(const id of ['backup','preset','import'])$(id).disabled=false;}
}
$('backup').onclick=()=>backupOperation(async (expectedLink,book)=>{
 backupReport('Preparing backup…');
 const data=await DDDB.list({expectedLink}),settings=await DDBackup.readSettings();
 // The settings store can still contain references selected by a previous driver.
 const ids=new Set(data.map(r=>r.id));
 for(const key of ['ddSelectedRefs','ddHighwayRefs']){
  if(settings[key])settings[key]=Object.fromEntries(Object.entries(settings[key]).filter(([,id])=>ids.has(id)));
 }
 // Preserve the name for a first offline migration only. It has no confirmed owner.
 if(expectedLink||book?.previous)delete settings.ddDriverName;
 const header={format:'deadfall-backup',version:2,track:'Deadfall Junction',exportedAt:new Date().toISOString(),settings};
 const parts=[JSON.stringify(header).slice(0,-1),',"runs":['];for(let i=0;i<data.length;i++){if(i)parts.push(',');parts.push(JSON.stringify(data[i]));}parts.push(']}');
 const raw=new Blob(parts,{type:'application/json'});const blob=await new Response(raw.stream().pipeThrough(new CompressionStream('gzip'))).blob();
 await checkProfile(expectedLink);
 downloadBlob(blob,'bayview-racers-backup-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json.gz');
 status('Full backup exported.');backupReport(`${data.length} runs, complete saved HUD settings and references exported.`);
});
$('preset').onclick=()=>backupOperation(async expectedLink=>{
 const settings=await DDBackup.readSettings(true);
 await checkProfile(expectedLink);
 downloadBlob(new Blob([JSON.stringify({format:'deadfall-hud-preset',version:2,track:'Deadfall Junction',exportedAt:new Date().toISOString(),settings})],{type:'application/json'}),'bayview-racers-hud-preset.json');
 status('HUD preset exported.');backupReport('Appearance exported without run history or driver name.');
});
async function readBackup(f){const head=new Uint8Array(await f.slice(0,2).arrayBuffer());if(head[0]===31&&head[1]===139){try{const stream=f.stream().pipeThrough(new DecompressionStream('gzip'));return JSON.parse(await new Response(stream).text());}catch{throw Error('Incomplete or damaged compressed backup. Choose another file.')}}return JSON.parse(await f.text());}
const hudSummary=settings=>{const s=settings||{},a=s.ddSpeedHudV2||s.ddSpeedHudV1,t=s.ddTimingHUDV1;return [a?'Speed / Gear: '+Object.keys(a).length+' fields':'Speed / Gear: not saved',t?'Timing: '+Object.keys(t.design||{}).length+' design fields':'Timing: not saved',Object.hasOwn(s,'ddMasterOpacity')?'Master opacity: '+s.ddMasterOpacity+'%':'Master opacity: not saved'].join(' · ');};
let fileRequest=0;$('file').onchange=async()=>{const req=++fileRequest,f=$('file').files[0];$('importMode').value='';$('fileInfo').textContent=f?'Reading file…':'Choose a file to see its contents.';if(!f)return;try{const file=await readBackup(f);if(req!==fileRequest)return;$('fileInfo').textContent=(file.format==='deadfall-backup'?'Full backup':file.format==='deadfall-hud-preset'?'HUD preset':'Run file')+' · '+(file.runs?.length||0)+' runs · '+hudSummary(file.settings);if(file.format==='deadfall-hud-preset')$('importMode').value='preset';else if(file.format==='deadfall-run')$('importMode').value='runs';}catch(e){if(req===fileRequest)$('fileInfo').textContent='Cannot read file: '+e.message;}};
$('import').onclick=()=>backupOperation(async expectedLink=>{
 const f=$('file').files[0];if(!f)throw Error('Choose a backup or run file first.');
 const selection=$('importMode').value;if(!selection)throw Error('Choose Restore my full backup or Restore HUD only for your own backup. Import runs only does not restore HUDs.');
 const replace=selection==='replace',mode=replace||selection==='own'?'restore':selection;backupReport('Reading file…');
 const file=await readBackup(f);
 await checkProfile(expectedLink);
 const {settings,rows}=DDBackup.check(file,mode);
 for(const r of rows)if(await DDIntegrity.verify(r)==='mismatch')throw Error('Integrity mismatch: '+r.id+' — import cancelled');
 await checkProfile(expectedLink);
 if((mode==='hud'||mode==='preset')&&!confirm('Apply HUD appearance? Close the game before continuing.')){backupReport('Import cancelled.');return;}
 await checkProfile(expectedLink);
 if(mode==='hud'||mode==='preset'){
  await DDDB.restoreAppearance(expectedLink,()=>DDBackup.planSettings(settings,mode,file.version,{},expectedLink));
  const msg='HUD settings restored and verified in storage. '+hudSummary(settings)+' · Reload the game if open.';
  status(msg);backupReport(msg);return;
 }
 const {config}=await call('dd-list');
 const clean=[];let invalid=0;for(const r of rows){try{const row=DDDB.clean(r,mode==='restore'&&r.source==='own'?'own':'imported');if(row.direction!=='highway')row.splits=E.sectors(row,config.tracks[row.direction].gates).splits;clean.push(row);}catch(e){invalid++;}}
 if(mode==='restore'&&invalid)throw Error(`${invalid} malformed runs. Restore cancelled; no data or settings changed. You can import the valid runs separately.`);
 await checkProfile(expectedLink);
 const partial=!settings.ddSpeedHudV2&&!settings.ddSpeedHudV1&&!settings.ddTimingHUDV1;
 const runsOnly=selection==='own'||partial&&!settings.ddVisualV1&&!settings.ddRacingLine&&!settings.ddHUDProfilesV1;
 const report=await DDDB.addMany(clean,{
  restore:mode==='restore',replace,expectedLink,
  approve(plan){
   const impact=replace?
    `Replace this profile’s history?\n\nNew runs: ${plan.newRuns}\nKept: ${plan.kept}\nRemoved: ${plan.removed}\nConflicting IDs: ${plan.conflicts}\n\nOnly matching local originals keep their upload eligibility. Back up your current history first.`:
    'Restore your backup? Existing runs are kept.';
   return confirm(impact+'\n\n'+(runsOnly?
    'Continue with run restore only? Preferences will stay unchanged.':
    partial?'Only the available settings and references will be restored.':'Saved settings and references will be restored.')+' Close the game before continuing.');
  },
  async preferences(plan,next){
   if(!runsOnly)return DDBackup.planSettings(settings,mode,partial?1:file.version,plan.idMap,expectedLink,next);
   if(!replace)return null;
   // For a runs-only replacement, keep preferences and still remove dangling links.
   const old=await chrome.storage.local.get(['ddHighwayRefs','ddSelectedRefs']);
   const kept=Object.fromEntries([...next.keys()].map(id=>[id,id]));
   return DDBackup.planSettings(old,'restore',1,kept,expectedLink,next);
  }
 });
 if(!report){backupReport('Restore cancelled.');return}
 await checkProfile(expectedLink);
 const missing=report.missing||0;
 await chrome.storage.local.set({ddRunRevision:crypto.randomUUID()});$('file').value='';
 const text=`Added ${report.newRuns??report.added}${replace?' · kept '+report.kept+' · removed '+report.removed:''} · duplicates skipped ${report.duplicates} · conflicting IDs ${report.conflicts} · malformed ${invalid}${report.promoted?' · restored ownership '+report.promoted:''}${missing?' · unavailable references '+missing:''}${runsOnly?' · runs only':mode!=='runs'?' · settings verified; reopen game · '+hudSummary(settings):''}`;
 status(text);backupReport(text);
});
const storageMB=n=>(n/1048576).toFixed(2)+' MiB';
async function refreshStorage(){const {policy,usage,last}=await call('dd-storage');$('storageMax').value=policy.maxMB;$('storageUsage').textContent=storageMB(usage.used)+' / '+policy.maxMB+' MiB · '+usage.count+' runs';$('storageMeter').value=Math.min(100,usage.used/usage.limit*100);$('storageBreakdown').textContent='Own: '+storageMB(usage.ownBytes)+' · Imported: '+storageMB(usage.importedBytes);$('storageReport').textContent=(usage.used>usage.limit?'Over limit. ':'')+(last?'Last cleanup: '+last.removed+' runs · '+storageMB(last.freed)+' freed · '+new Date(last.at).toLocaleString():'All recorded weeks are kept.');}
$('storageRefresh').onclick=()=>refreshStorage().catch(e=>status(e.message,true));$('storageSave').onclick=async()=>{try{const n=Number($('storageMax').value);if(!Number.isInteger(n)||n<32||n>100000)throw Error('Enter a limit between 32 and 100000 MiB.');const {ddRetention}=await chrome.storage.local.get('ddRetention');await chrome.storage.local.set({ddRetention:{...ddRetention,maxMB:n}});await refreshStorage();status('Storage reminder saved. All runs are kept.');}catch(e){status(e.message,true);}};
chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.ddRunRevision&&!$('settings').hidden)refreshStorage().catch(e=>status(e.message,true));});
refreshStorage().catch(e=>status(e.message,true));
