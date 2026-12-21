# Isolated Chromium recorder test; mock game DOM, telemetry and extension IPC.
from pathlib import Path
from browser_setup import launch_browser
from playwright.sync_api import sync_playwright
import json,sys
base=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]; manifest=json.loads((base/'manifest.json').read_text(encoding='utf-8')); data=json.loads((base/'timing-data.json').read_text(encoding='utf-8'));
with sync_playwright() as pw:
 b=launch_browser(pw); p=b.new_page(); errors=[]; p.on('pageerror',lambda e: errors.append(str(e)));p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.set_content('<html><body><div id="gamepanel"></div></body></html>');print('page set',flush=True)
 p.evaluate('''data=>{window._calls=[];window._events=[];if(!crypto.randomUUID)crypto.randomUUID=()=>"12345678-1234-4234-8234-123456789012";let s={ddSetupGuideDone:true,ddDriverName:'Regression'};window.chrome={runtime:{id:'test',getURL:x=>'http://127.0.0.1:8765/'+x,sendMessage:async m=>{_calls.push(m.type);if(m.type==='get-timing-data')return {data};return {runs:[],selected:{},modes:{},reference:null,ok:true}},onMessage:{addListener(){},removeListener(){}}},storage:{local:{get:async k=>s,set:async o=>Object.assign(s,o)},onChanged:{addListener(){},removeListener(){}}}};let now=1000;Object.defineProperty(performance,'now',{value:()=>now});window.setClock=n=>now=n;window.emit=()=>window.postMessage({nfsu2:'car',track:4000,carModel:'COROLLA',carKey:1,car:true,pos:[-1191,-309,25],speed:0,rpm:800,gear:1,throttle:0,brake:1,state:{world:true,driving:true,roam:true},events:{resets:0},time:now/1000,frame:now},'*')}''',data)
 for section in manifest['content_scripts']:
  for f in section['js']:
   print('script',f,flush=True);p.add_script_tag(content=(base/f).read_text(encoding='utf-8').replace("window.postMessage({nfsu2:'car-on'},location.origin)","window.postMessage({nfsu2:'car-on'},'*')") if f=='recorder.js' else (base/f).read_text(encoding='utf-8'))
   if f=='diagnostics.js':p.evaluate("(()=>{const old=DDDiagnostics.Rolling.prototype.event;DDDiagnostics.Rolling.prototype.event=function(type,...args){if(type.startsWith('highway-'))_events.push(type);return old.call(this,type,...args)}})()")
 print('all scripts loaded',flush=True);p.wait_for_timeout(200);p.evaluate('emit()');p.wait_for_timeout(80)
 for n,txt in [(1000,'Highway race 17 players Starts in 17 s Ghost cars: Always 9'),(18000,'Highway race 23 players Get ready Ghost cars: Always 9'),(23000,'Highway race 0:00.0'),(25000,'Highway race 0:02.0'),(27300,'Highway race 0:04.3')]:
  p.evaluate('([n,t])=>{setClock(n);document.getElementById("gamepanel").innerHTML=t.split(/(?=Starts in|Get ready|Ghost cars|0:0)/).map(x=>"<div>"+x+"</div>").join("");emit()}',[n,txt]);p.wait_for_timeout(70)
  print(n,p.evaluate("document.getElementById('deadfall-highway-status')?.style.display"),p.evaluate('window._calls'),flush=True)
 print('events',p.evaluate('_events'),'errors',errors,flush=True);assert p.evaluate('_events').count('highway-go')==1;assert 'dd-highway-reference' in p.evaluate('window._calls');assert p.evaluate("document.getElementById('deadfall-highway-status')?.style.display")=='block';assert not errors
 # Reuse the production recorder and keyboard path. Each attempt starts with a fresh car.
 result=p.evaluate('''async()=>{
   let t=30000;
   const enter=()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
   const tick=(brake,throttle,patch={})=>{
     setClock(t+=100);
     window.dispatchEvent(new MessageEvent('message',{source:window,origin:location.origin,
       data:{nfsu2:'car',track:4000,carModel:'COROLLA',car:true,carKey:1,pos:[-1191,-309,25],speed:0,rpm:800,
       gear:1,brake,throttle,state:{world:true},events:{resets:0},time:t/1000,frame:t,...patch}}));
   };
   const show=async s=>{setClock(t);document.getElementById('gamepanel').innerText=s;await Promise.resolve()};
   const cases=[];
   for(const kind of ['parked','no-join','short','toggle','panel','countdown','gear-1','gear-6','shift']){
     await show('');tick(0,0,{track:0});t+=4000;
     const n=_events.length;
     tick(kind==='parked'?1:0,0);
     if(kind!=='no-join')enter();
     if(kind==='panel')await show('Highway race 23 players Starts in 9 s Ghost cars: Always 9');
     for(let i=0;i<(kind==='short'?12:45);i++)tick(1,0,{gear:kind==='gear-6'||kind==='shift'&&i<20?6:1});
     if(kind==='toggle')enter();
     tick(0,1,{gear:kind==='gear-6'?6:1,state:{world:true,countdown:kind==='countdown'}});
     cases.push([kind,_events.slice(n).filter(s=>s==='highway-go').length]);
   }
   tick(0,0,{track:0});t+=4000;tick(0,0);
   await show('Carrera en la autopista 23 jugadores Empieza en 4 s Coches fantasma: Cerca 9');
   tick(1,0);t+=4000;await show('Carrera en la autopista 23 jugadores ¡Prepárate! Coches fantasma: Cerca 9');
   tick(1,0);t+=4000;const n=_events.length;await show('Carrera en la autopista 0:00.0');tick(1,0,{gear:6});
   cases.push(['Spanish',_events.slice(n).filter(s=>s==='highway-go').length]);
   return cases;
 }''')
 print(result,errors,flush=True)
 assert not errors and all(n==int(case in ('gear-1','gear-6','shift','Spanish')) for case,n in result)
 b.close()
