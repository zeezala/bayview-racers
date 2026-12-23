"""DD-005: actual post-run, Garage and settings UI with isolated mock extension IPC."""
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from browser_setup import launch_browser

BASE = Path(__file__).resolve().parents[1]
ORIGIN = "https://deadfall.invalid/"
MANIFEST = json.loads((BASE / "manifest.json").read_text(encoding="utf-8"))

# Keep all fixtures in the browser's temporary context. No account or real game.
MOCK = """
(() => {
    const prefs = {ddPopupPrefs:{hideAnalysis:true}, ddDatabaseGuideDone:true,
        ddDriverName:'Nova', ddSetupGuideDone:true};
    const listeners = new Set();
    window.refreshDemo = () => listeners.forEach(f=>f({ddShareDemoV1:{}},'local'));
    window.shareCalls = [];
    window.settingsWrites = [];
    window.fixture = {
        runId:'best-1', course:'uphill', carKey:'COROLLA', carName:'Toyota Corolla',
        timeMs:72150, measurement:'auto', captureVersion:'TEST_VERSION', nickname:'Nova',
        shared:false, automatic:false, autoFailed:false
    };
    const other = {...fixture, runId:'best-2', course:'downhill-with-jump',
        carKey:'MIATA', carName:'Mazda MX-5', timeMs:125001};
    window.items = [fixture,other];
    let automatic = false, board = false, profile = {};
    async function sendMessage(m) {
        switch (m.type) {
        case 'get-timing-data': return {data:{config:window.testConfig,runs:[]}};
        case 'dd-car-runs': return {runs:[],selected:{},modes:{}};
        case 'dd-session-reset': return {};
        case 'dd-post-analysis': return {};
        case 'dd-list': return {config:{tracks:{}}, runs:window.savedRuns||[], highwayRuns:window.highway||[]};
        case 'dd-storage': return {policy:{maxMB:512,auto:false},usage:{
            used:0,count:0,limit:536870912,ownBytes:0,importedBytes:0,protected:0,eligible:0}};
        case 'dd-share-available': {
            shareCalls.push(m);
            if (window.hold) await new Promise(resolve => window.resume=resolve);
            if (window.failure) return {ok:false,error:failure};
            const missing = items.filter(x => !x.shared);
            const shared = window.partial ? missing.slice(0,1) : missing;
            shared.forEach(x => x.shared=true);
            return {ok:true,shared:structuredClone(shared),failed:missing.length-shared.length,available:missing.length,
                alreadyShared:items.length-missing.length,excluded:window.skipped||[]};
        }
        case 'dd-share-list':
            if(m.uploadsOnly){
                if(window.outage)throw Error('offline');
                return window.uploads?{nickname:'Pilot',uploads:structuredClone(window.uploads)}:{offline:true};
            }
            return {items:structuredClone(items),automatic,active:window.activeRuns,personal:window.personal,dev:!!window.personal,
            excluded:[{carName:'Mazda RX-7',course:'uphill',timeMs:123000,reason:'Backup start'}]};
        case 'dd-share-private':
            window.privateRequest=m;
            window.personal=[];
            return {saved:true};
        case 'dd-share-analysis':
            window.analysisRequest=m;
            window.activeRuns[0].hasTrace=true;
            return {shared:true};
        case 'dd-share-settings':
            if (m.pairCode==='DEV-1234567890ABCDEF1234' && m.confirmed && m.dev) {
                window.pairRequest=m;
                board=true;automatic=!!m.automatic;profile={nickname:'DevPilot',link:'devFixture',dev:true,
                    highwayConsent:automatic, readRecords:automatic, shareRecords:automatic, referenceScope:m.consentScope};
            }
            if (m.pairCode==='ABCDEF123456' && m.confirmed) {
                board=true;automatic=false;profile={nickname:'TestPilot',link:'fixture'};
            }
            if (m.unpair && m.confirmed) {board=false;automatic=false;profile={};}
            if ('connect' in m && m.confirmed) {board=m.connect;automatic=false;}
            if ('automatic' in m) {
                settingsWrites.push(m);
                if (m.automatic && m.confirmed !== true) return {error:'Confirmation required'};
                automatic = m.automatic;
            }
            return {automatic,board,connected:board,...profile};
        case 'dd-share-best': {
            shareCalls.push(m);
            const row = items.find(x => x.runId === m.runId);
            if (!row || window.failShare) return {error:'Local demo unavailable'};
            row.shared = true;
            return {shared:true};
        }
        default: throw Error('Unexpected IPC: ' + m.type);
        }
    }
    window.chrome = {
        runtime:{id:'qa', getManifest:()=>({version:'TEST_VERSION'}), getURL:x=>'https://deadfall.invalid/'+x, sendMessage},
        storage:{local:{get:async()=>structuredClone(prefs),set:async o=>Object.assign(prefs,o)},
            onChanged:{addListener:cb=>listeners.add(cb),removeListener:cb=>listeners.delete(cb)}}
    };
})();
""".replace("TEST_VERSION", MANIFEST["version"])


def hud(page):
    page.goto(ORIGIN)
    for group in MANIFEST["content_scripts"]:
        for name in group["js"]:
            page.add_script_tag(path=str(BASE / name))
            if name == "post-run.js":
                break
    page.evaluate("""() => {
        window.present = id => DDPostRun.present({
                key:id,run:{id,duration:72.15,carModel:'COROLLA',direction:'uphill',
                    points:[],resetCount:0},comparison:{label:'Best Lap',sources:[],splits:[]},
                gates:[],refs:[]
            });
        window.finish = async (id, flags, record) => {
            await present(id);
            DDPostRun.saved(id,flags ? {...fixture,runId:id,...flags} : null, record);
        };
    }""")
    panel = page.locator("#bestShare")
    now = page.locator("#shareNow")
    page.evaluate("finish('ordinary')")
    expect(page.locator('#launchSummary')).to_contain_text('0–200 km/h')
    for unit,limit in [('mph','0–124.3 mph'),('kmh','0–200 km/h')]:
        page.evaluate("u=>{DDUnits.select(u);DDPostRun.refreshUnits()}",unit)
        expect(page.locator('#launchSummary')).to_contain_text(limit)
    expect(panel).not_to_be_visible()
    page.evaluate("finish('best-1',{})")
    expect(page.locator("#launch")).not_to_be_visible()
    expect(panel).to_be_visible()
    expect(panel).to_contain_text("Uphill")
    expect(panel).to_contain_text("Toyota Corolla")
    expect(panel).to_contain_text("Nova")
    expect(panel).to_contain_text("12.150")
    expect(panel).to_contain_text(MANIFEST["version"])
    expect(panel).to_contain_text("Local demo")
    page.keyboard.press("f")
    expect(page.locator("#content > #bestShare")).to_be_visible()
    page.locator("#shareLater").click()
    expect(panel).not_to_be_visible()
    assert page.evaluate("shareCalls") == []

    page.evaluate("finish('best-2',{course:'downhill-no-jump'})")
    expect(panel).to_contain_text("Downhill (no jump)")
    now.click()
    expect(panel).not_to_be_visible()
    sent = [{"type":"dd-share-best","runId":"best-2"}]
    assert page.evaluate("shareCalls") == sent
    toast=page.locator("#recordAnnouncement")
    page.evaluate("finish('auto',{automatic:true,shared:true},{timeMs:72150,gainMs:236})")
    expect(toast).to_be_visible()
    expect(toast.locator("strong")).to_have_text("NEW PERSONAL BEST")
    expect(toast.locator("#recordTime")).to_have_text("01:12.150")
    expect(toast.locator("#recordGain")).to_have_text("−0.236 s")
    assert "Shared" not in toast.inner_text()
    expect(panel).not_to_be_visible()
    page.evaluate("DDPostRun.active(true);DDPostRun.active(false)")
    expect(toast).not_to_be_visible()
    page.evaluate("finish('local',null,{timeMs:74111,gainMs:null})")
    expect(toast).to_be_visible()
    expect(toast.locator("#recordGain")).not_to_be_visible()
    page.evaluate("DDPopup.update({hideAnnouncement:true})")
    expect(toast).not_to_be_visible()
    page.evaluate("finish('silent',null,{timeMs:70000,gainMs:4111})")
    expect(toast).not_to_be_visible()
    expect(now).not_to_be_visible()
    assert page.evaluate("shareCalls") == sent
    page.evaluate("finish('best-1',{automatic:true,autoFailed:true})")
    expect(panel).to_have_attribute("data-state","error")
    page.evaluate("window.failShare=true")
    now.click()
    expect(now).to_have_text(re.compile("retry",re.I))
    page.evaluate("window.failShare=false")
    now.click()
    expect(panel).not_to_be_visible()
    expect(now).not_to_be_visible()
    assert page.evaluate("shareCalls") == sent + [{"type":"dd-share-best","runId":"best-1"}] * 2
    page.evaluate("finish('skew',{shared:false,dev:true,automatic:true,autoFailed:true,retrying:true,error:'CLOCK_SKEW'})")
    expect(page.locator('#shareTitle')).to_have_text('Auto-share pending')
    expect(panel).to_contain_text('server clock')
    expect(now).not_to_be_visible()
    expect(page.locator('#shareLater')).to_have_text('Close')
    page.evaluate("DDPostRun.retryStatus({runId:'skew',state:'shared'})")
    expect(panel).not_to_be_visible()
    page.evaluate("finish('skew-failed',{shared:false,dev:true,automatic:true,autoFailed:true,error:'CLOCK_SKEW'})")
    expect(panel).to_contain_text('Check your clock')
    expect(now).to_have_text('Retry')
    page.locator('#shareLater').click()
    page.evaluate("finish('new',{shared:false})")
    expect(panel).to_be_visible()
    page.evaluate("DDPostRun.active(true)")
    expect(panel).not_to_be_visible()
    page.evaluate("DDPostRun.active(false)")
    page.evaluate("present('late')")
    page.evaluate("DDPostRun.active(true); DDPostRun.active(false)")
    page.evaluate("DDPostRun.saved('late',{...fixture,runId:'late',shared:false},{timeMs:68000,gainMs:900})")
    expect(panel).not_to_be_visible()
    print("PASS post-run: Best Time, Later, automatic, failure/retry, stale save")


def garage(page):
    page.goto(ORIGIN + "database.html")
    expect(page).to_have_title("Bayview Racers · Database")
    expect(page.locator('header .brand')).to_contain_text("Database")
    page.locator('#menu').click()
    page.locator('[data-act=import]').last.click()
    expect(page.locator('[data-act=backup]')).to_contain_text('Backup')
    page.locator('#dialog [data-act=close]').click()
    expect(page.locator('[data-act=advanced]')).to_have_count(0)
    launch = page.locator('#shareBestTimes')
    box = page.locator('#ddBestTimes')
    close = page.locator('#ddBestClose')
    expect(launch).to_be_visible()
    assert page.evaluate('shareCalls') == []
    for failure, message in [('NOT_PAIRED','Connect your profile'), ('OFFLINE','Could not reach'),
                             ('CLOCK_SKEW','Check your clock'),
                             ('UPLOADS_PAUSED','Uploads are paused'), ('BLOCKED','unavailable for this profile')]:
        page.evaluate('failure => { window.failure = failure }',failure)
        launch.click()
        expect(box).to_contain_text(message)
        expect(box).not_to_contain_text("All available times shared")
        close.click()
    page.evaluate('()=>{window.failure=null;window.hold=true;window.partial=true;shareCalls.length=0}')
    launch.click()
    expect(launch).to_be_disabled()
    close.click()
    launch.evaluate("b=>b.click()")
    assert page.evaluate('shareCalls') == [{'type':'dd-share-available'}]
    page.evaluate('()=>{window.hold=false;window.partial=false;resume()}')
    expect(launch).to_be_enabled()
    expect(box).to_have_count(0)
    page.evaluate('()=>{window.partial=true;items.forEach(r=>r.shared=false)}')
    launch.click()
    expect(box).to_contain_text('1 run shared')
    expect(box).to_contain_text('1 run could not be confirmed')
    expect(box).to_contain_text('Deadfall · Uphill · Toyota Corolla')
    expect(box).to_contain_text('01:12.150')
    expect(box).not_to_contain_text('Withdraw')
    assert page.evaluate('items.map(r=>r.shared)') == [True,False]
    close.click()
    page.evaluate('window.partial=false')
    launch.click()
    expect(box).to_contain_text('Deadfall · Downhill (with jump) · Mazda MX-5')
    expect(box).to_contain_text('02:05.001')
    expect(box.locator('.dd-best-row')).to_have_count(1)
    close.click()
    page.evaluate('items.forEach(r=>r.shared=false)')
    launch.click()
    expect(box).to_contain_text('2 runs shared')
    expect(box.locator('.dd-best-row')).to_have_count(2)
    close.click()
    page.locator('#menu').click()
    page.locator('#dialog [data-act=share]').click()
    expect(box).to_contain_text('All available times shared')
    expect(box.locator('.dd-best-row')).to_have_count(0)
    assert page.evaluate("shareCalls.every(m=>Object.keys(m).length===1 && m.type==='dd-share-available')")
    close.click()
    page.evaluate("""()=>{
        items[0].shared=false;
        window.skipped=[{carName:'UNLISTEDMODEL',course:'downhill',timeMs:126500,weekId:2,
          reason:'Unknown model · UNLISTEDMODEL <img src=x>'}];
    }""")
    launch.click()
    expect(box).to_contain_text('1 run shared')
    expect(box).to_contain_text('Toyota Corolla')
    expect(box.locator('.dd-best-reason')).to_contain_text('Unknown model')
    expect(box.locator('img')).to_have_count(0)
    close.click()
    for width in (1366,390,320):
        page.set_viewport_size(dict(width=width,height=720))
        launch.click()
        expect(box).to_contain_text('No new times shared')
        expect(box).not_to_contain_text('All available times shared')
        expect(box).to_contain_text('UNLISTEDMODEL')
        expect(box).to_contain_text('02:06.500')
        expect(box).to_contain_text('Week 2')
        assert box.evaluate('b=>b.scrollWidth<=b.clientWidth&&b.querySelector("#ddBestRows").scrollWidth<=b.querySelector("#ddBestRows").clientWidth')
        close.click()
    page.set_viewport_size(dict(width=1366,height=768))
    page.evaluate('()=>{window.skipped=[];window.savedItems=items.splice(0)}')
    launch.click()
    expect(box).to_contain_text('No eligible times to share')
    close.click()
    page.evaluate('items.push(...savedItems)')
    print("PASS Grid bulk share, worker-only eligibility, repeat, double click, partial and offline errors")


def upload_overview(page):
    page.goto(ORIGIN+"database.html?classic=1")
    expect(page.locator("#menu")).to_be_visible()
    page.evaluate("""async()=>{
        function run(id,duration,routeClass){
            return {id,duration,carModel:'COROLLA',direction:routeClass?'downhill':'uphill',routeClass,
                source:'own',weekId:1,resetCount:0,splits:Array(5).fill(duration/5),date:'2026-12-16T21:16:19Z'};
        }
        window.savedRuns=[run('local',61),run('same',62),run('public',62),run('private',63),
            run('other',64),run('mismatch',64.5),run('old',65),run('jump',66,'jump'),run('road',67,'road')];
        window.uploads=savedRuns.map((r,i)=>({id:i+1,runId:r.id,weekId:1,timeMs:Math.round(r.duration*1000),
            carKey:r.id==='other'?'rx7':'corolla',private:r.id==='private',
            course:r.routeClass==='road'?'downhill-no-jump':r.routeClass==='jump'?'downhill-with-jump':'uphill'
        })).filter(r=>!['local','same'].includes(r.runId));
        uploads.find(r=>r.runId==='mismatch').timeMs=66000;
        // A moderation flag must apply only to the same recorded result.
        uploads.find(r=>r.runId==='mismatch').rejected=true;
        uploads.find(r=>r.runId==='other').rejected=true;
        uploads.push({id:43,runId:'same',course:'uphill',carKey:'corolla',timeMs:62000,weekId:2,rejected:true});
        window.highway=[{...run('highway',75.563),direction:'highway',weekId:1},{...run('legacy',60),direction:'highway',estimated:true}];
        uploads.push({id:42,runId:'highway',course:'highway',carKey:'corolla',timeMs:75563,weekId:DDWeek.now()});
        refreshDemo();
    }""")
    def choose(key, value):
        page.locator(f'[data-act="{key}"][data-v="{value}"]').first.click()

    def mark(key):
        return page.locator('[data-run="'+key+'"] .badge')

    expect(page.locator('.preview')).to_have_text('Online')
    expect(page.locator('.preview')).to_have_attribute('data-tip','Pilot')
    choose('races','')
    choose('course','highway')
    expect(page.locator('[data-run]')).to_have_count(2)
    expect(page.locator('[data-run="legacy"]')).to_contain_text('Unranked')
    expect(page.locator('[data-run="highway"]')).to_contain_text('PB')
    expect(mark('highway')).to_have_text('Best upload')
    choose('filter','web')
    expect(page.locator('[data-run]')).to_have_count(1)
    choose('races','')
    choose('routes','')
    choose('course','uphill')
    expect(mark('public')).to_have_text('Best upload')
    expect(mark('private')).to_have_text('Private')
    expect(mark('local')).to_have_text('Local only')
    expect(mark('same')).to_have_text('Local only')
    expect(mark('other')).to_have_text('Local only')
    expect(mark('mismatch')).to_have_text('Local only')
    choose('filter','web')
    expect(page.locator('[data-run]')).to_have_count(3)
    expect(mark('old')).to_have_text('Uploaded')
    for route in ['jump','road']:
        choose('routes','')
        choose('course',route)
        expect(page.locator('[data-run]')).to_have_count(1)
        expect(mark(route)).to_have_text('Best upload')
    choose('routes','')
    choose('course','uphill')
    def moderate(rejected):
        page.evaluate("""rejected=>{
            uploads.find(r=>r.runId==='public').rejected=rejected;
            document.dispatchEvent(new Event('visibilitychange'));
        }""", rejected)

    moderate(True)
    expect(mark('public')).to_have_text('Rejected')
    expect(mark('old')).to_have_text('Best upload')
    expect(mark('private')).to_have_text('Private')
    moderate(False)
    expect(mark('public')).to_have_text('Best upload')
    expect(mark('old')).to_have_text('Uploaded')
    page.evaluate("uploads=uploads.filter(r=>r.runId!=='public');document.dispatchEvent(new Event('visibilitychange'))")
    expect(mark('old')).to_have_text('Best upload')
    expect(mark('public')).to_have_text('Local only')
    page.evaluate("window.outage=true;document.dispatchEvent(new Event('visibilitychange'))")
    retry=page.locator('[data-act=retryUploads]')
    expect(retry).to_be_visible()
    expect(page.locator('.badge.best,.badge.private,.badge.uploaded,.badge.rejected')).to_have_count(0)
    expect(page.locator('[data-run]')).to_have_count(7)
    page.evaluate("outage=false")
    retry.click()
    expect(mark('old')).to_have_text('Best upload')
    page.evaluate("window.uploads=null;document.dispatchEvent(new Event('visibilitychange'))")
    expect(page.locator('.preview')).to_have_text('Offline')
    expect(page.locator('.badge.best,.badge.private,.badge.uploaded,.badge.rejected')).to_have_count(0)
    assert page.evaluate('shareCalls') == []
    print("PASS Grid uploads by model, course and week, ties, legacy, private, rejection, restoration, retry and unpaired")


def settings(page):
    page.goto(ORIGIN + "dashboard.html?tools=1")
    expect(page).to_have_title("Bayview Racers · Settings & Backup")
    expect(page.locator("h1")).to_have_text("Settings & Backup")
    expect(page.locator('#history,[data-tab]')).to_have_count(0)
    expect(page.locator('#linkedDriver')).to_have_text('Not connected')
    expect(page.locator('#backup')).to_be_visible()
    expect(page.locator('#storageUsage')).to_contain_text('0 runs')
    expect(page.locator(".brand")).to_contain_text("BAYVIEW RACERS")
    expect(page.locator("#driver,#saveDriver,#applyDriver")).to_have_count(0)
    expect(page.locator("#ddShareAuto,#ddBoard,#ddAutoPreview,#shareBestTimes")).to_have_count(0)
    assert page.evaluate("settingsWrites") == []
    assert page.evaluate("shareCalls") == []
    page.evaluate("async()=>{await chrome.runtime.sendMessage({type:'dd-share-settings',pairCode:'ABCDEF123456',confirmed:true});refreshDemo()}")
    expect(page.locator('#linkedDriver')).to_have_text('TestPilot')
    print("PASS Backup: linked driver, no legacy tabs, no duplicate consent, no backfill")


def in_game_settings(page):
    # The editor checks its parent origin. The context is offline and the mock
    # page is provided entirely by Playwright, without visiting the live site.
    game = "https://nfsu2.xyz/"
    page.route(game, lambda r: r.fulfill(content_type="text/html", body="<body></body>"))
    page.goto(game)
    page.evaluate("""cfg => {
        const attach = Element.prototype.attachShadow;
        Element.prototype.attachShadow = function(options) {
            return attach.call(this,{...options,mode:'open'});
        };
        window.testConfig = cfg;
    }""", json.loads((BASE / "timing-data.json").read_text(encoding="utf-8"))["config"])
    for group in MANIFEST["content_scripts"]:
        for name in group["js"]:
            page.add_script_tag(path=str(BASE / name))
    page.keyboard.press("k")
    editor = page.frame_locator('iframe[title="Bayview Racers HUD settings"]')
    expect(editor.locator("h1").first).to_contain_text("BAYVIEW RACERS")
    assert editor.locator("head > title").text_content() == "Bayview Racers · Settings"
    expect(editor.locator("#field-ecoDelta")).to_have_count(0)
    editor.locator('[data-page=performance]').click()
    expect(editor.locator('#performance-delta [data-mode=Eco]')).to_have_attribute('aria-pressed','true')
    editor.locator('#performance-delta [data-mode=Medium]').click()
    expect(editor.locator('#performance-line [data-mode=Eco]')).to_have_attribute('aria-pressed','true')
    expect(editor.get_by_role("button", name="Comparison lap", exact=True)).to_have_count(0)
    editor.locator('[data-page=assist]').click()
    expect(editor.locator('[data-mode=auto]')).to_have_attribute('aria-pressed','true')
    editor.locator('[data-mode=manual]').click()
    editor.get_by_label("1 → 2 RPM",exact=True).fill("6370")
    editor.get_by_label("5 → 6 RPM",exact=True).fill("7720")
    editor.get_by_role("button", name="Database & backup", exact=True).click()
    expect(editor.locator("#bestSharing,#bvrCode,#autoBest")).to_have_count(0)
    expect(editor.locator("#field-hudPreset button[aria-label='HUD preset']")).to_have_text("Export")
    expect(editor.locator("iframe[title='Driver profile'],#driver,#saveDriver")).to_have_count(0)
    editor.get_by_role("button", name="Website connection", exact=True).click()
    expect(editor.locator("#field-hudPreset,iframe[title='Driver profile']")).to_have_count(0)
    expect(editor.locator("#bestSharing")).to_contain_text("Simulation only")
    expect(editor.locator("#field-shareSettings,#field-legacy")).to_have_count(0)
    expect(page.locator("#bestSharing")).to_have_count(0)
    editor.locator("#useBoard").click()
    editor.locator("#autoBestAllow").click()
    expect(editor.locator("#bestSharing")).to_contain_text("Connected · Delta")
    toggle = editor.locator("#autoBest")
    expect(toggle).not_to_be_checked()
    toggle.click()
    editor.locator("#autoBestCancel").click()
    frame = page.frame(url=ORIGIN+"hud-editor.html")
    assert frame.evaluate("settingsWrites") == []
    toggle.click()
    editor.locator("#autoBestAllow").click()
    expect(toggle).to_be_checked()
    toggle.click()
    expect(toggle).not_to_be_checked()
    assert frame.evaluate("settingsWrites.map(x=>x.automatic)") == [True,False]
    assert frame.evaluate("settingsWrites[0].confirmed && settingsWrites[0].board") is True
    assert frame.evaluate("shareCalls") == []
    expect(editor.locator("#bestSharing")).to_be_visible()
    editor.locator("#bvrCode").fill("abcdef123456")
    editor.locator("#bvrPair").click()
    expect(editor.locator("#bestSharing")).to_contain_text("Connected · Bayview Racers · TestPilot")
    expect(editor.locator("#useBoard")).to_be_hidden()
    expect(toggle).not_to_be_checked()
    toggle.click()
    editor.locator("#autoBestAllow").click()
    expect(toggle).to_be_checked()
    assert frame.evaluate("settingsWrites.at(-1).link") == 'fixture'
    editor.locator("#bvrPair").click()
    editor.locator("#autoBestAllow").click()
    expect(editor.locator("#bestSharing")).to_contain_text("Simulation only")
    editor.locator("#bvrCode").fill("DEV-1234567890abcdef1234")
    editor.locator("#bvrPair").click()
    expect(editor.locator("#bestSharing")).to_contain_text("Connect to dev.bvracers.xyz?")
    editor.locator("#autoBestCancel").click()
    expect(editor.locator("#bvrPair")).to_have_text("Connect")
    frame.evaluate("window.originalSend=chrome.runtime.sendMessage; chrome.runtime.sendMessage=async()=>({blocked:true})")
    editor.locator("#bvrPair").click()
    editor.locator("#autoBestAllow").click()
    expect(editor.locator('#bestSharing a')).to_have_text('Appeal on Discord')
    frame.evaluate("() => {chrome.runtime.sendMessage=window.originalSend}")
    editor.locator("#bvrPair").click()
    editor.locator("#autoBestAllow").click()
    expect(editor.locator("#bestSharing")).to_contain_text("DevPilot")
    expect(toggle).to_be_checked()
    assert frame.evaluate("pairRequest.allOnline && pairRequest.consentScope==='leaderboard-v1' && pairRequest.automatic && pairRequest.withAnalysis && pairRequest.confirmed") is True
    toggle.click()
    expect(toggle).not_to_be_checked()
    toggle.click()
    expect(editor.locator("#bestSharing")).to_contain_text("directly to dev.bvracers.xyz")
    expect(editor.locator("#bestSharing")).to_contain_text("sampled positions")
    editor.locator("#autoBestCancel").click()
    editor.locator("#closePanel").click()
    page.wait_for_function("async()=> (await chrome.storage.local.get()).ddPerformance?.deltaMode==='Medium'",timeout=3000)
    page.wait_for_function("async()=> (await chrome.storage.local.get()).ddSpeedHudV2?.shiftRpm5===7720",timeout=3000)
    expect(page.locator('iframe[title="Bayview Racers HUD settings"]')).to_have_count(0)
    page.keyboard.press("k")
    editor.locator('[data-page=assist]').click()
    expect(editor.locator('[data-mode=manual]')).to_have_attribute('aria-pressed','true')
    expect(editor.get_by_label("1 → 2 RPM",exact=True)).to_have_value('6370')
    expect(editor.get_by_label("5 → 6 RPM",exact=True)).to_have_value('7720')
    editor.locator('[data-mode=auto]').click()
    editor.locator("#done").click()
    page.wait_for_function("async()=> (await chrome.storage.local.get()).ddSpeedHudV2?.shiftMode==='auto'",timeout=3000)
    assert page.evaluate("async()=> (await chrome.storage.local.get()).ddSpeedHudV2.shiftRpm5") == 7720
    print("PASS in-game Settings: manual RPM saved, automatic restored, separate website connection and consent")


def website_name(page):
    site="https://dev.bvracers.xyz/"
    page.route(site,lambda r:r.fulfill(content_type="text/html",body='<div id="lap"></div><span id="profileName">Pilot</span>'))
    state=dict(id=7,name="Pilot",paired=True,linked=True)
    page.route(site+'profile',lambda r:r.fulfill(json={'current':state}))
    page.goto(site)
    page.evaluate("""()=>{
        window.checked=[];
        chrome.runtime.sendMessage=async m=>{
            if(m.type!=='dd-bvr-driver-name')throw Error('Unexpected request');
            if(m.owner){checked.push([m.name,m.owner]);return {}}
            return {checkProfile:m.name!=='Pilot'};
        };
        chrome.runtime.onMessage={addListener(){}};
    }""")
    page.add_script_tag(path=str(BASE/'bvr-bridge.js'))
    with page.expect_response(site+'profile'):
        page.locator('#profileName').evaluate("n=>n.textContent='Other'")
    state['name']='Changed'
    page.locator('#profileName').evaluate("n=>n.textContent='Changed'")
    page.wait_for_function('checked.length===1')
    assert page.evaluate('checked')==[['Changed',7]]
    print("PASS website name change uses a confirmed profile, not a page label")

def website_comparison(page):
    site="https://dev.bvracers.xyz/"
    state=dict(id=7,name="Pilot",paired=True,linked=True)
    page.route(site,lambda r:r.fulfill(content_type="text/html",body='<div id="lap" open><button data-delta-car="corolla">Choose</button></div>'))
    page.route(site+'profile',lambda r:r.fulfill(json={'current':state}))
    page.goto(site)
    page.evaluate("""async()=>{
        window.sent=[]; window.pickers=[]; window.responses=[];
        await chrome.storage.local.set({ddLocalBoardV1:{enabled:true,profile:{owner:7,dev:true,link:'link-a'}}});
        const button=document.querySelector('button');
        button.addEventListener('delta-choice',e=>sent.push(JSON.parse(e.detail)));
        button.addEventListener('delta-opened',()=>pickers.push(window.ticket));
        chrome.runtime.sendMessage=async m=>{window.ticket=m.ticket;return {opened:true}};
        chrome.runtime.onMessage={addListener:cb=>responses.push(cb)};
        window.choose=()=>new Promise(resolve=>{
            for(const cb of responses)cb({type:'dd-bvr-choice',ticket:pickers.at(-1),choice:{trace:'test-only'}},
              {id:chrome.runtime.id,url:chrome.runtime.getURL('bvr-picker.html')+'#test'},resolve);
        });
    }""")
    page.add_script_tag(path=str(BASE/'bvr-bridge.js'))
    page.click('button')
    page.wait_for_function('pickers.length===1')
    state['id']=8  # Same display name, different website session.
    assert not page.evaluate('choose()')['accepted']
    page.click('button')
    page.wait_for_function('sent.length===2')
    assert page.evaluate('pickers.length===1 && sent.every(item=>item.error && !item.trace)')
    state['id']=7
    page.click('button')
    page.wait_for_function('pickers.length===2')
    assert page.evaluate('choose()')['accepted']
    page.evaluate("chrome.storage.local.set({ddLocalBoardV1:{enabled:false}})")
    state.clear()
    page.click('button')
    page.wait_for_function('pickers.length===3')
    assert page.evaluate('choose()')['accepted']
    assert page.evaluate("sent.slice(2).every(item=>item.trace==='test-only')")
    print("PASS comparison checks web identity on open and send, unpaired manual comparison still works")


def main():
    errors = []

    def serve(route):
        req = route.request
        path = urlsplit(req.url).path[1:]
        if req.url.startswith(ORIGIN) and req.method == "GET":
            if not path:
                return route.fulfill(content_type="text/html", body="<html><body></body></html>")
            if re.fullmatch(r"[a-z0-9-]+\.(?:html|css|js)",path) and (BASE / path).is_file():
                return route.fulfill(path=BASE / path)
        errors.append("Unexpected request: " + req.url)
        route.abort()

    with sync_playwright() as pw:
        browser = launch_browser(pw)
        try:
            page = browser.new_page(viewport={"width":1366,"height":768}, service_workers="block")
            page.context.set_offline(True)
            page.set_default_timeout(4000)
            page.add_init_script(MOCK)
            page.route("**/*",serve)
            page.on("pageerror",lambda e: errors.append(str(e)))
            page.on("console",lambda m: errors.append(m.text) if m.type == "error" else None)
            for test in (hud,garage,upload_overview,settings,in_game_settings,website_name,website_comparison):
                test(page)
                assert not errors,errors
        finally:
            browser.close()


if __name__ == "__main__":
    main()
