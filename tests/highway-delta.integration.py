# Isolated Chromium recorder test; mock game DOM, telemetry and extension IPC.
from pathlib import Path
from browser_setup import launch_browser
from playwright.sync_api import sync_playwright
import json,sys
# Full recorder integration with an actual reference response and strict font CSP.
base=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]; manifest=json.loads((base/'manifest.json').read_text(encoding='utf-8')); data=json.loads((base/'timing-data.json').read_text(encoding='utf-8'));
with sync_playwright() as pw:
 b=launch_browser(pw); p=b.new_page(); errors=[]; p.on('pageerror',lambda e: errors.append(str(e)));p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.set_content('''<html><head><meta http-equiv="Content-Security-Policy" content="font-src 'self'"><style>@font-face{font-family:Mulish;src:local("Arial")}body{font-family:system-ui}#deadfall-highway-status,#deadfall-ready-status,#deadfall-run-analysis{font-family:Mulish}</style></head><body><div id="gamepanel"></div></body></html>''');print('page set',flush=True)
 p.evaluate('''data=>{window._calls=[];window._events=[];window._ref={id:'ref1',carModel:'COROLLA',duration:10,path:Array.from({length:101},(_,i)=>[i/10,-1191,-309-i*2,25])};window._violations=[];document.addEventListener('securitypolicyviolation',e=>_violations.push(e.blockedURI));const shadow=Element.prototype.attachShadow;Element.prototype.attachShadow=function(o){return shadow.call(this,{...o,mode:'open'})};if(!crypto.randomUUID)crypto.randomUUID=()=>"12345678-1234-4234-8234-123456789012";let s={ddSetupGuideDone:true,ddDriverName:'Regression'};window.chrome={runtime:{id:'test',getURL:x=>'http://127.0.0.1:8765/'+x,sendMessage:async m=>{_calls.push(m.type);if(m.type==='get-timing-data')return {data};if(m.type==='dd-highway-reference')return {reference:window._ref};return {runs:[],selected:{},modes:{},reference:null,ok:true}},onMessage:{addListener(){},removeListener(){}}},storage:{local:{get:async k=>s,set:async o=>Object.assign(s,o)},onChanged:{addListener(){},removeListener(){}}}};let now=1000;Object.defineProperty(performance,'now',{value:()=>now});window.setClock=n=>now=n;window.emit=(pos=[-1191,-309,25],speed=0,reset=0)=>window.postMessage({nfsu2:'car',track:4000,carModel:'COROLLA',carKey:1,car:true,pos,speed,rpm:800,gear:1,throttle:0,brake:1,state:{world:true,driving:true,roam:true},events:{resets:reset},time:now/1000,frame:now},'*')}''',data)
 for section in manifest['content_scripts']:
  for f in section['js']:
   print('script',f,flush=True);p.add_script_tag(content=(base/f).read_text(encoding='utf-8').replace("window.postMessage({nfsu2:'car-on'},location.origin)","window.postMessage({nfsu2:'car-on'},'*')") if f=='recorder.js' else (base/f).read_text(encoding='utf-8'))
   if f=='diagnostics.js':p.evaluate("(()=>{const old=DDDiagnostics.Rolling.prototype.event;DDDiagnostics.Rolling.prototype.event=function(type,...args){if(type.startsWith('highway-'))_events.push(type);return old.call(this,type,...args)}})()")
 print('all scripts loaded',flush=True);p.wait_for_timeout(200);p.evaluate('emit()');p.wait_for_timeout(80)
 for n,txt in [(1000,'Highway race 11 players Starts in 13 s'),(14000,'Highway race 16 players Get ready'),(19000,'Highway race 0:00.0')]:
  p.evaluate('([n,t])=>{setClock(n);document.getElementById("gamepanel").innerHTML=t.split(/(?=Starts in|Get ready|0:00)/).map(x=>"<div>"+x+"</div>").join("");emit()}',[n,txt]);p.wait_for_timeout(70)
  print(n,p.evaluate("document.getElementById('deadfall-highway-status')?.style.display"),p.evaluate('window._calls'),flush=True)
 print('events',p.evaluate('_events'),'errors',errors,flush=True);assert 'highway-go' in p.evaluate('_events');assert 'dd-highway-reference' in p.evaluate('window._calls');
 def state():return p.evaluate("""()=>{const h=document.getElementById('deadfall-live-delta-hud'),s=document.getElementById('deadfall-sector-hud'),r=h.shadowRoot;return {display:h.style.display,sector:s.style.display,text:r.getElementById('value').textContent,fill:r.getElementById('fill').style.width,status:document.getElementById('deadfall-highway-status').style.display}}""")
 print('GO',state(),flush=True);assert state()['display']=='block' and state()['sector']=='block' and state()['status']=='none';assert state()['text']=='0.00';
 for n,y in [(20000,-319),(21000,-369)]:
  p.evaluate('([n,y])=>{setClock(n);emit([-1191,y,25],20)}',[n,y]);p.wait_for_timeout(70);print('live',state(),flush=True)
  assert state()['display']=='block' and state()['sector']=='block';assert state()['text'].startswith('+' if n==20000 else '−') or (n==21000 and state()['text'].startswith('-'))
 # Simulate car reset: delta disappears, and the sector HUD closes.
 p.evaluate('setClock(22000);emit([-1191,-389,25],20,1)');p.wait_for_timeout(80);assert state()['display']=='none' and state()['sector']=='none';
 # Check explicit system fonts on the bound host and no strict CSP violation in this fixture.
 assert p.evaluate("['deadfall-highway-status','deadfall-ready-status','deadfall-run-analysis'].every(id=>getComputedStyle(document.getElementById(id)).fontFamily.startsWith('system-ui'))");print('font CSP events',p.evaluate('_violations'),'errors',errors,flush=True);assert not p.evaluate('_violations');assert not errors;b.close()
