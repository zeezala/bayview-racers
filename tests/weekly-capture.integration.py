"""DD-146. Offline recorder replay with a simulated Monday and official car feed."""
from playwright.sync_api import sync_playwright
from browser_setup import launch_browser
from canyon_fixture import read, setup_canyon

# Monday 2026-12-28 05:00 CET. A pre-boundary finish can be saved after rollover.
WEEK_2 = 1798430400000
HIGHWAY_CROSSING_MS = 59990  # halfway from y=-314 at 59.970 to y=-316 at 60.010


def prepare(browser, ref, highway_offset=None):
    page, errors = setup_canyon(browser, ref)
    highway = highway_offset is not None
    before = HIGHWAY_CROSSING_MS - highway_offset if highway else 30000
    page.evaluate("""([boundary,hw,before])=>{
        const go = hw ? 23000 : 17500;
        const zero = boundary - before;
        Date.now = () => zero + Math.round(performance.now()-go);
        const send = chrome.runtime.sendMessage;
        window.captures = [];
        chrome.runtime.sendMessage = async m => {
            if (m.type==='dd-save' || m.type==='dd-highway-save') {
                const {duration,direction,finishedAt,weekId,bop,resetCount,telemetryColumns,telemetry}=m.run;
                captures.push({type:m.type,share:m.shareCapture,at:Date.now(),duration,direction,
                    finishedAt,weekId,bop,resetCount,
                    telemetryOK:telemetry.length>0 && telemetry.every(row=>row.length===telemetryColumns.length)
                        && !telemetryColumns.some(name=>/bop/i.test(name))});
                return {ok:true,saved:true};
            }
            return send(m);
        };
        const raw = window.feed;
        const off = {active:false,mode:'off',source:'none',engine:1,nos:1,mass:1,yaw:1,governorOff:false};
        const race = {...off,active:true,mode:'models',source:hw?'bigrace':'canyon',engine:.9,mass:1.1};
        const track = hw ? 4000 : 7007;
        window.feed = (point,brake=1,extra={})=>{
            const t = performance.now()-go;
            raw(point,brake,{frame:Math.round(performance.now()), track,
                // Late activation, missing data, then the return to lobby defaults.
                bop:t<100 || t>59000 ? off : t>=2500 && t<3000 ? undefined : race,
                race:{routeKey:'bayview:'+track+':f',standingStart:true,lapValid:true,aborted:false},
                mode:{canyon:{on:!hw,role:null,gapM:0}},hud:{raceHidden:false},perf:{fps:44,dropped:2},
                events:{resets:0,raceFinishes:3,finishReason:'line',finishTime:130.5},...extra});
        };
        // Exercise the real record/export handlers without saving any files.
        const panel = document.getElementById('bvr-delta-recorder').shadowRoot;
        window.action = id => panel.getElementById(id).click();
        const create = URL.createObjectURL;
        URL.createObjectURL = blob => {
            if (blob.type==='application/json') window.report=blob.text().then(JSON.parse);
            return create.call(URL,blob);
        };
        HTMLAnchorElement.prototype.click = ()=>{};
        action('record');
    }""", [WEEK_2, highway, before])
    return page, errors


def verify(page, errors, direction, highway_offset=None):
    page.wait_for_function("captures.length > 0")
    result, = page.evaluate("captures")
    hw = direction == 'highway'
    assert result['type'] == ('dd-highway-save' if hw else 'dd-save'), result
    assert result['direction'] == direction and result['share'] == 'panel-gate', result
    assert result['resetCount'] == 0 and result['telemetryOK'], result
    assert result['weekId'] == (1 if hw and highway_offset < 0 else 2), result
    assert result['at'] > WEEK_2, result
    assert result['bop'] == dict(active=True, mode='models', source='bigrace' if hw else 'canyon',
                                 engine=.9, mass=1.1, nos=1, yaw=1, governorOff=False, changed=True), result
    if hw:
        assert abs(result['duration'] - 60) < .000001, result
        assert result['finishedAt'] == WEEK_2 + highway_offset, result
    else:
        # The existing +0.01 s timing correction does not change the wall-clock crossing.
        crossing = WEEK_2 - 30000 + round(1000 * (result['duration'] - .01))
        assert abs(result['finishedAt'] - crossing) <= 1, result
        assert page.evaluate('starts') == [17500]
    page.evaluate("action('stop'); action('export')")
    diagnostic = page.evaluate("""async()=>{
        const {raceContext,events,samples}=await window.report;
        const active=events.find(e=>e.type==='race-context' && e.value.bop?.changed);
        return {raceContext,active:active?.value.bop,count:samples.length};
    }""")
    context = diagnostic['raceContext']
    assert diagnostic['count'] > 0 and diagnostic['active'] == result['bop'], diagnostic
    assert context['track'] == (4000 if hw else 7007)
    assert context['race']['routeKey'] == f"bayview:{context['track']}:f"
    assert context['race']['lapValid'] and context['race']['standingStart']
    assert context['events']['raceFinishes'] == 3 and context['events']['finishTime'] == 130.5
    assert context['perf'] == {'fps':44,'dropped':2} and context['hud']['raceHidden'] is False
    assert context['bop']['active'] is False  # no overwrite of the race setup
    assert not errors, errors
    print('PASS', direction, result['duration'], 's, week', result['weekId'], 'BoP and diagnostic export')
    page.close()


def canyon(browser, ref):
    page, errors = prepare(browser, ref)
    page.keyboard.press('Enter')
    page.evaluate("clock(1100);feed(pts[0]);clock(1350);feed(pts[0])")
    page.evaluate("""()=>{
        document.querySelector('#gamepanel').innerHTML='<div>Canyon race</div><div>20 players</div>'+
            '<div id="phase">Starts in 11 s</div><div>Your car: engine -10%, weight +10%</div><div>Ghost cars: Always 9</div>';
        clock(1500);feed(pts[0]);
    }""")
    for ms, text in [(12500, 'Get ready'), (17500, '0:00.0')]:
        page.evaluate("([ms,text])=>{clock(ms);document.querySelector('#phase').innerText=text}", [ms,text])
        page.evaluate('feed(pts[0])')
    page.evaluate("""()=>{
        for (const pt of pts.slice(1)) {clock(17500+pt[0]*1000);feed(pt)}
        clock(17550+pts.at(-1)[0]*1000);feed(pts.at(-1));
        // The stale previous raceFinishes never advances. Expire the result window.
        clock(22700+pts.at(-1)[0]*1000);
    }""")
    verify(page, errors, ref['direction'])


def highway(browser, ref, offset):
    page, errors = prepare(browser, ref, offset)
    page.evaluate(r"""async()=>{
        const panel=async text=>{document.querySelector('#gamepanel').innerText=text;await Promise.resolve()};
        const grid=(ms)=>{clock(ms);feed([0,-1191,-309,25,0])};
        grid(1020);
        await panel('Highway race\n17 players\nStarts in 17 s\nGhost cars: Always\n9');
        grid(1050);grid(18000);
        await panel('Highway race\n23 players\nGet ready\nGhost cars: Always\n9');
        grid(18100);
        clock(23000);
        await panel('Highway race 0:00.0');
        // Same ordered route and measured finish as highway-finish.integration.py.
        const path=[[0,-1191,-309],[10000,-900,-825],[20000,0,-920],[30000,1110,-650],
                    [40000,850,40],[50000,-800,350],[59970,-1191,-314],[60010,-1191,-316]];
        for (let i=1;i<path.length;i++){
            const [t,x,y]=path[i-1],[end,xx,yy]=path[i];
            for (let ms=t;ms<end;ms+=100){
                clock(23000+ms);
                if (ms && ms%1000===0) await panel('Highway race 0:'+String(ms/1000).padStart(2,'0')+'.0');
                const f=(ms-t)/(end-t);
                feed([0,x+(xx-x)*f,y+(yy-y)*f,25,ms ? 50 : 0],0,{gear:1,throttle:1});
            }
        }
        clock(83010);await panel('');feed([0,-1191,-316,25,50],0);
        clock(83850);feed([0,-1191,-380,25,90],0);
        clock(88200);
    }""")
    verify(page, errors, 'highway', offset)


with sync_playwright() as pw:
    browser = launch_browser(pw)
    refs = read('default-references.json')
    for reference in refs:
        canyon(browser, reference)
    # Treat the crossing as the boundary, not the +10 ms score correction.
    # -310 preserves the original 60.300 s pre-boundary start as a control.
    for offset in (-1, 0, 1, -310):
        highway(browser, refs[0], offset)
    browser.close()
