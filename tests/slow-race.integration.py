"""DD-207. A valid slow lap must survive +45 s, but a clock alone cannot start one."""

from playwright.sync_api import sync_playwright

from browser_setup import launch_browser
from canyon_fixture import read, setup_canyon


def prepare(browser, ref, highway):
    page, errors = setup_canyon(browser, ref)
    page.evaluate("""hw=>{
      // Same five Highway regions as the finish fixture, reached after 120 s
      // instead of the selected reference's 60 s. Cross the line at 119.99 s.
      const route=[[0,-1191,-309],[20000,-900,-825],[40000,0,-920],[60000,1110,-650],
                   [80000,850,40],[100000,-800,350],[119970,-1191,-314],[120010,-1191,-316]];
      const road=[];
      for(let i=1;i<route.length;i++){
        const [start,x,y]=route[i-1],[end,a,b]=route[i];
        const speed=Math.hypot(a-x,b-y)*1000/(end-start);
        for(let ms=start;ms<end;ms+=100){
          const f=(ms-start)/(end-start);
          road.push([ms/1000,x+(a-x)*f,y+(b-y)*f,25,ms?speed:0]);
        }
      }
      road.push([120.01,-1191,-316,25,50]);
      const reference={carModel:'COROLLA',id:'quick',duration:60,
        path:road.map(([t,x,y,z])=>[t*60/120.01,x,y,z])};
      const send=chrome.runtime.sendMessage;
      chrome.runtime.sendMessage=async m=>{
        if(m.type==='dd-highway-reference')return {reference};
        if(m.type==='dd-highway-save'){
          saved.push(m.run.duration);
          shareFlags.push(m.shareCapture);
          return {ok:true,saved:true};
        }
        return send(m);
      };
      // Stretch the bundled Canyon lap without changing its spatial path.
      window.path=hw?road:pts.map(([t,x,y,z,speed])=>[t*1.6,x,y,z,speed/1.6]);
      window.sendPoint=(p,driving)=>feed(p,driving?0:1,{track:hw?4000:7007,gear:1,throttle:driving?1:0});
      window.phase=text=>{
        const panel=document.querySelector('#gamepanel');
        panel.textContent=text?(hw?'Highway':'Canyon')+' race '+text:'';
      };
      window.outcome=()=>({
        starts:historyDD.filter(([k])=>k==='live-go'||k==='highway-go').length,
        stopped:historyDD.filter(([k])=>k==='live-invalidated'||k==='highway-reset').map(([,v])=>v),
        saved,shareFlags
      });
      clock(1050);
      sendPoint(path[0],false);
    }""", highway)
    return page, errors


def replay(browser, ref, highway, scenario):
    page, errors = prepare(browser, ref, highway)
    try:
        if scenario != "unjoined":
            page.keyboard.press("Enter")
            for ms, phase in [(1500, '20 players Starts in 11 s'), (12500, '20 players Get ready')]:
                page.evaluate("([t,s])=>{clock(t);phase(s)}", [ms, phase])
                page.evaluate("sendPoint(path[0],false)")
        page.evaluate("clock(17500);phase('0:00.0')")
        page.evaluate("sendPoint(path[0],false)")
        if scenario != "unjoined":
            # A reference really is loaded. A first lap with no comparison
            # would incorrectly pass the old +45 s guard as well.
            assert page.locator('#deadfall-live-delta-hud').is_visible(), page.evaluate("outcome()")
        page.evaluate("""async ([scenario,limit])=>{
          let lastTick=0,hiddenAt=null;
          for(const pt of path.slice(1)){
            const t=pt[0];
            clock(17500+t*1000);
            // Exercise both the matched delta limit and the final elapsed
            // time guard. A brief redraw beyond both thresholds must recover.
            if(t>=limit+2 && hiddenAt===null){
              hiddenAt=t;
              phase('');
              await new Promise(resolve=>setTimeout(resolve,60));
            }
            if(hiddenAt!==null && scenario==='lost' && t-hiddenAt>=2.5)break;
            const tick=Math.floor(t*2);
            // Return 1.8 s after disappearance. The preceding clock tick
            // is already >2 s old, but the panel was absent for less than 2 s.
            if(tick!==lastTick && (hiddenAt===null || scenario!=='lost' && t-hiddenAt>=1.8)){
              lastTick=tick;
              phase(Math.floor(tick/120)+':'+(tick%120/2).toFixed(1).padStart(4,'0'));
              await Promise.resolve();
            }
            sendPoint(pt,true);
            if(scenario==='lost' && hiddenAt!==null && t-hiddenAt<1.99 && outcome().stopped.length)
              throw Error('Cancelled before the two-second clock grace period');
          }
          if(scenario!=='lost'){
            // Bundled laps end less than 20 ms after the preceding sample.
            // Keep feeding the final position past the recorder's sample interval.
            clock(17550+path.at(-1)[0]*1000);
            sendPoint(path.at(-1),true);
            clock(18500+path.at(-1)[0]*1000);
            sendPoint(path.at(-1),true);
          }
        }""", [scenario, (60 if highway else ref["duration"]) + 45])
        # Allow the recorder's own 25 ms interval to close a provisional
        # finish or notice a sustained panel disappearance.
        page.wait_for_timeout(120)
        result = page.evaluate("outcome()")
        assert not errors, errors
        assert result["starts"] == (0 if scenario == "unjoined" else 1), result
        if scenario == "finish":
            assert not result["stopped"], result
            duration, = result["saved"]
            assert result["shareFlags"] == ["panel-gate"], result
            if highway:
                assert abs(duration - 120) < .000001, result
            else:
                assert abs(duration - ref["duration"]*1.6) < .05, result
        else:
            assert not result["saved"], result
            if scenario == "lost":
                assert len(result["stopped"]) == 1, result
                reason = "highway clock ended" if highway else "canyon-clock-ended"
                assert result["stopped"][0]["reason"] == reason, result
        print("PASS", "Highway" if highway else ref["direction"], scenario, result)
    finally:
        page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        refs = read("default-references.json")
        for scenario in ("finish", "lost", "unjoined"):
            for ref in refs:
                replay(browser, ref, False, scenario)
            replay(browser, refs[0], True, scenario)
        browser.close()
