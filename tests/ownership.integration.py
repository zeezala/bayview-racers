"""DD-202. Two paired drivers in one Chrome profile, and offline first use."""
from pathlib import Path
import runpy

from playwright.sync_api import sync_playwright

from browser_setup import launch_browser

# Reuse the synthetic laps, real worker scripts and IndexedDB harness.
worker = runpy.run_path(str(Path(__file__).with_name("share-worker.integration.py")))
ORIGIN = worker["ORIGIN"]
API = "https://dev.bvracers.xyz/extension/"


def isolated_page(browser):
    page = browser.new_page()
    unexpected = []

    def fixture(route):
        url = route.request.url
        if url == ORIGIN:
            route.fulfill(content_type="text/html", body='<link rel="icon" href="data:,">')
        elif url in (ORIGIN + name for name in ("releases.json", "timing-data.json", "default-references.json")):
            route.fulfill(path=worker["BASE"] / url.split("/")[-1], content_type="application/json")
        else:
            unexpected.append(url)
            route.abort()

    page.context.route("**/*", fixture)
    page.on("pageerror", lambda e: unexpected.append(str(e)))
    return page, unexpected


class Website:
    """Track attempted transfers by the actual device, even if the caller ignores the reply."""

    def __init__(self):
        self.devices = {}
        self.read_devices = []
        self.history = {}
        self.posts = []
        self.pair_owner = None
        self.results_owner = None

    def request(self, method, url, token, body):
        assert url.startswith(API), url
        route = url[len(API):]
        if route == "pair" and method == "POST":
            if "expectedOwner" not in body:
                # A legacy manual response has no owner. The new API adds it.
                assert body["code"] == "DEV-" + "A" * 20
                self.devices["X"*43] = 9
                return {"device":"X"*43, "nickname":"First", **({"owner":self.pair_owner} if self.pair_owner is not None else {})}
            owner = body["expectedOwner"]
            device = str(owner).zfill(43)
            self.devices[device] = owner
            return {"device":device, "nickname":body["expectedName"],
                    **({"owner":self.pair_owner} if self.pair_owner is not None else {})}
        owner = self.devices[token]
        if route == "pair" and method == "DELETE":
            del self.devices[token]
            return None
        rows = self.history.setdefault(owner, [])
        if route == "results" and method == "GET":
            self.read_devices.append(token)
            return {"results":rows, **({"owner":self.results_owner} if self.results_owner is not None else {})}
        if route == "sharing" and method == "POST":
            return {"saved": True}
        self.posts.append((owner, route, body["runId"]))
        assert method == "POST", method
        if route in ("results", "private"):
            row = {k: body[k] for k in ("runId", "timeMs", "course", "carKey", "weekId")}
            row.update(id=len(self.posts), active=True, private=route == "private", hasTrace=True)
            rows.append(row)
            return row
        assert route in ("reference/share", "analysis"), route
        return {"shared": True, "id": body.get("id")}


def start(page, samples):
    # Reinstalling in the same page simulates worker restart with persistent
    # storage. The server fixture survives but no worker memory is reused.
    worker["install"](page)
    page.evaluate("""({sample,hw,proof})=>{
      const localFetch=fetch;
      chrome.runtime.getManifest=()=>({version:sample.captureVersion});
      window.fetch=async (url,options)=>{
        if(url.startsWith(location.origin))return localFetch(url,options);
        const token=options.headers['X-Delta-Device'];
        const result=await website(options.method,url,token,JSON.parse(options.body||'{}'));
        return result===null?new Response(null,{status:204}):Response.json(result);
      };
      window.check=(ok,why)=>{if(!ok)throw Error(why)};
      window.pair=async (owner,name,automatic=false)=>{
        const result=await new Promise((resolve,reject)=>{
          const handled=onIPC({type:'dd-bvr-confirm-pair',code:'DEV-'+String(owner).repeat(20),
            owner,name,consent:true,automatic,allOnline:automatic},
            {url:chrome.runtime.getURL('bvr-pair.html')+'#test',id:chrome.runtime.id,frameId:0},resolve);
          if(!handled)reject(Error('Pair request not handled'));
        });
        check(result.paired&&result.automatic===automatic,'pair '+name);
      };
      window.unpair=async ()=>{
        const {link}=await call('dd-share-settings');
        const result=await call('dd-share-settings',{unpair:true,confirmed:true,link},'editor');
        check(link&&!result.error&&!result.link,'disconnect');
      };
      const finishedAt=Date.UTC(2026,11,22,12);
      Date.now=()=>finishedAt+600000;
      window.lap=async (id,duration,driver,captureLink)=>{
        if(captureLink===undefined)captureLink=(await call('dd-share-settings')).link??mem.ddLocalBoardV1?.guestLink??null;
        const points=sample.points.map(([t,...rest])=>[t*duration/sample.duration,...rest]);
        const telemetry=points.map(([t,x,y,z,speed])=>DDFeed.columns.map(col=>
          ({receivedMs:t*1000,x,y,z,speed,throttle:1})[col]??0));
        const run={...sample,id,duration,points,driver,finishedAt,telemetry,telemetryColumns:DDFeed.columns};
        const result=await call('dd-save',{run,shareCapture:'panel-gate',captureLink},true);
        check(result.saved&&result.confirmed,'live capture '+id);
        return result;
      };
      window.highway=id=>call('dd-highway-save',{...proof,run:{...hw,id,finishedAt}},true);
      window.share=async (kind,runId)=>{
        const {link}=await call('dd-share-settings');
        const uploads=kind==='reference'?(await call('dd-share-list',{uploadsOnly:true})).uploads:[];
        const id=uploads.find(r=>r.runId===runId)?.id??1;
        return call('dd-share-'+kind,{link,runId,id,board:true,confirmed:true,withAnalysis:true},kind==='best');
      };
      window.batch=async (...expected)=>{
        const result=await call('dd-share-available');
        check(result.ok&&!result.failed&&result.shared.map(r=>r.runId).sort().join()===expected.sort().join(),
          'wrong upload set '+JSON.stringify(result));
      };
      window.checkDriver=async (own,foreign)=>{
        const list=await call('dd-list');
        const refs=await call('dd-car-runs',{car:sample.carModel},true);
        const backup=await call('dd-export');
        const one=await call('dd-export',{id:own});
        check(one.file?.runs[0]?.id===own,'own run export');
        for(const row of [...backup.file.runs,...one.file.runs]){
          check(!('localScope' in row)&&!('demoCourse' in row),'private metadata in backup');
        }
        for(const rows of [list.runs,refs.runs,backup.file.runs]){
          check(rows.some(r=>r.id===own&&r.source==='own'),'own run missing '+own);
          check(!rows.some(r=>foreign.includes(r.id)),'different driver in database or HUD');
        }
        check(!list.highwayRuns.some(r=>foreign.includes(r.id)),'different driver in Highway history');
        const route={car:sample.carModel,direction:sample.direction};
        check((await call('dd-detail',{id:own})).run?.id===own,'own detail');
        const ownPost=await call('dd-post-analysis',{...route,ids:[own]},true);
        check(ownPost.refs?.[0]?.id===own,'own analysis reference');
        const otherPost=await call('dd-post-analysis',{...route,ids:foreign},true);
        check(!otherPost.refs?.length,'different driver in analysis');
        for(const id of foreign){
          check(!(await call('dd-detail',{id})).run,'different driver detail');
          check(!(await call('dd-export',{id})).file,'different driver export');
        }
        const candidates=await call('dd-share-list');
        const all=[...candidates.items,...candidates.personal,...candidates.excluded];
        check(!all.some(r=>foreign.includes(r.runId)),'different driver in share list');
      };
      window.rejectForeign=async ()=>{
        for(const kind of ['best','private','analysis','reference']){
          const response=await share(kind,kind==='private'?'a-slow':'a-best');
          check(response.error&&!response.saved&&!response.shared,'foreign '+kind+' accepted');
        }
      };
    }""", samples)


def account_switch(browser, samples):
    page, unexpected = isolated_page(browser)
    api = Website()
    page.expose_function("website", api.request)
    start(page, samples)
    page.evaluate("""async ()=>{
      await pair(1,'Alice');
      check((await lap('a-best',70,'Alice')).record?.timeMs===70000,'Alice PB');
      check(!(await lap('a-slow',73,'Alice')).record,'Alice slower');
      const {file}=await call('dd-export',{id:'a-best'});
      await unpair();
      await pair(2,'Bob');
      check(!(await call('dd-export')).file,'empty account cannot export another driver');
      const conflict=await call('dd-import',{file,restore:true});
      check(conflict.conflicts===1&&!conflict.added&&!conflict.duplicates,'ID collision across accounts');
      check((await call('dd-save',{run:file.runs[0],shareCapture:'panel-gate'},true)).error,
        'cannot overwrite original by saving an existing ID');
      // An identical trace may be imported under a new ID, but must never
      // resolve to the inaccessible row or gain the right to publish.
      const copy=file.runs[0];
      delete copy.integrity;
      copy.id='import-b';
      check((await call('dd-import',{file})).added===1,'import must not reuse a foreign row');
      copy.id='repeat-b';
      const repeat=await call('dd-import',{file});
      check(repeat.duplicates===1&&repeat.idMap[copy.id]==='import-b','duplicate in own library');
      check((await share('best','import-b')).error,'import is not an original capture');
      const b=await lap('b-best',72,'Bob');
      check(b.record?.timeMs===72000&&b.record.gainMs===null&&b.share?.runId==='b-best','Bob first PB');
      const replay=await lap('b-best',72,'Bob');
      check(!replay.record&&!replay.share,'save retry cannot announce twice');
      await checkDriver('b-best',['a-best','a-slow']);
      await rejectForeign();
      check((await call('dd-delete',{id:'a-best'})).error,'different driver can delete a run');
    }""")
    assert not api.posts, api.posts
    start(page, samples)
    page.evaluate("""async ()=>{
      await rejectForeign();
      await checkDriver('b-best',['a-best','a-slow']);
      await batch('b-best');
      await batch();
    }""")
    assert api.posts == [(2, "results", "b-best")], api.posts
    page.evaluate("""async ()=>{
      await unpair();
      await pair(1,'Renamed');
      await checkDriver('a-best',['b-best','import-b']);
      await batch('a-best');
      check((await share('analysis','a-best')).shared,'own analysis');
      check((await share('reference','a-best')).shared,'own reference');
      check((await share('private','a-slow')).saved,'own private lap');
    }""")
    assert api.posts[1:] == [(1, "results", "a-best"), (1, "analysis", "a-best"),
                            (1, "reference/share", "a-best"), (1, "private", "a-slow")], api.posts
    assert not unexpected, unexpected
    page.close()
    print("PASS separate PBs, backups, duplicates, references, direct and bulk sharing, restart, renamed driver")


def replace_backup(browser, samples):
    page, unexpected = isolated_page(browser)
    api = Website()
    page.expose_function("website", api.request)
    start(page, samples)
    page.add_script_tag(path=str(worker["BASE"] / "backup.js"))
    page.evaluate("""async ()=>{
      // The Backup page restores directly through DDDB, outside dd-import.
      const backup=async ()=>(await call('dd-export')).file;
      const replace=async (file,expectedLink)=>{
        const {rows}=DDBackup.check(file,'restore');
        const {config}=await call('dd-list');
        const clean=rows.map(r=>{
          const row=DDDB.clean(r,r.source);
          if(row.direction!=='highway')row.splits=DeadfallTiming.sectors(row,config.tracks[row.direction].gates).splits;
          return row;
        });
        return DDDB.addMany(clean,{restore:true,replace:true,expectedLink});
      };
      await pair(1,'Alice');
      await lap('a-canyon',70,'Alice');
      check((await highway('a-highway')).saved,'Alice Highway');
      const alice=await backup();
      const aliceLink=(await call('dd-share-settings')).link;
      await unpair();
      await pair(2,'Bob');
      await lap('b-saved',72,'Bob');
      const bob=await backup();
      check(bob.runs.length===1&&bob.runs[0].id==='b-saved','Bob backup');
      await lap('b-after-backup',71,'Bob');
      const before=await backup();
      check(before.runs.length===2,'second Bob run saved');
      const bobLink=(await call('dd-share-settings')).link;
      for(const [file,link,reason] of [[bob,aliceLink,/Profile changed/],[alice,bobLink,/Database transaction failed/]]){
        let error='';
        try{await replace(file,link)}catch(e){error=e.message}
        check(reason.test(error),'unexpected replace result '+error);
        check(JSON.stringify((await backup()).runs)===JSON.stringify(before.runs),'failed replace lost runs');
      }
      const result=await replace(bob,bobLink);
      check(result.added===1&&!result.conflicts,'Bob restore');
      const restored=await backup();
      check(restored.runs.length===1&&restored.runs[0].id==='b-saved'&&restored.runs[0].duration===72,
        'replace did not restore just Bob’s snapshot');
      check(!(await call('dd-detail',{id:'b-after-backup'})).run,'newer Bob run still present');
      await unpair();
      await pair(1,'Alice');
      const unchanged=await backup();
      check(unchanged.runs.length===2&&JSON.stringify(unchanged.runs)===JSON.stringify(alice.runs),
        'Alice backup changed during Bob restore');
      await checkDriver('a-canyon',['b-saved','b-after-backup']);
      check((await call('dd-detail',{id:'a-highway'})).run?.duration===60,'Alice Highway lost');
    }""")
    assert not api.posts, api.posts
    assert not unexpected, unexpected
    page.close()
    print("PASS exact replace only for current driver, rollback on foreign ID or stale profile")


def offline_first(browser, samples):
    page, unexpected = isolated_page(browser)
    api = Website()
    page.expose_function("website", api.request)
    start(page, samples)
    page.evaluate("""async ()=>{
      check((await lap('offline',70,'Local')).record?.timeMs===70000,'offline PB');
      check((await highway('offline-highway')).record?.timeMs===60000,'offline Highway');
    }""")
    assert not api.posts and not api.devices
    start(page, samples)
    page.evaluate("pair(1,'Alice',true)")
    assert not api.posts, "Enabling automatic sharing must not upload history"
    page.evaluate("batch('offline','offline-highway')")
    assert sorted(r for owner,route,r in api.posts if route == "results" and owner == 1) == [
        "offline", "offline-highway"], api.posts
    api.posts.clear()
    page.evaluate("""async ()=>{
      const original=(await call('dd-share-settings')).link;
      check(original,'first pairing is active');
      await unpair();
      await pair(2,'Alice',true);
      const late=await lap('delayed-save',65,'Alice',original);
      check(!late.record&&!late.share,'late finish after account change must only be stored');
      await batch();
      const b=await lap('new-driver',72,'Alice');
      check(b.record?.timeMs===72000&&b.share?.shared,'different account with same name');
      await checkDriver('new-driver',['offline','offline-highway','delayed-save']);
      const hw=await call('dd-highway-reference',{car:'COROLLA'},true);
      check(hw.reference?.bestId!=='offline-highway','foreign Highway reference');
      await batch();
      await unpair();
      await pair(1,'Original');
      const detail=await call('dd-detail',{id:'delayed-save'});
      check(detail.run?.duration===65,'late finish belongs to the original driver');
      await batch();
    }""")
    assert [(owner,r) for owner,route,r in api.posts if route == "results"] == [(2,"new-driver")], api.posts
    assert all(owner == 2 and r == "new-driver" for owner,_,r in api.posts), api.posts
    assert not unexpected, unexpected
    page.close()
    print("PASS offline first use, opt-in without backfill, manual recovery, delayed finish, auto-share")


def reconnect(browser, samples):
    page, unexpected = isolated_page(browser)
    api = Website()
    page.expose_function("website", api.request)
    start(page, samples)
    page.evaluate("""async ()=>{
      await pair(1,'First');
      window.first=mem.ddLocalBoardV1.profile.link;
      await lap('first',70,'First');
      await unpair();
      window.guest=mem.ddLocalBoardV1.guestLink;
      check(guest && (await lap('unpaired',74,'')).record?.timeMs===74000,'fresh guest library');
      const local=(await call('dd-export')).file.runs;
      check(local.length===1 && local[0].id==='unpaired','unpaired history includes a connected profile');
      await pair(2,'Second',true);
      await checkDriver('unpaired',['first']);
    }""")
    assert not api.posts, "Reconnecting must not send unpaired history"
    page.evaluate("""async ()=>{
      await batch('unpaired');
      await pair(3,'Third');
      await unpair();
      check(!(await lap('late-a',69,'First',first)).record,'stale A announcement');
      check(!(await lap('late-b',68,'',guest)).share,'stale guest upload');
      await lap('third',75,'');
      await pair(3,'Third');
      await checkDriver('third',['first','unpaired','late-a','late-b']);
      await pair(1,'First');
      await checkDriver('late-a',['third','unpaired','late-b']);
      await pair(2,'Second');
      await checkDriver('late-b',['third','first','late-a']);
      await batch();
    }""")
    assert api.posts == [(2, "results", "unpaired"), (2, "reference/share", "unpaired")], api.posts
    assert not unexpected, unexpected
    page.close()
    print("PASS fresh unpaired library, manual share, late saves across multiple pairing changes")


def manual_pair(browser, samples):
    page, unexpected = isolated_page(browser)
    api = Website()
    page.expose_function("website", api.request)
    start(page, samples)
    page.evaluate("""async ()=>{
      const code=()=>call('dd-share-settings',{dev:true,confirmed:true,pairCode:'DEV-'+'A'.repeat(20)},'editor');
      await pair(1,'First');
      await lap('stable',70,'First');
      await unpair();
      const session=await code();
      check(session.link && !session.stableOwner,'manual code must not imply a verified owner');
      const saved=await lap('manual',75,'First');
      check(saved.record?.timeMs===75000,'manual PB');
      await checkDriver('manual',['stable']);
      await batch('manual');
      await unpair();
      const fresh=await code();
      check(fresh.link!==session.link && !(await DDDB.get('manual')),'manual code reused previous garage');
      await batch();
      await pair(1,'First');
      await checkDriver('stable',['manual']);
    }""")
    assert api.posts == [(9, "results", "manual")], api.posts
    assert not unexpected, unexpected
    page.close()
    print("PASS code-only pairing cannot claim by nickname or reuse another connection")


def verified_codes(browser, samples):
    page, unexpected = isolated_page(browser)
    api = Website()
    page.expose_function("website", api.request)
    start(page, samples)
    page.evaluate("""async ()=>{
      const code=()=>call('dd-share-settings',{dev:true,confirmed:true,pairCode:'DEV-'+'A'.repeat(20)},'editor');
      await lap('guest',68,'');
      const session=await code();
      check(!session.stableOwner,'name alone cannot prove ownership');
      checkProtectedPair('X'.repeat(43));
      await lap('old-code',70,'First');
      await chrome.storage.local.set({ddSelectedRefs:{'COROLLA|uphill':'guest'}});
    }""")
    # The server is upgraded while the old manual pairing is still active.
    assert api.read_devices and all(token == "X"*43 for token in api.read_devices)
    api.read_devices.clear()
    api.results_owner=9
    start(page,samples)
    page.evaluate("""async ()=>{
      const before=structuredClone(mem.ddLocalBoardV1);
      const credential=checkProtectedPair('X'.repeat(43));
      const session=await call('dd-share-settings',{probe:true});
      check(session.stableOwner && session.connected,'old code must be upgraded on an authenticated history read');
      const current=mem.ddLocalBoardV1;
      check(current.profile.owner===9 && current.profile.link===before.profile.link &&
        checkProtectedPair('X'.repeat(43))!==credential && current.automatic===before.automatic,'changed pairing or consent');
      check(mem.ddSelectedRefs['COROLLA|uphill']==='guest','lost reference on identity confirmation');
      // The HUD sends just the best, selected and recent traces. Select
      // the slower lap so the same full set of checks covers both libraries.
      const refs={};
      chrome.storage.session={get:async()=>structuredClone(refs),set:async p=>Object.assign(refs,p),
                              remove:async key=>{delete refs[key]}};
      window.checkRecovered=async()=>{
        const selection=await call('dd-session-ref',{mode:'custom',car:'COROLLA',direction:'uphill',id:'old-code'});
        check(!selection.error,'recovered custom reference not available');
        await checkDriver('guest',[]);
        await checkDriver('old-code',[]);
      };
      await checkRecovered();
      await unpair();
    }""")
    assert api.read_devices and all(token == "X"*43 for token in api.read_devices)
    assert not api.devices, "Authenticated disconnect must revoke the original device"
    api.results_owner=None
    page.evaluate("""async ()=>{
      await pair(1,'First');
      check(!(await DDDB.get('guest')) && !(await DDDB.get('old-code')),'same nickname acquired history');
      await unpair();
    }""")
    api.pair_owner=9
    page.evaluate("""async ()=>{
      window.code=()=>call('dd-share-settings',{dev:true,confirmed:true,pairCode:'DEV-'+'A'.repeat(20)},'editor');
      const session=await code();
      check(session.stableOwner && session.connected,'manual code must use server ID');
      await checkRecovered();
      check(!(await lap('slower',73,'First')).record,'previously unpaired best lost');
    }""")
    assert not api.posts, api.posts
    api.results_owner=1
    page.evaluate("""async ()=>{
      const before=mem.ddLocalBoardV1.profile.link;
      check(!(await call('dd-share-settings',{probe:true})).connected,'conflicting receipt owner');
      check(!(await call('dd-share-available')).ok,'wrong device history accepted');
      check((await share('analysis','guest')).error,'analysis sent after a conflicting history');
      check((await share('private','slower')).error,'private run sent after a conflicting history');
      check(mem.ddLocalBoardV1.profile.link===before && mem.ddLocalBoardV1.profile.owner===9,'owner overwritten');
    }""")
    api.results_owner=None
    page.evaluate("""async ()=>{
      check(!(await call('dd-share-settings',{probe:true})).connected,'missing owner cleared an identity conflict');
    }""")
    api.results_owner=9
    page.evaluate("""async ()=>{
      check((await call('dd-share-settings',{probe:true})).connected,'same confirmed owner did not recover');
    }""")
    for invalid in [0,-1,1.3,2**53,"9",True]:
        api.pair_owner=invalid
        page.evaluate("""async ()=>{
          const before=mem.ddLocalBoardV1.profile.link;
          check((await code()).error && mem.ddLocalBoardV1.profile.link===before,'invalid owner replaced pairing');
        }""")
    api.pair_owner=1
    page.evaluate("""async ()=>{
      const before=mem.ddLocalBoardV1.profile.link;
      const response=await new Promise(resolve=>onIPC({type:'dd-bvr-confirm-pair',code:'DEV-'+'9'.repeat(20),
         owner:9,name:'First',consent:true,automatic:false},
         {url:chrome.runtime.getURL('bvr-pair.html')+'#test',id:chrome.runtime.id,frameId:0},resolve));
      check(!response.paired && mem.ddLocalBoardV1.profile.link===before,'website pairing accepted wrong owner');
    }""")
    api.pair_owner=api.results_owner=9
    page.evaluate("""async ()=>{
      await unpair();
      await pair(9,'Renamed');
      await checkRecovered();
      await batch('guest');
    }""")
    assert api.posts == [(9, "results", "guest")], api.posts
    assert not unexpected, unexpected
    page.close()
    print("PASS stable manual pairing, old connection upgrade, mismatched and malformed identities, website return")


def legacy(browser, samples):
    page, unexpected = isolated_page(browser)
    api = Website()
    page.expose_function("website", api.request)
    start(page, samples)
    page.evaluate("""async ()=>{
      await pair(1,'First');
      await lap('pre-upgrade',70,'First');
      // Old installations stored both a sealed trace and a share marker but
      // did not bind either to an account. Simulate that exact upgrade.
      delete mem.ddLocalBoardV1LibrariesV1;
      await chrome.storage.local.set({});
      await new Promise((resolve,reject)=>{
        const req=indexedDB.open('deadfall-delta-runs');
        req.onerror=()=>reject(req.error);
        req.onsuccess=()=>{
          const db=req.result;
          const tx=db.transaction('runs','readwrite');
          tx.oncomplete=()=>{db.close();resolve()};
          tx.onabort=()=>reject(tx.error);
          const store=tx.objectStore('runs');
          const q=store.get('pre-upgrade');
          q.onsuccess=()=>{
            const old=q.result;
            check(old.demoCourse && old.localScope,'setup');
            delete old.localScope;
            store.put(old);
          };
        };
      });
    }""")
    start(page, samples)
    page.evaluate("""async ()=>{
      check((await call('dd-detail',{id:'pre-upgrade'})).run?.duration===70,'old lap unavailable');
      check(!(await DDDB.get('pre-upgrade')).demoCourse,'unverified share marker');
      check((await share('best','pre-upgrade')).error,'legacy upload');
      await batch();
      await unpair();
      await pair(2,'First');
      check(!(await DDDB.get('pre-upgrade')),'legacy followed a different owner');
      await batch();
      await pair(1,'NewName');
      check((await DDDB.get('pre-upgrade')).duration===70,'legacy lap lost');
      check(!(await lap('slower-upgrade',73,'NewName')).record,'old measured PB ignored after upgrade');
    }""")
    assert not unexpected and not api.posts, (unexpected,api.posts)
    page.close()
    print("PASS legacy capture stays local, readable after returning, no legacy upload")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        fixture, errors = isolated_page(browser)
        samples = worker["check_worker"](fixture)
        assert not errors, errors
        fixture.close()
        account_switch(browser, samples)
        replace_backup(browser, samples)
        offline_first(browser, samples)
        reconnect(browser, samples)
        legacy(browser, samples)
        manual_pair(browser, samples)
        verified_codes(browser, samples)
        browser.close()
