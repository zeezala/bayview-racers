"""Local PB, real worker & IndexedDB. Project through a simulated driving camera."""
import importlib.util
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_setup import launch_browser

tests=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('fixture',tests/'share-worker.integration.py')
worker=importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)
base=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else tests.parent
worker.BASE=base
worker.WORKER=(base/'background.js').read_text(encoding='utf8')
manifest=json.loads((base/'manifest.json').read_bytes())

def open_tips(browser):
    """Use a straight, top-down road to distinguish a chevron from a triangle."""
    page=browser.new_page()
    try:
        for name in ('racing-line.js','racing-line-paint.js'):
            page.add_script_tag(path=str(base/name))
        result=page.evaluate("""()=>{
          const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});
          c.width=240;c.height=500;
          const path=DDRacingLine.prepare(Array.from({length:61},(_,i)=>[i*.1,0,i,0,1,i,false,true,40]));
          const view={view:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
            proj:[1,0,0,0,0,.2,0,0,0,0,1,0,0,-1,0,1]};
          return ['Reference inputs','Predictive speed'].map(lineColorMode=>{
            const cfg=DDRacingLine.settings({lineEnabled:true,lineStyle:'Arrows',lineWidth:100,lineColorMode});
            g.clearRect(0,0,c.width,c.height);
            DDLinePainter.create(path,cfg).draw(g,view,c.width,c.height,0,0,1,40,40);
            const opaque=(x,y)=>g.getImageData(x,y,1,1).data[3]===255;
            // Each arm, the apex, the open centre and the empty road behind.
            return [opaque(88,405),opaque(152,405),opaque(120,330),
              g.getImageData(114,380,12,100).data.every(x=>x===0)];
          });
        }""")
        assert result==[[True]*4]*2,result
        print('PASS open arrow tips, transparent centre and no stem in both color modes')
    finally:
        page.close()

def replay(browser,direction):
    page=browser.new_page(viewport={'width':1280,'height':720})
    page.set_default_timeout(6000)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    def route(r):
        if r.request.url==worker.ORIGIN:
            r.fulfill(content_type='text/html',body='<body><div id="ext-overlay" style="position:absolute;inset:0"></div><div id="gamepanel"></div><iframe hidden name="worker"></iframe></body>')
        elif r.request.url in [worker.ORIGIN+n for n in ('timing-data.json','default-references.json','releases.json')]:
            r.fulfill(path=base/r.request.url.split('/')[-1],content_type='application/json')
        else:
            r.abort()
    page.context.route('**/*',route)
    page.goto(worker.ORIGIN)
    bg=page.frame(name='worker')
    worker.install(bg)
    highway=direction=='highway'
    bg.evaluate("""async dir=>{
        const runs=await (await fetch('default-references.json')).json();
        let data;
        if(dir==='highway'){
            const points=Array.from({length:201},(_,i)=>[i*.1,-1191,-309-2*i,25,Math.max(20,40-Math.max(0,i-140)*1.25)+Math.max(0,i-156)*.8,0,0]);
            data={points,direction:dir,duration:20,carModel:'COROLLA',resetCount:0,source:'own',
              telemetryColumns:DDFeed.base,telemetry:points.map(p=>{
                const r=DDFeed.base.map(()=>null);r[0]=p[0]*1000;r[9]=p[0]<12?1:0;r[10]=p[0]>=14?1:0;return r;
              })};
        }else data=DDDB.clean({...runs.find(x=>x.direction===dir),carModel:'COROLLA'},'own');
        data.id='saved-pb';data.finishMethod='Automatic finish gate';Object.assign(data,DDWeek.stamp());
        await DDDB.addMany([data]);
        const line=await call('dd-racing-line',{id:data.id,car:'COROLLA',direction:dir},true);
        if(!line.zones?.some(z=>z.entry-z.target>20))throw Error('Missing braking target');
        if(![0,1,2].every(k=>line.path.some(p=>p[4]===k)))throw Error('Missing input');
        if((await call('dd-racing-line',{id:data.id,car:'RX7',direction:dir},true)).path)throw Error('wrong model');
        if(!(await call('dd-racing-line',{id:data.id,car:'COROLLA',direction:dir})).error)throw Error('dashboard access');
    }""",direction)
    page.evaluate("""async ([version,highway,dir])=>{
        const runs=await (await fetch('default-references.json')).json();
        window.pts=highway?Array.from({length:101},(_,i)=>[i*.1,-1191,-309-4*i,25,i?40:0]):runs.find(x=>x.direction===dir).points;
        window.log=[];window.requests=[];window.now=1000;
        window.addEventListener('message',e=>{if(e.data?.nfsu2?.startsWith('view-'))requests.push(e.data.nfsu2)});
        Object.defineProperty(performance,'now',{value:()=>now});
        const prefs={ddSetupGuideDone:true,ddRacingLine:{lineEnabled:true,lineDynamic:false,lineResolution:100,lineRate:60,lineAhead:160}};
        const listeners=[];
        window.setPref=(key,value)=>{if(key==='ddRacingLine')value={lineResolution:100,lineRate:60,lineAhead:160,...value};prefs[key]=value;listeners.forEach(f=>f({[key]:{newValue:value}},'local'))};
        window.chrome={runtime:{id:'test',getManifest:()=>({version}),getURL:x=>location.origin+'/'+x,sendMessage:async m=>{
            const reply=await frames.worker.call(m.type,structuredClone(m),true);
            log.push([m.type,m.id,reply?.error]);
            return structuredClone(reply);
        },onMessage:{addListener(){},removeListener(){}}},
        storage:{local:{get:async()=>structuredClone(prefs),set:async p=>Object.assign(prefs,p)},
          onChanged:{addListener:f=>listeners.push(f),removeListener(){}}}};
        window.msg=data=>window.dispatchEvent(new MessageEvent('message',{source:window,origin:location.origin,data}));
        window.tick=(i=0,liveSpeed=null)=>{const [t,x,y,z,speed]=pts[i];msg({nfsu2:'car',track:highway?4000:7007,car:true,
          carModel:'COROLLA',carKey:1,pos:[x,y,z],speed:liveSpeed??speed,rpm:1200,gear:1,brake:1,throttle:0,
          events:{resets:0},time:now/1000,frame:now,state:{world:true,driving:true,roam:true}})};
        window.camera=(i=0,photo=false,bumper=false,steer=0)=>{
          const [,x,y,z]=pts[i],at=pts.find(p=>p[0]>pts[i][0]&&Math.hypot(p[1]-x,p[2]-y)>10);
          const yaw=Math.atan2(at[2]-y,at[1]-x)+steer,u=Math.cos(yaw),v=Math.sin(yaw);
          msg({nfsu2:'view',state:{world:true,photo},rect:[0,.1,1,.8],
           view:[v,0,u,0,-u,0,v,0,0,1,0,0,y*u-x*v,-z-(bumper ? .22 : 2),(bumper?-1.55:5)-x*u-y*v,1],
           proj:[.9,0,0,0,0,1.6,0,0,0,0,1,1,0,0,-.5,0]});
        };
        window.layer=()=>document.querySelector('#ext-overlay canvas');
        // The simulated camera puts the road below y=360. Read only the
        // overlay above it, including the bar and pointer, never the ribbon.
        window.barInk=hex=>{
          const c=layer(),d=c.getContext('2d').getImageData(0,0,c.width,350).data;
          let n=0,x=0,y=0;
          for(let i=0;i<d.length;i+=4)if(d[i+3]>100&&(!hex||
            Math.abs(d[i]-(hex>>16))<3&&Math.abs(d[i+1]-((hex>>8)&255))<3&&Math.abs(d[i+2]-(hex&255))<3)){
            n++;x+=(i/4)%c.width;y+=Math.floor(i/4/c.width);
          }
          return [n,x/n,y/n];
        };
        window.pixels=()=>{
          const c=layer(),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          let red=0,green=0,coast=0;
          for(let i=0;i<d.length;i+=4)if(d[i+3]>35){
            if(d[i+1]>d[i]+80)green++;
            else if(Math.max(Math.abs(d[i]-176),Math.abs(d[i+1]-176),Math.abs(d[i+2]-176))<=3)coast++;
            else if(d[i]>d[i+1]+100)red++;
          }
          return [green,coast,red];
        };
    }""",[manifest['version'],highway,direction])
    for group in manifest['content_scripts'][:2]:
        for name in group['js']:
            page.add_script_tag(path=str(base/name))
    page.wait_for_function("log.some(x=>x[0]==='get-timing-data')")
    page.evaluate('tick()')
    if not highway:
        page.wait_for_function("log.some(x=>x[0]==='dd-car-runs')")
    assert page.evaluate('!layer()&&!requests.length')
    for t,label in [(1500,'17 players Starts in 13 s'),(14500,'17 players Get ready'),(19500,'0:00.0')]:
        page.evaluate("([t,s])=>{window.now=t;document.querySelector('#gamepanel').innerText=s}",[t,('Highway' if highway else 'Canyon')+' race '+label])
        page.wait_for_timeout(60)
        page.evaluate('tick()')
        page.wait_for_timeout(65)
    try:
        page.wait_for_function("log.some(x=>x[0]==='dd-racing-line'&&x[1]==='saved-pb')&&requests.includes('view-on')")
        page.evaluate('camera()')
        page.wait_for_function("layer()&&!layer().hidden")
        assert page.evaluate('pixels()')==[0,0,0]
        # A new feed may advertise a different layer, with a different viewport.
        page.evaluate("""()=>{
          const el=document.createElement('div');
          el.id='race-layer';el.style.cssText='position:absolute;width:640px;height:360px;pointer-events:none';
          document.body.append(el);
          window.original=layer();
          msg({nfsu2:'feed-ready',overlay:el.id});
          window.now+=80;tick(0,35);camera();
        }""")
        page.wait_for_function("original.parentElement===document.querySelector('#deadfall-run-analysis').parentElement&&original.width===640")
        assert page.evaluate("document.querySelector('#race-layer canvas')===original&&!layer()")
        page.evaluate("msg({nfsu2:'feed-ready',overlay:'ext-overlay'});window.now+=80;tick(0,35);camera()")
        page.wait_for_function("layer()===original&&original.width===1280")
        print('PASS racing line follows custom feed overlay and camera size')
        if highway:
            idle=page.evaluate('''async()=>{
              const clear=CanvasRenderingContext2D.prototype.clearRect;
              let clears=0;
              CanvasRenderingContext2D.prototype.clearRect=function(...args){
                if(this.canvas===layer())clears++;
                return clear.apply(this,args);
              };
              for(let i=0;i<8;i++){
                window.now+=80;tick(0,0);camera(0);await new Promise(r=>requestAnimationFrame(r));
              }
              CanvasRenderingContext2D.prototype.clearRect=clear;
              return clears;
            }''')
            assert idle==0,idle
            print('PASS parked on grid, zero repeat paints')
            # Add 200 m before the original braking and bumper fixtures.
            ramp=page.evaluate("""async()=>{
              const ctx=layer().getContext('2d'),samples=[];
              for(let i=0;i<=50;i++){
                window.now+=120;tick(i,35);camera(i,false,true);
                await new Promise(resolve=>requestAnimationFrame(resolve));
                samples.push(ctx.getImageData(640,600,1,1).data[3]);
              }
              pts.splice(0,50);
              window.now+=80;tick(0,35);camera();
              await new Promise(resolve=>requestAnimationFrame(resolve));
              return samples;
            }""")
            assert all(abs(a-204*i/50)<=2 for i,a in enumerate(ramp)),ramp
            print('PASS Highway launch opacity at 0/100/200m',ramp[::25])
        else:
            resume=page.evaluate("""async()=>{
              const start=pts[0];
              const index=pts.findIndex(p=>Math.hypot(p[1]-start[1],p[2]-start[2])>65);
              for(let i=1;i<=index;i++){window.now=19500+pts[i][0]*1000;tick(i)}
              camera(index);await new Promise(resolve=>requestAnimationFrame(resolve));return index;
            }""")
        pixels=page.evaluate('pixels()')
        assert pixels[0]>80 and (not highway or min(pixels)>10),pixels
        assert page.evaluate("layer().style.pointerEvents==='none'")
        if highway:
            assert page.evaluate('barInk()[0]===0')
            def drive(i,speed):
                page.evaluate('([i,v])=>new Promise(done=>{window.now+=100;tick(i,v);camera(i);requestAnimationFrame(()=>done())})',[i,speed])
            drive(1,40)
            page.wait_for_function('barInk(0xff445a)[0]>10')
            fast=page.evaluate('barInk(0xff445a)[1]')
            assert fast>700,fast
            # Keep the whole rail still when the road moves. Sweep the
            # bumper over several 4 m reference joints in fractional steps.
            result=page.evaluate("""async()=>{
              const base=barInk(0x67fa89),p=pts[1],y=p[2];
              let lo=255,hi=0,shift=0;
              const after=()=>new Promise(r=>requestAnimationFrame(()=>r()));
              for(let i=0;i<24;i++){
                p[2]=y-i*.45;
                window.now+=20;tick(1,40);camera(1,false,true);
                await after();
                const c=layer(),bottom=c.getContext('2d').getImageData(640,388,1,260).data;
                for(let j=3;j<bottom.length;j+=4){
                  lo=Math.min(lo,bottom[j]);hi=Math.max(hi,bottom[j]);
                }
              }
              for(const angle of [-.23,.20,-.12,.15]){
                window.now+=50;tick(1,40);camera(1,false,true,angle);await after();
                const current=barInk(0x67fa89);
                if(!current[0])throw Error('Missing target zone');
                shift=Math.max(shift,Math.hypot(current[1]-base[1],current[2]-base[2]));
              }
              // A single camera glitch may not blank the previous frame.
              msg({nfsu2:'view',state:{world:true},view:[],proj:[]});await after();
              const stable=!layer().hidden&&barInk(0x67fa89)[0]>0;
              // Simulate transient loss and then a genuine departure.
              const locate=DDRacingLine.locate;
              DDRacingLine.locate=()=>-1;
              window.now+=50;tick(1,40);camera(1,false,true);await after();
              const brief=!layer().hidden;
              window.now+=125;tick(1,40);camera(1,false,true);await after();
              const expired=layer().hidden;
              DDRacingLine.locate=locate;
              p[2]=y;
              return {lo,hi,shift,stable,brief,expired};
            }""")
            print('Bumper sweep',result)
            assert result['lo']>=200 and result['hi']-result['lo']<=2,result
            assert result['shift']<.1 and result['stable'],result
            assert result['brief'] and result['expired'],result
            drive(2,40)
            assert page.evaluate('!layer().hidden')
            page.evaluate("setPref('ddRacingLine',{lineEnabled:true,lineBar:false})")
            drive(3,40)
            assert page.evaluate('barInk()[0]===0&&!layer().hidden')
            page.evaluate("setPref('ddRacingLine',{lineEnabled:true,lineNumber:false})")
            for i in range(4,28):
                drive(i,max(20,40-max(0,i-19)*2.5))
            green=page.evaluate('barInk(0x67fa89)')
            assert green[0]>100 and abs(green[1]-(640-68))<2,green
            drive(28,17)
            slow=page.evaluate('barInk(0xff9f3c)')
            assert slow[0]>10 and slow[1]<green[1]<fast,slow
            # The reference exits the corner, then accelerates.
            for i in range(29,40):
                drive(i,24)
            assert page.evaluate('barInk()[0]===0&&!layer().hidden')
            print('PASS braking bar pixels, mute, target and exit',fast,green[1],slow[1])
            for i in [33,27,21,15]: drive(i,40)
            # The sampled speed is stored in m/s. Synthetic slowdown at s=280.
            page.evaluate("""()=>{
             window.callsText=[];
             // The translucent letters overlap their dark outline. Examine
             // only the text region below the strip and the final composited RGB.
             window.redLetters=()=>{
              const pixels=layer().getContext('2d').getImageData(370,186,156,46).data;
              let n=0;
              for(let i=0;i<pixels.length;i+=4)
               if(pixels[i+3]>100&&pixels[i]>pixels[i+1]+85&&pixels[i]>pixels[i+2]+70)n++;
              return n;
             };
             const fill=CanvasRenderingContext2D.prototype.fillText;
             CanvasRenderingContext2D.prototype.fillText=function(t,x,y,...args){
              if(this.canvas===layer()){
               const p=new DOMPoint(x,y).matrixTransform(this.getTransform());
               callsText.push([t,p.x,p.y,this.fillStyle,this.globalAlpha,this.font]);
              }
              return fill.call(this,t,x,y,...args);
             };
             window.timerConfig={lineEnabled:true,lineBarMode:'Countdown only',lineCountdownText:true,
               lineTextSize:30,lineTextOpacity:70,lineTextFont:'Impact',lineBarOpacity:40,lineBarX:.35,lineBarTop:.25};
             setPref('ddRacingLine',timerConfig);
            }""")
            drive(10,40)
            value=page.evaluate("callsText.at(-1)")
            assert value[0]=='1.0' and abs(value[1]-448)<1 and value[2]>180 and abs(value[4]-.7)<.01 and '30px Impact' in value[5],value
            assert page.evaluate("barInk(0xff9f3c)[0]")>100
            drive(20,40)
            assert page.evaluate("callsText.at(-1)[0]==='BRAKE'&&callsText.at(-1)[3]==='#ff394e'&&redLetters()>80")
            drive(23,40)
            assert page.evaluate("redLetters()>80")
            page.evaluate("window.now+=500")
            drive(24,40)
            assert page.evaluate("barInk()[0]===0")
            for i in [18,13]: drive(i,40)
            page.evaluate("setPref('ddRacingLine',{...timerConfig,lineBarMode:'Full bar',lineBarOpacity:0})")
            drive(10,40)
            assert page.evaluate("callsText.at(-1)[0]==='1.0'&&callsText.at(-1)[2]>203&&barInk(0x67fa89)[0]===0")
            page.evaluate("setPref('ddRacingLine',{...timerConfig,lineTextOpacity:0,lineBarOpacity:0})")
            drive(11,40)
            assert page.evaluate("barInk()[0]===0")
            print('PASS centered timed text, fonts, flash, timer and independent opacity')
            for style in ('Solid','Dynamic dashes','Arrows'):
                page.evaluate("""style=>setPref('ddRacingLine',{lineEnabled:true,lineDynamic:false,lineBar:false,
                 lineStyle:style,lineColorMode:'Predictive speed',lineAnticipation:.6})""",style)
                drive(14,20)
                slow=page.evaluate('pixels()')
                drive(15,55)
                rapid=page.evaluate('pixels()')
                assert slow[0]>25 and rapid[2]>25,(style,slow,rapid)
            print('PASS live speed changes color in all three styles')
            # Same effective size and coordinates in Eco despite fewer pixels.
            page.evaluate("setPref('ddRacingLine',{...timerConfig,lineRate:30,lineResolution:70,lineAhead:80})")
            drive(10,40)
            expected=page.evaluate("[layer().width,layer().height,callsText.at(-1)]")
            assert expected[:2]==[896,504] and abs(expected[2][1]/.7-448)<1,expected
        page.evaluate('camera(0,true)')
        assert page.evaluate('layer().hidden')
        page.evaluate('(i)=>{window.now+=80;tick(i);camera(i)}',39 if highway else resume)
        page.wait_for_function('!layer().hidden')
        page.evaluate("(i)=>{setPref('ddHudHidden',true);tick(i)}",39 if highway else resume)
        assert page.evaluate("layer().hidden")
        page.evaluate("setPref('ddRacingLine',{lineEnabled:false})")
        assert page.evaluate("!layer()&&!requests.includes('view-off')")
        assert page.evaluate("log.filter(x=>x[0]==='dd-racing-line').length===1")
        page.evaluate("""()=>{
         window.afterDisable={reads:0,draws:0,original:DDRacingLine.locate};
         DDRacingLine.locate=()=>{afterDisable.reads++;return 0};
         const clear=CanvasRenderingContext2D.prototype.clearRect;
         CanvasRenderingContext2D.prototype.clearRect=function(...args){
          if(this.canvas.dataset.bvrRacingLine)afterDisable.draws++;
          return clear.apply(this,args);
         };
         requests.length=0;setPref('ddHudHidden',false);
        }""")
        page.evaluate("""async i=>{
         for(let j=0;j<20;j++){
          window.now+=150;tick(i);camera(i);await new Promise(r=>requestAnimationFrame(r));
         }
        }""",39 if highway else resume)
        assert page.evaluate("!layer()&&!requests.length&&afterDisable.reads===0&&afterDisable.draws===0")
        assert page.evaluate("log.filter(x=>x[0]==='dd-racing-line').length===1")
        if highway:
            page.evaluate("DDRacingLine.locate=afterDisable.original")
            # Switch on again away from the initial 110 m lookup window.
            page.evaluate("setPref('ddRacingLine',{lineEnabled:true,lineBar:false,lineDynamic:false})")
            drive(39,45)
            page.wait_for_function("log.filter(x=>x[0]==='dd-racing-line').length===2")
            drive(39,45)
            page.wait_for_function("layer()&&!layer().hidden")
            assert sum(page.evaluate("pixels()"))>80
            print('PASS mid-run activation, no work while off')
        assert not errors,errors
        print('PASS',manifest['version'],direction,'local PB, projected pixels (gas, coast, brake)',pixels,'photo, restore, mute and disable')
    except Exception:
        print(errors,page.evaluate('[log.slice(-15),requests,layer()?.width,layer()?.height,layer()?.hidden]'))
        raise
    finally:
        page.close()

with sync_playwright() as pw:
    browser=launch_browser(pw)
    open_tips(browser)
    for direction in ('uphill','downhill','highway'):
        replay(browser,direction)
    browser.close()
