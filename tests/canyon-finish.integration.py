"""DD-207. A Canyon result notification must not replace the measured finish."""
from pathlib import Path
import runpy

from playwright.sync_api import sync_playwright

from browser_setup import launch_browser
from canyon_fixture import read, setup_canyon
from finish_storage import verify_finish, verify_interrupted

GO = 17500
# Use a fixed timestamp for comparing the uncorrected finish between replays.
ORIGIN = 1798430400000
fixture = runpy.run_path(str(Path(__file__).with_name("ownership.integration.py")))


def crossing(ref):
    """Both bundled references have their last point just beyond the finish.
    The final frame is delivered 50 ms late to separate it from the previous
    accepted sample. Compute the crossing independently of the recorder.
    """
    gate = read("timing-data.json")["config"]["tracks"][ref["direction"]]["gates"][5]
    x, y = gate["center"][:2]
    nx, ny = gate["normal"]
    before, after = ref["points"][-2:]
    a = (before[1] - x) * nx + (before[2] - y) * ny
    b = (after[1] - x) * nx + (after[2] - y) * ny
    assert a < 0 < b, (a, b)
    return before[0] + (after[0] + .05 - before[0]) * (-a) / (b - a)


def check_storage(browser, message, measured, *, resets=0):
    """Deliver the original message to a fresh offline worker and IndexedDB."""
    page, errors = fixture["isolated_page"](browser)
    page.context.set_offline(True)
    fixture["worker"]["install"](page)
    receipt, rows = page.evaluate("""async json=>{
        const m=JSON.parse(json);
        // Public builds require a linked profile for eligible runs.
        mem.bvrSeason1Board={enabled:true,automatic:false,weeklyConsent:true,highwayConsent:true,
            profile:{dev:true,nickname:'Tester',device:'H'.repeat(43),link:'test',owner:7}};
        const local=fetch;
        window.fetch=async (url,options)=>{
            if(url==='https://bvracers.xyz/extension/results' && options.method==='GET')
                return Response.json({owner:7,results:[]});
            return local(url,options);
        };
        const result=await call(m.type,{...m,captureLink:'test'},true), all=await DDDB.list();
        return [result,all.map(({duration,estimated,carModel,carKey,resetCount})=>
            ({duration,estimated,carModel,carKey,resetCount}))];
    }""", message)
    page.close()
    assert not errors, errors
    row, = rows
    assert receipt["saved"] and receipt["confirmed"] == measured, receipt
    assert row["estimated"] == (not measured), row
    assert (row["carModel"], row["carKey"], row["resetCount"]) == ("COROLLA", 1, resets), row
    if measured and not resets:
        assert receipt["share"]["timeMs"] == receipt["record"]["timeMs"] == round(1000 * row["duration"]), receipt
    else:
        assert receipt["share"] is None and receipt["record"] is None, receipt


def replay(browser, ref, variant):
    page, errors = setup_canyon(browser, ref)
    page.evaluate("""([origin,go,variant])=>{
        window.go=go;
        Date.now=()=>origin+Math.round(performance.now()-go);
        window.captures=[];
        const send=chrome.runtime.sendMessage;
        chrome.runtime.sendMessage=async m=>{
            if(m.type==='dd-finish-pending')window.checkpoint=m;
            if(m.type==='dd-save'){
                window.toSave=m;
                const {duration,direction,finishedAt,points,resetCount,estimated,telemetry,telemetryColumns}=m.run;
                captures.push({duration,direction,finishedAt,tail:points.at(-1)[0],resetCount,estimated,
                    telemetryEnd:telemetry.at(-1)[telemetryColumns.indexOf('receivedMs')]});
            }
            return send(m);
        };
        // A persistent change either just before the line or on the first
        // feed sample after it. Neither scenario sends a game result flag.
        const [action,when]=variant.split('-');
        const changeAt=when==='before'?pts.at(-4)[0]:pts.at(-1)[0]+.1;
        const change=action==='reset'?{events:{resets:1}}:
            action==='car'?{carModel:'RX7',carKey:2}:{};
        window.drive=(pt,t=pt[0],finished=false)=>{
            clock(go+t*1000);
            feed(pt,0,{race:{name:'Deadfall Junction'},
                ...(t>=changeAt?change:{}),
                state:{world:true,driving:true,roam:true,finished}});
        };
    }""", [ORIGIN, GO, variant])
    page.keyboard.press("Enter")
    if variant=="game":
        page.evaluate("""seconds=>{
            const raw=feed;
            window.feed=(pt,brake,options)=>raw(pt,brake,{...options,events:{
                resets:0,raceFinishes:performance.now()>go+(seconds+4.8)*1000?1:0,
                finishTime:performance.now()>go+(seconds+4.8)*1000?seconds:0}});
        }""",round(crossing(ref)-.02,3))
    page.evaluate("clock(1100);feed(pts[0]);clock(1350);feed(pts[0])")
    page.evaluate("""()=>{
        document.querySelector('#gamepanel').innerHTML='<div>Canyon race</div><div>20 players</div>'+
            '<div id="phase">Starts in 11 s</div><div>Ghost cars: Always 9</div>';
        clock(1500);feed(pts[0]);
    }""")
    for ms, text in [(12500, "Get ready"), (GO, "0:00.0")]:
        page.evaluate("([ms,text])=>{clock(ms);document.querySelector('#phase').innerText=text}", [ms, text])
        page.evaluate("feed(pts[0])")

    expected = crossing(ref)
    if variant == "far":
        # Already in sector five, but still more than 270 metres from the line.
        page.evaluate("""()=>{
            for(const pt of pts.slice(1,-160))drive(pt);
            drive(pts.at(-160),pts.at(-160)[0],true);
        }""")
        page.wait_for_timeout(100)
        # A stray notification must not queue a local estimate either.
        page.evaluate("clock(go+pts.at(-160)[0]*1000+800)")
        page.wait_for_timeout(100)
        assert page.evaluate("!saved.length && !historyDD.some(e=>e[0]==='live-finish')")
        page.evaluate("""()=>{
            for(const pt of pts.slice(-159,-1))if(go+pt[0]*1000>performance.now())drive(pt);
        }""")
    else:
        page.evaluate("()=>{for(const pt of pts.slice(1,-1))drive(pt)}")
    if variant in ("before", "missing"):
        # The result notification is one frame ahead of the crossing sample.
        page.evaluate("drive(pts.at(-2),pts.at(-2)[0]+.005,true)")
        page.wait_for_timeout(100)  # let the real 25 ms recorder interval observe the message
    if variant != "missing":
        page.evaluate("""([at,show])=>{
            drive(pts.at(-1),pts.at(-1)[0]+.05);
            drive(pts.at(-1),at,show);
        }""", [expected + .2, variant in ("after", "before")])
    else:
        page.evaluate("at=>drive(pts.at(-2),at,true)", expected + .2)
    page.wait_for_timeout(100)
    if variant == "missing":
        assert page.evaluate("!saved.length"), "The recorder must wait for the last position sample"
    # Advance beyond the 600 ms fallback, keeping the last state in place.
    page.evaluate("at=>clock(go+at*1000)", expected + 1)
    if variant=="game":
        page.wait_for_function("!!window.checkpoint")
        page.keyboard.press("f")
        page.locator("#status").filter(has_text="Awaiting game time").wait_for(state="visible",timeout=3000)
        assert page.evaluate("!saved.length")
        page.evaluate("at=>drive(pts.at(-1),at,true)",expected+4.91)
        page.locator("#status").filter(has_text="Game time · Saved").wait_for(state="visible",timeout=3000)
    if variant != "car-before":
        page.wait_for_function("saved.length>0")
    page.wait_for_timeout(100)
    data = page.evaluate("""()=>({starts,saved,shareFlags,captures,
        finishes:historyDD.filter(e=>e[0]==='live-finish').map(e=>e[1])})""")
    if variant in ("after", "missing"):
        check_storage(browser, page.evaluate("JSON.stringify(toSave)"), variant == "after")
    if variant=="game":
        verify_interrupted(browser,page.evaluate("JSON.stringify(checkpoint)"))
        verify_finish(browser,page.evaluate("JSON.stringify(toSave)"),round(expected-.02,3),
                      checkpoint=page.evaluate("JSON.stringify(checkpoint)"))
    if variant in ("reset-after", "car-after", "reset-before"):
        check_storage(browser, page.evaluate("JSON.stringify(toSave)"), True,
                      resets=int(variant == "reset-before"))
    if variant == "missing":
        page.keyboard.press("f")
        page.locator("#status").filter(has_text="Estimated finish").wait_for(state="visible")
    page.close()
    assert not errors, errors
    assert data["starts"] == [GO], data
    print(ref["direction"], variant, "crossing", expected, "saved", data["saved"], "sharing", data["shareFlags"])
    return data


def check(browser, ref):
    expected = crossing(ref)
    game=replay(browser,ref,"game")
    assert game["saved"]==[round(expected-.02,3)] and game["shareFlags"]==["panel-gate"],game
    assert game["finishes"][0]["source"]=="finishTime",game
    for variant in ("silent", "after", "before", "far", "reset-after", "car-after"):
        data = replay(browser, ref, variant)
        result, = data["captures"]
        finish, = data["finishes"]
        assert abs(result["duration"] - (expected + .01)) < 1e-8, data
        assert data["saved"] == [result["duration"]] and data["shareFlags"] == ["panel-gate"], data
        assert finish["elapsed"] == result["tail"] == result["duration"], data
        assert result["direction"] == ref["direction"] and not result["resetCount"] and not result["estimated"], data
        assert abs(result["finishedAt"] - (ORIGIN + round(expected * 1000))) <= 1, data
        # The sample confirming the crossing is allowed. No later telemetry
        # from a reset, another vehicle or normal free driving may leak in.
        assert 0 < result["telemetryEnd"] <= (ref["points"][-1][0] + .05)*1000 + .001, data
    reset = replay(browser, ref, "reset-before")
    result, = reset["captures"]
    assert result["resetCount"] == 1 and reset["shareFlags"] == [None], reset
    assert len(reset["saved"]) == len(reset["finishes"]) == 1, reset
    switched = replay(browser, ref, "car-before")
    assert not switched["finishes"] and not switched["saved"] and not switched["captures"], switched
    incomplete = replay(browser, ref, "missing")
    result, = incomplete["captures"]
    # Timestamp the original notification, not the end of the grace period.
    reported = ref["points"][-2][0] + .005
    assert abs(result["duration"] - (reported + .01)) < 1e-8, incomplete
    assert abs(result["finishedAt"] - (ORIGIN + round(reported * 1000))) <= 1, incomplete
    assert result["estimated"] and incomplete["shareFlags"] == [None], incomplete
    assert len(incomplete["finishes"]) == 1 and len(incomplete["saved"]) == 1, incomplete


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        for ref in read("default-references.json"):
            check(browser, ref)
        browser.close()
