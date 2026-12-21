"""DD-026. Optional argument: a private diagnostic, never copied into the project."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_setup import launch_browser
from canyon_fixture import setup_canyon, read


def replay(browser, ref, filename):
    log = json.loads(Path(filename).read_text(encoding="utf-8-sig"))
    keys = log["columns"]
    fields = "receivedMs gameTime frame x y z speed rpm gear throttle brake airborne resets track".split()
    fields += [name for name in keys if name.startswith("state_")]
    indices = [keys.index(k) for k in fields]
    samples = [[row[i] for i in indices] for row in log["samples"]]
    states = [k[6:] for k in fields[14:]]
    car = log["started"]["carInfo"]
    page, errors = setup_canyon(browser, ref)
    # Recording starts mid-lock. Reconstruct only the missing input and unpressed
    # brake baseline; no panel, synthetic neutral, or simulated GO.
    page.evaluate("r=>feed([0,...r.slice(3,7)],0,{gear:r[8]})",samples[0])
    page.keyboard.press("Enter")
    page.evaluate("""([rows,states,carModel,carKey])=>{
      for(const [ms,time,frame,x,y,z,speed,rpm,gear,throttle,brake,airborne,resets,track,...flags] of rows){
        clock(1000+ms);
        const state=Object.fromEntries(states.map((key,i)=>[key,!!flags[i]]));
        window.dispatchEvent(new MessageEvent('message',{source:window,origin:location.origin,
          data:{nfsu2:'car',track,carModel,carKey,car:true,pos:[x,y,z],speed,rpm,gear,
            throttle,brake,airborne:!!airborne,state,events:{resets},time,frame}}));
      }
    }""", [samples,states,car["carModel"],car["carKey"]])
    page.wait_for_timeout(450)
    result = page.evaluate("""()=>({starts:starts.map(t=>t-1000),saved,shareFlags,
      events:historyDD.map(e=>e[0]).filter(t=>/lock|invalid|finish|cancel/.test(t))})""")
    print("Replay", len(samples), result, flush=True)
    assert not errors, errors
    expected=next(r[0] for r in samples if r[9]>=0.5 and r[10]<0.35)
    assert result["starts"] == [expected], result
    assert len(result["saved"]) == 1 and not any(result["shareFlags"]), result
    page.close()


def scenario(browser, ref, case, gear=1):
    p, errors = setup_canyon(browser,ref)
    p.evaluate("""([test,g])=>{
      window.tick=(t,brake,throttle,extra={})=>{
        clock(t);
        const pt=pts[0].slice();
        if(test==='off-grid')pt[1]+=40;
        feed(pt,brake,{gear:g,rpm:800,throttle,...extra});
      };
      tick(1010,test==='parked'?1:0,0);
    }""",[case,gear])
    if case!='no-join':
        p.keyboard.press("Enter")
    if case=='panel':
        p.evaluate("document.getElementById('gamepanel').innerText='Canyon race 3 players Starts in 9 s'")
        p.wait_for_function("historyDD.some(([k,v])=>k==='dom-panel-health' && v.state==='recognized')")
        p.evaluate("document.getElementById('gamepanel').remove()")
    if case=='unknown':
        p.evaluate("document.getElementById('gamepanel').innerText='Canyon race 3 players NEW_PRIVATE_LABEL'")
        p.wait_for_function("historyDD.some(([k,v])=>k==='dom-panel-health' && v.reasons['missing-phase'])")
        assert p.evaluate("!JSON.stringify(historyDD).includes('NEW_PRIVATE_LABEL')")
    p.evaluate("""test=>{
      for(let t=1100;t<=5200;t+=100){
        if(test==='gap' && t>3800)break;
        if(test==='short' && t>2500)break;
        const extra={};
        if(test==='shift')extra.gear=t%4===0 && t<3100?5:3;
        if(test==='menu' && t===4800)extra.state={world:true,menu:true};
        if(test==='reset' && t>=4500)extra.events={resets:1};
        if(test==='air' && t===5200)extra.airborne=true;
        tick(t,test==='partial'?0.9:1,test==='held'?1:0,extra);
      }
    }""",case)
    if case=='cancel':
        p.keyboard.press("Enter")
    if case=='valid':
        p.locator('#deadfall-ready-status #heading').filter(has_text='READY FOR').wait_for()
    p.evaluate("""test=>{
      const go=test==='short'?2600:5300;
      if(test==='late'||test==='delayed')tick(go,0,0);
      tick(go+(test==='late'?500:test==='delayed'?100:0),0,test==='no-gas'?0:1,
          test==='reverse'?{speedFwd:-1}:test==='countdown'?{state:{world:true,countdown:true}}:{});
      tick(go+600,0,test==='no-gas'?0:1);
    }""",case)
    actual=p.evaluate("starts")
    expected=[5400] if case=='delayed' else [5300] if case in ('valid','shift','unknown') else []
    assert actual==expected and not errors,(case,gear,actual,errors)
    p.close()


def rejoin(browser, ref, case):
    p, errors = setup_canyon(browser, ref)
    p.evaluate("""()=>{
      window.tick=(t,brake,throttle=0)=>{
        clock(t);feed(pts[0],brake,{gear:1,rpm:800,throttle});
      };
      window.hold=(start,ms)=>{
        for(let t=start;t<=start+ms;t+=100)tick(t,1);
      };
      tick(1010,0);
    }""")
    p.keyboard.press("Enter")
    p.evaluate("hold(1100,1200);clock(2350)")
    p.keyboard.press("Enter")
    if case=="retained":
        # A duplicate key without a release must keep the original lock.
        p.evaluate("hold(2400,1700);tick(4200,0,1)")
        assert p.evaluate("starts")==[4200] and not errors,errors
        p.close()
        return
    p.evaluate("tick(2400,0)")
    assert p.evaluate("historyDD.some(([k])=>k==='auto-join-toggle-cancelled')")
    join=5400 if case=="later" else 3400
    p.evaluate("t=>tick(t,0)", join)
    p.keyboard.press("Enter")
    if case=="panel":
        for t,phase in [(3500,"Starts in 1 s"),(4500,"Get ready"),(6500,"0:00.0")]:
            p.evaluate("""([t,phase])=>{
              clock(t);document.querySelector('#gamepanel').textContent='Canyon race 3 players '+phase;
            }""",[t,phase])
            p.evaluate("t=>tick(t,1)", t)
        assert p.evaluate("starts")==[6500] and not errors,errors
        assert p.evaluate("historyDD.some(([k])=>k==='dom-race-go-confirmed')")
    else:
        duration=4100 if case=="long" else 3000
        go=join+duration+200
        p.evaluate("([t,ms])=>hold(t,ms)",[join+100,duration])
        if case=="short":
            p.locator('#deadfall-ready-status #heading').filter(has_text='JOINING').wait_for()
        p.evaluate("t=>{tick(t,0,1);tick(t+100,0,1);tick(t+1000,0,1)}",go)
        if case=="short":
            assert p.evaluate("[starts,saved]")==[[],[]],p.evaluate("starts")
            assert p.locator('#deadfall-ready-status').is_hidden()
            assert p.evaluate("historyDD.some(([k])=>k==='auto-join-short-rejoin')")
            # No delayed GO or permanent veto. A fresh ordinary join works.
            p.evaluate("tick(8000,0)")
            p.keyboard.press("Enter")
            p.evaluate("hold(8100,3000);tick(11200,0,1)")
            go=11200
        assert p.evaluate("starts")==[go] and not errors,(case,p.evaluate("starts"),errors)
    p.close()


with sync_playwright() as pw:
    browser = launch_browser(pw)
    ref = next(x for x in read("default-references.json") if x["direction"] == "uphill")
    if len(sys.argv) > 1:
        replay(browser, ref, sys.argv[1])
    for case in ("short","long","later","retained","panel"):
        rejoin(browser,ref,case)
    for gear in (-1,0,1,2,3,4,5,6):
        scenario(browser,ref,'valid',gear)
    scenario(browser,next(x for x in read("default-references.json") if x["direction"]=="downhill"),'valid',4)
    for case in ('shift','delayed','unknown','no-join','off-grid','parked','short','held','partial',
                 'cancel','gap','reset','air','menu','no-gas','late','reverse','countdown','panel'):
        scenario(browser,ref,case)
    print("PASS gear-independent fallback, panel diagnostics, false-start guards")
    browser.close()
