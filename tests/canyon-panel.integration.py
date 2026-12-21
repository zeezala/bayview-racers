"""DD-011: identical Canyon timing with the original and expanded game panel."""
from playwright.sync_api import sync_playwright, expect
from browser_setup import launch_browser

from canyon_fixture import setup_canyon,read

def replay(browser, ref, expanded, eco=False):
    p,errors=setup_canyon(browser,ref,eco)
    p.keyboard.press('Enter')
    p.evaluate("clock(1100);feed(pts[0]);clock(1350);feed(pts[0])")
    box=p.locator('#deadfall-ready-status')
    expect(box.locator('#heading')).to_contain_text('JOINING')
    for selector in ('#label','#time','#readybest','#readyoptimal','#jumpchoice','#refkey'):
        expect(box.locator(selector)).not_to_be_visible()
    p.keyboard.press('f')
    p.keyboard.press('b')
    assert p.evaluate("!calls.includes('dd-session-ref')&&!writes.includes('ddIncludeJump')")
    p.evaluate("""expanded=>{
        const es=expanded==='es';
        document.querySelector('#gamepanel').innerHTML=es?
            '<div>Carrera en el cañón</div><div>23 jugadores</div>'+
            '<div id="statusLine">Empieza en 4 s</div>'+
            '<div style="display:flex"><span>Coches fantasma: Cerca</span><kbd>9</kbd></div>':
            '<div style="display:flex"><span>Canyon race</span><span>20 players</span></div>'+
            '<div id="statusLine">Starts in 11 s</div>'+
            (expanded?'<div style="display:flex"><span>Ghost cars: Always</span><kbd>9</kbd></div>':'');
        clock(1500);feed(pts[0]);
    }""",expanded)
    expect(box.locator('#heading')).to_have_text('READY FOR '+ref['direction'].upper())
    for selector in ('#label','#time','#readybest','#readyoptimal','#refkey'):
        expect(box.locator(selector)).to_be_visible()
    assert box.locator('#jumpchoice').is_visible()==(ref['direction']=='downhill')
    phases=[(12500,'Get ready'),(17500,'0:00.0')]
    if expanded=='es':
        phases=[(4500,'Empieza en 1 s'),(5500,'¡Prepárate!'),(10500,'0:00,0')]
    for t,text in phases:
        p.evaluate("([t,s])=>{clock(t);document.querySelector('#statusLine').firstChild.data=s}",[t,text])
        p.evaluate("feed(pts[0])")
    expect(p.locator('#deadfall-live-delta-hud')).to_be_visible()
    go=phases[-1][0]
    p.evaluate("""go=>{
        for(const pt of pts.slice(1)){clock(go+pt[0]*1000);feed(pt)}
        clock(go+50+pts.at(-1)[0]*1000);feed(pts.at(-1));
        clock(go+1000+pts.at(-1)[0]*1000)
    }""",go)
    p.wait_for_function("saved.length>0")
    p.wait_for_timeout(120)
    if ref['direction']=='downhill':
        p.keyboard.press('f')
        analysis=p.locator('#deadfall-run-analysis')
        expect(analysis.locator('#panel')).to_be_visible()
        for section in ['S2.14','S2.15']:
            segment=analysis.locator('[data-mini="'+section+'"]')
            expect(segment).to_have_count(1)
            assert segment.get_attribute('stroke') not in [None,'#5f6877']
    result=p.evaluate("[starts,saved]")
    assert p.evaluate("historyDD.find(e=>e[0]==='live-go')[1].ecoDelta")==eco
    assert not errors,errors
    assert result[0]==[go] and len(result[1])==1,result
    p.close()
    return result


with sync_playwright() as pw:
    browser=launch_browser(pw)
    for ref in read("default-references.json"):
        old=replay(browser,ref,False)
        new=replay(browser,ref,True)
        es=replay(browser,ref,'es')
        eco=replay(browser,ref,True,True)
        assert old==eco
        assert old==new and es[1]==old[1],(old,new,es)
        print("PASS",ref['direction'],"Joining, Ready, Delta, GO and one identical finish",new)
    browser.close()
