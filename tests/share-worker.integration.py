"""DD-005. Exercise production IPC and IndexedDB with local synthetic races."""
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from browser_setup import launch_browser

BASE = Path(__file__).resolve().parents[1]
ORIGIN = "https://dd-worker.invalid/"
WORKER = (BASE / "background.js").read_text(encoding="utf-8")
MANIFEST = json.loads((BASE / "manifest.json").read_text(encoding="utf-8"))


def install(page):
    page.goto(ORIGIN)
    page.evaluate("""() => {
        window.mem = JSON.parse(localStorage.testPrefs || '{}');
        window.chrome = {
            runtime: {
                getURL: name => location.origin+'/'+name,
                onMessage: {addListener: cb => window.onIPC = cb}
            },
            storage: {
                local: {
                    get: async () => structuredClone(mem),
                    remove: async keys => {
                        for(const key of [].concat(keys))delete mem[key];
                        localStorage.testPrefs = JSON.stringify(mem);
                    },
                    set: async patch => {
                        if (window.failPost && patch.ddShareDemoV1) throw Error('Simulated outage');
                        Object.assign(mem, structuredClone(patch));
                        localStorage.testPrefs = JSON.stringify(mem);
                    }
                },
                session: {get:async()=>({}), set:async()=>{},remove:async()=>{}}
            },
            action: {onClicked:{addListener(){}}}
        };
        window.importScripts = () => {};
        window.call = (type, options={}, game=false) => new Promise((resolve,reject) => {
            const url = game==='editor' ? chrome.runtime.getURL('hud-editor.html') : game ? 'https://nfsu2.xyz/' : chrome.runtime.getURL('database.html');
            if (!onIPC({type,...options},{url},resolve)) reject(Error('Unexpected message '+type));
        });
        window.best = runId => call('dd-share-best',{runId});
        window.list = async () => (await call('dd-share-list')).items;
        window.checkProtectedPair = (token, key='ddLocalBoardV1') => {
            const profile=mem[key].profile;
            if ('device' in profile || JSON.stringify(mem).includes(token) || localStorage.testPrefs.includes(token))
                throw Error('Device credential leaked into local settings');
            if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(profile.credentialId))
                throw Error('Missing credential identifier');
            return profile.credentialId;
        };
    }""")
    for script in re.findall("'([^']+\\.js)'", WORKER.splitlines()[0]):
        page.add_script_tag(path=str(BASE / script))
    page.add_script_tag(content=WORKER)


def check_worker(page):
    install(page)
    road = next(r for r in json.loads((BASE / "default-references.json").read_text(encoding="utf-8")) if r["direction"]=="downhill")
    samples=page.evaluate("""async ([version,road]) => {
        const assert = (x,why) => {if(!x)throw Error(why)};
        const tracks = (await call('get-timing-data', {}, true)).data.config.tracks;
        // Make strictly ordered, short synthetic segments across the real gates.
        const build = (id, duration, route='uphill', model='COROLLA', key=1) => {
            const direction = route === 'uphill' ? route : 'downhill';
            const gates = tracks[direction].gates;
            const xyz = [gates[0].center];
            for (let i=1;i<=5;i++) {
                if (i===2 && direction==='downhill') {
                    xyz.push([-795,310,550]);
                    if (route==='road'||route==='mixed') xyz.push([-945,328,520]);
                    if (route==='jump'||route==='mixed') xyz.push([-900,450,500]);
                    xyz.push([-1030,330,490]);
                }
                const {center:[x,y,z],normal:[nx,ny]}=gates[i];
                xyz.push([x-nx,y-ny,z],[x+nx,y+ny,z]);
            }
            return {id,duration,carModel:model,carKey:key,captureVersion:version,
                date:new Date().toISOString(),estimated:false,failed:false,resetCount:0,
                driver:'Private test driver', direction, startMethod:'Visible Canyon live clock + corroborating panel sequence and telemetry',
                finishMethod:'Auto-recorded finish gate (+0.01 s)',
                points:xyz.map((p,i)=>[duration*i/(xyz.length-1),...p,30,0,0])};
        };
        const records=[];
        const save = async(run,shareCapture='panel-gate') => {
            const data=await call('dd-save',{run,shareCapture},true);
            assert(data.saved, 'Save failed '+run.id+': '+data.error);
            if(data.record)records.push([run.id,data.record.timeMs,data.record.gainMs]);
            return data.share;
        };
        const setting = options=>call('dd-share-settings',options);
        const posted=()=>Object.values(mem.ddShareDemoV1?.posted||{});
        assert(!(await setting({})).automatic,'opt in only');
        assert((await setting({automatic:true})).error,'explicit consent');
        assert(!(await setting({})).automatic,'no silent opt-in');
        assert(!(await save(build('manual',60),null)),'manual confirmation');
        assert(!(await save(build('fallback',61),'fallback')),'fallback');
        assert(!(await save({...build('reset',62),resetCount:1})),'reset');
        assert(!(await save(build('mixed',80,'mixed'))),'ambiguous route');
        assert(!(await save(build('unknown',80,'unknown'))),'unknown route');
        assert(!(await save(build('unknownCar',81,'uphill','UNKNOWN'))),'unknown model');
        assert(!(await list()).length,'no old or invalid results');
        const run=build('first',72.15);
        run.telemetryColumns=DDFeed.base;
        run.telemetry=run.points.map(([s],i)=>{
            const row=DDFeed.base.map(()=>null);
            row[0]=s*1000;
            if(i){row[9]=i&1;row[10]=(i>>1)&1}
            return row;
        });
        const first=await save(run);
        assert(first.timeMs===72150&&!first.shared&&!first.automatic&&
               first.course==='uphill'&&first.carKey==='corolla','first record');
        assert(!(await save(run)), 'no duplicate prompt on save retry');
        assert(JSON.stringify(records)===JSON.stringify([['first',72150,null]]),'one record for one clean first finish');
        assert((await call('dd-share-list',{uploadsOnly:true})).offline,'simulation is not uploaded');
        const localSimulation=structuredClone(mem);
        const originalFetch=window.fetch;
        const web=(name,owner)=>new Promise(resolve=>onIPC({type:'dd-bvr-driver-name',name,owner},
            {origin:'https://dev.bvracers.xyz',frameId:0,tab:{id:5},documentId:'fixture'},resolve));
        window.fetch=async (url,options)=>{
            if(url.endsWith('/releases.json'))return originalFetch(url,options);
            if(options.method==='GET')return Response.json({results:[]});
            assert(url.endsWith('/extension/pair'),'profile pair');
            return Response.json({device:'A'.repeat(43),nickname:'Pilot'});
        };
        const confirmation=await new Promise(resolve=>onIPC({type:'dd-bvr-confirm-pair',code:'DEV-'+'A'.repeat(20),
            owner:7,name:'Pilot',consent:true,automatic:true,allOnline:true},
            {url:chrome.runtime.getURL('bvr-pair.html')+'#test',id:chrome.runtime.id,frameId:0},resolve));
        const paired=await setting({});
        assert(confirmation.paired&&paired.nickname==='Pilot'&&paired.automatic&&paired.readRecords&&paired.shareRecords,'all-in-one consent');
        const pairedId=checkProtectedPair('A'.repeat(43));
        assert((await web('Renamed')).checkProfile,'rename signal');
        await web('Other',8);
        assert((await setting({})).nickname==='Pilot','another account ignored');
        await web('Renamed',7);
        const renamed=await setting({});
        assert(renamed.nickname==='Renamed'&&renamed.link===paired.link&&renamed.automatic,'same driver renamed');
        assert(checkProtectedPair('A'.repeat(43))===pairedId,'renaming replaced credential');
        let analysis;
        window.fetch=async (url,options)=>{
            if(url.endsWith('/releases.json'))return originalFetch(url,options);
            assert(url==='https://dev.bvracers.xyz/extension/analysis','fixed endpoint');
            assert(options.headers['X-Delta-Device']==='B'.repeat(43),'wrong device after migration');
            analysis=JSON.parse(options.body);
            return Response.json({shared:true});
        };
        // Keep the verified driver when simulating an older consent for this account.
        mem.ddLocalBoardV1={enabled:true,profile:{link:'test',device:'B'.repeat(43),owner:7,dev:true}};
        const request={board:true,link:'test',runId:run.id};
        assert((await call('dd-share-analysis',request)).error,'consent required');
        request.confirmed=true;
        assert((await call('dd-share-analysis',request,true)).error,'database only');
        assert(!analysis,'no unsolicited analysis');
        assert((await call('dd-share-analysis',request)).shared,'share original');
        const migratedId=checkProtectedPair('B'.repeat(43));
        assert(migratedId!==pairedId,'different link reused credential');
        assert(analysis.trace.points.at(-1)[0]===72150&&analysis.trace.points[0][4]===-1,'finish and unknown pedals');
        assert(analysis.trace.points.slice(0,5).map(p=>p[4]).join()==='-1,1,2,3,0','unknown,gas,brake,both,coast');
        assert(analysis.trace.points[1][3]===108,'speed km/h');
        assert(analysis.trace.splits.reduce((a,b)=>a+b)===72150&&!analysis.driver,'minimal payload');
        mem.ddLocalBoardV1.automatic=true;
        assert(!(await setting({})).automatic&&(await setting({})).needsConsent,'time-only consent cannot send telemetry');
        const consent={board:true,link:'test',automatic:true,confirmed:true};
        assert((await setting(consent)).error,'require analysis consent');
        let rxPost;
        window.fetch=async (url,options)=>{
            assert(url==='https://dev.bvracers.xyz/extension/results','result endpoint');
            if(options.method==='GET')return Response.json({results:[
                {runId:'first',id:10,timeMs:72150,carKey:'corolla',course:'uphill',active:true},
                {runId:'gone',id:11,active:false},{runId:'private',id:12,active:true,private:true}
            ]});
            rxPost=JSON.parse(options.body);
            return Response.json({id:2,active:true,hasTrace:true});
        };
        const hwPoints=[[-1191,-309],[-950,-800],[0,-900],[950,-600],[700,100],[-700,150]]
          .map(([x,y],i)=>[i*10,x,y,25,30,0,0]);
        const after=[60.01,-1191,-316,25,50,0,0];
        hwPoints.push([59.97,-1191,-314,25,50,0,0]);
        hwPoints.push(DDHighway.measuredFinish(hwPoints.at(-1),after));
        const hw={...build('hw-clean',60),direction:'highway',estimated:false,points:hwPoints,
          startMethod:'Highway HTML live clock',finishMethod:DDHighway.finishMethod,
          telemetryColumns:DDFeed.columns,telemetry:hwPoints.map(([t])=>DDFeed.columns.map(name=>
            name==='receivedMs'?t*1000:name==='throttle'?1:name==='nitrousOn'?Number(t===10):0))};
        const proof={shareCapture:'panel-gate',after};
        for(const [id,patch,extra] of [
          ['legacy',{estimated:true,finishMethod:'Estimated geometry + panel end'},proof],
          ['backup-start',{startMethod:'Guarded Highway telemetry/GPS fallback'},proof],
          ['wrong-gate',{}, {...proof,after:[60.01,-1191,-314,25,50,0,0]}],
          ['no-clock',{}, {after}], ['no-telemetry',{telemetry:[]},proof]
        ]){
          const res=await call('dd-highway-save',{...extra,run:{...hw,id,...patch}},true);
          assert(res.saved&&!res.share&&!res.record&&!(await DDDB.get(id)).demoCourse,'local only '+id);
          await DDDB.remove(id);
        }
        const hwSaved=await call('dd-highway-save',{...proof,run:hw},true);
        assert(hwSaved.saved&&hwSaved.record?.timeMs===60000&&hwSaved.share?.course==='highway','Highway capture '+hwSaved.error);
        assert((await list()).some(r=>r.course==='highway'&&r.timeMs===60000),'Highway appears in Database');
        assert(!rxPost,'no implicit upload');
        const hwPost=await call('dd-share-best',{runId:hw.id,board:true,link:'test',withAnalysis:true});
        assert(hwPost.shared&&rxPost.measurement==='auto'&&!rxPost.trace.splits&&rxPost.trace.points[1][5]===1,'NOS upload '+hwPost.error);
        await DDDB.remove(hw.id);
        rxPost=null;
        mem.ddLocalBoardV1.withAnalysis=true;
        const oldConsent=await call('dd-highway-save',{...proof,run:{...hw,id:'hw-consent'}},true);
        await list();
        assert(oldConsent.saved&&!rxPost,'old consent does not send Highway NOS');
        await DDDB.remove('hw-consent');
        const refreshed=await setting({...consent,withAnalysis:true});
        assert(refreshed.automatic&&refreshed.highwayConsent&&!refreshed.needsConsent,'refresh consent');
        assert(checkProtectedPair('B'.repeat(43))===migratedId,'consent change replaced credential');
        const autoHighway=await call('dd-highway-save',{...proof,run:{...hw,id:'hw-auto'}},true);
        await list();
        assert(autoHighway.saved&&rxPost?.course==='highway'&&rxPost.trace.points[1][5]===1,'new Highway automatic upload');
        await DDDB.remove('hw-auto');
        mem.ddLocalBoardV1.automatic=false;
        rxPost=null;
        assert(!(await save({...build('rx-old',65,'uphill','RX7'),captureVersion:'0.12.51.1'})),'unsupported version');
        const rx=await save(build('rx-new',78,'uphill','RX-7',28));
        assert(rx?.carKey==='rx7' && rx.timeMs===78000,'RX7 prompt despite a faster old time');
        assert(!(await save(build('rx-tuned',79,'uphill','RX7',29))),'same model under different tuning');
        const summary=await call('dd-share-list',{uploadsOnly:true});
        assert(summary.uploads.length===2&&summary.uploads[0].runId==='first'&&summary.uploads[1].private,'active uploads only');
        assert(!summary.items&&!summary.link&&!summary.device&&!rxPost,'history only, no upload');
        const board=await call('dd-share-list');
        assert(board.items.length===2 && board.items.some(i=>i.carKey==='corolla'&&i.shared)
          && board.items.some(i=>i.carKey==='rx7'&&!i.shared),'Corolla and RX7 in same dialog');
        assert(board.excluded.some(i=>i.carName==='Mazda RX-7'&&i.reason.includes('version')),'reason for missing result');
        assert((await call('dd-share-best',{runId:'rx-new',board:true,link:'test'})).error&&!rxPost,'stale UI');
        assert((await call('dd-share-best',{runId:'rx-new',board:true,link:'test',withAnalysis:true})).shared&&rxPost.carKey==='rx7','manual RX7 share');
        assert(rxPost.trace.splits.reduce((a,b)=>a+b)===78000,'manual includes analysis');
        assert(board.personal.some(x=>x.runId==='rx-tuned')&&!board.personal.some(x=>x.runId==='rx-new'),'private attempts');
        const priorFetch=window.fetch;
        window.fetch=async()=>Response.json({reason:'DRIVER_BLOCKED'},{status:403});
        assert(!(await setting({probe:true})).blocked,'quiet probe');
        assert((await call('dd-share-settings',{pairCode:'DEV-'+'A'.repeat(20),dev:true,confirmed:true},'editor')).blocked,'blocked pair');
        assert(!(await call('dd-share-list')).blocked,'quiet list');
        assert(!(await call('dd-share-best',{runId:'rx-new',board:true,link:'test',withAnalysis:true})).blocked,'quiet upload');
        window.fetch=async()=>Response.json({error:'Discord membership required.'},{status:403});
        assert(!(await setting({probe:true})).blocked,'membership is not a block');
        let privateBody;
        window.fetch=async (url,options)=>{
            assert(url==='https://dev.bvracers.xyz/extension/private','private endpoint');
            privateBody=JSON.parse(options.body);
            return Response.json({id:3,active:true,hasTrace:true});
        };
        const selection={board:true,link:'test',runId:'rx-tuned'};
        assert((await call('dd-share-private',selection)).error,'explicit confirmation');
        selection.confirmed=true;
        assert((await call('dd-share-private',selection,true)).error&&!privateBody,'garage only');
        assert((await call('dd-share-private',selection)).saved&&privateBody.runId==='rx-tuned','private save');
        window.fetch=priorFetch;
        // Real bundled road geometry, synthetic driver and vehicle metadata.
        const downhill=build('rx-road',road.duration,'road','RX7',28);
        downhill.points=road.points;
        downhill.telemetryColumns=DDFeed.base;
        downhill.telemetry=road.points.map(([t])=>{
          const row=DDFeed.base.map(()=>null);
          row[0]=t*1000;row[9]=1;row[10]=0;return row;
        });
        assert(!(await save({...downhill,id:'rx-unmarked'},null)),'no retroactive eligibility');
        const prior=await call('dd-share-list');
        assert(prior.excluded.some(i=>i.carName==='Mazda RX-7'&&i.reason.includes('No jump detected')),
          'unmarked run explains reclassified route');
        assert((await call('dd-share-best',{runId:'rx-unmarked',board:true,link:'test'})).error,'cannot post without marker');
        await DDDB.remove('rx-unmarked');
        assert((await setting({...consent,withAnalysis:true})).automatic,'enable with analysis');
        const offered=await save(downhill);
        assert(offered.shared&&rxPost.runId==='rx-road'&&rxPost.trace.points.length>500&&
          rxPost.trace.points.some(p=>p[4]===1)&&rxPost.trace.points.at(-1)[0]===rxPost.timeMs,
          'automatic upload includes original analysis');
        assert(offered?.course==='downhill-no-jump'&&offered.carKey==='rx7','road return is not a jump');
        assert((await list()).some(i=>i.runId==='rx-road'),'RX7 road in Database');
        assert((await call('dd-share-best',{runId:'rx-road',board:true,link:'test',withAnalysis:true})).shared&&
          rxPost.course==='downhill-no-jump'&&rxPost.carKey==='rx7','RX7 road manual share');
        for(const id of ['rx-old','rx-new','rx-tuned','rx-road'])await DDDB.remove(id);
        // Resume the independent local demo from the pre-pairing snapshot.
        // Real disconnect, re-pairing and account changes run in ownership.integration.py.
        window.mem=localSimulation;
        window.fetch=originalFetch;
        assert(!(await save(build('tie',72.1501))),'same millisecond');
        assert(!(await save(build('slower',73))),'slower');
        assert((await best('slower')).error,'cannot post slower');
        assert(!posted().length, 'no sharing until explicit confirmation');
        assert((await list()).length===1, 'single best');
        const pair=await Promise.all([best('first'),best('first')]);
        assert(pair.every(x=>x.shared)&&posted().length===1,'idempotent');
        assert(Object.keys(posted()[0]).sort().join(',')==='captureVersion,carKey,course,measurement,runId,timeMs','strict allowlist');
        assert((await save(build('new',71,'uphill','COROLLA',99))).timeMs===71000,'model only');
        assert(!records.some(([id])=>id==='tie'||id==='slower'),'no toast for ties or slower times');
        assert(JSON.stringify(records.at(-1))===JSON.stringify(['new',71000,1150]),'gain versus same model despite tuning');
        assert(posted()[0].runId==='first','old post remains while deferred');
        assert((await best('first')).error,'stale preview cannot publish');
        assert((await setting({automatic:true,confirmed:true})).automatic,'opt in');
        assert(posted()[0].runId==='first','no retroactive sharing');
        assert((await best('new')).shared,'manual sharing from database');
        const auto=await save(build('auto',70));
        assert(auto.shared&&auto.automatic&&posted().length===1&&posted()[0].runId==='auto','only faster replaces');
        assert(!(await save(build('slow-auto',74))),'no slower overwrite');
        assert((await save(build('second-car',80,'uphill','MIATA'))).shared,'different model');
        assert((await save(build('road',100,'road'))).course==='downhill-no-jump','road');
        assert((await save(build('jump',90,'jump'))).course==='downhill-with-jump','jump');
        assert(posted().length===4&& (await list()).length===4,'separate race and car');
        window.failPost=true;
        const failed=await save(build('offline',69));
        assert(failed.autoFailed&&!failed.shared&&posted()[0].runId==='auto','failed post leaves previous');
        assert((await DDDB.get('offline')).duration===69,'outage did not lose run');
        window.failPost=false;
        assert((await best('offline')).shared&&posted()[0].runId==='offline','manual retry');
        assert(!(await setting({automatic:false})).automatic,'opt out');
        const late=await save(build('later',68));
        assert(!late.shared&&!late.automatic,'manual after opt out');
        const backup=(await call('dd-export',{id:'later'})).file;
        assert(!('demoCourse' in backup.runs[0])&&!(await DDDB.list()).some(r=>'demoCourse' in r),'no marker in exports');
        await call('dd-delete',{id:'later'});
        backup.runs[0].demoCourse='uphill';
        await call('dd-import',{file:backup,restore:true});
        assert((await DDDB.get('later')).source==='own','restored');
        assert((await best('later')).error,'restoring own run cannot recover eligibility');
        assert((await save(build('last',67))).timeMs===67000,'new best after restore');
        return {sample:build('sample',70),hw,proof};
    }""", [MANIFEST["version"],road])
    install(page)
    assert page.evaluate("list().then(rows=>rows.length)") == 4
    assert page.evaluate("best('last').then(r=>r.shared)")
    assert page.evaluate("Object.keys(mem.ddShareDemoV1.posted).length") == 4
    return samples


def check_weekly(page, samples):
    """Week rollover, delayed consent, pause and withdrawal with isolated receipts."""
    install(page)
    page.evaluate("""async ({sample,hw,proof})=>{
        const assert=(ok,why)=>{if(!ok)throw Error(why)};
        const options={board:true,link:'weekly-test',withAnalysis:true};
        const setting=opts=>call('dd-share-settings',opts);
        const manual=runId=>call('dd-share-best',{runId,...options});
        const capture=(id,duration,finishedAt,patch={})=>({...sample,id,duration,finishedAt,
          points:sample.points.map(([t,...rest])=>[t*duration/sample.duration,...rest]),...patch});
        const save=run=>call('dd-save',{run,shareCapture:'panel-gate'},true);
        const history=[],posts=[];
        const original=fetch;
        let paused=false,diagnostics=false;
        window.fetch=async (url,req)=>{
          if(url.startsWith(location.origin))return original(url,req);
          assert(url.startsWith('https://dev.bvracers.xyz/extension/'),'wrong origin');
          if(req.method==='GET')return Response.json({results:history},{headers:diagnostics?{'X-BVR-Bop-Diagnostics':'1'}:{}});
          if(req.method==='DELETE'){
            const row=history.find(r=>url.endsWith('/results/'+r.id)&&req.headers['X-Run-Id']===r.runId);
            assert(row,'withdrawal identified by result and run');
            row.active=false;
            return new Response(null,{status:204});
          }
          if(url.endsWith('/sharing'))return Response.json({saved:true});
          const body=JSON.parse(req.body);
          posts.push(body);
          if(paused)return Response.json({reason:'UPLOADS_PAUSED'},{status:503});
          const {runId,course,carKey,timeMs,weekId}=body;
          const receipt={runId,course,carKey,timeMs,weekId,id:history.length+1,active:true,hasTrace:true,
            private:url.endsWith('/private')};
          history.push(receipt);
          const ladder=runId==='week2-better'?{weekId,weekly:{rank:1,total:8,record:true},allTime:{rank:4,total:18,record:false}}:
            runId==='absolute'?{weekId:99,weekly:{rank:1,total:8,record:true},allTime:{rank:1,total:12,record:true}}:undefined;
          return Response.json({...receipt,ladder},{status:201});
        };
        mem.ddLocalBoardV1={enabled:true,automatic:true,withAnalysis:true,highwayConsent:true,
          profile:{dev:true,nickname:'Pilot',device:'C'.repeat(43),link:options.link}};
        const previous=await setting({});
        assert(previous.needsConsent&&!previous.automatic,'old opt-in excludes weekly uploads and BoP');
        const legacy=await save(capture('legacy',62));
        assert(legacy.share?.weekId===0&&!legacy.share.shared&&!posts.length,'legacy capture kept in archive');
        assert((await manual('legacy')).shared&&Object.keys(posts[0]).length===7&&!('finishedAt' in posts[0]),
          'legacy body has no invented timestamp');
        const boundary=Date.UTC(2026,11,28,4);
        const bop={active:true,mode:'full',source:'canyon',engine:0.9,nos:1,mass:1.1,yaw:1,governorOff:false};
        mem.ddRetention={auto:true,maxMB:32};
        const actualNow=Date.now;
        Date.now=()=>boundary+60;
        const bestRef=async()=>{
          const {runs}=await call('dd-car-runs',{car:sample.carModel},true);
          const pool=DDWeek.pool(runs.filter(r=>r.direction==='uphill'&&r.source==='own'));
          return pool.sort((a,b)=>a.duration-b.duration)[0]?.id;
        };
        assert(await bestRef()===undefined,'Week 0 only available by explicit choice');
        const week1=await save(capture('week1',66,boundary-1,{
          telemetryColumns:DDFeed.columns,telemetry:capture('week1',66,boundary-1).points.map(([t,x,y,z,speed])=>
            DDFeed.columns.map(name=>({receivedMs:t*1000,x,y,z,speed}[name]??0))),
          bop:{...bop,driver:'Local only'},
          bopChanges:[{frame:5,bop:{...bop,engine:1}}]}));
        assert(week1.record?.weekly&&week1.record.allTime&&week1.record.gainMs===null&&
          week1.share.weekId===1&&!week1.share.shared&&posts.length===1,'manual week 1 despite faster archive');
        assert((await setting({...options,automatic:true,confirmed:true})).automatic&&
          posts.length===1,'consent never posts existing runs');
        paused=true;
        assert(await bestRef()==='week1','new week starts with prior reference despite faster archive');
        const week2=await save(capture('week2',70,boundary,{carKey:999,bop:null,bopReason:'INVALID'}));
        assert(week2.saved&&week2.share?.autoFailed&&!week2.share.shared&&week2.share.error==='UPLOADS_PAUSED'&&
          !week2.record.allTime&&week2.record.gainMs===null,'first slower weekly PB, autosave survives pause');
        assert(posts.at(-1).weekId===2&&posts.at(-1).finishedAt===boundary&&posts.at(-1).bop===null,
          'Monday at 05:00 Prague belongs to the new week');
        assert(await bestRef()==='week2','first slower weekly lap becomes reference despite upload pause');
        assert(!(await call('dd-storage')).policy.auto,'legacy cleanup cannot remove weekly history');
        assert(!('bopReason' in posts.at(-1)),'old server receives the original format');
        diagnostics=true;
        const pausedManual=await manual('week2');
        assert(posts.at(-1).bopReason==='INVALID','missing BoP reason on negotiated public upload');
        assert(pausedManual.error==='UPLOADS_PAUSED'&&!pausedManual.shared&&
          (await DDDB.get('week2')).duration===70,'manual pause preserves run');
        const count=posts.length;
        assert(!(await save(capture('week2-tie',70,boundary+5))).share&&
          !(await save(capture('week2-slower',73,boundary+10,{bop:null,bopReason:'NOT_FOUND'}))).share&&
          (await manual('week2-slower')).error&&posts.length===count,'ties and slower attempts stay local');
        assert((await list()).filter(i=>!i.shared).length===2,'no upload receipt for paused attempts');
        paused=false;
        assert((await manual('week2')).shared&&(await manual('week1')).shared,'manual retry per original week');
        const sent=posts.at(-1);
        assert(sent.weekId===1&&sent.finishedAt===boundary-1&&sent.bop.changed&&sent.bop.mass===1.1&&
          sent.bop.engine===0.9&&!('driver' in sent.bop)&&Object.keys(sent.bop).length===9,
          'delayed upload keeps first BoP and original week');
        assert(Object.keys(sent).sort().join()==='bop,captureVersion,carKey,course,finishedAt,measurement,runId,timeMs,trace,weekId',
          'no driver, storage, diagnostics or BoP history');
        const improved=await save(capture('week2-better',69,boundary+15));
        assert(improved.record.gainMs===1000&&!improved.record.allTime&&improved.share.shared,
          'new personal best compares only to this week');
        assert(improved.record.ladder.weekly.record && improved.record.ladder.allTime.rank===4,'server-confirmed position reaches popup');
        assert((await manual('week2')).error,'stale selection cannot replace updated weekly best');
        const board=await call('dd-share-list');
        assert(board.items.length===3&&board.items.every(i=>i.shared)&&
          board.items.some(i=>i.runId==='week2-better')&&!board.items.some(i=>i.runId==='week2'),
          'only one best per model, course and week');
        const summary=await call('dd-share-list',{uploadsOnly:true});
        assert(summary.uploads.map(i=>i.weekId).join()==='0,2,1,2','individual history receipts include archive');
        const old=board.active.find(i=>i.runId==='week1');
        assert((await call('dd-share-withdraw',{...options,runId:old.runId,id:old.id})).error,
          'paired extension cannot withdraw results');
        history.find(r=>r.id===old.id).active=false; // independently archived on the server
        const remaining=await list();
        assert(remaining.find(i=>i.weekId===1).withdrawn&&remaining.filter(i=>i.shared).length===2&&
          (await DDDB.get('week1')).duration===66,'other weeks and original garage untouched');
        const personal=await call('dd-share-private',{...options,runId:'week2-slower',confirmed:true});
        assert(personal.saved&&posts.at(-1).weekId===2&&posts.at(-1).bopReason==='NOT_FOUND','private weekly attempts explicit only');
        assert(await bestRef()==='week2-better','faster weekly run replaces the weekly reference');
        const absolute=await save(capture('absolute',61,boundary+20));
        assert(absolute.record.allTime&&!absolute.record.ladder,'lifetime best ignores wrong-week receipt');
        for(const [id,finishedAt] of [['hw-one',boundary-1],['hw-two',boundary]]){
          const res=await call('dd-highway-save',{...proof,run:{...hw,id,finishedAt,bop}},true);
          assert(res.saved&&res.share?.shared&&posts.at(-1).runId===id&&posts.at(-1).weekId===DDWeek.id(finishedAt)&&
            !posts.at(-1).trace.splits,'separate Highway weekly PB '+id);
          const ref=await call('dd-highway-reference',{car:hw.carModel},true);
          assert(ref.reference?.bestId===id,'Highway auto reference '+id);
        }
        await call('dd-delete',{id:'hw-two'});
        const beforeTie=posts.length;
        const tie=await call('dd-highway-save',{...proof,run:{...hw,id:'hw-tie',finishedAt:boundary+1,bop}},true);
        assert(tie.saved&&!tie.record&&!tie.share&&posts.length===beforeTie,'deleted Highway PB wins tie');
        // Explicit recovery in Grid, with no background resends or re-publication of removed results.
        const toggle=automatic=>setting({...options,allOnline:true,automatic,confirmed:true});
        const unified=await toggle(true);
        assert(unified.automatic&&unified.shareRecords&&unified.readRecords&&unified.highwayConsent,'single opt-in');
        assert(!unified.referenceScope,'old consent was not upgraded');
        const priorBoardFetch=window.fetch;
        const filter={course:'uphill',carKey:'corolla',weekId:null};
        let grants=0,revoked=false,referenceSent,denyGrant=false;
        window.fetch=async(url,req)=>{
          if(url.endsWith('/reference/share')){
            referenceSent=JSON.parse(req.body);
            return Response.json({shared:true,id:referenceSent.id});
          }
          if(url.endsWith('/reference/consent')){
            const body=JSON.parse(req.body);
            assert(body.consent===true&&body.consentScope==='leaderboard-v1','explicit confirmation');
            if(denyGrant)return Response.json({confirmed:false});
            grants++;
            return Response.json({confirmed:true});
          }
          if(!url.includes('/leaderboard'))return priorBoardFetch(url,req);
          assert(req.headers['X-Delta-Device']&&req.method==='POST','authenticated list');
          const row={id:7,rank:1,timeMs:62000,driver:'Apex',mine:false,weekId:2,bop,bopStable:true,hasReference:true};
          if(url.endsWith('/leaderboard'))return Response.json({...filter,currentWeek:2,rows:[row]});
          if(revoked)return Response.json({error:'Unavailable'},{status:404});
          return Response.json({...filter,currentWeek:2,row,reference:{version:1}});
        };
        assert((await call('dd-leaderboard',filter,true)).error,'database only');
        assert((await call('dd-leaderboard',{...filter,weekId:-1})).error,'invalid filter');
        const boardList=await call('dd-leaderboard',filter);
        assert(boardList.rows?.[0]?.id===7&&!grants,'board without broader opt-in '+JSON.stringify(boardList));
        const getRef=()=>call('dd-leaderboard-reference',{...filter,id:7});
        assert((await getRef()).reference.version===1,'available reference');
        revoked=true;
        assert((await getRef()).error,'withdrawn reference');
        const captured=await DDDB.get('week1');
        chrome.runtime.getManifest=()=>({version:captured.captureVersion});
        const uploadReference=()=>call('dd-share-reference',{...options,id:history.find(h=>h.runId==='week1').id,runId:'week1',confirmed:true});
        const originalScope=await uploadReference();
        assert(originalScope.shared&&referenceSent&&!('consentScope' in referenceSent)&&!('bopStable' in referenceSent),'no new fields on previous permission '+JSON.stringify(originalScope));
        const grantOptions={...options,allOnline:true,automatic:true,confirmed:true,consentScope:'leaderboard-v1'};
        assert((await setting(grantOptions)).error&&!grants,'cannot expand via database IPC');
        const extend={extendReferences:true,link:options.link,consentScope:'leaderboard-v1',confirmed:true};
        const optIn=(patch={})=>call('dd-share-settings',{...extend,...patch},'editor');
        assert((await setting(extend)).error&&(await call('dd-share-settings',extend,true)).error,'editor only');
        assert((await optIn({link:'stale'})).error&&(await optIn({confirmed:false})).error&&!grants,'stale or absent consent');
        const prior=structuredClone(mem.ddLocalBoardV1), postsBeforeGrant=posts.length;
        denyGrant=true;
        assert((await optIn()).error&&!grants&&JSON.stringify(mem.ddLocalBoardV1)===JSON.stringify(prior),'no acknowledgement');
        denyGrant=false;
        const [first,again]=await Promise.all([optIn(),optIn()]);
        prior.profile.referenceScope='leaderboard-v1';
        assert(first.referenceScope===prior.profile.referenceScope&&again.referenceScope===first.referenceScope&&grants===1,'duplicate');
        assert(posts.length===postsBeforeGrant&&JSON.stringify(mem.ddLocalBoardV1)===JSON.stringify(prior),'scope-only update');
        await toggle(false);
        assert((await optIn()).error&&!(await setting({})).automatic&&grants===1,'do not enable disabled sharing');
        const broad=await call('dd-share-settings',grantOptions,'editor');
        assert(grants===2&&broad.referenceScope==='leaderboard-v1'&&(await setting({})).referenceScope===broad.referenceScope,'one additional explicit opt-in');
        await uploadReference();
        assert(referenceSent.consentScope==='leaderboard-v1'&&referenceSent.bopStable===false,'confirmed scope and change in BoP');
        delete chrome.runtime.getManifest;
        window.fetch=priorBoardFetch;
        const off=await toggle(false);
        assert(!off.referenceScope,'removed broad scope');
        assert(!off.automatic&&!off.shareRecords&&!off.readRecords&&!off.highwayConsent,'single opt-out');
        const batch=()=>call('dd-share-available');
        assert((await call('dd-share-available',{},true)).error,'batch restricted to database');
        const offset=posts.length;
        await save(capture('retry-3a',64,boundary+604800001));
        await save(capture('retry-3b',68,boundary+604800002));
        await save(capture('retry-4',69,boundary+1209600001));
        assert(posts.length===offset,'manual means no automatic retry');
        paused=true;
        const stopped=await batch();
        assert(!stopped.ok&&stopped.error==='UPLOADS_PAUSED','paused batch');
        paused=false;
        const [one,two]=await Promise.all([batch(),batch()]);
        assert(one.ok&&two.ok&&one.shared.length===2&&one.failed===0&&one.shared.map(x=>x.runId).sort().join()==='retry-3a,retry-4','only missing weekly bests');
        assert(posts.length===offset+3 && (await batch()).available===0 && posts.length===offset+3,'no repeats on double click');
        // A faster new lap saved during the batch invalidates the pending older candidate.
        const future=boundary+3*604800000;
        await save(capture('next-1',70,future));
        await save(capture('next-2',71,future+604800000));
        const firstFetch=window.fetch;
        let freshLap;
        window.fetch=(url,req)=>{
          if(!freshLap&&req?.method==='POST'&&url.endsWith('/results')){
            const first=JSON.parse(req.body).runId;
            freshLap=save(capture('next-better',65,future+(first==='next-1'?604800000:0)));
          }
          return firstFetch(url,req);
        };
        const before=posts.length, stale=await batch();
        await freshLap;
        assert(stale.shared.length===1 && stale.failed===1 && posts.length===before+1,'stale weekly PB skipped');
        window.fetch=firstFetch;
        const latest=await batch();
        assert(latest.shared.length===1 && latest.shared[0].runId==='next-better','another click sends only updated best');
        const beforeAlias=posts.length;
        const gt={carModel:'MUSTANGGT',carName:'Ford Mustang GT'};
        await save(capture('gt-old',71,future,gt));
        await save(capture('gt-fast',69,future,{carModel:'FORD MUSTANG GT',carName:''}));
        await save(capture('gt-slower',70,future,{carModel:'MUSTANG',carName:''}));
        await save(capture('unlisted',68,future,{carModel:'UNLISTEDMODEL',carName:''}));
        const mixed=await batch();
        assert(mixed.shared.length===1 && mixed.shared[0].runId==='gt-fast' && mixed.shared[0].carKey==='mustang',
          'manual upload groups model aliases by week');
        const skipped=mixed.excluded.find(x=>x.runId==='unlisted');
        assert(skipped?.reason.includes('Unknown model')&&skipped.timeMs===68000,'reason for skipped model');
        const repeat=await batch();
        assert(!repeat.available && repeat.alreadyShared && repeat.excluded.some(x=>x.runId==='unlisted') &&
          posts.length===beforeAlias+1,'no retry or duplicate under another model name');
        // Leader summaries and opt-ins cannot be requested by other pages.
        const category={carKey:'corolla',course:'uphill'};
        const pref=(recordOption,enabled=true)=>call('dd-share-settings',{
          recordOption,enabled,confirmed:true,link:options.link},'editor');
        assert((await call('dd-record-list',category,true)).disabled,'records off by default');
        const read=await pref('readRecords');
        assert(read.readRecords&&!read.shareRecords,'reading does not publish');
        assert((await call('dd-record-list',category)).error,'game only');
        let seen=[];
        window.fetch=async (url,req)=>{
          if(url.startsWith(location.origin))return original(url,req);
          const resource=url.split('/extension/')[1];
          assert(req.cache==='no-store'&&req.credentials==='omit','no browser cache');
          const body=JSON.parse(req.body);
          seen.push(resource);
          return Response.json({...body,weekId:2,weekly:[],allTime:[]});
        };
        assert((await call('dd-record-list',category,true)).weekId===2,'summaries');
        const pick={...category,weekId:2,id:4,scope:'weekly'};
        assert((await call('dd-record-read',pick,true)).id===4,'one reference');
        assert((await call('dd-record-read',{...pick,weekId:1},true)).error,'week changed');
        assert((await pref('shareRecords')).shareRecords,'separate opt-in');
        assert(!(await pref('readRecords',false)).readRecords,'disable');
        assert((await call('dd-record-list',category,true)).disabled,'disabled sends nothing');
        assert(seen.join()==='records,reference,reference','explicit requests only');
        Date.now=actualNow;
    }""", samples)
    print("PASS: archive, weekly Canyon and Highway, BoP, consent, paused uploads, ranks and bulk retries")


def check_deleted(page, samples):
    """Confirmed times survive a local deletion and a service worker restart."""
    install(page)
    page.evaluate("""async ({sample})=>{
      const check=(ok,why)=>{if(!ok)throw Error(why)};
      const boundary=Date.UTC(2026,11,28,4);
      const posts=[], history=[];
      const original=fetch;
      window.fetch=async (url,req)=>{
        if(url.startsWith(location.origin))return original(url,req);
        check(url.endsWith('/extension/results'),'unexpected API');
        if(req.method==='GET')return Response.json({results:history});
        const {course,carKey,weekId,runId,timeMs}=JSON.parse(req.body);
        posts.push(runId);
        history.push({course,carKey,weekId,runId,timeMs,active:true,id:posts.length});
        return Response.json({id:posts.length,active:true,hasTrace:true});
      };
      mem.ddLocalBoardV1={enabled:true,automatic:true,withAnalysis:true,weeklyConsent:true,
        profile:{dev:true,link:'paired',device:'D'.repeat(43)}};
      const save=(id,duration,finishedAt)=>call('dd-save',{shareCapture:'panel-gate',run:{
        ...sample,id,duration,finishedAt,points:sample.points.map(([t,...r])=>[t*duration/sample.duration,...r])}},true);
      check((await save('first',125,boundary-1)).share?.shared,'first upload');
      checkProtectedPair('D'.repeat(43));
      await call('dd-delete',{id:'first'});
      check(!await DDDB.get('first')&&history.length===1,'only local run deleted');
      const slow=await save('slow',127,boundary-1);
      check(slow.saved&&!slow.record&&!slow.share&&posts.join()==='first','deleted PB beats slower local PB');
      check((await DDDB.get('slow')).duration===127,'slower local run kept');
      const tie=await save('tie',125,boundary-1);
      check(tie.saved&&!tie.record&&!tie.share&&posts.length===1,'deleted PB wins tie');
      await call('dd-delete',{id:'tie'});
      const faster=await save('faster',124,boundary-1);
      check(faster.record?.gainMs===1000&&faster.share?.shared,'gain uses deleted record');
      await call('dd-delete',{id:'faster'});
      const week=await save('monday',128,boundary);
      check(week.record?.weekly&&!week.record.allTime&&week.record.gainMs===null&&week.share?.shared&&
        history.at(-1).weekId===2,'first slower Monday remains eligible');
      await call('dd-delete',{id:'monday'});
      await call('dd-delete',{id:'slow'});
      window.savedHistory=history;
    }""",samples)
    history=page.evaluate("savedHistory")
    install(page)
    page.evaluate("""async ({sample,history})=>{
      const check=(ok,why)=>{if(!ok)throw Error(why)};
      const boundary=Date.UTC(2026,11,28,4);
      const save=(id,duration,finishedAt=boundary,carModel=sample.carModel)=>call('dd-save',
        {shareCapture:'panel-gate',run:{...sample,id,duration,finishedAt,carModel,
         points:sample.points.map(([t,...r])=>[t*duration/sample.duration,...r])}},true);
      const original=fetch;
      const posts=[];
      let offline=true;
      window.fetch=async (url,req)=>{
        if(url.startsWith(location.origin))return original(url,req);
        if(offline)throw new TypeError('offline');
        if(req.method==='GET')return Response.json({results:history});
        if(req.method==='DELETE')return new Response(null,{status:204});
        posts.push(JSON.parse(req.body).runId);
        return Response.json({id:42,active:true,hasTrace:true});
      };
      const slow=await save('restart',129);
      check(slow.saved&&!slow.record&&!slow.share,'confirmed weekly best survives restart offline');
      const better=await save('offline',126);
      check(better.saved&&better.record?.weekly&&!better.record.allTime&&better.record.gainMs===2000&&
        !better.share?.shared,'offline uses confirmed PB and weekly best');
      offline=false;
      const sent=await call('dd-share-available');
      check(sent.shared.length===1&&posts.join()==='offline','manual recovery of only the missing weekly PB');
      const profile=mem.ddLocalBoardV1;
      profile.automatic=false;
      const other=await save('other',132,boundary,'MIATA');
      check(other.record?.allTime&&other.share&&!other.share.shared,'model independent');
      const entry={...history.at(-1),runId:'other-device',carKey:other.share.carKey,timeMs:129000};
      history.push(entry);
      const reply=await call('dd-share-best',{runId:'other',board:true,link:'paired',withAnalysis:true},true);
      check(reply.notFaster&&!reply.shared&&posts.length===1,'stale share prompt cannot send slower lap');
      await call('dd-delete',{id:'other'});
      history.push({...entry,timeMs:95000,private:true},{...entry,timeMs:90000,active:false});
      await call('dd-share-list',{uploadsOnly:true});
      const improved=await save('other-fast',128,boundary,'MIATA');
      check(improved.record?.gainMs===1000,'inactive and private receipts ignored');
      await call('dd-delete',{id:'other-fast'});
      const off=await call('dd-share-settings',{unpair:true,confirmed:true,link:'paired'},'editor');
      check(!off.error&&!off.link&&!mem.ddLocalBoardV1.enabled,'offline disconnect from editor');
      offline=true;
      const solo=await save('solo',132,boundary,'MIATA');
      check(solo.saved&&solo.record?.allTime&&!solo.share?.shared,'unpaired uses local history alone');
      await call('dd-delete',{id:'solo'});
      mem.ddLocalBoardV1={enabled:true,automatic:true,withAnalysis:true,weeklyConsent:true,
        profile:{dev:true,link:'second-account',device:'E'.repeat(43)}};
      const switched=await save('switched',138,boundary,'MIATA');
      check(switched.record?.allTime&&!switched.share?.shared,'no previous profile times after switching');
      await call('dd-delete',{id:'switched'});
      offline=false;
      const cold=await save('cold',140,boundary,'MIATA');
      check(cold.saved&&!cold.record&&!cold.share&&posts.length===1,'existing pairing with no cache loads history');
      checkProtectedPair('E'.repeat(43));
    }""",dict(sample=samples['sample'],history=history))
    print("PASS: deleted PB, tie, gain, rollover, restart, offline, retry, stale prompt and unpair")


def replay(page, board_setup=None, *, offline=False, delayed=False):
    # Source scripts run as shipped. Only the game telemetry, clocks and the
    # Chrome API boundary are simulated. The frame holds the worker code.
    page.goto(ORIGIN)
    page.evaluate("""() => {
        document.body.innerHTML='<div id="gamepanel"></div><iframe hidden name="worker"></iframe>';
    }""")
    install(page.frame(name="worker"))
    if board_setup:
        board_setup(page.frame(name="worker"))
    points = next(r["points"] for r in json.loads(
        (BASE / "default-references.json").read_text(encoding="utf-8")
    ) if r["direction"] == "uphill")
    page.evaluate("""([pts,boardKey])=>{
        const worker=frames.worker;
        window.log=[];
        const attach=Element.prototype.attachShadow;
        Element.prototype.attachShadow=function(o){return attach.call(this,{...o,mode:'open'})};
        // Chrome exposes the same local pairing to the game and service worker.
        const prefs={ddDriverName:'LegacyIgnored',ddSetupGuideDone:true,[boardKey]:worker.mem[boardKey]};
        const paired=prefs[boardKey]?.enabled && prefs[boardKey].profile?.link;
        window.expectedDriver=paired?prefs[boardKey].profile.nickname:'';
        window.chrome={
          runtime:{id:'test',getURL:x=>location.origin+'/'+x,sendMessage:async m=>{
            if(m.type==='dd-save')window.recordedDriver=m.run.driver;
            const result=await worker.call(m.type, structuredClone(m), true);
            log.push([m.type,m.shareCapture,result?.error,result?.share?.course]);
            return structuredClone(result);
          },onMessage:{addListener(){},removeListener(){}}},
          storage:{local:{get:async()=>prefs,set:async o=>Object.assign(prefs,o)},
                   onChanged:{addListener(){},removeListener(){}}}
        };
        let now=1000;
        Object.defineProperty(performance,'now',{value:()=>now});
        window.clock=t=>now=t;
        window.feed=([t,x,y,z,speed])=>{
            window.dispatchEvent(new MessageEvent('message',{source:window,origin:location.origin,
              data:{nfsu2:'car',track:7007,carModel:'COROLLA',carKey:1,car:true,pos:[x,y,z],
                speed,rpm:1200,gear:1,throttle:0,brake:1,state:{world:true,driving:true,roam:true},
                events:{resets:0,impacts:0},time:now/1000,frame:now}}));
        };
        window.pts=pts;
    }""", [points,"bvrSeason1Board" if MANIFEST["version"].startswith("0.13.") else "ddLocalBoardV1"])
    for group in MANIFEST["content_scripts"]:
        for name in group["js"]:
            page.add_script_tag(path=str(BASE/name))
    page.wait_for_function("log.some(x=>x[0]==='get-timing-data')")
    page.evaluate("feed(pts[0])")
    page.wait_for_function("log.some(x=>x[0]==='dd-car-runs')")
    for t, label in [(1500,"11 players Starts in 13 s"), (14500,"16 players Get ready"), (19600,"0:00.1") if delayed else (19500,"0:00.0")]:
        page.evaluate("""([t,label])=>{
            clock(t);
            document.querySelector('#gamepanel').innerText='Canyon race '+label;
        }""", [t, label])
        page.wait_for_timeout(60)
        if delayed and t==19600:
            page.evaluate("clock(19602.2)")
        page.evaluate("feed(pts[0])")
        page.wait_for_timeout(60)
    page.evaluate("""()=>{
        for (const p of pts.slice(1)) {
            if(19500+p[0]*1000<=performance.now())continue;
            clock(19500+p[0]*1000);
            feed(p);
        }
        // Give the recorder one following sample beyond the endpoint (20 ms sampling floor).
        clock(19500+pts.at(-1)[0]*1000+50);
        feed(pts.at(-1));
        clock(19500+pts.at(-1)[0]*1000+1000);
    }""")
    page.locator('#recordAnnouncement').wait_for(state="visible",timeout=9000)
    assert page.evaluate('recordedDriver')==page.evaluate('expectedDriver')
    if delayed:
        row=page.frame(name='worker').evaluate("""async()=>{
            const runs=await DDDB.list();
            return runs.map(r=>[r.points[0][0],r.duration,r.points.at(-1)[0]]);
        }""")
        assert len(row)==1 and row[0][0]==.1022 and row[0][1]==row[0][2],row
        assert page.evaluate("log.filter(x=>x[0]==='dd-save').length===1 && !log.some(x=>x[2])")
        print('PASS 102.2ms delayed first sample, persisted once, record announced',row)
    expected="NEW WEEKLY BEST" if page.evaluate("DDWeek.now()===0") else "NEW PERSONAL BEST"
    assert page.locator('#recordAnnouncement strong').inner_text()==expected
    assert not page.locator('#recordGain').is_visible()
    if offline:
        page.wait_for_function("log.some(x=>x[0]==='dd-save')",timeout=6000)
        assert page.evaluate("log.filter(x=>x[0]==='dd-save').length===1 && !log.some(x=>x[2])")
        assert not page.locator("#bestShare").is_visible()
        return
    if board_setup:
        return
    page.locator('#bestShare').wait_for(state="visible",timeout=8000)
    page.locator('#shareLater').click()
    item = page.evaluate("frames.worker.list().then(x=>x[0])")
    assert item['course']=='uphill' and not item['shared']
    assert page.evaluate("id=>frames.worker.best(id).then(x=>x.shared)", item["runId"])
    assert page.evaluate("log.filter(x=>x[0]==='dd-save').length===1 && !log.some(x=>x[2])")
    print("PASS: synthetic Canyon panel, bundled Uphill trace, autosave, prompt, Later and sharing")


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        page = browser.new_page()
        unexpected = []
        errors = []

        def fixture(route):
            name = urlsplit(route.request.url).path[1:]
            if route.request.url == ORIGIN:
                route.fulfill(content_type="text/html", body='<link rel="icon" href="data:,">')
            elif route.request.url.startswith(ORIGIN) and name in ('timing-data.json','default-references.json','releases.json'):
                route.fulfill(path=BASE/name,content_type='application/json')
            else:
                unexpected.append(route.request.url)
                route.abort()

        page.route("**/*", fixture)
        page.on("pageerror", lambda e: errors.append(str(e)))
        samples=check_worker(page)
        weekly=browser.new_page()
        weekly.context.route("**/*", fixture)
        weekly.on("pageerror", lambda e: errors.append(str(e)))
        check_weekly(weekly,samples)
        deleted=browser.new_page()
        deleted.context.route("**/*", fixture)
        deleted.on("pageerror", lambda e: errors.append(str(e)))
        check_deleted(deleted,samples)
        page = browser.new_page()
        page.context.route("**/*", fixture)
        page.on("pageerror", lambda e: errors.append(str(e)))
        replay(page)
        delayed = browser.new_page()
        delayed.context.route("**/*", fixture)
        delayed.on("pageerror", lambda e: errors.append(str(e)))
        replay(delayed,delayed=True)
        paired=browser.new_page()
        paired.context.route("**/*", fixture)
        paired.on("pageerror", lambda e: errors.append(str(e)))

        def linked_profile(worker):
            worker.evaluate("""()=>{
                mem.ddLocalBoardV1={enabled:true,profile:{owner:7,link:'paired',dev:true,nickname:'WebDriver',device:'F'.repeat(43)}};
                const local=fetch;
                window.fetch=(url,options)=>url==='https://dev.bvracers.xyz/extension/results'&&options.method==='GET'
                    ?Promise.resolve(Response.json({results:[]})):local(url,options);
            }""")

        replay(paired,linked_profile)
        assert paired.evaluate('recordedDriver')=='WebDriver'
        assert page.evaluate('recordedDriver')==''
        assert not errors, errors
        assert not unexpected, unexpected
        browser.close()
        print("PASS: PB per course/model, consent, idempotency, delayed/replaced shares, failure, restore and restart")
