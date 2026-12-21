"""DD-218: two real browser restarts on a disposable, offline unpacked profile."""
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright


SOURCE = Path(__file__).resolve().parents[1]


def start(pw, folder):
    ctx = pw.chromium.launch_persistent_context(
        folder, headless=True, channel="chromium", offline=True,
        args=[f"--disable-extensions-except={SOURCE}", f"--load-extension={SOURCE}",
              "--disable-background-networking", "--no-first-run"])
    try:
        worker = next(iter(ctx.service_workers), None) or ctx.wait_for_event("serviceworker", timeout=12000)
        assert worker.url.startswith("chrome-extension://") and worker.url.endswith("/background.js")
        return ctx, worker
    except Exception:
        ctx.close()
        raise


def check(pw, folder):
    ctx, worker = start(pw, folder)
    try:
        # Legacy profile, before an upgrade. Do not query or modify any live server.
        worker.evaluate("""async () => {
          await DDShareDemo.serial(async () => {});
          await chrome.storage.local.set({
            ddLocalBoardV1:{enabled:true,automatic:true,withAnalysis:true,weeklyConsent:true,
              profile:{dev:true,nickname:'Fixture',link:'old-pair',device:'T'.repeat(43),owner:37}},
            ddRunRevision:'unchanged', ddSetupGuideDone:true
          });
        }""")
        identity = worker.url
    finally:
        ctx.close()
    prior = None
    for _ in range(2):
        ctx, worker = start(pw, folder)
        try:
            assert worker.url == identity
            result = worker.evaluate("""async () => {
              // Wait for onStartup without triggering an on-demand migration.
              for (let n=0; n<100; n++) {
                const state=await chrome.storage.local.get('ddLocalBoardV1');
                if (state.ddLocalBoardV1?.profile?.credentialId) break;
                await new Promise(resolve=>setTimeout(resolve,30));
              }
              const state=await chrome.storage.local.get(null), p=state.ddLocalBoardV1.profile;
              if(!p.credentialId || 'device' in p || JSON.stringify(state).includes('T'.repeat(43)))
                throw Error('Startup did not migrate the credential');
              if(state.ddRunRevision!=='unchanged'||!state.ddSetupGuideDone)
                throw Error('Unrelated setting changed');
              const previous=self.fetch;
              let reads=0;
              try {
                self.fetch=async (url,options)=>{
                  if(url.startsWith(chrome.runtime.getURL('')))return previous(url,options);
                  if(url!=='https://dev.bvracers.xyz/extension/results' || options.method!=='GET' ||
                     options.headers['X-Delta-Device']!=='T'.repeat(43))throw Error('Different pairing');
                  reads++;
                  return Response.json({owner:37,results:[]});
                };
                const result=await DDShareDemo.serial(()=>DDShareDemo.request({type:'dd-share-settings',probe:true}));
                if(reads!==1||!result.connected||!result.automatic||result.link!=='old-pair'||
                   result.nickname!=='Fixture'||result.device||result.credentialId)
                  throw Error('Profile or settings lost on restart');
                return p.credentialId;
              } finally { self.fetch=previous; }
            }""")
            assert prior is None or prior == result, "The startup migration ran twice"
            prior = result
        finally:
            ctx.close()
    print("PASS unpacked source in offline Chromium, two restarts, same pairing and settings")


if __name__ == "__main__":
    with TemporaryDirectory(prefix="bvr-pair-test-") as folder, sync_playwright() as pw:
        check(pw, folder)
