"""Render Highway details from the bundled route without reading player storage."""
import json
import sys
from pathlib import Path
from browser_setup import launch_browser
from playwright.sync_api import sync_playwright, expect

base = Path(__file__).resolve().parents[1]
layout = json.loads((base/'highway-layout.json').read_bytes())
with sync_playwright() as pw:
    browser = launch_browser(pw)
    page = browser.new_page(viewport=dict(width=1067, height=900))
    page.set_content('<main></main>')
    page.add_style_tag(path=base/'database.css')
    for script in ('speed-units.js','timing-engine.js','car-telemetry.js','highway-core.js','highway-db.js'):
        page.add_script_tag(path=base/script)
    page.evaluate("""async layout=>{
      window.fetch=async()=>({json:async()=>layout});
      const points=layout.route.map(([x,y],i)=>[i/4,x,y,25,25,0,0]);
      const run={id:'a',carModel:'COROLLA',points,duration:points.at(-1)[0]};
      const ref={...run,id:'b',source:'own',duration:run.duration+1};
      window.DBLive={call:async(_,q)=>({run:q.id==='a'?run:ref,stats:DDHighway.stats(run)})};
      await DDHighwayDB.details(document.querySelector('main'),'a',[run,ref]);
    }""",layout)
    expect(page.locator('.highway-map line')).to_have_count(3)
    expect(page.locator('.stat small').filter(has_text='Sector')).to_have_count(3)
    expect(page.locator('.stat').nth(3)).to_contain_text('-1.00 s')
    stats=page.locator('.highway-statgrid')
    expect(stats).to_contain_text('1–200 km/h')
    before=stats.inner_text()
    for unit in ('mph','kmh'):
        page.evaluate("unit=>{DDUnits.select(unit);document.querySelector('.highway-statgrid').dispatchEvent(new Event('speedunits'))}",unit)
        if unit=='mph':
            expect(stats).to_contain_text('0.6–124.3 mph')
            expect(stats).not_to_contain_text('km/h')
            expect(page.locator('.stat').nth(3)).to_contain_text('-1.00 s')
            for index in (5,6):expect(page.locator('.stat').nth(index)).to_contain_text('55.9 mph')
    assert before==stats.inner_text()
    print('PASS Highway speed units, launch and 3 unchanged sectors')
    if len(sys.argv)>1:
        page.locator('.highway-map svg').screenshot(path=sys.argv[1])
    browser.close()
