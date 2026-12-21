"""Offline observer workload and exact comparison against a Git revision.

Run from the extension root with the pre-change commit as optional argument.
Times are callback CPU proxies, never an estimate of game FPS.
"""
import json
from pathlib import Path
import statistics
import subprocess
import sys
import tempfile
from playwright.sync_api import sync_playwright
from browser_setup import launch_browser
import canyon_fixture as fixture

BASE = fixture.BASE
WATCH = ("race-start-dom.js", "highway-core.js", "highway-dom.js")
WORKLOAD = """async type=>{
  const panel=document.querySelector('#panel'), stage=document.querySelector('#stage');
  const label=type==='Canyon'?'Canyon race':'Highway race';
  panel.innerHTML='<div>'+label+' 10 players</div><div id="clock">Starts in 1 s</div>';
  const line=document.querySelector('#clock');
  const events=[];
  let now=100;
  const adapter=type==='Canyon'?DDRaceDOM:DDHighwayDOM;
  const stop=adapter.watch(document,(s,t)=>events.push([s?.phase||null,t]),()=>now);
  const items=stage.children;
  now=1000;line.textContent='Get ready';await Promise.resolve();
  now=6000;line.firstChild.data='0:00.0';await Promise.resolve();
  for(let i=0;i<360;i++){
    now+=3;
    for(let j=0;j<12;j++){
      const n=items[(i*12+j)%400];
      n.firstChild.data=j%3===0?'FPS '+i:String(i+j);
      n.className='x'+i;
      n.style.left=i+'px';
    }
    if(i%36===35)line.textContent='0:0'+((i+1)/360).toFixed(1);
    await Promise.resolve();
    advance(3);
  }
  advance(50);
  stop();
  return {events,...counts};
}"""


def observe(browser, base, kind):
    page = browser.new_page()
    page.context.set_offline(True)
    page.set_content('<section id="stage">'+'<span>100</span>'*400+
                     '</section><aside role="log">'+'<div>Chat line</div>'*150+
                     '</aside><article id="panel"></article>')
    page.evaluate("""()=>{
      window.counts={ms:0,calls:0,rects:0};
      // Include deferred discovery and the visibility poll, even though
      // this workload runs in microtasks rather than real-time frames.
      let time=0;
      const timers=new Set();
      function schedule(fn,ms,repeat){
        const timer={fn,ms,next:time+ms,repeat};
        timers.add(timer);return timer;
      }
      window.advance=ms=>{
        time+=ms;
        for(const t of timers)if(t.next<=time){
          if(t.repeat)t.next+=t.ms;else timers.delete(t);
          const start=performance.now();
          t.fn();
          counts.ms+=performance.now()-start;
        }
      };
      window.setTimeout=(fn,ms)=>schedule(fn,ms,false);
      window.setInterval=(fn,ms)=>schedule(fn,ms,true);
      window.clearTimeout=window.clearInterval=t=>timers.delete(t);
      const Native=MutationObserver, rect=Element.prototype.getClientRects;
      Element.prototype.getClientRects=function(){counts.rects++;return rect.call(this)};
      window.MutationObserver=class extends Native{
        constructor(fn){super((...args)=>{
          const start=performance.now();fn(...args);
          counts.ms+=performance.now()-start;counts.calls++;
        })}
      };
    }""")
    for name in WATCH:
        page.add_script_tag(path=str(base/name))
    result=page.evaluate(WORKLOAD,kind)
    page.close()
    assert result["events"][:3]==[["waiting",100],["ready",1000],["live",6000]],result
    assert len(result["events"])==13 and result["calls"]==362,result
    return result


def panel_changes(browser,base):
    page=browser.new_page()
    page.context.set_offline(True)
    page.set_content("""<aside role="log">Canyon race 0:00.0</aside>
      <section id="wrap"><article id="panel"><div><span>Can</span><span>yon race</span> 23 players</div>
      <div id="phase">Starts in 1 s</div></article></section>
      <div id="noise"></div>""")
    page.add_script_tag(path=str(base/"race-start-dom.js"))
    events=page.evaluate("""async()=>{
      const events=[];
      let now=0;
      const stop=DDRaceDOM.watch(document,(s,t)=>events.push([s?.phase||null,t]),()=>now);
      const wrap=document.querySelector('#wrap'),panel=document.querySelector('#panel');
      const phase=document.querySelector('#phase');
      now=1;wrap.hidden=true;await Promise.resolve();
      now=2;wrap.hidden=false;await Promise.resolve();
      const other=panel.cloneNode(true);
      now=3;wrap.append(other);await Promise.resolve();
      now=4;other.remove();await Promise.resolve();
      now=5;phase.textContent='Get ready';await Promise.resolve();
      now=10;document.querySelector('#noise').textContent='FPS: 144';await Promise.resolve();
      now=5005;phase.firstChild.data='0:00.0';await Promise.resolve();
      now=5006;panel.remove();await Promise.resolve();
      now=6000;wrap.innerHTML='<div>Carrera en el cañón</div><div>23 jugadores</div><div>Empieza en 4 s</div>';
      await Promise.resolve();
      now=6001;wrap.style.opacity='0';await Promise.resolve();
      now=6002;wrap.style.opacity='1';await Promise.resolve();
      now=6003;wrap.textContent='Canyon race 13 players '+'x'.repeat(850);await Promise.resolve();
      stop();
      wrap.textContent='Canyon race 20 players Starts in 9 s';
      await new Promise(resolve=>setTimeout(resolve,180));
      return events;
    }""")
    page.close()
    assert events==[["waiting",0],[None,1],["waiting",2],[None,3],["waiting",4],
                    ["ready",5],["live",5005],[None,5006],["waiting",6000],
                    [None,6001],["waiting",6002],[None,6003]],events
    print("PASS split heading, visibility, ambiguity, same-turn live clock, replacement, cleanup")


def lap(browser,base,ref,eco):
    fixture.BASE=base
    page,errors=fixture.setup_canyon(browser,ref,eco)
    page.evaluate("""()=>{
      const send=chrome.runtime.sendMessage;
      window.results=[];
      chrome.runtime.sendMessage=async m=>{
        if(m.type==='dd-save')results.push([m.run.duration,m.shareCapture,m.run.points.length,m.run.telemetry.length]);
        return send(m);
      };
    }""")
    page.keyboard.press("Enter")
    page.evaluate("clock(1100);feed(pts[0]);clock(1350);feed(pts[0])")
    page.evaluate("""()=>{
      clock(1500);document.querySelector('#gamepanel').innerHTML=
        '<div>Canyon race 20 players</div><div id="phase">Starts in 11 s</div>';
      feed(pts[0]);
    }""")
    page.wait_for_function("historyDD.some(e=>e[0]==='dom-panel-health' && e[1].phase==='waiting')")
    for t,text in [(12500,'Get ready'),(17500,'0:00.0')]:
        page.evaluate("([t,s])=>{clock(t);document.querySelector('#phase').firstChild.data=s}",[t,text])
        page.evaluate("feed(pts[0])")
    page.evaluate("""()=>{
      for(const pt of pts.slice(1)){clock(17500+pt[0]*1000);feed(pt)}
      clock(17550+pts.at(-1)[0]*1000);feed(pts.at(-1));
      clock(18500+pts.at(-1)[0]*1000)
    }""")
    page.wait_for_function("results.length>0")
    result=page.evaluate("[starts,results,allDeltas]")
    if isinstance(eco,dict):
        assert page.evaluate("historyDD.find(e=>e[0]==='live-go')[1].deltaMode")==eco['ddPerformance']['deltaMode']
    page.close()
    assert not errors,errors
    assert result[0]==[17500] and len(result[1])==1 and len(result[2])>100
    assert any(isinstance(t,(float,int)) for _,t,_ in result[2])
    assert max(len(split or []) for _,_,split in result[2])>=4
    return result


def prepare(folder,revision):
    for name in [*WATCH,'recorder.js','join-input.js']:
        data=(subprocess.check_output(['git','show',revision+':deadfall-delta/'+name],cwd=BASE)
              if revision else (BASE/name).read_bytes())
        if name=='recorder.js':
            # Capture every input to the live renderer BEFORE its display rate limit.
            anchor=b'displayedDelta=t;'
            assert data.count(anchor)==1
            data=data.replace(anchor,b'if(mode==="running")(globalThis.allDeltas??=[]).push([now,t,lastMatch?.crossings?.slice()]);'+anchor)
        (folder/name).write_bytes(data)
    for group in fixture.read("manifest.json")["content_scripts"]:
        for name in group["js"]:
            if not (folder/name).exists():
                (folder/name).write_bytes((BASE/name).read_bytes())
    for name in ['manifest.json','timing-data.json','default-references.json']:
        (folder/name).write_bytes((BASE/name).read_bytes())


def archive(browser,base,ref,data):
    # Only feed fields and input timestamps. These diagnostics do not contain
    # a DOM recording, so this covers the telemetry fallback, not the panel.
    fixture.BASE=base
    page,errors=fixture.setup_canyon(browser,ref)
    fields="receivedMs gameTime frame x y z speed rpm gear throttle brake airborne resets track speedFwd".split()
    fields.extend(k for k in data["columns"] if k.startswith("state_"))
    indices=[data["columns"].index(k) for k in fields]
    samples=[[r[i] for i in indices] for r in data["samples"]]
    inputs=[e["receivedMs"] for e in data["events"] if e["type"]=="join-input-received"]
    if not inputs:
        inputs=[e["receivedMs"] for e in data["events"] if e["type"]=="auto-join-enter"]
    page.evaluate("""([rows,states,inputs])=>{
      let j=0;
      for(const [ms,time,frame,x,y,z,speed,rpm,gear,throttle,brake,airborne,resets,track,speedFwd,...flags] of rows){
        while(j<inputs.length && inputs[j]<=ms){
          clock(1000+inputs[j++]);
          window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
        }
        clock(1000+ms);
        const state=Object.fromEntries(states.map((key,i)=>[key,!!flags[i]]));
        feed([ms/1000,x,y,z,speed],brake,{time,frame,rpm,gear,throttle,airborne:!!airborne,
          events:{resets},track,speedFwd,state});
      }
    }""",[samples,[k[6:] for k in fields[15:]],inputs])
    page.wait_for_timeout(350)
    result=page.evaluate("[starts.map(t=>t-1000),saved,shareFlags,globalThis.allDeltas||[]]")
    page.close()
    assert not errors,errors
    return result


def compare_archives(browser,old,new,folder):
    refs={ref['direction']:ref for ref in fixture.read("default-references.json")}
    for label,route,stamp in [
        ("diagnostic","uphill","2026-12-13T15-31-14-715Z"),
        ("diagnostic","downhill","2026-12-13T15-26-54-215Z"),
        ("missed-start","downhill","2026-12-14T04-18-39-631Z"),
        ("missed-start","downhill","2026-12-14T04-35-34-256Z")]:
        data=json.loads((folder/f"deadfall-{label}-{stamp}.json").read_text(encoding="utf-8-sig"))
        a,b=(archive(browser,path,refs[route],data) for path in (old,new))
        print(stamp,"baseline",a[:3],"new",b[:3],"delta samples",len(b[3]),flush=True)
        if stamp.endswith("04-35-34-256Z"):
            # DD-066 intentionally removes the old false GO and its delta samples.
            assert not a[1] and not a[2],stamp
            assert b==[[],[],[],[]],stamp
            continue
        assert a==b,stamp
        assert not any(b[2]),"Fallback capture must not enter the leaderboard"
        assert len(b[0])==1 and len(b[1])==int(route=="uphill"),stamp


if __name__=="__main__":
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
        browser=launch_browser(pw)
        old,new=Path(tmp)/"original",Path(tmp)/"current"
        old.mkdir();new.mkdir()
        prepare(old,sys.argv[1] if len(sys.argv)>1 else None)
        prepare(new,None)
        if len(sys.argv)>2:
            compare_archives(browser,old,new,Path(sys.argv[2]))
            browser.close()
            sys.exit(0)
        panel_changes(browser,new)
        for kind in ["Canyon","Highway"]:
            pairs=[(observe(browser,old,kind),observe(browser,new,kind)) for _ in range(3)]
            for a,b in pairs:
                assert a["events"]==b["events"]
            for i in [0,1]:
                print(kind,["before","after"][i],"median ms",round(statistics.median(p[i]["ms"] for p in pairs),2),
                      "rect reads",pairs[0][i]["rects"],flush=True)
        for ref in fixture.read("default-references.json"):
            # Compare every new mode against the full-precision baseline.
            # Old Eco limited the spatial matcher, whereas .8 limits paint only.
            a=lap(browser,old,ref,False)
            for mode in ('High','Medium','Eco'):
                opts={'ddPerformance':{'deltaMode':mode,'drivingMode':'Eco' if mode=='Eco' else 'Normal'},
                      'ddRacingLine':{'lineEnabled':False}}
                b=lap(browser,new,ref,opts)
                assert a==b,(mode,a[:2],b[:2])
                print("PASS",ref["direction"],mode,"GO",a[0],"save",a[1],"deltas",len(a[2]),flush=True)
        browser.close()
