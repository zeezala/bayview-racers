"""Local 60 Hz HUD workload. No network, game, player profile or FPS estimate.

python -B tests/measure-hud.py [path/to/unpacked-QA] [--baseline path/to/QA-.7]
Report median script time per input frame, including frames skipped by the
renderer. Playback timing is virtual. Measurements use the real browser clock.
"""
import argparse
import json
from pathlib import Path
import statistics

from playwright.sync_api import sync_playwright
from browser_setup import launch_browser

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('folder',nargs='?',type=Path,default=Path(__file__).resolve().parents[1])
parser.add_argument('--baseline',type=Path)
parser.add_argument('--rounds',type=int,default=3)
args=parser.parse_args()
assert 1<=args.rounds<=20
def root(v):
 return (args.folder if v==8 else args.baseline).resolve()
def load(v,name):
 return json.loads((root(v)/name).read_bytes())
data=load(8,'timing-data.json')
runs=load(8,'default-references.json')
index=next(i for i,run in enumerate(runs) if run['direction']=='downhill')
init=r"""([data,ref,cfg,version])=>{
 const real=performance.now.bind(performance);
 let now=1000;
 Object.defineProperty(performance,'now',{value:()=>now});
 const prefs={ddSetupGuideDone:true,ddEcoDelta:!!cfg.eco,ddPerformance:{deltaMode:cfg.delta,drivingMode:cfg.drive},ddRacingLine:{lineEnabled:!!cfg.line,lineCountdownText:!!cfg.text,lineBar:!!cfg.bar,lineAhead:cfg.ahead??160,lineAdaptive:cfg.adapt!==false,lineRate:cfg.rate,lineResolution:cfg.res,lineColorMode:cfg.colors,lineBarMode:cfg.timer?'Countdown only':'Full bar',lineStyle:cfg.style||'Solid'},ddVisualV1:{revEnabled:!!cfg.rev,revStyle:'Radial ticks',revTicks:42}};
 window.calls=[];window.saved=[]; window.requests=0;
 window.chrome={runtime:{id:'test',getManifest:()=>({version}),getURL:x=>location.origin+'/'+x,sendMessage:async m=>{
    calls.push(m.type);
    if(m.type==='get-timing-data')return {data};
    if(m.type==='dd-car-runs')return {runs:[{...ref,source:'own'}],selected:{},modes:{}};
    if(m.type==='dd-racing-line'){const zones=[];let path=DDRacingLine.compact(ref,zones);return {path,zones};}
    if(m.type==='dd-save')saved.push(m.run.duration);
    return {ok:true};
 },onMessage:{addListener(){},removeListener(){}}},
 storage:{local:{get:async()=>prefs,set:async o=>Object.assign(prefs,o)},onChanged:{addListener(){},removeListener(){}}}};
 const message=data=>window.dispatchEvent(new MessageEvent('message',{source:window,origin:location.origin,data}));
 let j=0,k=0; const P=ref.points,T=ref.telemetry;
 function point(t){
   while(j+2<P.length&&P[j+1][0]<t)j++;
   while(k+1<T.length&&T[k+1][0]<t*1000)k++;
   const a=P[j],b=P[j+1],f=(t-a[0])/(b[0]-a[0]),mix=i=>a[i]+f*(b[i]-a[i]);
   const x=mix(1),y=mix(2),z=mix(3),r=T[k],dx=b[1]-a[1],dy=b[2]-a[2],len=Math.hypot(dx,dy)||1;
   const u=dx/len,v=dy/len;
   return [{nfsu2:'car',track:7007,carModel:'COROLLA',carKey:1,car:true,pos:[x,y,z],speed:mix(4),
     rpm:r[7],gear:r[8],throttle:r[9],brake:t?r[10]:1,steer:r[11],airborne:!!a[5],rpmMax:9000,rpmRedline:8500,nitrous:r[38],
     events:{resets:0,impacts:r[16]},state:{world:true,driving:true,roam:true},time:t+19.5,frame:Math.round(t*60)},
     {nfsu2:'view',state:{world:true},rect:[0,0,1,1],
     view:[v,0,u,0,-u,0,v,0,0,1,0,0,y*u-x*v,-z-.22,-1.55-x*u-y*v,1],
     proj:[.9,0,0,0,0,1.6,0,0,0,0,1,1,0,0,-.5,0]}]
 }
 const frames=Array.from({length:Math.ceil(ref.duration*60)-10},(_,i)=>point(i/60));
 window.basictick=(ms,phase)=>{
  now=ms;
  if(phase)document.getElementById('gamepanel').innerText='Canyon race 17 players '+phase;
  message(frames[0][0]);
 };
 const times=[],manual=[],queued=[];let draws=0,bar=0,n=0,collect=false;
 window.hooks=()=>{
   const life=DDLifecycle, interval=life.interval,raf=life.raf;
   if(globalThis.DDPerformance && DDPerformance.selection({...prefs.ddRacingLine,...prefs.ddPerformance})!==cfg.delta)throw Error('Stale performance preset');
   // Service only HUD timers against virtual time. Leave production matching intact.
   life.interval=(fn,ms)=>{
     if(!['paintRev','paintExtras','paintSpeed'].includes(fn.name))return interval(fn,ms);
     const id={fn,rate:Math.round(ms*60/1000)};manual.push(id);return id;
   };
   const stop=life.cancelInterval;
   life.cancelInterval=id=>{const i=manual.indexOf(id);if(i>=0)manual.splice(i,1);else if(stop)stop(id)};
   life.raf=fn=>{if(fn.name==='draw'){queued.push(fn);return -1;}return raf(fn)};
   if(globalThis.DDBrakeBar){const draw=DDBrakeBar.draw;DDBrakeBar.draw=(...args)=>{if(collect)bar++;return draw(...args)};}
   const clear=CanvasRenderingContext2D.prototype.clearRect;
   CanvasRenderingContext2D.prototype.clearRect=function(...args){
     if(collect&&this.canvas.dataset.bvrRacingLine)draws++;
     return clear.apply(this,args);
   };
 };
 window.one=i=>{
   now=19500+i*1000/60;
   const pair=frames[i];let a=real();
   message(pair[0]);
   const b=real();
   for(const {fn,rate} of manual)if(i%rate===0){
     fn();
   }
   const c=real();
   if(cfg.line){
     message(pair[1]);
     while(queued.length)queued.shift()(now);
   }
   const d=real();
   if(collect){n++;times.push([b-a,d-c,d-a]);}
 };
 window.bench=async(start,len,batch=1)=>{
   const end=start+len,wait=()=>new Promise(r=>requestAnimationFrame(r));
   n=draws=bar=0;times.length=0;
   collect=true;
   for(let i=start;i<end;){
     await wait();
     const next=Math.min(i+batch,end);
     for(;i<next;i++)one(i);
   }
   collect=false;
   const stat=arr=>{
    const sorted=arr.slice().sort((x,y)=>x-y);
    return [arr.reduce((s,v)=>s+v,0)/n,sorted[Math.floor(n*.5)],sorted[Math.floor(n*.95)]].map(k=>+k.toFixed(5));
   };
   const vals=[0,1,2].map(j=>stat(times.map(t=>t[j])));
   const canvas=document.querySelector('[data-bvr-racing-line]');
   return {vals,draws,bar,vis:canvas&&!canvas.hidden,width:canvas?.width,
    delta:getComputedStyle(document.getElementById('deadfall-live-delta-hud')).display};
 };
}"""
def prepare(browser,key,v,cfg,idx=0,width=1920):
 p=browser.new_page(viewport=dict(width=width,height=width*9//16))
 p.set_default_timeout(12000)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 def mock(r):
  if r.request.url=='https://local.invalid/':
   r.fulfill(headers={'Content-Type':'text/html','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'},body='<body style="background:#303845"><div id="gamepanel"></div><div style="position:absolute;inset:0" id="ext-overlay"></div></body>')
  else:r.abort()
 p.context.route('**/*',mock)
 p.goto('https://local.invalid/')
 m=load(v,'manifest.json')
 p.evaluate(init,[data,runs[idx],cfg,m["version"]])
 for group in m["content_scripts"][:2]:
  for n in group['js']:
   if n=='recorder.js':p.evaluate("hooks()")
   p.add_script_tag(path=str(root(v)/n))
 p.wait_for_function("calls.includes('get-timing-data')")
 p.evaluate("basictick(1000)")
 p.wait_for_function("calls.includes('dd-car-runs')")
 for t,label in [(1500,'Starts in 13 s'),(14500,'Get ready'),(19500,'0:00.0')]:
  p.evaluate("([t,s])=>basictick(t,s)",[t,label])
  p.wait_for_timeout(48)
  p.evaluate("t=>basictick(t)",t)
  p.wait_for_timeout(30)
 if cfg.get('line'):p.wait_for_function("calls.includes('dd-racing-line')")
 if errors:print('ERROR',errors[:2],flush=True)
 return p,errors
def trial(browser,key,v,params,idx,start,ln,batch,width=1920):
 p,errors=prepare(browser,key,v,params,idx,width)
 if start>0:p.evaluate('n=>bench(0,n,15)',start)
 result=p.evaluate('([a,b,c])=>bench(a,b,c)',[start,ln,batch])
 assert not errors and result['delta']=='block' and (not params.get('line') or result['draws']>0 and result['vis']),result
 if not params.get('line'):assert result['draws']==0
 print(key,'line ms',result['vals'][1][0],'all ms',result['vals'][2][0],'p95',result['vals'][2][2], 'draws',result['draws'],'bars',result['bar'],'width',result.get('width'),flush=True)
 p.close()
 return result
def mode(q=0,**params):
 cfg=dict(delta=['Eco','Medium','High'][q],drive=['Eco','Normal','Normal'][q],ahead=[80,120,160][q],rate=[30,45,60][q],res=[70,85,100][q],line=True,bar=True,rev=True)
 cfg.update(params);return cfg

cases=[('eco',8,mode()),('high',8,mode(2)),('timer+text',8,mode(timer=True,text=True)),
       ('disabled',8,mode(line=False)),('medium',8,mode(1)),('speed',8,mode(colors='Predictive speed'))]
if args.baseline:
 cases.insert(0,('baseline',7,mode(2)))
measurements={name:[] for name,_,_ in cases}
with sync_playwright() as pw:
 b=launch_browser(pw)
 try:
  for i in range(args.rounds):
   order=(cases,cases[::-1],cases[4:]+cases[:4])[i%3]
   for key,version,cfg in order:
    result=trial(b,key,version,cfg,index,780,840,1)
    measurements[key].append((result['vals'][1][0],result['vals'][2][0]))
 finally:
  b.close()
for name,rows in measurements.items():
 print(name,'median (line ms, total ms)',*(round(statistics.median(col),5) for col in zip(*rows)))
