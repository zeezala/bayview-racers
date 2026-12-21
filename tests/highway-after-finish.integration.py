"""Replay events on both sides of the Highway finish with the real recorder."""
from playwright.sync_api import sync_playwright

from browser_setup import launch_browser
from canyon_fixture import read, setup_canyon

# The raw crossing precedes Monday 05:00 CET by 5 ms. The displayed time
# with the 10 ms correction and the later database write both fall after it.
WEEK_2 = 1798430400000


def replay(browser, ref, action, when="after", stale=False):
    page, errors = setup_canyon(browser, ref)
    try:
        page.evaluate(r"""async ([action,when,stale,boundary])=>{
            const send=chrome.runtime.sendMessage;
            window.saves=[];
            Date.now=()=>boundary-59995+Math.round(performance.now()-23000);
            chrome.runtime.sendMessage=async m=>{
                if(m.type!=='dd-highway-save')return send(m);
                const {run,after,shareCapture}=m;
                const {duration,finishedAt,weekId,carModel,carKey,resetCount,estimated,failed,bop}=run;
                saves.push({duration,finishedAt,weekId,carModel,carKey,resetCount,estimated,failed,bop,
                    shareCapture,after,measured:DDHighway.measured(run,after),
                    tail:run.points.at(-1),points:run.points.length,telemetry:run.telemetry.length});
                return {ok:true,saved:true};
            };
            const panel=async text=>{
                document.querySelector('#gamepanel').innerText=text;
                await Promise.resolve();
            };
            const bop={active:true,mode:'models',source:'bigrace',engine:.9,mass:1.1,nos:1,yaw:1,governorOff:false};
            const tick=(ms,x=-1191,y=-309,patch={})=>{
                clock(ms);
                const moving=ms>23000;
                feed([0,x,y,25,moving?50:0],0,{track:4000,gear:1,throttle:1,bop,...patch});
            };
            const patch={
                reset:{events:{resets:1}},
                model:{carModel:'RX7',carKey:8},
                key:{carKey:2},
                leave:{track:7007,state:{world:false},car:false}
            }[action]||{};
            tick(1020);
            await panel('Highway race\n17 players\nStarts in 17 s\nGhost cars: Always\n9');
            tick(1050);tick(18000);
            await panel('Highway race\n23 players\nGet ready\nGhost cars: Always\n9');
            tick(18100);
            clock(23000);
            await panel('Highway race 0:00.0');
            // Same five checkpoints as the synthetic Highway upload test.
            const path=[[0,-1191,-309],[10000,-900,-825],[20000,0,-920],[30000,1110,-650],
                        [40000,850,40],[50000,-800,350],[59970,-1191,-314]];
            for(let i=1;i<path.length;i++){
                const [t,x,y]=path[i-1],[end,xx,yy]=path[i];
                for(let ms=t;ms<end;ms+=100){
                    clock(23000+ms);
                    if(ms && ms%1000===0 && (!stale||ms<57000))
                        await panel('Highway race 0:'+String(ms/1000).padStart(2,'0')+'.0');
                    const f=(ms-t)/(end-t);
                    tick(23000+ms,x+(xx-x)*f,y+(yy-y)*f);
                }
            }
            // Crossing at 59.990 s. Only the two bracketing points prove it.
            tick(82970,-1191,-314,when==='before'?patch:{});
            await panel('');
            tick(83010,-1191,-316,when==='crossing'?patch:{});
            clock(83100);
            if(action==='lobby')await panel('Highway race\n17 players\nStarts in 14 s\nGhost cars: Always\n9');
            if(action==='clock')await panel('Highway race 0:00.0');
            if(action!=='silence')tick(83100,-1191,-321,when==='after'?patch:{});
            clock(83800);
            if(action!=='silence')tick(83800,-1191,-360);
        }""", [action, when, stale, WEEK_2])
        # Cover the independent 250 ms completion timer too, even without any
        # car messages after the crossing. It must not issue a second save.
        page.wait_for_timeout(550)
        result = page.evaluate("""()=>({
            saves,starts:historyDD.filter(([k])=>k==='highway-go').length,
            finishes:historyDD.filter(([k])=>k==='highway-finish').length,
            resets:historyDD.filter(([k])=>k==='highway-reset').map(([,v])=>v.reason)
        })""")
        assert not errors, errors
        assert result["starts"] == 1, result
        return result
    finally:
        page.close()


def check(browser):
    ref = read("default-references.json")[0]
    original = replay(browser, ref, "normal")
    expected, = original["saves"]
    assert original["finishes"] == 1 and abs(expected["duration"] - 60) < 1e-8, original
    assert expected["finishedAt"] == WEEK_2 - 5 and expected["weekId"] == 1, original
    assert expected["measured"] and expected["shareCapture"] == "panel-gate", original
    assert expected["carModel"] == "COROLLA" and expected["carKey"] == 1, original
    assert not expected["estimated"] and not expected["failed"] and not expected["resetCount"], original
    assert expected["bop"]["active"] and expected["telemetry"] > 0, original
    for action in ("reset", "model", "key", "leave", "silence", "lobby", "clock"):
        result = replay(browser, ref, action)
        assert result["finishes"] == 1 and result["saves"] == [expected], (action, result)
        print("PASS after crossing", action, "one unchanged measured result")
    for when in ("before", "crossing"):
        for action in ("reset", "model", "key", "leave"):
            result = replay(browser, ref, action, when)
            assert not result["finishes"] and not result["saves"], (when, action, result)
            print("PASS", when, action, "no result")
    # Stale evidence at the gate cannot become uploadable after finishing.
    result = replay(browser, ref, "reset", stale=True)
    assert result["finishes"] == 1 and result["saves"] == [dict(expected, shareCapture=None)], result
    print("PASS reset after a locally measured finish without upload rights")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        check(browser)
        browser.close()
