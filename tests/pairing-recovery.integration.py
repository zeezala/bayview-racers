"""DD-218: credential migration failures, retry, active device binding and cleanup."""
from pathlib import Path
import runpy

from playwright.sync_api import sync_playwright
from browser_setup import launch_browser

fixture = runpy.run_path(str(Path(__file__).with_name("public-upgrade.integration.py")))


def check(browser):
    context = browser.new_context(offline=True, service_workers="block")
    page = context.new_page()
    seen, errors = [], []

    def site(method, url, token, body):
        seen.append((method, url))
        if (method, url, token) != ("GET", "https://bvracers.xyz/extension/results", "T"*43):
            errors.append((method, url))
            raise AssertionError("Unexpected device or request")
        return {"status": 200, "body": {"owner": 17, "results": []}}

    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route(fixture["ORIGIN"], lambda route: route.fulfill(content_type="text/html", body="<body></body>"))
    page.expose_function("website", site)
    fixture["load"](page)
    page.evaluate("""async () => {
      window.probe=()=>call('dd-share-settings',{probe:true});
      window.check=(ok,why)=>{if(!ok)throw Error(why)};
      const storage=chrome.storage.local;
      window.board=async ()=>(await storage.get('bvrSeason1Board')).bvrSeason1Board;
      window.vault=async operation=>{
        const db=await new Promise((ok,fail)=>{
          const req=indexedDB.open('bvr-pairing-bvrSeason1Board');
          req.onsuccess=()=>ok(req.result);
          req.onerror=()=>fail(req.error);
        });
        try {
          return await new Promise((ok,fail)=>{
            const tx=db.transaction('devices','readwrite');
            const req=operation(tx.objectStore('devices'));
            tx.oncomplete=()=>ok(req.result);
            tx.onabort=()=>fail(tx.error);
          });
        } finally {db.close()}
      };
      const device='T'.repeat(43), profile={nickname:'Test',link:'old',dev:true,device};
      const legacy={enabled:true,automatic:true,withAnalysis:true,weeklyConsent:true,profile};
      await storage.set({bvrSeason1Board:legacy});
      const originalSet=storage.set, originalOpen=indexedDB.open, decrypt=crypto.subtle.decrypt;
      for(const cause of ['open','decrypt','pointer']){
        if(cause==='open')indexedDB.open=function(name,...args){
          if(name.startsWith('bvr-pairing-'))throw Error('Storage unavailable');
          return originalOpen.call(this,name,...args);
        };
        if(cause==='decrypt')crypto.subtle.decrypt=async ()=>{throw Error('Read failed')};
        if(cause==='pointer')storage.set=async patch=>{
          if(patch.bvrSeason1Board)throw Error('Storage full');
          return originalSet(patch);
        };
        await installEvent({reason:'update'});
        const status=await probe();
        check(!status.connected && status.link==='old' && !JSON.stringify(status).includes(device), cause);
        check(JSON.stringify(await board())===JSON.stringify(legacy),'lost original '+cause);
        if(cause==='pointer'){
          const backup=await seed();
          check(backup.runs.length===2 && !JSON.stringify(backup).includes(device),'offline save and backup');
        }
        indexedDB.open=originalOpen;
        crypto.subtle.decrypt=decrypt;
        storage.set=originalSet;
        if(cause!=='open')check((await vault(s=>s.count()))===0,'left a partial copy after '+cause);
      }
    }""")
    assert not seen and not errors, (seen, errors)
    page.evaluate("""async () => {
      const storage=chrome.storage.local, original=storage.set;
      let writes=0;
      storage.set=async patch=>{
        if(patch.bvrSeason1Board)writes++;
        await original(patch);
      };
      await Promise.all([startEvent(),installEvent({reason:'update'})]);
      const unbound=await board(), allow=storage.set;
      storage.set=async patch=>{
        if(patch.bvrSeason1Board?.profile?.owner)throw Error('Owner write interrupted');
        return allow(patch);
      };
      check(!(await probe()).connected,'failed to commit owner');
      check(JSON.stringify(unbound)===JSON.stringify(await board()) && (await vault(s=>s.count()))===1,
        'interrupted owner update lost the old pointer');
      storage.set=allow;
      const results=await Promise.all([startEvent(),installEvent({reason:'update'}),probe(),probe(),
        call('dd-record-list',{course:'uphill',carKey:'corolla'},'https://nfsu2.xyz/')]);
      storage.set=original;
      check(writes===2 && results[2].connected && results[3].connected,'single migration and owner binding');
      const good=await board(), id=good.profile.credentialId;
      check(!('device' in good.profile) && !localStorage.prefs.includes('T'.repeat(43)),'plaintext in settings');
      const row=await vault(s=>s.get(id));
      check(row.owner===17 && good.profile.owner===17,'legacy manual code still unbound');
      check(row.key instanceof CryptoKey && !row.key.extractable && row.key.algorithm.name==='AES-GCM' &&
        row.key.algorithm.length===256 && row.iv.length===12 && row.data.byteLength>43,'invalid record');
      check((await vault(s=>s.count()))===1,'orphan credentials');
      check(!new TextDecoder().decode(row.data).includes('T'.repeat(43)),'plaintext in database');
      const patch=profile=>storage.set({bvrSeason1Board:{...good,profile:{...good.profile,...profile}}});
      for (const change of [{owner:18},{link:'other'},{credentialId:crypto.randomUUID()}]){
        await patch(change);
        await startEvent();
        check(!(await probe()).connected,'used a different profile');
      }
      await patch({});
      const corrupt=structuredClone(row);
      new Uint8Array(corrupt.data)[0]^=1;
      await vault(s=>s.put(corrupt,id));
      check(!(await probe()).connected && (await board()).profile.link==='old','corrupt data');
      await vault(s=>s.put(row,id));
      // A late cleanup must keep only the current pointer.
      await vault(s=>s.put(row,crypto.randomUUID()));
      await startEvent();
      check((await vault(s=>s.count()))===1 && (await probe()).connected,'recovery');
      const backupText=JSON.stringify(await backup());
      check(!backupText.includes(id)&&!backupText.includes('T'.repeat(43)),'credential in backup');
      const previous=fetch;
      let revoked=false;
      window.fetch=async (url,options)=>{
        if(url.startsWith(location.origin))return previous(url,options);
        if(url==='https://bvracers.xyz/extension/pair' && options.method==='DELETE' &&
            options.headers['X-Delta-Device']==='T'.repeat(43))revoked=true;
        throw Error('Website offline');
      };
      const status=await call('dd-share-settings',{unpair:true,confirmed:true,link:'old'},
        chrome.runtime.getURL('hud-editor.html'));
      check(revoked && !status.link && !(await board()).profile && (await vault(s=>s.count()))===0,
        'offline disconnect');
      await startEvent();
      check(!(await probe()).link,'resurrected a disconnected pairing');
    }""")
    assert len(seen) == 4 and not errors, (seen, errors)
    context.close()
    print("PASS failed storage, verification and commit, local races, retry, isolation, cleanup and offline disconnect")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        try:
            check(browser)
        finally:
            browser.close()
