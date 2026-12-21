"""Switch the live HUD and the open database in an isolated offline installation."""
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

src = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]
with TemporaryDirectory() as temp, sync_playwright() as pw:
    ctx=pw.chromium.launch_persistent_context(temp, channel='chromium', headless=True,
        args=[f'--disable-extensions-except={src}',f'--load-extension={src}'],
        viewport={'width':1600,'height':900})
    ctx.set_default_timeout(6000)
    ctx.route('https://**/*',lambda r:r.fulfill(content_type='text/html',body='<body></body>')
              if r.request.url=='https://nfsu2.xyz/' else r.abort())
    worker=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    root=worker.url.rsplit('/',1)[0]
    db=ctx.new_page()
    errors=[]
    db.on('pageerror',lambda e: errors.append(str(e)))
    db.goto(root+'/dashboard.html?tools=1')
    db.evaluate("""async()=>{
      const runs=await (await fetch('default-references.json')).json();
      const r=runs.find(x=>x.direction==='downhill');
      const old=DDDB.clean({...r,id:'switchback',carModel:'COROLLA',duration:r.duration*1.01,
        points:r.points.map(p=>[p[0]*1.01,...p.slice(1)]),
        telemetry:r.telemetry.map(p=>[p[0]*1.01,...p.slice(1)])},'own');
      await DDDB.addMany([old]);
      await chrome.storage.local.set({ddSetupGuideDone:false,ddDatabaseGuideDone:true,
        ddIncludeJump:false,ddRacingLine:{lineEnabled:true,lineBar:true,lineDrop:20,lineTolerance:5}});
    }""")
    db.goto(root+'/database.html?classic=1&run=switchback')
    db.locator('[data-quick="default-corolla-downhill-v1"]').click()
    choice=db.locator('.active[data-quick="default-corolla-downhill-v1"]')
    expect(choice).to_have_count(1)
    mini=db.locator('#minis [data-mini="S2.14"]')
    mini.click()
    db.evaluate('()=>{playing=false;playhead=1.25;paintGhost()}')
    def speeds(unit):
        expect(db.locator('#minis')).to_contain_text('Exit '+unit)
        expect(choice).to_have_count(1)
        for id in ('speedA','speedR','brakes','chart'):
            expect(db.locator('#'+id)).to_contain_text(unit)
        db.locator('#chart').hover()
        expect(db.locator('#charttip')).to_contain_text(unit)
        raw=db.evaluate("()=>{const q=pair.rows.find(r=>r.id==='S2.14');return [q.exit,q.delta,playhead,run.duration,ref.id]}")
        assert raw[2]==1.25,raw
        expected=round(raw[0]/(1.609344 if unit=='mph' else 1))
        assert mini.locator('span').last.inner_text()==str(expected)
        return raw
    initial=speeds('km/h')
    game=ctx.new_page()
    game.on('pageerror',lambda e:errors.append(str(e)))
    game.on('console', lambda m: errors.append(m.text)
            if m.type=='error' and '[Bayview Racers]' in m.text else None)
    game.goto('https://nfsu2.xyz/')
    game.wait_for_selector('#deadfall-delta-recorder',state='attached')
    game.evaluate("""()=>{
      window.car='COROLLA';let frame=0;
      setInterval(()=>window.postMessage({nfsu2:'car',track:7007,carModel:car,carKey:car==='COROLLA'?1:2,
        car:true,pos:[1214,1004,902],speed:window.moving?25:0,rpm:2800,gear:3,throttle:0,brake:0,events:{resets:0},
        state:{world:true,driving:true,roam:true},time:performance.now()/1000,frame:++frame},location.origin),80);
    }""")
    iframe='iframe[title="Bayview Racers HUD settings"]'
    editor=game.frame_locator(iframe)
    units=editor.locator('#field-units select')
    def open_editor():
        game.keyboard.press('k')
        expect(units).to_be_visible()
    def tab(page):
        editor.locator(f'[data-page="{page}"]').click()
    def done():
        editor.locator('#done').click()
        expect(game.locator(iframe)).to_have_count(0)
    # Poll the resolved profile ID. A pending storage Promise is already truthy.
    db.evaluate("""async()=>{
        chrome.storage.onChanged.addListener((changes,area)=>{
            if(area==='local'&&changes.ddHUDProfilesV1)window.activeHudCar=changes.ddHUDProfilesV1.newValue?.active;
        });
        window.activeHudCar=(await chrome.storage.local.get('ddHUDProfilesV1')).ddHUDProfilesV1?.active;
    }""")
    def car(model):
        game.evaluate('v=>window.car=v',model)
        db.wait_for_function("v=>window.activeHudCar===v",arg=model)
    def prefs():
        return db.evaluate("chrome.storage.local.get(['ddSpeedHudV2','ddRacingLine'])")
    wizard=editor.locator('#setupWizard')
    def pick(label):
        wizard.get_by_role('button',name=label,exact=True).click()
    hud=editor.locator('#liveHud')
    speed=hud.locator('[data-hud-digits=speed]')
    unit=hud.locator('.hud-unit')
    # Welcome must not change the stored layout or auto-apply a preset.
    def welcome():
        expect(wizard.get_by_role('heading',name='Welcome to Bayview Racers',exact=True)).to_be_visible()
        expect(wizard.locator('.setup-presets')).to_be_hidden()
    welcome()
    untouched=prefs()
    pick('Explore presets')
    expect(speed).to_have_css('font-size','136px')
    pick('Retro')
    expect(speed).to_have_css('font-size','82px')
    pick('MPH')
    assert prefs()==untouched
    pick('Skip guide')
    expect(game.locator(iframe)).to_have_count(0)
    assert prefs()==untouched and db.evaluate("chrome.storage.local.get('ddSetupGuideDone')")['ddSetupGuideDone']
    game.evaluate('window.moving=true')
    print('PASS First launch, initial preview and Skip without saving the preset')
    open_editor()
    expect(units).to_have_value('km/h')
    editor.locator('#field-profileMode select').select_option('Each car keeps its own HUD settings')
    done()
    car('COROLLA')
    car('RX7')
    car('COROLLA')
    open_editor()
    units.select_option('mph')
    tab('speed')
    expect(units).to_have_value('mph')
    editor.locator('#field-enabled input').uncheck()
    expect(units).to_be_visible()
    editor.locator('#field-enabled input').check()
    tab('racingLine')
    expect(editor.locator('#field-lineDrop output')).to_have_text('12.4 mph')
    expect(editor.locator('#field-lineTolerance output')).to_have_text('3.1 mph')
    expect(editor.locator('#road-sample-speed')).to_have_text('118 mph')
    editor.locator('#field-lineColorMode select').select_option('Predictive speed')
    expect(editor.locator('.line-info')).to_contain_text('1.9 mph')
    expect(editor.locator('.line-info')).to_contain_text('7.5 mph')
    done()
    assert initial==speeds('mph')
    assert prefs()['ddRacingLine']['lineDrop']==20
    assert prefs()['ddRacingLine']['lineTolerance']==5
    db.locator('[data-chartmode=throttle]').click()
    db.locator('#chart').hover()
    expect(db.locator('#charttip')).to_contain_text('%')
    expect(db.locator('#charttip')).not_to_contain_text('mph')
    db.locator('[data-chartmode=speed]').click()
    print('PASS Overview to Speed, Racing Line, brake settings, open Database, replay and chart')
    car('RX7')
    assert prefs()['ddSpeedHudV2']['units']=='mph'
    open_editor()
    expect(units).to_have_value('mph')
    # Preview on the real editor/recorder bridge. No save, including the car profile.
    names=['Linea','Halo','Duo','Orbit','Micro','Puls','Horizont','Zenit','Retro']
    def appearance():
        return db.evaluate("""chrome.storage.local.get(['ddSpeedHudV2','ddTimingHUDV1','ddVisualV1',
          'ddMasterOpacity','ddHUDScale','ddHudHidden','ddEditorPrefs','ddRacingLine','ddHUDProfilesV1'])""")
    def layout():
        return editor.locator('#liveHud').evaluate("""root=>({
          widgets:Array.from(root.querySelectorAll('[data-widget-id]'), w=>
            [w.dataset.widgetId,w.style.left,w.style.top,w.style.transform]),
          speed:root.querySelector('[data-hud-digits=speed]')?.style.fontSize,
          rev:values.revStyle,nit:values.nitStyle,font:values.font,units:values.units
        })""")
    saved=appearance()
    original=layout()
    editor.locator('#guideBtn').click()
    welcome()
    pick('Skip guide')
    expect(game.locator(iframe)).to_have_count(0)
    assert saved==appearance()
    open_editor()
    assert layout()==original
    editor.locator('#guideBtn').click()
    welcome()
    pick('Explore presets')
    pick('Retro')
    expect(speed).to_have_css('font-size','82px')
    pick('Back')
    welcome()
    assert saved==appearance()
    pick('Set up manually')
    expect(wizard.locator('h2')).to_have_text('Speed & gear')
    assert layout()==original
    pick('Back')
    welcome()
    pick('Explore presets')
    pick('Linea')
    previews={}
    for name,size in zip(names,[136,126,132,116,112,116,122,118,82]):
        if name!='Linea': pick(name)
        expect(speed).to_have_css('font-size',str(size)+'px')
        expect(hud.locator('[data-widget-id=rev]')).to_be_visible()
        expect(hud.locator('.widget.editing')).to_have_count(0)
        if name=='Retro':
            expect(unit).to_have_count(0)
        else:
            expect(unit).to_have_text('MPH')
        previews[name]=layout()
    wizard.locator('.setup-presets').evaluate("""grid=>{
        for(const i of [1,6,0,8,3])grid.children[i].click();
    }""")
    expect(speed).to_have_css('font-size','116px')
    assert layout()==previews['Orbit']
    pick('KM/H')
    expect(unit).to_have_text('KM/H')
    assert saved==appearance()
    pick('Set up manually')
    expect(wizard.locator('#setup-units select')).to_have_value('km/h')
    assert layout()=={**original,'units':'km/h'}
    pick('Back')
    pick('MPH')
    expect(unit).to_have_text('MPH')
    assert saved==appearance()
    pick('Apply preset →')
    expect(wizard.locator('h2')).to_have_text('Website connection')
    assert layout()==previews['Orbit']
    pick('Back')
    pick('Retro')
    expect(unit).to_have_count(0)
    pick('KM/H')
    pick('Skip guide')
    expect(game.locator(iframe)).to_have_count(0)
    open_editor()
    assert layout()==previews['Orbit']
    assert appearance()['ddHUDProfilesV1']['profiles']['RX7']['ddSpeedHudV2']['size']==116
    print('PASS Setup live previews, rapid switching, units, draft, Apply, Back and Skip')
    tab('presets')
    assert editor.locator('.preset-buttons').first.locator('button').all_text_contents()==names
    for name in names:
        editor.get_by_role('button',name=name,exact=True).click()
        expect(editor.locator('.preset-status')).to_contain_text('Applied '+name)
        assert layout()==previews[name],name
        actual=db.evaluate('()=>chrome.storage.local.get(null)')
        assert actual['ddSpeedHudV2']['units']=='mph'
        assert actual['ddVisualV1']['revEnabled'] and not actual['ddVisualV1']['slipEnabled']
        assert not actual['ddRacingLine']['lineEnabled'] and not actual['ddRacingLine']['lineBar']
        assert not actual['ddTimingHUDV1']['design']['dHideBar'] and not actual['ddHudHidden']
        if name!='Retro':
            assert actual['ddVisualV1']['nitEnabled'] and actual['ddSpeedHudV2']['showUnit']
    expect(editor.locator('.preset-status')).to_contain_text('Applied Retro')
    tab('general')
    expect(units).to_have_value('mph')
    editor.locator('body').evaluate('()=>openDemoAnalysis()')
    preview=editor.frame_locator('#analysisFrame')
    expect(preview.locator('#launchSummary')).to_contain_text('0–124.3 mph')
    expect(preview.locator('#caveat')).to_contain_text('6.2 mph')
    expect(preview.locator('#panel')).not_to_contain_text('km/h')
    editor.locator('body').evaluate('()=>closeDemoAnalysis()')
    tab('racingLine')
    editor.locator('#field-lineEnabled input').check()
    editor.locator('#field-lineBar input').check()
    editor.locator('#field-lineDrop input').evaluate("e=>{e.value=20;e.dispatchEvent(new Event('input'))}")
    tab('speed')
    units.select_option('km/h')
    tab('general')
    expect(units).to_have_value('km/h')
    tab('racingLine')
    expect(editor.locator('#field-lineDrop output')).to_have_text('32.2 km/h')
    done()
    assert initial==speeds('km/h')
    assert abs(prefs()['ddRacingLine']['lineDrop']-32.18688)<1e-8
    # A second tab can update the global speed unit with Settings closed or open.
    def from_other_tab(value):
        db.evaluate("""async units=>{
            const {ddSpeedHudV2}=await chrome.storage.local.get('ddSpeedHudV2');
            await chrome.storage.local.set({ddSpeedHudV2:{...ddSpeedHudV2,units}});
        }""",value)
    from_other_tab('mph')
    assert initial==speeds('mph')
    open_editor()
    expect(units).to_have_value('mph')
    from_other_tab('kmh')
    expect(units).to_have_value('km/h')
    done()
    assert prefs()['ddSpeedHudV2']['units']=='kmh'
    assert initial==speeds('km/h')
    assert not errors,errors
    print('PASS speed units from another tab, closed and open editor, saved value, no extension errors')
    game.close()
    tools=ctx.new_page()
    tools.goto(root+'/dashboard.html?tools=1')
    def restore(mode,key,unit):
        tools.evaluate("([mode,key,units])=>DDBackup.applySettings({[key]:{units}},mode,1)",[mode,key,unit])
    restore('restore','ddSpeedHudV2','mph')
    assert initial==speeds('mph')
    restore('preset','ddSpeedHudV2','kmh')
    assert prefs()['ddSpeedHudV2']['units']=='mph'
    restore('hud','ddSpeedHudV1','kmh')
    assert initial==speeds('mph')
    restore('restore','ddSpeedHudV1','kmh')
    assert initial==speeds('km/h')
    print('PASS restore, appearance-only imports and older speed settings')
    assert not errors,errors
    print('PASS existing car profiles, Retro, Run Analysis, Speed to Overview, precise round trip')
    ctx.close()
