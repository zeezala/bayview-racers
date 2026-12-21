"""DD-206. Eligibility, portable history and damaged lap recovery on synthetic data."""
from contextlib import contextmanager
from pathlib import Path
import runpy

from playwright.sync_api import sync_playwright

from browser_setup import launch_browser


# The worker, IndexedDB and timing calculations are real. No requests leave
# the fixture. The fake website records every attempted transfer by device.
fixture = runpy.run_path(str(Path(__file__).with_name("ownership.integration.py")))


@contextmanager
def profile(browser, samples):
    page, unexpected = fixture["isolated_page"](browser)
    page.context.set_offline(True)
    site = fixture["Website"]()
    site.pair_owner = site.results_owner = 1
    page.expose_function("website", site.request)
    try:
        fixture["start"](page, samples)
        yield page, site
        assert not unexpected, unexpected
    finally:
        page.context.close()


def excluded_finishes(browser, samples):
    with profile(browser, samples) as (page, site):
        page.evaluate("""async ({sample,hw,proof})=>{
          const finishedAt=Date.UTC(2026,11,22,12);
          const save=(id,change={},shareCapture='panel-gate')=>
            call('dd-save',{run:{...sample,id,finishedAt,...change},shareCapture,captureLink:null},true);
          const saveHighway=(id,change={},evidence=proof)=>
            call('dd-highway-save',{...evidence,run:{...hw,id,finishedAt,...change},captureLink:null},true);
          const resets=structuredClone(sample.points);
          resets.at(-1)[6]=1;
          const local=async (id,job)=>{
            const result=await job;
            check(!result.share && !result.record,id+' announced or offered');
            const row=await DDDB.get(id);
            check(!row?.demoCourse,id+' received an upload marker');
            check(result.error || (result.saved && row),id+' was neither rejected nor stored');
            return result;
          };
          await local('reset',save('reset',{resetCount:1}));
          await local('sample-reset',save('sample-reset',{points:resets}));
          await local('unfinished',save('unfinished',{failed:true}));
          await local('fallback',save('fallback',{},'fallback'));
          await local('manual',save('manual',{},null));
          const estimate=await local('estimate',save('estimate',{estimated:true}));
          check(estimate.saved && !estimate.confirmed,'estimate missing from local history');
          const official=await local('estimate',call('dd-confirm-estimate',{id:'estimate',time:sample.duration}));
          const corrected=await DDDB.get('estimate');
          check(official.saved && official.confirmed && !corrected.estimated &&
            corrected.finishMethod==='Confirmed official time','manual correction not saved locally');
          await local('hw-reset',saveHighway('hw-reset',{resetCount:1}));
          await local('hw-unfinished',saveHighway('hw-unfinished',{failed:true}));
          await local('hw-estimate',saveHighway('hw-estimate',{estimated:true}));
          await local('hw-no-telemetry',saveHighway('hw-no-telemetry',{telemetry:[]}));
          await local('hw-no-gate',saveHighway('hw-no-gate',{}, {shareCapture:'panel-gate'}));
          await pair(1,'Tester',true);
          const list=await call('dd-share-list');
          check(!list.items.length && !list.personal.length,'ineligible offer after pairing');
          for(const row of await DDDB.list()){
            check((await share('best',row.id)).error,'direct result for '+row.id);
            check((await share('private',row.id)).error,'private result for '+row.id);
          }
          await batch();
        }""", samples)
        assert not site.posts, site.posts
    print("PASS unpaired Canyon and Highway, resets, incomplete timing, estimates and manual correction")


def originals(browser, samples):
    with profile(browser, samples) as (page, site):
        backup = page.evaluate("""async ()=>{
          const canyon=await lap('original',70,'Tester');
          const hw=await highway('original-highway');
          check(canyon.record?.timeMs===70000 && hw.record?.timeMs===60000,'missing local records');
          const {file}=await call('dd-export');
          check(file.runs.length===2,'two original runs expected');
          for(const run of file.runs){
            check(await DDIntegrity.verify(run)==='matched','original integrity');
            check(!('localScope' in run) && !('demoCourse' in run),'portable upload rights');
          }
          await pair(1,'Tester',true);
          return file;
        }""")
        assert not site.posts, "Pairing must not backfill personal history"
        page.evaluate("batch('original','original-highway')")
        page.evaluate("batch()")
        assert sorted((r["course"],r["timeMs"]) for r in site.history[1]) == [
            ("highway",60000), ("uphill",70000)]
        assert sorted(site.posts) == sorted((1,route,run) for run in ("original","original-highway")
                                             for route in ("results","reference/share")), site.posts
    print("PASS clean local records, later pairing and one explicit upload per original with reference")
    return backup


def portable_history(browser, samples, backup, restore):
    with profile(browser, samples) as (page, site):
        page.evaluate("""async ({file,restore})=>{
          const damaged=structuredClone(file);
          damaged.runs[1].duration+=0.02;
          const rejected=await call('dd-import',{file:damaged,restore});
          check(rejected.error && !(await DDDB.list()).length,'inconsistent backup partially applied');
          const receipt=await call('dd-import',{file,restore});
          check(receipt.added===2,'valid backup refused');
          await pair(1,'Tester',true);
          const list=await call('dd-share-list');
          check(!list.items.length && !list.personal.length,'portable run in upload list');
          for(const row of file.runs){
            const local=await DDDB.get(row.id);
            check(local?.source===(restore?'own':'imported') && local.duration===row.duration,
              'wrong restored time or source');
            check(await DDIntegrity.verify(local)==='matched' && !local.demoCourse,'portable metadata changed');
            for(const kind of ['best','private','reference','analysis']){
              check((await share(kind,row.id)).error,'portable '+kind+' transfer accepted');
            }
          }
          await batch();
        }""", {"file":backup,"restore":restore})
        assert not site.posts, site.posts
    print("PASS clean-profile", "restore" if restore else "import", "preserves measurements without upload rights")


def stale_measurement(browser, samples, restart, prior=False):
    with profile(browser, samples) as (page, site):
        page.evaluate("""async prior=>{
          await pair(1,'Tester');
          if(prior)await lap('previous',71,'Tester');
          const result=await lap('stale',69,'Tester');
          check(result.share?.runId==='stale','original prompt missing');
          // Synthetic inconsistent storage snapshot. The existing checksum
          // must stop matching when timing metadata and samples disagree.
          const row=await DDDB.get('stale');
          check(await DDIntegrity.verify(row)==='matched','original fixture not intact');
          await DDDB.remove('stale');
          await DDDB.saveLive({...row,duration:69.02});
          check(await DDIntegrity.verify(await DDDB.get('stale'))==='mismatch','invalid damage fixture');
        }""", prior)
        if restart:
            fixture["start"](page, samples)
        else:
            page.evaluate("""async ()=>{
              for(const kind of ['best','private','analysis','reference']){
                check((await share(kind,'stale')).error,'stale '+kind+' accepted');
              }
              const choices=await call('dd-share-list');
              check(!choices.items.length && !choices.personal.length,'damaged record still offered');
              await batch();
            }""")
        # On restart, no UI reads are allowed to pre-clean the candidate list.
        page.evaluate("""async prior=>{
          const fresh=await lap('fresh',70,'Tester');
          check(fresh.record?.timeMs===70000 && fresh.record.gainMs===(prior?1000:null),
            'corruption blocked a clean PB or changed the improvement');
          check(fresh.share?.runId==='fresh','corruption blocked a clean upload offer');
          const choices=await call('dd-share-list');
          check(choices.items.length===1 && choices.items[0].runId==='fresh' &&
            choices.personal.map(row=>row.runId).join()===(prior?'previous':''),
            'clean best should be the only offer');
        }""", prior)
        assert not site.posts, site.posts
        page.evaluate("batch('fresh')")
        assert site.posts == [(1,"results","fresh")], site.posts
        assert site.history[1][0]["timeMs"] == 70000
    stage = "after worker restart" if restart else "before sharing"
    print("PASS damaged faster row excluded from PB and uploads", stage, "with previous PB" if prior else "")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        try:
            seed, errors = fixture["isolated_page"](browser)
            samples = fixture["worker"]["check_worker"](seed)
            assert not errors, errors
            seed.context.close()
            excluded_finishes(browser, samples)
            backup = originals(browser, samples)
            for mode in (False, True):
                portable_history(browser, samples, backup, mode)
            for restart in (False, True):
                stale_measurement(browser, samples, restart)
            stale_measurement(browser, samples, restart=True, prior=True)
        finally:
            browser.close()
