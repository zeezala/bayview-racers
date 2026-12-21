"""DD-146. Actual HUD and editor, mocked browser IPC and local game document."""
import json
import runpy
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from browser_setup import launch_browser

BASE = Path(__file__).resolve().parents[1]
FIXTURE = runpy.run_path(str(BASE / "tests" / "share-ui.integration.py"))
GAME = "https://nfsu2.xyz/"
ORIGIN = FIXTURE["ORIGIN"]
HOSTS = ["delta-recorder", "run-analysis", "diagnostic-rec", "delta-speed", "live-delta-hud",
         "sector-hud", "ready-status", "rpm-hud", "nit-hud", "slip-hud", "highway-status"]
EDITOR = 'iframe[title="Bayview Racers HUD settings"]'


def serve(route):
    url = route.request.url
    if url == GAME:
        return route.fulfill(content_type="text/html", body="""
            <style>body{margin:0}#stage,.layer,#game{position:absolute;inset:0}.layer{pointer-events:none}</style>
            <div id="stage"><div id="game"></div></div>""")
    name = urlsplit(url).path[1:]
    if url.startswith(ORIGIN) and "/" not in name and (BASE / name).is_file():
        return route.fulfill(path=BASE / name)
    route.abort()


def mount(page):
    page.goto(GAME)
    page.evaluate("""cfg => {
      window.testConfig=cfg;
      window.layer=id=>{
        const el=document.createElement('div');el.className='layer';el.id=id;
        document.getElementById('stage').append(el);
        return el;
      };
      window.ready=(overlay,origin=location.origin)=>window.dispatchEvent(new MessageEvent('message',
        {source:window,origin,data:{nfsu2:'feed-ready',overlay}}));
      window.hosted=(ids,target)=>{
        const root=document.querySelector('#deadfall-run-analysis')?.parentElement;
        return !!root&&!root.id&&root.parentNode===target&&ids.every(id=>document.getElementById('deadfall-'+id)?.parentNode===root);
      };
    }""", json.loads((BASE / "timing-data.json").read_bytes())["config"])
    for group in FIXTURE["MANIFEST"]["content_scripts"][:2]:
        for script in group["js"]:
            page.add_script_tag(path=str(BASE / script))
    assert page.evaluate("ids=>hosted(ids,document.body)&&DDLifecycle.overlayId===null", HOSTS)
    page.evaluate("layer('ext-overlay')")
    page.wait_for_function("ids=>hosted(ids,document.getElementById('ext-overlay'))", arg=HOSTS)
    assert page.evaluate("document.elementFromPoint(750,500).id==='game'")
    page.evaluate("layer('custom-overlay');ready('custom-overlay','https://invalid.example')")
    assert page.evaluate("DDLifecycle.overlayId==='ext-overlay'")
    page.evaluate("ready('custom-overlay')")
    assert page.evaluate("ids=>hosted(ids,document.getElementById('custom-overlay'))", HOSTS)
    page.evaluate("""()=>{
      const old=DDLifecycle.overlayElement;
      window.replacement=old.cloneNode(false);old.replaceWith(replacement);
    }""")
    page.wait_for_function("ids=>hosted(ids,replacement)", arg=HOSTS)
    assert page.evaluate("document.querySelectorAll('#deadfall-run-analysis').length===1")
    page.evaluate("document.querySelector('#stage').requestFullscreen()")
    page.wait_for_function("document.fullscreenElement?.id==='stage'")
    assert page.evaluate("ids=>hosted(ids,replacement)", HOSTS)
    page.evaluate("document.exitFullscreen()")
    page.wait_for_function("!document.fullscreenElement")
    print("PASS idless fallback, late overlay, origin, custom ID, replacement, fullscreen, click-through")


def editor(page):
    # Simulate the pause on an existing online profile, not a local demo profile.
    page.keyboard.press("k")
    frame = page.frame_locator(EDITOR)
    tab = frame.get_by_role("button", name="Website connection", exact=True)
    expect(tab).to_be_visible()
    page.frame(url=ORIGIN+"hud-editor.html").evaluate("""()=>{
      const send=chrome.runtime.sendMessage;
      chrome.runtime.sendMessage=async m=>m.type==='dd-share-settings'?
        {board:true,dev:true,link:'local',connected:true,nickname:'Local',automatic:false,needsConsent:true}:send(m);
    }""")
    tab.click()
    card = frame.locator("#bestSharing")
    expect(card).to_contain_text("Auto-sharing paused")
    expect(frame.locator("#autoBest")).not_to_be_checked()
    frame.locator("#autoBest").click()
    for part in ["weekly bests", "finish date and time", "race week", "BoP", "sampled positions"]:
        expect(card).to_contain_text(part)
    assert page.evaluate("document.querySelector('iframe').parentNode===document.querySelector('#deadfall-run-analysis').parentNode")
    if page.evaluate("!!Element.prototype.moveBefore"):
        page.evaluate("ready('ext-overlay')")
        expect(frame.locator("#autoBestCancel")).to_be_visible()
    frame.locator("#autoBestCancel").click()
    expect(frame.locator("#autoBest")).not_to_be_checked()
    frame.locator("#closePanel").click()
    expect(page.locator(EDITOR)).to_have_count(0)
    page.evaluate("ready('custom-overlay')")
    expect(page.locator(EDITOR)).to_have_count(0)
    print("PASS editor reparenting, weekly consent, cancel, closed editor never restored")


def results(page):
    page.evaluate("""()=>{
      window.bop={active:true,mode:'full',source:'canyon',engine:.9,mass:1.1,nos:1,yaw:1,governorOff:false};
      window.finish=async(id,balance,ref,record,share)=>{
        await DDPostRun.present({
          key:id,run:{id,duration:72.15,carModel:'COROLLA',direction:'uphill',points:[],resetCount:0,bop:balance},
          comparison:{label:'Best Lap',sources:ref?['old']:[],splits:[]},gates:[],
          refs:ref?[{id:'old',bop:ref}]:[]
        });
        DDPostRun.saved(id,share?{...fixture,dev:true,board:true,link:'test',runId:id,...share}:null,record);
      };
    }""")
    title = page.locator("#recordAnnouncement strong")
    badge, hint = page.locator("#bopBadge"), page.locator("#bopHint")
    page.evaluate("finish('weekly',bop,{...bop,engine:1},{weekly:true,allTime:false,timeMs:72150})")
    expect(title).to_have_text("NEW WEEKLY BEST")
    # Live popups have their own measured width and use the same safe bounds.
    page.evaluate("DDPopup.update({safeZone:true,snapToGrid:true,announcementSeconds:12})")
    popup = page.locator('#recordAnnouncement')
    r = popup.bounding_box()
    page.mouse.move(r['x']+r['width']/2, r['y']+r['height']/2)
    page.mouse.down()
    page.mouse.move(1340, 250, steps=4)
    expect(page.locator('#bvr-grid-limit')).to_be_visible()
    page.mouse.up()
    expect(page.locator('#bvr-hud-grid')).to_have_count(0)
    r = popup.bounding_box()
    assert abs(r['x']+r['width']-(1366+768*4/3)/2)<1, r
    print("PASS live announcement, right safe edge and grid cleanup")
    page.keyboard.press("f")
    badge.hover()
    expect(hint).to_be_visible()
    expect(hint).to_have_text("Your run · Engine −10% · Weight +10%\nReference · Weight +10%")
    page.mouse.move(1, 1)
    expect(hint).to_be_hidden()
    badge.focus()
    expect(hint).to_be_visible()
    page.keyboard.press("Escape")
    expect(hint).to_be_hidden()
    page.evaluate("finish('pb',bop,bop,{weekly:true,allTime:true,timeMs:70100})")
    expect(title).to_have_text("NEW PERSONAL BEST")
    page.keyboard.press("f")
    badge.tap()
    expect(hint).to_be_visible()
    expect(hint).not_to_contain_text("Reference")
    page.evaluate("finish('legacy')")
    page.keyboard.press("f")
    expect(badge).to_be_hidden()
    page.evaluate("finish('unchanged',{...bop,active:false,mode:'off',engine:1,mass:1})")
    page.keyboard.press("f")
    expect(badge).to_be_hidden()
    print("PASS weekly vs all-time toast, BoP hover, focus and touch, no invented history")


def analysis_layer(page):
    # Reproduce the game's results and FPS above the entire extension overlay.
    page.evaluate("DDPopup.update({hideAnalysis:false})")
    timing = json.loads((BASE / "timing-data.json").read_bytes())
    lap = next(r for r in json.loads((BASE / "default-references.json").read_bytes())
               if r['id']=='default-corolla-uphill-v1')
    page.evaluate("""async ([ref,layout])=>{
      const send=chrome.runtime.sendMessage;
      chrome.runtime.sendMessage=async m=>m.type==='dd-post-analysis'?
        {template:{layout},refs:[ref]}:send(m);
      try{
        await DDPostRun.present({
          key:'layer',run:{...ref,id:'layer',bop},gates:testConfig.tracks.uphill.gates,
          comparison:{label:'Best Lap',sources:[ref.id],duration:ref.duration,splits:ref.splits}
        });
        DDPostRun.saved('layer');
      }finally{chrome.runtime.sendMessage=send}
    }""", [lap,timing['layouts']['uphill']])
    page.evaluate("""()=>{
      replacement.style.zIndex='1';
      for(const [id,top,width,height] of [['game-result',155,440,267],['game-fps',0,136,68]]){
        const el=document.createElement('div');
        el.id=id;
        el.style.cssText='position:absolute;z-index:2147483647;right:0;background:#171820;color:white;'+
          'top:'+top+'px;width:'+width+'px;height:'+height+'px';
        el.textContent=id==='game-result'?'Canyon race · You finished 1st':'238 fps';
        document.querySelector('#stage').append(el);
      }
    }""")
    host = page.locator('#deadfall-run-analysis')
    panel = host.locator('#panel')
    def in_front():
        expect(panel).to_be_visible()
        page.wait_for_function("""() => [40,220].every(y=>
          document.elementFromPoint(innerWidth-72,y)?.id==='deadfall-run-analysis')""")
        box = panel.bounding_box()
        assert abs(box['x']+box['width']-page.viewport_size['width']+12)<1, box
        assert abs(box['y']-12)<1 and abs(box['height']-page.viewport_size['height']+24)<1, box

    def uncovered():
        expect(panel).to_be_hidden()
        assert page.evaluate("""()=>document.elementFromPoint(innerWidth-72,40)?.id==='game-fps'&&
          document.elementFromPoint(innerWidth-72,220)?.id==='game-result'""")
        assert not panel.evaluate("el=>el.matches(':popover-open')")

    page.keyboard.press("f")
    expect(panel.locator('#map svg[role="group"]')).to_be_visible()
    in_front()
    assert page.evaluate("document.elementFromPoint(80,400).id==='game'")
    page.mouse.click(80, 400)
    in_front()
    host.locator('#min').click()
    uncovered()
    host.locator('#launch').click()
    in_front()
    page.evaluate("document.querySelector('#stage').requestFullscreen()")
    page.wait_for_function("document.fullscreenElement?.id==='stage'")
    in_front()
    page.evaluate("document.exitFullscreen()")
    page.wait_for_function("!document.fullscreenElement")
    page.set_viewport_size({"width":980,"height":710})
    in_front()
    page.evaluate("""()=>{
      const old=replacement;
      window.replacement=old.cloneNode(false);old.replaceWith(replacement);
    }""")
    page.wait_for_function("ids=>hosted(ids,replacement)", arg=HOSTS)
    in_front()
    host.locator('#close').click()
    uncovered()
    expect(host.locator('#launch')).to_be_hidden()
    page.set_viewport_size({"width":1366,"height":768})
    page.evaluate("finish('restart',bop)")
    page.keyboard.press("f")
    in_front()
    page.evaluate("DDPostRun.active(true)")
    uncovered()
    page.evaluate("DDPostRun.active(false)")
    # The left-hand fallback must work even without the Popover API.
    panel.evaluate("el=>el.showPopover=undefined")
    page.evaluate("finish('fallback',bop)")
    page.keyboard.press("f")
    expect(panel).to_be_visible()
    assert abs(panel.bounding_box()['x']-12)<1
    host.locator('#close').click()
    panel.evaluate("el=>delete el.showPopover")
    page.evaluate("DDPopup.update({hideAnalysis:true})")
    page.evaluate("""()=>{
      document.querySelector('#game-result').remove();
      document.querySelector('#game-fps').remove();
      replacement.style.zIndex='';
    }""")
    print("PASS analysis above game results and FPS, clicks, fullscreen, resize, replacement, restart and fallback")


def sharing(page):
    page.evaluate("finish('manual',bop,null,null,{})")
    for part in ["weekly best", "finish date and time", "race week", "BoP", "gas/brake"]:
        expect(page.locator("#shareMessage")).to_contain_text(part)
    page.evaluate("""()=>{
      const send=chrome.runtime.sendMessage;
      chrome.runtime.sendMessage=async m=>m.type==='dd-share-best'?{error:'UPLOADS_PAUSED'}:send(m);
    }""")
    page.locator("#shareNow").click()
    msg = "Uploads are paused. Your run is saved locally. Try again later in Database → Share best times."
    expect(page.locator("#shareMessage")).to_have_text(msg)
    page.locator("#shareLater").click()
    page.evaluate("finish('auto',bop,null,null,{autoFailed:true,error:'UPLOADS_PAUSED'})")
    expect(page.locator("#shareMessage")).to_have_text(msg)
    page.locator("#shareLater").click()
    print("PASS same upload-pause notice after automatic and manual sharing")


def recovery(page):
    page.goto(GAME)
    page.add_script_tag(path=str(BASE / "lifecycle.js"))
    page.evaluate("""()=>{
        const attach=Element.prototype.attachShadow;
        Element.prototype.attachShadow=function(o){return attach.call(this,{...o,mode:'open'})};
        DDLifecycle.stop();
        DDLifecycle.notice({completed:[{id:'sample'}]});
    }""")
    for action, prefix in [("Download recovery JSON", "recovery"), ("Export completed laps", "recovered-runs")]:
        with page.expect_download() as downloaded:
            page.get_by_role("button", name=action).click()
        file = downloaded.value
        assert file.suggested_filename.startswith("bayview-racers-"+prefix+"-")
        payload = json.loads(file.path().read_bytes())
        if prefix == "recovery":
            assert payload["completed"] == [{"id":"sample"}]
        else:
            assert payload["format"] == "deadfall-run" and payload["runs"] == [{"id":"sample"}]
    page.get_by_role("button", name="I verified the file").click()
    print("PASS both recovery filenames and original data formats")


def main():
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        try:
            page = browser.new_page(viewport={"width":1366,"height":768}, has_touch=True, service_workers="block")
            page.context.set_offline(True)
            page.route("**/*", serve)
            page.add_init_script(FIXTURE["MOCK"])
            page.set_default_timeout(6000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda m: errors.append(m.text)
                    if m.type=="error" and "[Bayview Racers]" in m.text else None)
            for test in (mount, editor, results, analysis_layer, sharing):
                test(page)
                assert not errors, errors
            page.evaluate("DDLifecycle.stop()")
            expect(page.locator("#deadfall-run-analysis")).to_have_count(0)
            expect(page.locator("#custom-overlay #deadfall-reload-notice")).to_have_count(1)
            assert page.evaluate("DDLifecycle.overlayId===null")
            print("PASS lifecycle disconnect, recovery notice remains")
            recovery(page)
            assert not errors, errors
        finally:
            browser.close()


if __name__ == "__main__":
    main()
