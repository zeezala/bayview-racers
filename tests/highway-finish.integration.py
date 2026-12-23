"""Local-only Highway replay. Optional argument is a private diagnostic directory."""
import importlib.util
import json
from pathlib import Path
import sys, subprocess
from browser_setup import launch_browser
from playwright.sync_api import sync_playwright

tests = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('fixture', tests/'share-worker.integration.py')
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)
base = Path(sys.argv[2]).resolve() if len(sys.argv)>2 else tests.parent
fixture.BASE = base
fixture.MANIFEST = json.loads((base/'manifest.json').read_bytes())
fixture.WORKER = (base/'background.js').read_text(encoding="utf-8")
version = fixture.MANIFEST["version"]
beta = version.startswith("0.13.")
public = version.startswith("1.")
site = "bvracers.xyz" if public else ("beta" if beta else "dev")+".bvracers.xyz"
full_reference = public or version in ("0.13.0.12","0.13.0.13","0.13.0.14")
game = fixture.ORIGIN
fields = 'receivedMs gameTime frame x y z speed rpm gear throttle brake airborne resets track nitrousOn state_world state_finished state_countdown impacts'.split()


def inputs():
    if len(sys.argv)<2:
        # Simulated clock and GPS. Only the two samples around the finish determine elapsed time.
        points = [(0,-1191,-309),(10000,-900,-825),(20000,0,-920),(30000,1110,-650),
                  (40000,850,40),(50000,-800,350),(59970,-1191,-314),(60010,-1191,-316)]
        rows = []
        for (t,x,y),(end,xx,yy) in zip(points,points[1:]):
            for at in range(t,end,100):
                f = (at-t)/(end-t)
                rows.append([at,at/1000,at,x+(xx-x)*f,y+(yy-y)*f,25,50 if at else 0,850,1,1,0,0,0,4000,int(at<2000),1,0,0])
        rows.append([60010,60,60010,-1191,-316,25,50,850,1,1,0,0,0,4000,0,1,0,0])
        return rows,60000,60000
    folder = Path(sys.argv[1])
    doc = json.loads((folder/'deadfall-diagnostic-2026-12-17T02-29-37-652Z.json').read_bytes())
    events = [e for e in doc['events'] if e['type']=='highway-panel']
    start = next(e["receivedMs"] for e in events if e["value"]["seconds"]==0 and e['value']['phase']=='live')
    end = next(e["receivedMs"] for e in events if e['receivedMs']>start and e['value']['phase'] is None)
    indices = [doc['columns'].index(f) for f in fields]
    rows = [[r[i] for i in indices] for r in doc['samples'] if start<=r[0]<=end+800]
    for r in rows:
        r[0] -= start
    assert abs(end-start-75560)<10
    return rows,75560,end-start


def old_gates(page):
    # No official times or observed starts in these files. Test trajectory and direction only.
    if len(sys.argv)<2:
        return
    crossings=0
    for p in Path(sys.argv[1]).glob('deadfall-diagnostic-2026-12-15T*.json'):
        d=json.loads(p.read_bytes())
        if not any(r[d['columns'].index('track')]==4000 for r in d['samples']):
            continue
        rows = [[r[0]/1000,*r[3:7],r[14],0] for r in d['samples']]
        crossings+=page.evaluate("""rows=>{
          let k=0,previous=null,count=0,sector=0;
          for(const p of rows){
            if(DDHighway.sectorCrossing(sector,previous,p)!==null)sector++;
            k=DDHighway.progress(k,p);
            if(k===5&&DDHighway.measuredFinish(previous,p)){if(sector===2)count++;sector=0;k=0}
            previous=p;
          }
          return count;
        }""",rows)
    assert crossings>=6,crossings
    print('PASS archived Highway crossings',crossings,flush=True)


def play(browser,automatic):
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        name=r.request.url.removeprefix(game)
        if name=='':
            r.fulfill(content_type="text/html",body="<body></body>")
        elif name in ['releases.json','timing-data.json','default-references.json']:
            r.fulfill(content_type="application/json",path=base/name)
        else:
            errors.append('unexpected request')
            r.abort()
    page.context.route('**/*',route)
    page.goto(game)
    page.set_content('<div id="gamepanel"></div><iframe name="worker" hidden></iframe>')
    worker=page.frame(name='worker')
    fixture.install(worker)
    worker.evaluate("""async ([production,automatic,site,version])=>{
      chrome.runtime.getManifest=()=>({version});
      const local=fetch;
      const boardKey=production?'bvrSeason1Board':'ddLocalBoardV1';
      mem[boardKey]={enabled:true,automatic,withAnalysis:true,highwayConsent:true,
        profile:{dev:true,nickname:'Tester',device:'H'.repeat(43),link:'test'}};
      // Weekly consent is separate from the legacy Highway opt-in. First
      // verify that an upgrade cannot silently enable sharing of new fields.
      if(automatic && typeof DDWeek!=='undefined'){
        const before=await call('dd-share-settings',{});
        if(before.automatic || !before.needsConsent)throw Error('Missing weekly consent was ignored');
        mem[boardKey].weeklyConsent=true;
        const after=await call('dd-share-settings',{});
        if(!after.automatic || after.needsConsent)throw Error('Weekly opt-in was ignored');
      }
      window.sent=[];window.refs=[];
      window.fetch=async (url,options)=>{
        if(url.startsWith(location.origin))return local(url,options);
        if(options.headers['X-Delta-Device']!=='H'.repeat(43))throw Error('wrong Highway device');
        if(url.endsWith('/reference/share')){
          refs.push(JSON.parse(options.body));return Response.json({id:42,shared:true});
        }
        if(url!=='https://'+site+'/extension/results')throw Error('wrong endpoint');
        // The development client checks existing shared PBs before uploading.
        if(options.method==='GET')return Response.json({owner:7,results:[]});
        if(options.method!=='POST')throw Error('wrong submission method');
        sent.push(JSON.parse(options.body));
        return Response.json({id:42,active:true,hasTrace:true});
      };
    }""",[public or beta,automatic,site,version])
    if full_reference and automatic:
        worker.evaluate("mem.bvrSeason1Board.profile.shareRecords=true")
    page.evaluate("""version=>{
      const attach=Element.prototype.attachShadow;
      Element.prototype.attachShadow=function(o){return attach.call(this,{...o,mode:'open'})};
      window.calls=[];window.historyDD=[];
      window.chrome={runtime:{id:'test',getManifest:()=>({version}),getURL:x=>location.origin+'/'+x,sendMessage:async m=>{
        const reply=await frames.worker.call(m.type,structuredClone(m),true);
        calls.push([m.type,reply?.error]);
        return structuredClone(reply);
      },onMessage:{addListener(){},removeListener(){}}},
      // The race captures the same pairing at GO that the worker sees at the finish.
      storage:{local:{get:async keys=>({...await frames.worker.chrome.storage.local.get(keys),
        ddSetupGuideDone:true,ddPopupPrefs:{announcementSeconds:1}}),set:async()=>{}},
        onChanged:{addListener(){},removeListener(){}}}};
      window.now=1000;
      Object.defineProperty(performance,'now',{value:()=>now});
      window.pushFeed=patch=>window.dispatchEvent(new MessageEvent('message',{source:window,origin:location.origin,
        data:{nfsu2:'car',car:true,track:4000,carModel:'COROLLA',carKey:1,pos:[-1191,-309,25],speed:0,rpm:800,
          gear:1,brake:1,throttle:0,time:now/1000,frame:now,events:{resets:0},state:{world:true},...patch}}));
    }""",version)
    for group in fixture.MANIFEST['content_scripts'][:2]:
        for name in group['js']:
            page.add_script_tag(path=str(base/name))
            if name=='diagnostics.js':
                page.evaluate("""()=>{
                  const old=DDDiagnostics.Rolling.prototype.event;
                  DDDiagnostics.Rolling.prototype.event=function(type,value,...a){
                    if(type.startsWith('highway-'))historyDD.push([type,value]);return old.call(this,type,value,...a)
                  };
                }""")
    page.wait_for_function("calls.some(x=>x[0]==='get-timing-data')")
    page.evaluate("pushFeed()")
    if automatic:
        old_gates(page)
    rows,target,end=inputs()
    page.evaluate("""async ([rows,end])=>{
      const panel=async text=>{document.getElementById('gamepanel').innerText=text;await Promise.resolve()};
      const tick=(n,m={})=>{window.now=n;pushFeed(m)};
      // The exact waiting and Get ready layouts are reconstructed from the screenshots.
      await panel('Highway race\\n17 players\\nStarts in 17 s\\nGhost cars: Always\\n9');
      tick(1050);
      const hud=document.getElementById('bvr-highway-status').shadowRoot;
      if(hud.querySelector('#tag').textContent!=='READY FOR HIGHWAY'||!hud.querySelector('#time').getClientRects().length)
        throw Error('Missing Highway Ready during confirmed wait');
      tick(18000);
      await panel('Highway race\\n23 players\\nGet ready\\nGhost cars: Always\\n9');
      tick(18100);
      if(!hud.querySelector('#time').getClientRects().length||historyDD.some(([k])=>k==='highway-go'))
        throw Error('Ready missing or early GO');
      window.now=23000;
      await panel('Highway race 0:00.0');
      let last=0;
      for(const [ms,time,frame,x,y,z,speed,rpm,gear,throttle,brake,airborne,resets,track,nos,world,finished,countdown,impacts=0] of rows){
        window.now=23000+ms;
        if(ms>=end&&last<end)await panel('');
        else if(ms<end&&Math.floor(ms/1000)>Math.floor(last/1000)){
          const t=Math.floor(ms/100);
          await panel('Highway race '+Math.floor(t/600)+':'+String(Math.floor(t/10)%60).padStart(2,'0')+'.'+t%10);
        }
        pushFeed({pos:[x,y,z],speed,rpm,gear,throttle,brake,time,frame,track,nitrousOn:!!nos,airborne:!!airborne,
          events:{resets,impacts},state:{world:!!world,finished:!!finished,countdown:!!countdown}});
        last=ms;
      }
      tick(23000+end+850,{pos:[-1191,-380,25],speed:90});
    }""",[rows,end])
    # calls records replies, not requests. Wait for the worker and the game to
    # acknowledge the save, without advancing the simulated race clock.
    try:
        page.wait_for_function("historyDD.some(([t])=>t==='highway-saved')",timeout=6000)
    finally:
        print(page.evaluate("historyDD.filter(([t])=>['highway-go','highway-reset','highway-finish','highway-saved'].includes(t))"),flush=True)
        assert not errors,errors
    assert page.evaluate("""['highway-go','highway-finish','highway-saved'].every(
        name=>historyDD.filter(([t])=>t===name).length===1) &&
        calls.filter(([t])=>t==='dd-highway-save').length===1"""),page.evaluate("calls")
    page.locator('#recordAnnouncement').wait_for(state="visible",timeout=6000)
    if not automatic:
        assert not worker.evaluate('sent')
        page.locator('#shareNow').click(timeout=10000)
    worker.wait_for_function("sent.length===1",timeout=5000)
    if "pairing.js" in fixture.WORKER.splitlines()[0]:
        worker.evaluate("production=>checkProtectedPair('H'.repeat(43), production?'bvrSeason1Board':'ddLocalBoardV1')", public or beta)
    payload,=worker.evaluate('sent')
    assert payload['measurement']=='auto' and payload['course']=='highway' and payload['captureVersion']==version
    assert abs(payload['timeMs']-target)<10 and round(payload['timeMs']/10)==target//10,payload['timeMs']
    if full_reference or version=='0.13.0.11':
        assert 'weekId' in payload and 'bop' in payload and payload.get('finishedAt')
        if len(sys.argv)>1:
            refs=worker.evaluate('refs')
            assert len(refs)==int(automatic and full_reference)
            req={'record':payload,'share':refs[0]} if refs else payload
            subprocess.run(['node',str(tests.parents[1]/'tools/check_weekly_upload.mjs')],input=json.dumps(req).encode(),check=True)
    points=payload['trace']['points']
    assert 'splits' not in payload['trace'] and points[-1][0]==payload['timeMs'] and all(len(p)==6 for p in points)
    if len(sys.argv)>1:
        splits=page.evaluate('points=>DDHighway.traceSectors(points)',points)
        assert len(splits)==3 and sum(splits)==payload['timeMs']
        live=page.evaluate("historyDD.filter(([t])=>t==='highway-sector')")
        assert len(live)==2,live
        assert [round(item[1]['elapsed']*1000) for item in live]==[splits[0],sum(splits[:2])]
        print('Highway splits',splits,live)
    assert not errors,errors
    print('PASS',version,'auto' if automatic else 'manual',payload['timeMs'],'ms',len(points),'trace points, NOS',set(p[5] for p in points),flush=True)
    page.close()


with sync_playwright() as pw:
    browser=launch_browser(pw)
    play(browser,True)
    play(browser,False)
    browser.close()
