"""DD-146. Offline Garage with per-week times, BoP, Canyon and original Highway telemetry."""
import argparse
import json
import re
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from browser_setup import launch_browser

ORIGIN = "https://garage.invalid/"
FIXTURE = """
(() => {
    Date.now = () => Date.parse('2026-12-28T04:05:00Z');
    const storage = {ddDatabaseGuideDone:true, ddSpeedHudV2:{units:'kmh'}};
    const route = __ROUTE__;
    const canyon = __CANYON__;
    const details = new Map();
    const bop = {active:true, mode:'full', source:'bigrace', engine:.9, nos:.8,
        mass:1.1, yaw:1, governorOff:false, changed:true};
    const sample = (id, direction, weekId, step, modified) => {
        const finishedAt = Date.parse(weekId===0?'2026-12-20T23:59:00Z':weekId===1?'2026-12-28T03:59:59Z':'2026-12-28T04:00:00Z');
        const date = new Date(finishedAt).toISOString();
        const highway = direction==='highway';
        const points = highway ? route.map(([x,y],i) =>
            [i*step,x,y,25,i<12?i*5:(i>=54&&i<61?60-(i-54)*2:60),0,0])
            : canyon.map(([ms,x,y,z,speed])=>[ms*step/1000,x,y,z,speed/step,0,0]);
        const duration = highway?points.at(-1)[0]:135.48*step;
        const telemetryColumns = ['receivedMs','speed','nitrousOn','brake','resets','impacts','x','y','z'];
        const telemetry = points.map(([t,x,y,z,speed],i) => [
            Math.round(t*1000), speed, +(highway && ((i>=10&&i<14)||(i>=205&&i<213))),
            highway?+(i>=54&&i<61):canyon[i][5],0,0,x,y,z]);
        // Both traces include braking. Highway must display nitrous, not Canyon coaching.
        const meta = {id, direction, carModel:'COROLLA', source:'own', powerW:265000,
            duration, date, weekId, finishedAt, failed:false, estimated:false, resetCount:0,
            finishMethod:highway?'Highway automatic finish gate (+0.01 s)':'Automatic finish gate',
            bop:modified?bop:null, splits:highway?[]:Array(5).fill(duration/5),
            sampleCount:telemetry.length, pointCount:points.length};
        if(id==='second')meta.bopChanges=[{frame:750,bop:{...bop,engine:.9876,yaw:1.0213}}];
        if(id==='beta')meta.bop={...bop,active:false,mode:'off',engine:1,mass:1,nos:1,changed:false};
        details.set(id,{...meta,points,telemetryColumns,telemetry});
        return meta;
    };
    const runs = [sample('beta','uphill',0,.92,false),sample('first','uphill',1,.99,false),sample('second','uphill',2,1,true)];
    const highwayRuns = [sample('beta-hw','highway',0,.18,false),sample('h1','highway',1,.2,false),sample('h2','highway',2,.25,true)];
    window.requests=[];
    const listeners=new Set();
    if(location.search==='?run=h2'){
        const row=highwayRuns.at(-1),run=details.get(row.id);
        row.pendingUntil=run.pendingUntil=Date.now()+5000;
        window.confirmTime=()=>{
            for(const r of [row,run]){
                delete r.pendingUntil;
                r.finishMethod='Game finishTime (gate 78.500000 s)';
                r.duration=78.47;
            }
            run.points.at(-1)[0]=run.duration;
            for(const fn of listeners)fn({ddRunRevision:{newValue:'confirmed'}},'local');
        };
    }
    async function sendMessage(m) {
        requests.push(m.type);
        if(m.type==='dd-list')return structuredClone({config:{tracks:window.gridConfig}, runs, highwayRuns});
        if(m.type==='dd-share-list'&&m.uploadsOnly)return {offline:true};
        if(m.type==='dd-export'&&details.has(m.id))return {file:{runs:[details.get(m.id)]}};
        if(m.type==='dd-detail'){
            const run=structuredClone(details.get(m.id));
            if(!run)throw Error('Missing fixture '+m.id);
            return run.direction==='highway'?{run,stats:DDHighway.stats(run)}:{run,template:{layout:window.gridLayout}};
        }
        throw Error('Unexpected request '+m.type);
    }
    window.chrome={
        runtime:{id:'qa', getURL:x=>'https://garage.invalid/'+x, sendMessage},
        storage:{local:{get:async()=>structuredClone(storage),set:async o=>Object.assign(storage,o)},
            onChanged:{addListener(fn){listeners.add(fn)},removeListener(fn){listeners.delete(fn)}}}
    };
})();
"""


def verify(page, screenshots):
    garage = page.locator('#root')
    times = garage.locator('[data-run]')
    week = page.locator('#weeks')
    hint = page.locator('#hover')
    stats = garage.locator('.highway-statgrid')
    highway = garage.locator('.highway-map')

    def shot(name, mobile=False):
        if not screenshots:
            return
        if mobile:
            page.set_viewport_size(dict(width=390, height=844))
        page.screenshot(path=screenshots/(name+'.png'), full_page=True, animations='disabled')
        if mobile:
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), name
            page.set_viewport_size(dict(width=1366, height=900))

    def action(name):
        garage.locator(f'[data-action="{name}"]').first.click()

    def detail_keys(highway):
        # Delay the first detail read. No keyboard shortcut belongs to
        # the analysis until the selected run has finished loading.
        page.evaluate("""()=>{
            const runtime=chrome.runtime,send=runtime.sendMessage;
            runtime.sendMessage=async m=>{
                if(m.type==='dd-detail'){
                    runtime.sendMessage=send;
                    await new Promise(resolve=>window.releaseDetail=resolve);
                }
                return send(m);
            };
            window.shortcut=key=>!document.body.dispatchEvent(new KeyboardEvent('keydown',{
                key,code:key,bubbles:true,cancelable:true
            }));
        }""")
        times.locator('.lapTime').first.click()
        page.wait_for_function("typeof window.releaseDetail==='function'")
        for key in ('ArrowRight','ArrowLeft','Space'):
            assert not page.evaluate('shortcut',key)
        page.evaluate('()=>{releaseDetail();delete window.releaseDetail}')
        expect(garage.locator('#map')).to_be_visible()
        for key in ('ArrowRight','ArrowLeft','Space'):
            assert page.evaluate('shortcut',key) == (not highway)
        page.mouse.move(2,2)
        page.keyboard.press('Escape')
        expect(garage.locator('#map')).to_have_count(0)
        expect(times.first).to_be_visible()

    def bop_hover(locator):
        locator.locator('.bop').first.hover()
        expect(hint).to_be_visible()
        expect(hint).to_contain_text('Balance of Performance')
        expect(hint).to_contain_text('Engine −10%')
        expect(hint).to_contain_text('Weight +10%')

    def profile_bop(scope,current,reference):
        scope.locator('[data-act=stats]').click()
        row=scope.locator('#dialog tbody tr').filter(has=scope.get_by_role('cell',name='BoP',exact=True))
        expect(row.locator('td')).to_have_text(['BoP',current,reference])
        assert scope.locator('#dialog .scroll').evaluate("n=>n.scrollWidth<=n.clientWidth")
        assert row.evaluate("r=>[...r.cells].every(c=>c.scrollWidth<=c.clientWidth)")

    def check_export(button, run_id):
        with page.expect_download() as downloaded:
            button.click()
        item = downloaded.value
        assert item.suggested_filename.startswith('bayview-racers-'),item.suggested_filename
        assert json.loads(item.path().read_bytes())['runs'][0]['id']==run_id

    page.goto(ORIGIN+'database.html')
    choose=lambda act,v:page.locator(f'[data-act="{act}"][data-v="{v}"]').first.click()
    expect(times).to_have_count(2)
    # Saved runs keep the player's clock. The ladder uses its own zone.
    expect(garage.locator('[data-run="second"] .date')).to_contain_text('28 Dec, 04:00 UTC')
    expect(garage.locator('.heroTime')).to_contain_text('2:14.13')
    assert page.evaluate("!requests.includes('dd-detail')"), 'List loaded full telemetry'
    bop_hover(garage)
    expect(hint).not_to_contain_text('Nitrous')
    shot('grid')
    shot('grid-mobile', True)
    choose('period','current')
    boundaries=page.locator('#periods .periodBar small')
    expect(boundaries).to_have_text('28 Dec, 05:00 CET – 4 Jan, 05:00 CET')
    for w,key in [('0','beta'),('1','first'),('2','second')]:
        week.select_option(w)
        expect(times).to_have_count(1)
        expect(times).to_have_attribute('data-run',key)
        if w=='0':
            expect(week.locator('option:checked')).to_contain_text('Week 0 (Beta)')
            expect(times.locator('.pb')).to_have_count(0)
            expect(boundaries).to_have_text('Up to 21 Dec, 03:00 CET')
    expect(times).to_contain_text('WB')
    choose('races','')
    choose('course','highway')
    expect(times).to_have_count(1)
    choose('period','all')
    expect(times).to_have_count(2)
    choose('period','current')
    detail_keys(highway=True)
    times.locator('.lapTime').click()
    expect(garage.locator('#map')).to_be_visible()
    expect(garage).to_contain_text('Speed trace')
    expect(garage).not_to_contain_text(re.compile(r'Brake points?|Race Coach', re.I))
    bop_hover(garage)
    expect(hint).to_contain_text('Nitrous −20%')
    expect(garage.locator('#layer')).to_contain_text('Nitrous')
    expect(garage.locator('[data-time-source]')).to_have_text('Backup time')
    shot('highway')
    shot('highway-mobile',True)
    choose('home','')
    choose('options','h2')
    check_export(page.locator('#dialog [data-act=export]'),'h2')
    choose('races','')
    choose('routes','')
    choose('course','uphill')
    detail_keys(highway=False)
    times.locator('.lapTime').click()
    expect(garage).to_contain_text(re.compile('Race coach',re.I))
    expect(garage.locator('#refs option:checked')).to_contain_text('2:14.13')
    bop_hover(garage)
    expect(hint).not_to_contain_text('Nitrous')
    active='Engine −10% Weight +10%'
    changed=active+' Frame 750 · Engine −1.24% · Weight +10% · Yaw +2.13%'
    profile_bop(page,changed,'Unavailable')
    shot('canyon-profile')
    expect(page.locator('#dialog')).not_to_contain_text(re.compile(r'Nitro|Nitrous|Activations|Longest burst'))
    page.locator('#dialog [data-act=close]').click()
    shot('uphill')
    shot('uphill-mobile',True)
    garage.locator('#refs').select_option('beta')
    profile_bop(page,changed,'Off')
    page.locator('#dialog [data-act=close]').click()
    choose('home','')
    choose('options','second')
    expect(page.locator('#dialog')).not_to_contain_text('Manage uploads')
    check_export(page.locator('#dialog [data-act=export]'),'second')
    page.locator('#menu').click()
    expect(page.locator('#dialog')).not_to_contain_text('Advanced database')
    page.locator('#dialog [data-act=guide]').click()
    tutorial = page.frame_locator('iframe[title="Database guide"]')
    card = tutorial.locator('#tourCard')
    expect(card).to_contain_text('Choose Weekly')
    expect(card).to_contain_text('Monday at 05:00 CET/CEST')
    expect(card).not_to_contain_text('Prague')
    assert all(f.evaluate('!requests.length') for f in page.frames[1:])
    shot('guide-period')
    tutorial.locator('[data-act=period][data-v=current]').click()
    expect(card).to_contain_text('Open a lap')
    expect(tutorial.locator('[data-run]')).to_have_count(2)
    shot('guide-table')
    tutorial.locator('[data-run=u-own] .lapTime').click()
    expect(card).to_contain_text('Compare two laps')
    tutorial.locator('#refs').select_option('u-ref')
    expect(card).to_contain_text('Focus on a sector')
    tutorial.locator('[data-act=sector]').nth(2).click()
    expect(card).to_contain_text('Read the track')
    expect(tutorial.locator('.sectors .selected')).to_have_count(1)
    shot('guide-map')
    tutorial.locator('#nextguide').click()
    expect(card).to_contain_text('Inspect a point')
    tutorial.locator('#trace').click()
    expect(card).to_contain_text('Replay the corner')
    tutorial.locator('#nextguide').click()
    expect(card).to_contain_text('Review your braking')
    expect(tutorial.locator('.points button:not(.skipped)')).to_have_count(5)
    tutorial.locator('.points button:not(.skipped)').last.click()
    expect(tutorial.locator('.advice')).to_contain_text('Matched section')
    shot('guide-coach')
    tutorial.locator('#prevguide').click()
    expect(card).to_contain_text('Replay the corner')
    for _ in range(2):
        tutorial.locator('#nextguide').click()
    expect(card).to_contain_text('Explore your own runs')
    page.set_viewport_size(dict(width=390,height=844))
    profile_bop(tutorial,active,active)
    shot('guide-profile-narrow')
    tutorial.locator('#dialog [data-act=close]').click()
    page.set_viewport_size(dict(width=1366,height=900))
    tutorial.locator('[data-act=mini]').click()
    expect(tutorial.locator('#dialog tbody tr')).to_have_count(69)
    expect(tutorial.locator('#dialog [data-act=inspect]')).to_have_count(69)
    tutorial.locator('#dialog [data-act=close]').click()
    assert all(f.evaluate('!requests.length') for f in page.frames[1:])
    tutorial.locator('#nextguide').click()
    expect(page.locator('#gridTour')).to_have_count(0)
    expect(times).to_have_count(1)
    expect(times).to_have_attribute('data-run','second')
    page.set_viewport_size(dict(width=390, height=844))
    page.locator('footer [data-act=guide]').click()
    expect(card).to_contain_text('Choose Weekly')
    for _ in range(4):
        tutorial.locator('#nextguide').click()
    expect(card).to_contain_text('Read the track')
    assert page.frames[1].evaluate('document.documentElement.scrollWidth <= innerWidth')
    shot('guide-mobile')
    tutorial.locator('#skipguide').click()
    expect(page.locator('#gridTour')).to_have_count(0)
    page.set_viewport_size(dict(width=1366, height=900))
    page.evaluate("""() => {
        Date.now = () => Date.parse('2027-01-04T04:00:00Z');
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    expect(times).to_have_count(0)
    for day, expected in [('2027-03-28', '22 Mar, 05:00 CET – 29 Mar, 05:00 CEST'),
                          ('2027-10-31', '25 Oct, 05:00 CEST – 1 Nov, 05:00 CET')]:
        page.evaluate("""day => {
            Date.now = () => Date.parse(day + 'T12:00:00Z');
            document.dispatchEvent(new Event('visibilitychange'));
        }""", day)
        expect(boundaries).to_have_text(expected)
    week.select_option('2')
    expect(times).to_have_count(1)
    choose('period','all')
    expect(times).to_have_count(2)
    page.goto(ORIGIN+'database.html?guide=1')
    expect(page.locator('#tourCard')).to_contain_text('Choose Weekly')
    page.keyboard.press('Escape')
    expect(page.locator('#menu')).to_be_visible()
    page.goto(ORIGIN+'database.html?classic=1')
    expect(page.locator('#menu')).to_be_visible()
    expect(page.locator('#guidebtn')).to_have_count(0)
    page.goto(ORIGIN+'database.html?run=h2')
    source=garage.locator('[data-time-source]')
    expect(source).to_have_text('Awaiting game time…')
    expect(garage.locator('h1')).to_contain_text('1:18.50')
    page.evaluate('confirmTime()')
    expect(source).to_have_text('Game time')
    expect(garage.locator('h1')).to_contain_text('1:18.47')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base', type=Path, nargs='?', default=Path(__file__).resolve().parents[1])
    parser.add_argument('--screenshots', action='store_true', help='Save images in a new temporary directory')
    args = parser.parse_args()
    base = args.base.resolve()
    screenshots = Path(tempfile.mkdtemp(prefix='bvr-garage-')) if args.screenshots else None
    if screenshots:
        print(screenshots, flush=True)
    layout = json.loads((base/'highway-layout.json').read_bytes())
    timing=json.loads((base/'timing-data.json').read_bytes())
    # Use only positions, speed and brake from the bundled example, never user storage.
    examples = json.loads((base/'default-references.json').read_bytes())
    uphill = next(r for r in examples if r['direction']=='uphill')
    columns = [uphill['telemetryColumns'].index(c) for c in ('receivedMs','x','y','z','speed','brake')]
    canyon = [[row[i] for i in columns] for row in uphill['telemetry'][::4] if row[columns[0]]<=135480]
    errors = []

    def serve(route):
        req = route.request
        name = urlsplit(req.url).path[1:]
        if (req.url.startswith(ORIGIN) and req.method == 'GET' and
                re.fullmatch(r'[a-z0-9-]+\.(?:html|css|js|json)', name) and (base/name).is_file()):
            return route.fulfill(path=base/name)
        errors.append("Unexpected request "+req.url)
        route.abort()

    with sync_playwright() as pw:
        browser = launch_browser(pw)
        try:
            page = browser.new_page(viewport=dict(width=1366, height=900), service_workers='block',timezone_id='UTC')
            page.context.set_offline(True)
            page.set_default_timeout(4500)
            page.add_init_script("window.gridConfig="+json.dumps(timing["config"]["tracks"])+";window.gridLayout="+json.dumps(timing["layouts"]["uphill"])+";")
            page.add_init_script(FIXTURE.replace('__ROUTE__',json.dumps(layout['route'])).replace('__CANYON__',json.dumps(canyon)))
            page.route('**/*',serve)
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
            try:
                verify(page, screenshots)
            finally:
                assert not errors,errors
        finally:
            browser.close()
    print('PASS Grid, local timestamps, CET/CEST weekly archive, BoP hover, Highway nitrous and sectors, Canyon braking')


if __name__ == '__main__':
    main()
