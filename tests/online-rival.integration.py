"""One click uses one online reference and never writes it to a local run."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_setup import launch_browser
import canyon_fixture
from canyon_fixture import setup_canyon,read

if len(sys.argv)>2:
    canyon_fixture.BASE=Path(sys.argv[2]).resolve()
BOARD='bvrSeason1Board' if read('manifest.json')['version'].startswith(('1.','0.13.')) else 'ddLocalBoardV1'

def setup_rival(browser,ref):
    opts={BOARD:{'enabled':True,'profile':{'dev':True,'link':'qa','readRecords':True}},
          'ddRacingLine':{'lineEnabled':True,'lineBar':True},'ddIncludeJump':False}
    p,errors=setup_canyon(browser,ref,opts)
    p.evaluate("""ref=>{
      window.sent=[];const raw=chrome.runtime.sendMessage;
      const fields='receivedMs x y z speed throttle brake resets impacts impactDv impactSpeed impactWith nitrousOn'.split(' ');
      const telemetry=ref.telemetry.map(row=>fields.map(k=>row[ref.telemetryColumns.indexOf(k)]??null));
      const points=ref.points.map(([t,...rest])=>[t*1000,...rest]);
      const row={id:345,driver:'Pilot',timeMs:Math.round(points.at(-1)[0]),hasReference:true};
      chrome.runtime.sendMessage=async m=>{
       if(m.type==='dd-record-list'){sent.push(m);return {...m,weekId:2,weekly:[row],allTime:[{...row,id:346,driver:'Champion'}]}}
       if(m.type==='dd-record-read'){sent.push(m);return {...row,...m,driver:m.scope==='weekly'?'Pilot':'Champion',reference:{version:1,points,telemetry}}}
       if(m.type==='dd-post-analysis'||m.type==='dd-save')sent.push(m);
       return raw(m);
      };
    }""",ref)
    return p,errors

def replay(browser,ref):
    p,errors=setup_rival(browser,ref)
    for key,hint in [('toggle','BVR Settings'),('dbShortcut','BVR Database (opens in new tab)')]:
        button=p.locator('#bvr-delta-recorder #'+key)
        button.hover()
        expect(p.locator('#bvr-delta-recorder [role=tooltip]')).to_have_text(hint)
    p.mouse.move(1,1)
    p.keyboard.press('Enter')
    p.evaluate('clock(1100);feed(pts[0]);clock(1350);feed(pts[0])')
    expect(p.locator('#bvr-ready-status #heading')).to_contain_text('JOINING')
    assert not p.evaluate('sent.length')
    p.evaluate("""()=>{
     document.querySelector('#gamepanel').innerHTML='<div>Canyon race 20 players</div><div id="statusLine">Starts in 11 s</div>';
     clock(1500);feed(pts[0])
    }""")
    box=p.locator('#bvr-records')
    expect(box.locator('section')).to_contain_text('Weekly Best (Week 2)')
    expect(box.locator('section')).to_contain_text('World Record')
    course='uphill' if ref['direction']=='uphill' else 'downhill-no-jump'
    assert p.evaluate("sent.map(m=>m.course)")==[course]
    assert p.evaluate("sent[0].carKey")=='corolla'
    ready=p.locator('#bvr-ready-status')
    expect(ready.locator('#bvr-records')).to_have_count(1)
    toggle=box.locator('button.toggle')
    expect(toggle).to_have_attribute('aria-expanded','true')
    toggle.click()
    expect(box.locator('section')).to_be_hidden()
    toggle.click()
    expect(box.locator('section')).to_be_visible()
    for width,height,anchor in [(1366,768,0),(900,580,1),(640,480,0.5),(1280,720,1)]:
        p.set_viewport_size({'width':width,'height':height})
        p.evaluate('y=>DDPopup.update({readyPos:[.5,y]})',anchor)
        rect=box.bounding_box()
        frame=ready.bounding_box()
        assert 0<=rect['x'] and rect['x']+rect['width']<=width+1,rect
        assert 0<=rect['y'] and rect['y']+rect['height']<=height+1,rect
        if anchor==1:
            assert rect['y']+rect['height']<=frame['y'],(frame,rect)
        elif anchor==0:
            assert rect['y']>=frame['y']+frame['height'],(frame,rect)
        assert abs(frame['width']-rect['width'])<1
    assert p.evaluate("sent.map(m=>m.course)")==[course]
    if ref['direction']=='downhill':
        p.keyboard.press('f')
        expect(toggle).to_contain_text("With jump")
        p.keyboard.press('f')
        expect(toggle).to_contain_text("No jump")
        assert p.evaluate("sent.map(m=>m.course)")==[course,'downhill-with-jump',course]
    box.get_by_role('button',name='Pilot',exact=False).click()
    label=p.locator('#bvr-ready-status #label')
    expect(label).to_contain_text('Weekly Best · Pilot')
    expect(box.get_by_role('status')).to_contain_text('WB reference selected')
    expect(box.get_by_role('button',name='Use local reference')).to_have_count(0)
    box.get_by_role('button',name='Champion',exact=False).click()
    expect(label).to_contain_text('World Record · Champion')
    expect(box.get_by_role('status')).to_contain_text('WR reference selected')
    # A trip to the map must not drop or fetch the selected WR a second time.
    requests=p.evaluate('sent.length')
    p.evaluate("""async()=>{
        clock(2500);feed(pts[0],1,{state:{world:true,menu:true,paused:false,driving:false}});
        const panel=document.querySelector('#gamepanel');
        panel.hidden=true;await Promise.resolve();
        clock(5200);panel.hidden=false;await Promise.resolve();
        feed(pts[0]);
    }""")
    expect(label).to_be_visible()
    expect(label).to_contain_text('World Record · Champion')
    assert p.evaluate('sent.length')==requests
    for t,text in [(12500,'Get ready'),(17500,'0:00.0')]:
        p.evaluate("([t,s])=>{clock(t);document.querySelector('#statusLine').firstChild.data=s}",[t,text])
        p.evaluate("feed(pts[0])")
    expect(box).to_have_count(0)
    p.evaluate("""()=>{
        for(const pt of pts.slice(1)){clock(17500+pt[0]*1000);feed(pt)}
        clock(17550+pts.at(-1)[0]*1000);feed(pts.at(-1));
        clock(18500+pts.at(-1)[0]*1000)
    }""")
    p.wait_for_function('saved.length===1')
    assert p.evaluate("""()=>{
      const save=sent.find(x=>x.type==='dd-save');
      return save&&!save.run.analysisComparison&&!JSON.stringify(save).includes('Champion')&&
        sent.find(x=>x.type==='dd-post-analysis').ids.length===0&&
        !calls.includes('dd-racing-line')&&!calls.includes('dd-session-ref')
    }""")
    p.keyboard.press('f')
    panel=p.locator('#bvr-run-analysis #panel')
    expect(panel).to_be_visible()
    expect(panel).to_contain_text('World Record · Champion')
    expect(panel.locator('#map svg').first).to_be_visible()
    expect(panel.locator('#sectors button')).to_have_count(5)
    panel.locator('#sectors button').first.click()
    expect(panel.locator('#sectors button').first).to_have_attribute('aria-pressed','true')
    panel.locator('#filters').get_by_role('button',name='Brake Comparison').click()
    expect(panel.locator('#map svg').first).to_be_visible()
    for width,height in [(1080,655),(720,540),(390,844)]:
        p.set_viewport_size({'width':width,'height':height})
        assert panel.locator('#content').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),width
        assert panel.locator('#map').bounding_box()['height']>=140
    panel.locator('#close').click()
    expect(panel.locator('#map svg')).to_have_count(0)
    assert not errors,errors
    p.close()


def highway(browser,ref):
    opts={BOARD:{'enabled':True,'profile':{'dev':True,'link':'qa','readRecords':True}}}
    page,errors=setup_canyon(browser,ref,opts)
    page.evaluate(r"""async()=>{
        const raw=feed;
        window.feed=(p,b=1,x={})=>raw(p,b,{...x,track:4000});
        const orig=chrome.runtime.sendMessage;
        window.sent=[];window.localReads=0;
        chrome.runtime.sendMessage=async m=>{
            if(m.type==='dd-highway-reference'){
                localReads++;return {reference:{carModel:m.car,duration:75.56}};
            }
            if(m.type==='dd-record-list'||m.type==='dd-record-read'){
                sent.push(m);
                const wb={id:37,driver:'Beacon',timeMs:60000,hasReference:true};
                const wr={...wb,id:38,driver:'Nova'};
                if(m.type==='dd-record-list')return {...m,weekId:1,weekly:[wb],allTime:[wr]};
                const row=m.scope==='weekly'?wb:wr;
                const points=[[-1191,-309],[-950,-800],[0,-900],[950,-600],[700,100],[-700,150],[-1191,-316]]
                    .map(([x,y],i)=>[i*10000,x,y,25,30,0,0]);
                const telemetry=points.map(p=>[...p.slice(0,5),1,0,0,0,null,null,null,1]);
                return {...m,...row,reference:{version:1,points,telemetry}};
            }
            if(m.type==='dd-highway-save'||m.type==='dd-open-analysis'){
                sent.push(m);return {saved:true};
            }
            return orig(m);
        };
        window.panel=async text=>{document.querySelector('#gamepanel').innerText=text;await Promise.resolve()};
        window.grid=(ms)=>{clock(ms);feed([0,-1191,-309,25,0])};
        grid(1020);
        window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
        grid(1040);
        if(localReads||sent.length||document.querySelector('#bvr-highway-status').getClientRects().length)
            throw Error('Join input alone exposed a reference');
        await panel('Highway race\n17 players\nStarts in 17 s\nGhost cars: Always\n9');
        grid(1050);
    }""")
    page.evaluate('grid(1100)')
    expect(page.locator('#bvr-highway-status #tag')).to_have_text('READY FOR HIGHWAY')
    expect(page.locator('#bvr-highway-status #time')).to_have_text('01:15.56')
    box=page.locator('#bvr-highway-status #bvr-records')
    expect(box.get_by_role('button',name='Nova',exact=False)).to_be_enabled()
    box.get_by_role('button',name='Beacon',exact=False).click()
    page.evaluate('grid(1400)')
    expect(page.locator('#bvr-highway-status #label')).to_contain_text('Weekly Best · Beacon')
    page.evaluate("""async()=>{
        clock(3000);feed([0,-1191,-309,25,0],1,{state:{world:true,menu:true,driving:false}});
        await panel('');
        clock(9000);await panel('Highway race 20 players Starts in 9 s');grid(9040);
    }""")
    expect(page.locator('#bvr-highway-status #label')).to_contain_text('Weekly Best · Beacon')
    box.get_by_role('button',name='Nova',exact=False).click()
    page.evaluate('grid(9500)')
    expect(page.locator('#bvr-highway-status #label')).to_contain_text('World Record · Nova')
    page.evaluate("""async()=>{
        clock(17000);await panel('Highway race 21 players Starts in 1 s');grid(17040);
        clock(18000);await panel('Highway race 23 players Get ready Ghost cars: Always 9');grid(18100);
    }""")
    expect(page.locator('#bvr-highway-status #label')).to_contain_text('World Record · Nova')
    page.evaluate("""async()=>{
        clock(18800);feed([0,-1191,-309,25,0],1,{state:{world:true,menu:true,paused:true}});
        const panel=document.querySelector('#gamepanel');
        panel.hidden=true;await Promise.resolve();
        clock(20700);panel.hidden=false;await Promise.resolve();
        grid(20720);
    }""")
    expect(page.locator('#bvr-highway-status #label')).to_be_visible()
    expect(page.locator('#bvr-highway-status #label')).to_contain_text('World Record · Nova')
    assert page.evaluate('localReads===1 && !historyDD.some(([k])=>k==="highway-go")')
    assert page.evaluate("sent.map(m=>m.scope||m.type)")==['dd-record-list','weekly','allTime']
    page.evaluate("""async()=>{
        const panel=async text=>{document.querySelector('#gamepanel').innerText=text;await Promise.resolve()};
        clock(23000);
        await panel('Highway race 0:00.0');
        // Same ordered route and measured finish as highway-finish.integration.py.
        const path=[[0,-1191,-309],[10000,-900,-825],[20000,0,-920],[30000,1110,-650],
                    [40000,850,40],[50000,-800,350],[59970,-1191,-314],[60010,-1191,-316]];
        for (let i=1;i<path.length;i++){
            const [t,x,y]=path[i-1],[end,xx,yy]=path[i];
            for (let ms=t;ms<end;ms+=100){
                clock(23000+ms);
                if (ms && ms%1000===0) await panel('Highway race 0:'+String(ms/1000).padStart(2,'0')+'.0');
                const f=(ms-t)/(end-t);
                feed([0,x+(xx-x)*f,y+(yy-y)*f,25,ms ? 50 : 0],0,{gear:1,throttle:1});
            }
        }
        clock(83010);await panel('');feed([0,-1191,-316,25,50],0);
        clock(83850);feed([0,-1191,-380,25,90],0);
    }""")
    page.wait_for_function("sent.some(m=>m.type==='dd-highway-save')")
    page.keyboard.press('f')
    page.wait_for_function("sent.some(m=>m.type==='dd-open-analysis'&&m.remote)")
    assert page.evaluate("historyDD.filter(([k])=>k==='highway-go').length===1")
    assert page.evaluate("""sent[0].course==='highway'&&sent.length===5&&sent[3].type==='dd-highway-save'&&
        !/Beacon|Nova/.test(JSON.stringify(sent[3]))&&sent[4].type==='dd-open-analysis'&&!!sent[4].remote""")
    assert not errors,errors
    page.close()
    print('PASS Highway local, WB and WR during wait, map and menu, one GO, temporary handoff')

def highway_cancel(browser,ref):
    """A record list is never start evidence, even when it arrives after leaving."""
    opts={BOARD:{'enabled':True,'profile':{'dev':True,'link':'qa','readRecords':True}}}
    page,errors=setup_canyon(browser,ref,opts)
    state=page.evaluate("""async board=>{
        const hud=document.querySelector('#bvr-highway-status'),ui=hud.shadowRoot;
        const visible=()=>hud.getClientRects().length>0;
        const send=chrome.runtime.sendMessage;
        let lists=0,resolveList;
        chrome.runtime.sendMessage=async m=>{
            if(m.type==='dd-record-list'){
                lists++;
                return new Promise(resolve=>{resolveList=()=>resolve({...m,weekId:1,weekly:[],allTime:[]})});
            }
            if(m.type==='dd-highway-reference')return {reference:{carModel:m.car,duration:75.56}};
            return send(m);
        };
        const step=async(t,text)=>{
            clock(t);
            document.querySelector('#gamepanel').innerText=text;
            await Promise.resolve();
            for(let i=1;i<=3;i++){
                clock(t+i*20);feed([0,-1191,-309,25,0],1,{track:4000,gear:1});
                await Promise.resolve();
            }
        };
        await step(1200,'');
        await step(1400,'Highway race 17 players Get ready');
        await step(5200,'Highway race 0:00.0');
        await step(5550,'');
        if(visible()||lists)throw Error('Missing join');
        await step(6000,'Highway race 17 players Starts in 17 s');
        if(!visible()||lists!==1)throw Error('Missing confirmed lobby');
        await step(6600,'Highway race 0:00.0');
        resolveList();
        await step(7200,'');
        if(visible()||ui.querySelector('#bvr-records'))throw Error('Rejected clock kept the ladder');
        storageChange({[board]:{oldValue:{enabled:true},newValue:{enabled:false}}});
        await step(8000,'Highway race 18 players Starts in 11 s');
        if(!visible()||ui.getElementById('time').textContent!=='01:15.56'||ui.querySelector('#bvr-records'))
            throw Error('Unpaired local reference unavailable');
        await step(8500,'');
        await step(9600,'');
        await step(10500,'Highway race 0:00.0');
        return [lists,visible(),historyDD.filter(([k])=>k==='highway-go').length,
            calls.filter(k=>k==='dd-highway-save').length];
    }""",BOARD)
    assert state==[1,False,0,0] and not errors,(state,errors)
    page.close()
    print('PASS Highway missing join, premature clock, stale response, unpaired local reference and leave')


def ladder(browser,ref):
    p,errors=setup_canyon(browser,ref,{'ddPopupPrefs':{'announcementSeconds':10}})
    p.evaluate("""()=>{
      const raw=chrome.runtime.sendMessage;
      const pb={weekId:2,weekly:{rank:4,total:25,record:false},allTime:{rank:10,total:200,record:false}};
      const wb={...pb,weekly:{rank:1,total:25,record:true}};
      window.boards={pb,wb,weeklyPB:{...pb,allTime:null},wr:{...wb,allTime:{rank:1,total:200,record:true}},
        beta:{...wb,weekId:0,allTime:null},none:null,bad:{weekId:2,weekly:{rank:3,total:1,record:false}}};
      chrome.runtime.sendMessage=m=>m.type==='dd-share-best'?{shared:true,ladder:boards.wr}:raw(m);
      window.result=async (id,manual=false)=>{
       const bop={active:true,mode:'full',source:'canyon',engine:.9,mass:1.1,nos:1.2,yaw:1,governorOff:false};
       const run={id,duration:72.15,carModel:'COROLLA',direction:'uphill',points:[],resetCount:0,bop};
       await DDPostRun.present({key:id,run,comparison:{label:'Best Lap',sources:[],splits:[]},gates:[],refs:[]});
       const share=manual?{runId:id,course:'uphill',dev:true,board:true,timeMs:72150}:null;
       DDPostRun.saved(id,share,{timeMs:72150,weekly:true,allTime:false,gainMs:236,ladder:boards[id]});
      };
    }""")
    toast=p.locator('#recordAnnouncement')
    for board,kind,label,rank in [
        ('pb','personal','PERSONAL BEST',('4 / 25','WEEKLY POSITION')),
        ('weeklyPB','personal','WEEKLY PB',('4 / 25','WEEKLY POSITION')),
        ('wb','weekly','WEEKLY BEST',('10 / 200','ALL-TIME POSITION')),
        ('wr','world','WORLD RECORD',None),
        ('beta','weekly','WEEKLY BEST',None),
        ('bad','personal','PERSONAL BEST',None),
        ('none','weekly','WEEKLY BEST',None),
    ]:
        p.evaluate('key=>result(key)',board)
        expect(toast).to_be_visible()
        expect(toast).to_have_attribute('data-kind',kind)
        expect(toast.locator('strong')).to_have_text('NEW '+label)
        expect(toast.locator('#recordTime')).to_have_text('01:12.150')
        position=toast.locator('#recordRank')
        if rank:
            expect(position).to_be_visible()
            expect(position.locator('b')).to_have_text(rank[0])
            expect(position.locator('small')).to_have_text(rank[1])
            assert position.evaluate("""el=>{
              const [number,caption]=el.children;
              const above=number.getBoundingClientRect(),below=caption.getBoundingClientRect();
              const a=getComputedStyle(number),b=getComputedStyle(caption);
              return above.bottom<=below.top && a.textAlign==='center' && b.textAlign==='center' &&
                parseFloat(a.fontSize)>parseFloat(b.fontSize) && a.color!==b.color;
            }"""),rank
        else:
            expect(position).to_be_hidden()
            expect(position).to_be_empty()
    p.keyboard.press('f')
    p.locator('#bopBadge').hover()
    expect(p.locator('#bopHint')).to_have_text('Your run · Engine −10% · Weight +10%')
    p.evaluate("DDPopup.update({announcementSeconds:2})")
    p.evaluate("result('manual',true)")
    p.locator('#shareNow').click()
    expect(toast.locator('strong')).to_have_text('NEW WORLD RECORD')
    expect(toast.locator('#recordRank')).to_be_hidden()
    p.evaluate("""()=>{
      chrome.runtime.sendMessage=()=>({notFaster:true});
      return result('stale',true);
    }""")
    p.locator('#shareNow').click()
    expect(toast).to_be_hidden()
    expect(p.locator('#shareMessage')).to_contain_text('already as fast or faster')
    expect(p.locator('#shareNow')).to_be_hidden()
    assert not errors,errors
    p.close()
    print('PASS ladder PB, WB, WR, Week 0, missing/invalid ranks, local WB, manual share and Canyon BoP')

def redraw(browser,ref,collapsed,doc=None):
    # DD-247. Only the diagnostic's panel transitions and launch telemetry are
    # recorded. The Weekly Best trajectory is a local substitute for the rival.
    p,errors=setup_rival(browser,ref)
    ready,missing,live,seconds=34366.68,37816.32,37916.245,0.1
    rows=[]
    if doc:
        events=doc['events']
        ready=next(x['receivedMs'] for x in events if x['type']=='dom-panel-state' and x['value']['change']=='ready')
        missing=next(x['receivedMs'] for x in events if x['type']=='dom-panel-state' and x['value']['change']=='panel-missing')
        live=next(x['receivedMs'] for x in events if x['type']=='dom-panel-health' and x['value']['phase']=='live')
        seconds=next(x['value']['seconds'] for x in events if x['type']=='dom-panel-state' and x['value']['change']=='cancelled')
        assert any(x['type']=='race-context' and x['receivedMs']<ready and x['value']['hud']['raceHidden'] for x in events)
        rows=[dict(zip(doc['columns'],r)) for r in doc['samples'] if ready<=r[0]<live+600]
        assert any(missing<r['receivedMs']<live for r in rows)
    p.evaluate("""()=>{
        window.launch=(row={})=>{
          const {x,y,z,speed,brake=1,gear=0,throttle=0,rpm=800,resets=2,airborne=0}=row;
          feed(x==null?pts[0]:[0,x,y,z,speed],brake,{rpm,gear,throttle,airborne:!!airborne,
            events:{resets},hud:{raceHidden:true},mode:{canyon:{on:true}}});
        };
        clock(13000);launch();clock(13300);
        document.querySelector('#gamepanel').innerText='Canyon race 20 players Starts in 22 s';
    }""")
    p.evaluate('clock(13340);launch()')
    box=p.locator('#bvr-records')
    box.get_by_role('button',name='Pilot',exact=False).click()
    expect(box.get_by_role('status')).to_contain_text('WB reference selected')
    if collapsed:
        box.locator('button.toggle').click()
        expect(box.locator('section')).to_be_hidden()
    expect(p.locator('#bvr-ready-status #label')).to_contain_text('Weekly Best')
    result=p.evaluate("""async ([ready,missing,live,seconds,rows])=>{
        const panel=document.querySelector('#gamepanel');
        const changes=[[ready,'Get ready'],[missing,''],[live,'0:00.'+Math.round(seconds*10)]];
        const samples=rows.length?rows:[ready+5,missing+2,live+2,live+50].map(receivedMs=>({receivedMs}));
        for(const row of samples){
          while(changes.length&&changes[0][0]<=row.receivedMs){
            const [at,label]=changes.shift();clock(at);
            panel.innerText=label?'Canyon race 20 players '+label:'';
            await Promise.resolve();
          }
          clock(row.receivedMs);launch(row);
        }
        const values=k=>historyDD.filter(([type])=>type===k).map(([,v])=>v);
        return {starts,go:values('dom-race-go-confirmed').map(v=>v.goAt),
          phases:values('dom-panel-state').map(v=>v.change),saved,
          visible:values('delta-render-state').some(v=>v.state==='valid'&&!v.barHidden&&!v.muted),
          reads:sent.filter(m=>m.type==='dd-record-read').map(m=>m.scope)};
    }""",[ready,missing,live,seconds,rows])
    assert not errors,errors
    assert result['phases']==['joined','ready','panel-missing','live'],result
    assert len(result['starts'])==1 and result['go']==[live-seconds*1000],result
    assert result['visible'] and result['reads']==['weekly'] and not result['saved'],result
    print('PASS DD-247',len(rows),'recorded samples, collapsed',collapsed,result,flush=True)
    p.close()

with sync_playwright() as pw:
    browser=launch_browser(pw)
    for r in read('default-references.json'):
        if r['direction']=='downhill':
            doc=json.loads(Path(sys.argv[1]).read_bytes()) if len(sys.argv)>1 else None
            for collapsed in (True,False):
                redraw(browser,r,collapsed,doc)
        replay(browser,r)
        print('PASS',r['direction'],'one-race selection, no import, transient analysis')
    highway(browser,r)
    highway_cancel(browser,r)
    ladder(browser,r)
    browser.close()
