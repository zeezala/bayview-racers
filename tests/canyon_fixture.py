import json
from pathlib import Path
BASE = Path(__file__).resolve().parents[1]
def read(name):
    return json.loads((BASE/name).read_text(encoding="utf-8"))


def setup_canyon(browser, ref, eco=False):
    p = browser.new_page()
    p.set_default_timeout(4000)
    p.context.set_offline(True)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_content('<div id="gamepanel"></div>')
    p.evaluate("""([data,ref,eco])=>{
        // about:blank lacks the secure context provided by the live HTTPS page.
        if(!crypto.randomUUID)crypto.randomUUID=()=>'fixture-id';
        const attach=Element.prototype.attachShadow;
        Element.prototype.attachShadow=function(o){return attach.call(this,{...o,mode:'open'})};
        const prefs={...(typeof eco==='object'?eco:{ddEcoDelta:eco}),ddDriverName:'Regression',ddSetupGuideDone:true};
        window.calls=[];window.saved=[];window.historyDD=[];window.shareFlags=[];window.starts=[];window.writes=[];
        const listeners=new Set();
        window.storageChange=changes=>listeners.forEach(listener=>listener(changes,'local'));
        window.chrome={
          runtime:{id:'test',getURL:x=>'http://127.0.0.1/'+x,sendMessage:async m=>{
            calls.push(m.type);
            if(m.type==='get-timing-data')return {data};
            if(m.type==='dd-car-runs')return {runs:[{...ref,...DDWeek.stamp(),finishMethod:'Automatic finish gate',source:'own'}],selected:{},modes:{}};
            if(m.type==='dd-post-analysis')return {template:{layout:data.layouts[m.direction]},refs:[ref]};
            if(m.type==='dd-save'){saved.push(m.run.duration);shareFlags.push(m.shareCapture)}
            return {ok:true};
          },onMessage:{addListener(){},removeListener(){}}},
          storage:{local:{get:async()=>prefs,set:async o=>{writes.push(...Object.keys(o));Object.assign(prefs,o)}},
                   onChanged:{addListener(fn){listeners.add(fn)},removeListener(fn){listeners.delete(fn)}}}
        };
        let now=1000;
        Object.defineProperty(performance,'now',{value:()=>now});
        window.clock=t=>now=t;
        window.feed=([t,x,y,z,speed],brake=1,extra={})=>{
            window.dispatchEvent(new MessageEvent('message',{source:window,origin:location.origin,
              data:{nfsu2:'car',track:7007,carModel:'COROLLA',carKey:1,car:true,pos:[x,y,z],
                speed,rpm:1200,gear:0,throttle:0,brake,state:{world:true,driving:true,roam:true},
                events:{resets:0},time:now/1000,frame:now,...extra}}));
        };
        window.pts=ref.points;
    }""", [read("timing-data.json"),ref,eco])
    for group in read("manifest.json")["content_scripts"]:
        for name in group["js"]:
            script=(BASE/name).read_text(encoding="utf-8")
            p.add_script_tag(content=script.replace("window.postMessage({nfsu2:'car-on'},location.origin)","window.postMessage({nfsu2:'car-on'},'*')"))
            if name=="diagnostics.js":
                p.evaluate("""()=>{
                  const old=DDDiagnostics.Rolling.prototype.event;
                  DDDiagnostics.Rolling.prototype.event=function(type,...args){
                    if(type!=='start-rejection')historyDD.push([type,args[0]]);
                    if(type==='live-go')starts.push(args[1]);
                    return old.call(this,type,...args)
                  }
                }""")
    p.evaluate("feed(pts[0],0)")
    p.wait_for_function("calls.includes('dd-car-runs')")
    return p, errors
