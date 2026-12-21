"""DD-192. Local game panels with interruptions between joining and the live clock."""
from playwright.sync_api import sync_playwright
from browser_setup import launch_browser
from canyon_fixture import read, setup_canyon


def check(browser, ref, route, cases):
    page, errors = setup_canyon(browser, ref)
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    rows = page.evaluate("""async ([route,cases])=>{
      const highway=route==='highway', track=highway?4000:7007;
      const hud=document.getElementById(highway?'deadfall-highway-status':'deadfall-ready-status');
      const box=document.getElementById('gamepanel');
      const visible=()=>getComputedStyle(hud).display!=='none';
      const show=async(t,text)=>{
        clock(t);
        box.innerText=text?(highway?'Highway':'Canyon')+' race 17 players '+text:'';
        await Promise.resolve();
      };
      const results=[];
      let n=2000;
      for(const test of cases){
        const away={
          map:{menu:true},photo:{photo:true},drone:{drone:true},skate:{skate:true},
          'hidden-hud':{hudHidden:true,driving:true},'no-panel':{driving:true},'non-driving':{},
          'car-hidden':{menu:true},'pause':{paused:true}
        }[test]||{menu:true,paused:true};
        const tick=(dt,menu=false,patch={})=>{
          clock(n+dt);
          feed(highway?[0,-1191,-309,25,0]:pts[0],1,{
            track,gear:1,state:{world:true,driving:!menu,roam:true,...(menu?away:{})},
            mode:{canyon:{on:true}},
            ...(test==='car-hidden'&&menu?{car:false,carModel:'',carKey:0,pos:[0,0,0]}:{}),...patch
          });
        };
        const count=()=>historyDD.filter(([k])=>k===(highway?'highway-go':'live-go')).length;
        const before=count(), requests=calls.filter(k=>k==='dd-highway-reference').length;
        tick(0);
        await show(n+100,'Starts in 6 s');
        tick(120);
        const joined=visible();
        if(test==='ready-before'){await show(n+900,'Get ready');tick(950)}
        tick(1000,true);
        if(test!=='retained')await show(n+1020,'');
        tick(1500,true);
        const hidden=!visible();
        window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
        const interrupted={
          car:{carKey:2},reset:{events:{resets:1}},'off-grid':{pos:[0,0,0]},
          track:{track:999},ended:{mode:{canyon:{on:false}}}
        }[test];
        tick(3200,true,interrupted);
        if(test==='timeout')n+=96000;
        const waiting=test==='waiting'||test==='retained'||test==='twice';
        if(test==='after-go'){
          await show(n+6000,'Get ready');tick(6100,true);
          await show(n+9500,'0:00.0');tick(9510,true);tick(9550);
        }else if(test==='left'){
          tick(3700);tick(6900);
        }else{
          if(test==='delayed')tick(6100);
          await show(n+(waiting?3600:6350),waiting?'Starts in 3 s':'Get ready');
          tick(waiting?3700:6400);
        }
        const restored=visible();
        if(test==='twice'){
          tick(4100,true,{state:{world:true,menu:true,paused:false}});
          await show(n+4120,'');tick(4700,true);
          if(visible())throw Error('Second interruption did not hide the popup');
        }
        if(waiting){
          await show(n+6300,'Get ready');tick(6400);
          // Allow the 100 ms Canyon HUD refresh after the simulated feed gap.
          if(!visible())await new Promise(resolve=>setTimeout(resolve,150));
          if(!visible())throw Error(route+' '+test+' Ready missing after countdown');
        }
        if(test!=='after-go'){
          const go=test==='ready-before'?8250:9500;
          await show(n+go,'0:00.0');tick(go+10);tick(go+50);
        }
        const starts=count()-before;
        const fetches=calls.filter(k=>k==='dd-highway-reference').length-requests;
        results.push({test,joined,hidden,restored,starts,fetches});
        if(starts&&!highway)break;
        await show(n+9900,'');tick(10000,false,{track:0});
        n+=15000;
      }
      return results;
    }""", [route,cases])
    assert not errors, errors
    page.close()
    return rows


with sync_playwright() as pw:
    browser = launch_browser(pw)
    refs = {r['direction']:r for r in read('default-references.json')}
    valid = ['waiting','ready','retained','delayed','ready-before','map','photo','drone','skate',
             'hidden-hud','no-panel','non-driving','car-hidden','pause','twice']
    cancelled = ['left','after-go','car','reset','off-grid','ended','track','timeout']
    for route in ['highway','uphill','downhill']:
        # A fresh page after a successful Canyon start avoids reusing an active run.
        groups = [cancelled] + ([[c] for c in valid] if route!='highway' else [valid])
        for cases in groups:
            rows = check(browser, refs.get(route, refs['uphill']), route, cases)
            for r in rows:
                success = r['test'] in valid
                assert r['joined'] and r['hidden'] and r['restored']==success, (route,r)
                assert r['starts']==int(success), (route,r)
                if route=='highway':
                    assert r['fetches']==1, r
            assert len(rows)==len(cases), (route,rows)
        print('PASS',route,len(valid),'resumed once and',len(cancelled),'rejected',flush=True)
    browser.close()
