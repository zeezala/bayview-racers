"""DD-187. Real extension, isolated Chromium storage and an offline game page."""
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

src = Path(__file__).resolve().parents[1]
game_url = 'https://nfsu2.xyz/'
with TemporaryDirectory() as temp, sync_playwright() as pw:
    ctx = pw.chromium.launch_persistent_context(temp, channel='chromium', headless=True,
        args=[f'--disable-extensions-except={src}', f'--load-extension={src}'],
        viewport={'width': 1600, 'height': 900})
    ctx.set_default_timeout(6000)
    ctx.route('https://**/*', lambda r: r.fulfill(content_type='text/html', body='<body style="background:#364350"></body>')
              if r.request.url == game_url else r.abort())
    worker = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    worker.evaluate("""chrome.storage.local.set({ddSetupGuideDone:true,
        ddPopupPrefs:{safeZone:true},ddRacingLine:{lineEnabled:true,lineBar:true}})""")
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.goto(game_url)
    launcher = page.locator('#deadfall-delta-recorder')
    expect(launcher).to_be_visible()
    frame = page.frame_locator('iframe[title="Bayview Racers HUD settings"]')
    switch = frame.get_by_role('switch', name='Snap to Grid', exact=True)
    popup = frame.locator('#popup-settings-preview')
    grip = popup.locator('.popup-preview-drag')
    grid = frame.locator('#bvr-hud-grid')
    warning = frame.locator('#bvr-grid-limit')
    speed = frame.locator('[data-widget-id=speed]')
    mouse = page.mouse

    def shot(name):
        if len(sys.argv)>1:
            page.screenshot(path=str(Path(sys.argv[1])/(name+'.png')))

    def start(node, x, y):
        r = node.bounding_box()
        mouse.move(r['x']+r['width']/2, r['y']+r['height']/2)
        mouse.down()
        mouse.move(x, y, steps=6)
        expect(grid).to_be_visible()

    def release():
        mouse.up()
        expect(grid).to_have_count(0)
        expect(warning).to_have_count(0)

    def center(node, x, y):
        r = node.bounding_box()
        assert abs(r['x']+r['width']/2-x)<1 and abs(r['y']+r['height']/2-y)<1, r

    page.keyboard.press('k')
    expect(switch).to_have_attribute('aria-checked','false')
    frame.locator('#minimizePanel').click()
    expect(switch).to_be_visible()
    start(speed, 394, 511)
    center(speed, 394, 511)
    release()
    switch.click()
    start(speed, 807, 441)
    center(speed, 800, 450)
    expect(grid.locator('div')).to_have_count(0)
    shot('center')
    release()
    # Snap the actual bar, whose speed number occupies extra space above it.
    brake = frame.locator('#brake-widget')
    start(brake, 467, 208)
    assert brake.evaluate("n=>[parseFloat(n.style.left),parseFloat(n.style.top)]")==[470,219]
    release()
    frame.locator('#restorePanel').click()
    frame.get_by_role('button',name='Pop-up Windows',exact=True).click()
    start(grip, 12, 340)
    expect(warning).to_contain_text('Mouse safe zone')
    expect(grid.locator('div')).to_have_count(2)
    assert abs(popup.bounding_box()['x']-200)<1
    shot('protected')
    release()
    unlock = frame.locator('#allowOutsideZone')
    expect(unlock).to_be_visible()
    unlock.click()
    start(grip, 142, 340)
    expect(warning).to_have_count(0)
    expect(grid.locator('div')).to_have_count(0)
    assert popup.bounding_box()['x']<60
    release()
    frame.locator('#done').click()
    expect(page.locator('iframe')).to_have_count(0)
    saved = worker.evaluate("chrome.storage.local.get('ddPopupPrefs')")
    assert saved['ddPopupPrefs']['snapToGrid'] and not saved['ddPopupPrefs']['safeZone'],saved
    page.keyboard.press('k')
    expect(switch).to_have_attribute('aria-checked','true')
    frame.locator('#guideBtn').click()
    wizard = frame.locator('#setupWizard')
    expect(wizard.get_by_role('heading', name='Welcome to Bayview Racers', exact=True)).to_be_visible()
    wizard.get_by_role('button', name='Set up manually', exact=True).click()
    expect(wizard.locator('h2')).to_have_text('Speed & gear')
    expect(switch).to_have_attribute('aria-checked','true')
    switch.click()
    start(speed, 391, 577)
    center(speed, 391, 577)
    shot('wizard')
    release()
    frame.get_by_role('button', name='Skip guide').click()
    expect(page.locator('iframe')).to_have_count(0)
    print('PASS free and snapped centers, braking bar, protected edges, opt-out, storage and Setup')

    # The launcher has a closed shadow root, use the grip left of the buttons.
    worker.evaluate("chrome.storage.local.set({ddPopupPrefs:{safeZone:true,snapToGrid:true}})")
    page.reload()
    expect(launcher).to_be_visible()
    r = launcher.bounding_box()
    mouse.move(r['x']+9, r['y']+r['height']/2)
    mouse.down()
    mouse.move(8, 205, steps=6)
    expect(page.locator('#bvr-grid-limit')).to_be_visible()
    assert abs(launcher.bounding_box()['x']-200)<1
    mouse.up()
    expect(page.locator('#bvr-hud-grid')).to_have_count(0)
    page.set_viewport_size(dict(width=1024,height=768))
    page.keyboard.press('k')
    frame.get_by_role('button',name='Pop-up Windows',exact=True).click()
    frame.locator('#minimizePanel').click()
    start(grip, 5, 245)
    expect(grid.locator('div')).to_have_count(0)
    expect(warning).to_have_count(0)
    frame.locator('body').evaluate("()=>dispatchEvent(new Event('blur'))")
    expect(grid).to_have_count(0)
    mouse.up()
    assert not errors,errors
    print('PASS live toolbar, 4:3 viewport and interrupted drag cleanup')
    page.close()
    tools = ctx.new_page()
    tools.goto(worker.url.rsplit('/',1)[0]+'/dashboard.html?tools=1')
    assert tools.evaluate("""async()=>{
        const {ddPopupPrefs}=await DDBackup.readSettings();
        if(!ddPopupPrefs.snapToGrid||!ddPopupPrefs.safeZone)return false;
        if((await DDBackup.readSettings(true)).ddPopupPrefs)return false;
        const old=DDBackup.sanitize({ddPopupPrefs:{safeZone:false}});
        await DDBackup.applySettings(old,'restore',1);
        const legacy=(await DDBackup.readSettings()).ddPopupPrefs;
        if(legacy.safeZone||legacy.snapToGrid)return false;
        await DDBackup.applySettings({ddPopupPrefs},'restore',1);
        const restored=(await DDBackup.readSettings()).ddPopupPrefs;
        return restored.safeZone&&restored.snapToGrid;
    }""")
    print('PASS legacy preferences, full backup restore, appearance presets independent')
    ctx.close()
