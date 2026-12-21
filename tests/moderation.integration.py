"""DD-206. A website decision must not permanently block a clean lap."""
from pathlib import Path
import runpy

from playwright.sync_api import expect, sync_playwright
from browser_setup import launch_browser

fixture = runpy.run_path(str(Path(__file__).with_name("ownership.integration.py")))
start = fixture["start"]


class Website(fixture["Website"]):
    unavailable = False

    def request(self, method, url, token, body):
        if self.unavailable and method == "GET":
            return {}  # No usable history. Keep the last complete snapshot.
        return super().request(method, url, token, body)

    def submitted(self):
        return [run for _, route, run in self.posts if route == "results"]


def paired(browser, samples, automatic=False):
    page, unexpected = fixture["isolated_page"](browser)
    api = Website()
    api.results_owner = 1
    page.expose_function("website", api.request)
    start(page, samples)
    page.evaluate("automatic=>pair(1,'First',automatic)", automatic)
    return page, api, unexpected


def manual(browser, samples):
    page, api, unexpected = paired(browser, samples)
    page.evaluate("""async ()=>{
      await lap('first',69,'First');
      await batch('first');
      await lap('reserve',70,'First');
      await batch();
    }""")
    row = api.history[1][0]
    row["rejected"] = True
    page.evaluate("""async ()=>{
      const list=await call('dd-share-list');
      check(list.items.length===1 && list.items[0].runId==='reserve','next eligible lap missing');
      check((await call('dd-detail',{id:'first'})).run.duration===69,'original lost');
      check((await share('best','first')).error,'rejected lap accepted');
      check((await share('private','first')).error,'rejected lap resubmitted privately');
      check((await share('analysis','first')).error,'rejected analysis');
      check((await share('reference','first')).error,'rejected reference');
      const status=await call('dd-share-list',{uploadsOnly:true});
      check(status.uploads.find(r=>r.runId==='first')?.rejected,'missing status');
      await batch('reserve');
      await batch();
    }""")
    assert api.submitted() == ["first", "reserve"], api.posts
    row["rejected"] = False
    page.evaluate("""async ()=>{
      const list=await call('dd-share-list');
      check(list.items.length===1 && list.items[0].runId==='first' && list.items[0].shared,'restored best');
      check(!(await lap('slower',69.5,'First')).record,'restored record ignored');
      await batch();
    }""")
    assert api.submitted() == ["first", "reserve"] and not unexpected, (api.posts, unexpected)
    page.close()
    print("PASS next eligible result, rejected ID, batch retry, reinstatement, local data")


def automatic(browser, samples, *, deleted=False, archived=False):
    page, api, unexpected = paired(browser, samples, True)
    page.evaluate("()=>lap('first',69,'First')")
    assert api.submitted() == ["first"]
    api.history[1][0].update(rejected=not archived, private=archived)
    if deleted:
        page.evaluate("()=>call('dd-delete',{id:'first'})")
    start(page, samples)
    page.evaluate("""async archived=>{
      const next=await lap('second',70,'First');
      check(next.share?.shared,'stale web PB blocked automatic sharing');
      check(archived ? !next.record : next.record?.timeMs===70000,'wrong local PB');
      await batch();
    }""", archived)
    assert api.submitted() == ["first", "second"], api.posts
    if not archived:
        api.history[1][0]["rejected"] = False
        page.evaluate("""async ()=>{
          const slower=await lap('slower',69.5,'First');
          check(!slower.record&&!slower.share,'restored result ignored');
        }""")
    assert api.submitted() == ["first", "second"] and not unexpected, (api.posts, unexpected)
    page.close()
    print("PASS automatic replacement and recovery", dict(deleted=deleted, archived=archived))


def rollover(browser, samples):
    page, api, unexpected = paired(browser, samples)
    page.evaluate("""async ()=>{
      await lap('week1',60,'First');
      await batch('week1');
    }""")
    api.history[1][0]["rejected"] = True
    page.evaluate("""async sample=>{
      const {link}=await call('dd-share-settings');
      const finishedAt=Date.UTC(2026,11,28,4);
      Date.now=()=>finishedAt+60000;
      const telemetry=sample.points.map(([t,x,y,z,speed])=>DDFeed.columns.map(col=>
        ({receivedMs:t*1000,x,y,z,speed,throttle:1})[col]??0));
      const run={...sample,id:'week2',driver:'First',finishedAt,telemetry,telemetryColumns:DDFeed.columns};
      const result=await call('dd-save',{run,shareCapture:'panel-gate',captureLink:link},true);
      check(result.record?.weekly && result.share?.weekId===2,'first weekly record lost');
      check(result.record.allTime,'last week rejection still blocks All time');
      check(!result.share.shared,'automatic consent inferred');
      await batch('week2');
    }""", samples["sample"])
    assert api.submitted() == ["week1", "week2"] and not unexpected, (api.posts, unexpected)
    page.close()
    print("PASS moderation at week rollover, All time, original consent")


def offline(browser, samples):
    page, api, unexpected = paired(browser, samples, True)
    page.evaluate("()=>lap('first',69,'First')")
    api.history[1][0]["rejected"] = True
    page.evaluate("()=>call('dd-share-list',{uploadsOnly:true})")
    api.unavailable = True
    start(page, samples)
    page.evaluate("""async ()=>{
      const next=await lap('offline',71,'First');
      check(next.record?.timeMs===71000 && next.share?.autoFailed,'decision lost after restart');
      check(!next.share.shared,'no receipt during outage');
    }""")
    assert api.submitted() == ["first"]
    api.unavailable = False
    page.evaluate("()=>batch('offline')")
    assert api.submitted() == ["first", "offline"] and not unexpected, (api.posts, unexpected)
    page.close()
    print("PASS cached decision, restart, server outage, manual recovery")


def public_consent(browser, samples):
    """DD-214. An old pairing needs a website decision, not a local toggle."""
    page, api, unexpected = paired(browser, samples, True)
    page.evaluate("""async ()=>{
      const request=window.fetch;
      window.paused='PUBLIC_CONSENT_REQUIRED';
      window.fetch=(url,options)=>{
        if(paused && options?.method==='POST' && url.endsWith('/extension/results'))
          return Response.json({reason:'UPLOADS_PAUSED',code:paused},{status:503});
        return request(url,options);
      };
      const result=await lap('locked',70,'First');
      check(result.record?.weekly && result.share?.autoFailed && !result.share.shared &&
        result.share.error===paused,'missing public consent not reported after automatic upload');
      check((await share('best','locked')).error===paused,'manual upload lost consent code');
      check((await call('dd-detail',{id:'locked'})).run.duration===70,'local result lost');
      check(!(await call('dd-share-list',{uploadsOnly:true})).uploads.length,'false upload receipt');
      document.body.innerHTML='<button id="shareBestTimes">Share best times</button>';
      chrome.runtime.sendMessage=({type})=>call(type);
    }""")
    page.add_script_tag(path=str(fixture['worker']['BASE'] / 'database-share.js'))
    page.evaluate("DDGarageShare.open()")
    expect(page.locator('#ddBestTimes p')).to_contain_text('Allow public sharing')
    expect(page.locator('#ddBestTimes p')).to_contain_text('Share best times')
    page.locator('#ddBestClose').click()
    page.evaluate("""async ()=>{
      paused='OTHER';
      check((await call('dd-share-available')).error==='UPLOADS_PAUSED','generic pause changed');
      paused=null;
      const state=await call('dd-share-settings',{probe:true});
      check(state.automatic && state.connected,'existing pairing or preference lost');
    }""")
    assert api.posts == [], api.posts
    page.evaluate("()=>batch('locked')")
    assert api.submitted() == ["locked"] and not unexpected, (api.posts, unexpected)
    page.close()
    print("PASS public consent, local save, manual and automatic warnings, explicit retry only")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        page, errors = fixture["isolated_page"](browser)
        samples = fixture["worker"]["check_worker"](page)
        assert not errors, errors
        page.close()
        manual(browser, samples)
        automatic(browser, samples)
        automatic(browser, samples, deleted=True)
        automatic(browser, samples, archived=True)
        rollover(browser, samples)
        offline(browser, samples)
        public_consent(browser, samples)
        browser.close()
