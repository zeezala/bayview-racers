# Isolated Chromium editor test; mocks parent IPC (does not navigate to the game).
from pathlib import Path
from browser_setup import launch_browser
from playwright.sync_api import sync_playwright
import json
base=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=launch_browser(pw); p=b.new_page(viewport={'width':1600,'height':900});errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 import re
 p.set_content(re.sub(r'<script[^>]*>.*?</script>|<link[^>]*rel="stylesheet"[^>]*>', '', (base/'hud-editor.html').read_text(encoding='utf-8'),flags=re.S));p.add_style_tag(content=(base/'hud-editor.css').read_text(encoding='utf-8'));p.evaluate("window.messages=[];window.postMessage=(m)=>messages.push(JSON.parse(JSON.stringify(m)))")
 # Only the current pairing state is requested by the last setup step.
 p.evaluate("""()=>{
  window.profile={board:false,automatic:false};
  window.shareChecks=[];
  window.chrome??={};
  window.chrome.runtime={getManifest:()=>({version:'1.2.3.4'}),sendMessage:async m=>{
    shareChecks.push(m);
    if(m.type!=='dd-share-settings')throw Error('Unexpected online request');
    if(m.extendReferences){
      if(window.failGrant)return {error:'Connection unavailable'};
      profile.referenceScope=m.consentScope;
    }
    if(m.allOnline&&m.confirmed)Object.assign(profile,{automatic:m.automatic,readRecords:m.automatic,shareRecords:m.automatic,highwayConsent:m.automatic,referenceScope:m.automatic?m.consentScope:null});
    return {...profile};
  }};
 }""")
 # This test repeatedly reads back the same canvas. Keep Chromium from
 # switching renderers mid-comparison so the antialiasing stays consistent.
 p.evaluate("""()=>{
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,opts){
   if(type==='2d'&&this.id==='racing-line-preview')opts={...opts,willReadFrequently:true};
   return get.call(this,type,opts);
  };
 }""")
 for name in ['speed-units.js','car-telemetry.js','hud-extra.js','visual-hud.js','hud-options.js','hud-performance.js','racing-line.js','racing-line-paint.js','brake-bar.js','hud-line-preview.js','hud-grid.js','hud-editor.js']:p.add_script_tag(content=(base/name).read_text(encoding='utf-8'))
 p.evaluate("window.dispatchEvent(new MessageEvent('message',{source:window,origin:'https://nfsu2.xyz',data:{ddEditor:'init',first:false,systems:['Linea','Halo','Duo','Orbit','Micro','Puls','Horizont','Zenit','Retro'],values:{key:'F',referenceKey:'F8',settingsKey:'F9',readyPos:null,analysisPos:null},positions:{},offsets:{unit:[0,0],gear:[0,0],deltaText:[0,0]},referenceModes:{Downhill:'Best Lap',Uphill:'Best Lap'}}}))");p.wait_for_timeout(300);f=p;print('errors initial',errors);f.get_by_role('button',name='Pop-up Windows',exact=True).click();a=f.locator('#popup-settings-preview');assert a.is_visible();assert a.locator('.preview-key-hint').inner_text().startswith('B'); print('race preview',a.bounding_box());
 assert f.locator('#settingsVersion').inner_text()=='1.2.3.4'
 assert a.locator('.preview-ladder').is_visible()
 # DD-136/137/138. Global budgets, per-widget overrides and hidden controls.
 assert f.locator('#nav button').all_text_contents()[:2]==['Overview','Performance']
 f.locator('[data-page=general]').click()
 assert f.locator('#field-ecoDelta').count()==0
 f.locator('[data-page=performance]').click()
 def pick(key,mode):
  f.locator(f'#performance-{key} [data-mode="{mode}"]').click()
 def selected(key):
  return f.locator(f'#performance-{key} [aria-pressed=true]').all_text_contents()
 def status(key):
  return f.locator(f'#performance-{key} .performance-detail').inner_text()
 for key in ('preset','driving','delta','line'):
  assert selected(key)==['Eco']
 assert status('line').startswith('Off')
 pick('line','High')
 assert status('line').startswith('Off') and '60 Hz' in status('line') and selected('delta')==['Eco']
 pick('preset','Medium')
 assert selected('driving')==['Normal'] and selected('delta')==['Medium'] and selected('line')==['Medium']
 pick('driving','Eco')
 assert selected('preset')==[] and selected('line')==['Medium']
 f.locator('.performance-tune summary').click()
 f.locator('#field-lineRate input').evaluate("e=>{e.value=35;e.dispatchEvent(new Event('input'))}")
 assert selected('line')==[] and '35 Hz' in status('line')
 pick('preset','Eco')
 assert selected('line')==['Eco'] and f.locator('#field-lineAhead input').input_value()=='80'
 f.locator('[data-page=general]').click()
 f.locator('#field-hide input').check()
 f.locator('[data-page=performance]').click()
 for key in ('driving','delta','line'): assert status(key).startswith('Off')
 f.locator('[data-page=general]').click()
 f.locator('#field-hide input').uncheck()
 f.locator('[data-page=racingLine]').click()
 assert f.locator('#brake-widget,#racing-line-preview').count()==0
 print('PASS performance tab, individual choices, disabled states, custom line overrides')
 # Race HUD now has three widgets. Pop-up Windows remains a separate utility.
 assert f.locator('#nav [data-page=race]').count()==0
 assert f.locator('#nav .nav-section').filter(has_text='RACE HUD').locator('button').all_text_contents()==['Delta bar','Sector box','Racing Line']
 f.locator('[data-page=racingLine]').click()
 assert f.locator('#field-lineGas').count()==0
 f.locator('#field-lineEnabled input').check()
 assert f.locator('#field-lineGas input').input_value()=='#36ed8c'
 assert f.locator('#field-lineCoast input').input_value()=='#b0b0b0'
 assert f.locator('#line-key span').nth(1).evaluate('e=>getComputedStyle(e).borderTopColor')=='rgb(176, 176, 176)'
 assert f.locator('#line-key span').all_text_contents()==['Throttle','Coast','Brake']
 assert f.locator('#line-key span').first.evaluate('e=>getComputedStyle(e).borderTopColor')=='rgb(54, 237, 140)'
 assert f.locator('#field-lineWarning input').input_value()=='2.5'
 assert f.locator('#field-lineAdaptive input').is_checked()
 assert f.locator('#field-lineLead input').input_value()=='2'
 assert f.locator('#field-lineDrop input').input_value()=='20'
 assert f.locator('#field-lineTolerance input').input_value()=='5'
 assert f.locator('#braking-preview').evaluate("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x)")
 assert f.locator('#field-lineBarY').count()==0
 assert f.locator('#field-lineStyle select').input_value()=='Solid'
 def preview():
  return f.locator('#racing-line-preview').evaluate("c=>c.toDataURL()")
 fingerprints=set()
 styles=['Solid','Dynamic dashes','Arrows']
 assert f.locator('#field-lineStyle select option').all_text_contents()==styles
 for style in styles:
  f.locator('#field-lineStyle select').select_option(style)
  default_image=preview()
  fingerprints.add(default_image)
  coast=f.locator('#field-lineCoast input')
  change="(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))}"
  coast.evaluate(change,'#9933bb')
  assert preview()!=default_image,style
  coast.evaluate(change,'#b0b0b0')
  assert preview()==default_image,style
 assert len(fingerprints)==len(styles)
 f.locator('#field-lineColorMode select').select_option('Predictive speed')
 assert f.locator('#field-lineAnticipation').is_visible()
 assert f.locator('#field-lineCaution input').input_value()=='#ffd451'
 assert f.locator('#line-key span').nth(1).evaluate('e=>getComputedStyle(e).borderTopColor')=='rgb(255, 212, 81)'
 assert not f.locator('#field-lineGas').count()
 assert f.locator('#line-key span').all_text_contents()==['On pace','Ease off','Slow down']
 original=preview()
 f.locator('.road-sample-speed input').evaluate("e=>{e.value=90;e.dispatchEvent(new Event('input'))}")
 assert preview()!=original
 f.locator('#field-lineBarMode select').select_option('Countdown only')
 assert not f.locator('#field-lineNumber,#field-lineTolerance,#field-lineGreen').count()
 assert f.locator('#braking-preview').is_visible()
 assert f.locator('#braking-preview').evaluate('c=>c.height')==60
 f.locator('#field-lineCountdownText input').check()
 f.locator('#field-lineTextFont select').select_option('Impact')
 f.locator('#field-lineTextOpacity input').evaluate("e=>{e.value=65;e.dispatchEvent(new Event('input'))}")
 f.locator('#field-lineBarOpacity input').evaluate("e=>{e.value=32;e.dispatchEvent(new Event('input'))}")
 assert f.evaluate('values.lineBarOpacity===32&&values.lineTextOpacity===65&&values.lineTextFont==="Impact"')
 assert f.locator('#braking-preview').evaluate('c=>c.height')>60
 f.locator('#field-lineCountdownText input').uncheck()
 assert not f.locator('#field-lineTextFont').count()
 f.locator('[data-page=general]').click()
 w=f.locator('#brake-widget')
 assert w.is_visible()
 r=w.bounding_box()
 p.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2)
 p.mouse.down();p.mouse.move(380,193,steps=6);p.mouse.up()
 xy=f.evaluate('[values.lineBarX,values.lineBarTop]')
 assert abs(xy[0]*1600-380)<2 and abs(xy[1]*900-193)<2,xy
 f.locator('#minimizePanel').click()
 assert w.is_visible()
 f.locator('#restorePanel').click()
 f.locator('[data-page=racingLine]').click()
 assert f.evaluate('[values.lineBarX,values.lineBarTop]')==xy
 f.locator('#field-lineBarMode select').select_option('Full bar')
 assert f.locator('#braking-preview').evaluate('c=>c.height')==160
 f.locator('#field-lineColorMode select').select_option('Reference inputs')
 print('PASS three previews, predictive speed, countdown alone, XY drag in Overview')
 f.locator('#field-lineBar input').uncheck()
 assert f.locator('#field-lineLead,#field-lineGreen,#braking-preview').count()==0
 f.locator('#field-lineBar input').check()
 f.locator('#field-lineDynamic input').uncheck()
 assert f.locator('#field-lineWarning').count()==0
 f.locator('[data-page=popup]').click()
 assert f.locator('#nav .nav-section').last.locator('[data-page=popup],[data-page=website]').count()==2
 # slider and position
 f.locator('#field-raceOpacity input').evaluate("n=>{n.value=62;n.dispatchEvent(new Event('input',{bubbles:true}))}");assert a.evaluate('n=>n.style.opacity')=='0.62';h=a.locator('.popup-preview-drag').bounding_box();p.mouse.move(h['x']+10,h['y']+7);p.mouse.down();p.mouse.move(350,150,steps=8);p.mouse.up();new=a.bounding_box();print('moved',new);assert abs(new['x']-350)<40
 # lock and analysis selection
 f.locator('#field-raceLocked input').evaluate("n=>{n.checked=true;n.dispatchEvent(new Event('change',{bubbles:true}))}");assert 'LOCKED' in a.locator('.popup-preview-drag').inner_text();f.get_by_role('button',name='Run Analysis',exact=True).click();assert a.locator('.preview-keycap').inner_text()=='F';f.locator('#field-analysisOpacity input').evaluate("n=>{n.value=45;n.dispatchEvent(new Event('input',{bubbles:true}))}");assert a.evaluate('n=>n.style.opacity')=='0.45';f.locator('#field-hideAnalysis input').evaluate("n=>{n.checked=true;n.dispatchEvent(new Event('change',{bubbles:true}))}");assert 'Auto-show OFF' in a.inner_text();
 f.locator('#field-key button.key').click();p.keyboard.press('F10');assert f.locator('#field-key button.key').inner_text()=='F';
 f.get_by_role('button',name='Done',exact=True).click();m=p.evaluate("messages.filter(m=>m?.ddEditor==='close').at(-1)");assert m['values']['readyPos'] and m['values']['raceOpacity']==62 and m['values']['analysisOpacity']==45 and m['values']['key']=='F'; print('saved payload',m['values']['readyPos'],m['values']['referenceKey'],m['values']['settingsKey']);
 # setup from settings button (mock host doesn't close iframe)
 f.get_by_role('button',name='Setup',exact=True).click()
 w=f.locator('#setupWizard')
 def click_button(label):
    w.get_by_role('button',name=label,exact=True).click()
 def welcome():
    assert w.is_visible()
    assert w.get_by_role('heading',name='Welcome to Bayview Racers',exact=True).is_visible()
    assert not w.locator('.setup-presets').is_visible()
    for label in ('Explore presets','Set up manually','Race HUD only','Skip guide'):
        assert w.get_by_role('button',name=label,exact=True).is_visible(),label
 def check_window():
    for width,height in [(1024,620),(1280,720),(1366,768),(1920,1080)]:
        p.set_viewport_size(dict(width=width,height=height))
        assert w.evaluate("""el=>{
            const r=el.getBoundingClientRect();
            const body=el.querySelector('.setup-welcome,.setup-choices,.setup-connection');
            const fits=node=>node.scrollHeight<=node.clientHeight+1&&node.scrollWidth<=node.clientWidth+1;
            return body&&body.clientHeight>0&&fits(el)&&fits(body)&&
              r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1
        }"""),(width,height)
 welcome()
 assert not p.evaluate("messages.some(m=>m?.ddEditor==='preset-preview'||m?.ddEditor==='preset')")
 click_button('Set up manually')
 assert w.locator('h2').inner_text()=='Speed & gear'
 assert 'STEP 1 OF 8' in w.inner_text()
 click_button('Back')
 welcome()
 click_button('Set up manually')
 assert w.get_by_role('checkbox',name='Show units',exact=True).count()==1
 assert w.locator('.help').count()==0 and w.locator('.desc').count()==0
 assert w.get_by_role('combobox',name='Units',exact=True).count()==1
 w.get_by_role('checkbox',name='Show units',exact=True).uncheck()
 assert f.locator('#liveHud [data-widget-id="unit"]').count()==0
 assert not errors,errors
 # The rest of the guide uses the same controls as the corresponding page.
 def advance(title):
    click_button('Continue →')
    assert w.locator('h2').inner_text()==title
    assert w.evaluate("el=>el.scrollHeight<=el.clientHeight+1")
 def set_value(selector,value):
    p.locator(selector).evaluate("(n,v)=>{n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}))}",value)
 p.set_viewport_size(dict(width=1280,height=720))
 w.locator('#setup-units select').select_option('mph')
 assert p.evaluate("DDUnits.label")=='mph'
 w.locator('#setup-units select').select_option('km/h')
 assert p.evaluate("DDUnits.label")=='km/h'
 click_button("Gear")
 assert w.locator("#setup-gearColor").is_visible()
 click_button("Wheel slip")
 assert w.locator('#setup-slipEnabled').is_visible()
 click_button("Gear assist")
 assert w.locator("#setup-assist").is_visible()
 assert not w.get_by_text('Automatic shift points',exact=True).count()
 assert w.locator('[data-mode=auto]').get_attribute('aria-pressed')=='true'
 assert not w.locator('.shift-grid').is_visible()
 click_button("Manual")
 rpm=w.locator('.shift-grid input')
 assert rpm.count()==5 and rpm.last.get_attribute('aria-label')=='5 → 6 RPM'
 assert len(set(rpm.evaluate_all('ns=>ns.map(n=>n.offsetTop)')))==1
 rpm.last.fill("7615")
 rpm.first.fill("19999")
 rpm.first.fill("")
 rpm.nth(1).fill("20100");rpm.nth(1).blur()
 assert rpm.nth(1).input_value()==''
 click_button("Automatic")
 assert not w.locator('.shift-grid').is_visible()
 click_button("Manual")
 assert rpm.last.input_value()=="7615"
 w.locator('#setup-up input').uncheck()
 assert not w.locator('.shift-card').count()
 w.locator('#setup-up input').check()
 assert rpm.last.input_value()=="7615"
 advance('Rev meter')
 w.locator('#setup-revEnabled input').check()
 for style in ["Radial ticks","Radial needle","Retro rising bar","Minimal LED Arc","Minimal LED Row","Digital RPM"]:
    w.locator('#setup-revStyle select').select_option(style)
    assert w.locator("#setup-revTicks,#setup-revLedCount").count()==0
    assert bool(w.locator('#setup-revArc').count())==(style=="Minimal LED Arc")
    assert bool(w.locator('#setup-revFont').count())==(style=="Digital RPM")
    if style.startswith('Radial'):
        assert w.locator('#setup-revWidth,#setup-revHeight').count()==0
        set_value('#setup-revSize input',264)
        assert w.locator('[data-rev-preview]').evaluate("e=>[e.offsetWidth,e.offsetHeight]")==[264,264]
        assert p.locator('#liveHud [data-rev-preview] svg').get_attribute('viewBox')=='0 0 264 264'
    if style=="Minimal LED Arc":
        set_value('#setup-revArc input',300)
        assert w.locator("[data-rev-preview] svg").evaluate("""svg=>Array.from(svg.children).every(c=>{
         const {x,y,width,height}=c.getBBox();
         return Math.min(x,y)>=0&&x+width<=svg.viewBox.baseVal.width&&y+height<=svg.viewBox.baseVal.height
        })""")
 w.locator('#setup-revStyle select').select_option("Radial ticks")
 assert w.locator('#setup-revSize input').input_value()=="264"
 advance('Nitrous')
 w.locator('#setup-nitEnabled input').check()
 w.locator('#setup-nitStyle select').select_option('Bottle icon')
 assert w.locator('#setup-nitNOS').count() and not w.locator('#setup-nitGap').count()
 assert w.locator('#setup-nitTextFont').count()==0
 w.locator('#setup-nitPercent input').check()
 assert w.locator('#setup-nitTextFont').is_visible()
 w.locator('#setup-nitStyle select').select_option('Segmented Double Bar')
 assert not w.locator('#setup-nitNOS,#setup-nitCount').count() and w.locator('#setup-nitGap').count()
 advance('Delta bar')
 w.locator('#setup-dHideBar input').check()
 assert not w.locator('#setup-orientation,#setup-dw').count() and w.locator('#setup-df').count()
 advance('Sector box')
 assert w.locator('#setup-spb').count()
 advance('Racing Line')
 assert w.locator('#setup-lineEnabled').is_visible()
 w.locator('#setup-lineEnabled input').check()
 assert w.locator('#racing-line-preview').is_visible()
 assert not w.locator('#setup-lineBar,#setup-lineDrop,#setup-lineLead,.line-performance-link').count()
 assert not p.locator('#brake-widget').count()
 for mode in ('Predictive speed','Reference inputs'):
    w.locator('#setup-lineColorMode select').select_option(mode)
    assert w.locator('#setup-lineGas').count()==int(mode=='Reference inputs')
    assert w.locator('#setup-lineAnticipation').count()==int(mode=='Predictive speed')
    assert w.locator('#racing-line-preview').evaluate("n=>n.getContext('2d').getImageData(500,200,1,1).data[3]>0")
 assert not p.evaluate('shareChecks')
 advance('Pop-up Windows')
 click_button('Announcement')
 assert a.locator('.record-label').inner_text()=='NEW PERSONAL BEST'
 position=a.locator('.preview-rank')
 assert position.locator('b').inner_text()=='4 / 25'
 assert position.locator('small').inner_text()=='WEEKLY POSITION'
 assert position.evaluate("""row=>{
    const digits=row.querySelector('b'),caption=row.querySelector('small');
    const a=digits.getBoundingClientRect(),b=caption.getBoundingClientRect();
    return a.height>0&&b.height>0&&a.bottom<=b.top+1&&
      Math.abs((a.left+a.right)-(b.left+b.right))<=2&&
      parseFloat(getComputedStyle(digits).fontSize)>parseFloat(getComputedStyle(caption).fontSize);
 }""")
 assert not w.locator('#setup-raceOpacity,#setup-analysisLocked').count()
 set_value('#setup-announcementOpacity input',70)
 set_value('#setup-announcementSeconds input',7)
 assert a.evaluate('n=>n.style.opacity')=='0.7'
 h=a.locator('.popup-preview-drag').bounding_box()
 p.mouse.move(h['x']+8,h['y']+7);p.mouse.down();p.mouse.move(400,220,steps=6);p.mouse.up()
 advance('Website connection')
 assert 'Not paired' in w.locator('#setup-pairing').inner_text()
 assert w.locator('.pair-link').get_attribute('href')=='https://bvracers.xyz/'
 assert p.evaluate("shareChecks.length===1&&shareChecks[0].probe&&!shareChecks[0].automatic")
 click_button('Finish setup')
 result=p.evaluate("messages.filter(m=>m?.ddEditor==='close').at(-1)")
 assert result['values']['shiftMode']=='manual' and result['values']['shiftRpm5']==7615
 assert result['values']['shiftRpm1']==result['values']['shiftRpm2']==0
 assert 'referenceModes' not in result and 'referenceDir' not in result['values'] and 'reference' not in result['values']
 assert result['setupDone'] and result['values']['announcementPos'] and result['values']['announcementSeconds']==7
 assert result['values']['revWidth']==result['values']['revHeight']==264
 assert not errors,errors
 print('PASS manual setup, HUD controls, racing line without brake bar, announcement and offline pairing')
 # Simulate the real preset response from the host, including an initially
 # offline pairing and a second check after the browser has reconnected.
 p.evaluate("""()=>{
    window.profile={board:true,dev:true,link:'fake',nickname:'Local',connected:false,automatic:true,readRecords:true,shareRecords:true,highwayConsent:true};
    window.initOverlay=()=>dispatchEvent(new MessageEvent('message',{source:window,origin:'https://nfsu2.xyz',
      data:{...messages.find(m=>m?.ddEditor==='baseline'),ddEditor:'init',first:true,systems:['Linea','Halo','Duo','Orbit','Micro','Puls','Horizont','Zenit','Retro']}}));
    initOverlay();
 }""")
 welcome()
 check_window()
 click_button('Explore presets')
 assert w.locator('.setup-presets button').count()==9
 hint=w.inner_text().lower()
 assert 'nfsu2.xyz (f9)' in hint and re.search(r'settings\W+game',hint) and 'gauges' in hint and 'minimap' in hint,hint
 check_window()
 click_button('Back')
 welcome()
 click_button('Explore presets')
 print('PASS Welcome, manual and presets paths, Back, game HUD tip and four viewport sizes without scrolling')
 click_button('Orbit')
 click_button('MPH')
 click_button('Set up manually')
 assert w.locator('#setup-units select').input_value()=='mph'
 w.locator('#setup-units select').select_option('km/h')
 click_button('Back')
 assert w.get_by_role('button',name='KM/H',exact=True).get_attribute('aria-pressed')=='true'
 click_button('MPH')
 assert not p.evaluate("messages.filter(m=>m?.ddEditor==='preset')")
 click_button('Apply preset →')
 preset=p.evaluate("messages.at(-1)")
 assert preset['op']=='load' and preset['system'] and preset['name']=='Orbit' and preset['values']['units']=='mph'
 assert w.locator('#setup-apply').is_disabled()
 p.evaluate("""()=>{const m=messages.at(-1);dispatchEvent(new MessageEvent('message',{source:window,origin:'https://nfsu2.xyz',
   data:{...m,ddEditor:'preset-result',refresh:true,values:{...m.values,lineEnabled:false,lineBar:false,revEnabled:true,revStyle:'Radial ticks'}}}))}""")
 assert w.locator('h2').inner_text()=='Website connection'
 assert 'Currently offline' in w.locator('#setup-pairing').inner_text()
 p.evaluate("profile.connected=true")
 click_button('Check again')
 assert 'Ready · Local' in w.locator('#setup-pairing').inner_text()
 assert w.locator('.pair-link').is_hidden()
 click_button('Back')
 assert w.locator('#setup-apply').is_visible()
 click_button('Skip guide')
 assert p.evaluate("messages.at(-1).values.units==='mph'&&messages.at(-1).setupDone")
 assert not errors,errors
 print('PASS 9 presets, direct MPH path, pairing check and reconnection')
 # Start with a hidden race HUD and every driving aid enabled. Back must
 # restore the previous draft, including the unit and the layout lock.
 previous_profile=p.evaluate("profile")
 p.evaluate("""()=>{
   window.profile={board:false,automatic:false};
   const base=messages.find(m=>m?.ddEditor==='baseline');
   dispatchEvent(new MessageEvent('message',{source:window,origin:'https://nfsu2.xyz',
     data:{...base,ddEditor:'init',first:true,systems:['Retro'],values:{...base.values,
       enabled:true,gearEnabled:true,assist:true,revEnabled:true,nitEnabled:true,slipEnabled:true,
       lineEnabled:true,lineBar:true,units:'mph',hide:true,layoutLocked:true,master:0,
       dopacity:0,sopacity:63,dHideText:true,dHideBar:true,lineDrop:30,announcementSeconds:9}}}));
 }""")
 welcome()
 before=p.evaluate("({values,positions,offsets,requests:messages.length})")
 click_button('Race HUD only')
 assert w.locator('h2').inner_text()=='Website connection'
 assert 'Not paired' in w.locator('#setup-pairing').inner_text()
 assert w.get_by_role('button',name='MPH',exact=True).get_attribute('aria-pressed')=='true'
 assert f.locator('#liveHud [data-widget-id]:visible').evaluate_all("els=>els.map(e=>e.dataset.widgetId)") == ['delta','sector']
 check_window()
 click_button('KM/H')
 click_button('Back')
 welcome()
 assert p.evaluate("({values,positions,offsets,requests:messages.length})")==before
 click_button('Race HUD only')
 # Changing the global unit in another tab must update both the preview and Finish.
 p.evaluate("""()=>dispatchEvent(new MessageEvent('message',{source:window,origin:'https://nfsu2.xyz',
   data:{ddEditor:'units',before:'mph',value:'km/h'}}))""")
 assert w.get_by_role('button',name='KM/H',exact=True).get_attribute('aria-pressed')=='true'
 click_button('Finish setup')
 out=p.evaluate('messages.at(-1)')
 assert out['ddEditor']=='close' and out['setupDone']
 v=out['values']
 for key in ('enabled','gearEnabled','assist','revEnabled','nitEnabled','slipEnabled',
             'lineEnabled','lineBar','hide','dHideText','dHideBar'):
    assert v[key] is False,key
 assert v['layoutLocked'] and v['units']=='km/h'
 assert (v['master'],v['dopacity'],v['sopacity'])==(100,100,63)
 assert v['announcementSeconds']==9 and v['lineDrop']==30
 assert out['positions']==before['positions'] and out['offsets']==before['offsets']
 assert not errors,errors
 print('PASS Race HUD only, units, offline completion, visibility and rollback without a preset')
 p.evaluate("state=>{window.profile=state}",previous_profile)
 p.evaluate("""()=>dispatchEvent(new MessageEvent('message',{source:window,origin:'https://nfsu2.xyz',
    data:{...messages.find(m=>m?.ddEditor==='baseline'),ddEditor:'init',first:false}}))""")
 f.locator('#nav [data-page=website]').click()
 f.locator('#bestSharing').get_by_text('Other paired drivers can use your full telemetry only',exact=False).wait_for()
 assert f.locator('#autoBest').evaluate('n=>n.checked&&!n.indeterminate')
 assert f.locator('#autoBestAllow').is_hidden()
 assert p.evaluate("!shareChecks.some(m=>m.allOnline||m.consentScope)&&!profile.referenceScope")
 print('PASS existing record-only sharing stays on without consent prompt or automatic expansion')
 scope=f.locator('#allowGridReferences')
 assert scope.is_visible() and scope.is_enabled()
 assert 'previously shared runs' in f.locator('#gridScopeDetails').inner_text()
 for width,height in [(1280,720),(960,600),(1600,900)]:
    p.set_viewport_size(dict(width=width,height=height))
    scope.scroll_into_view_if_needed()
    assert scope.evaluate("n=>n.parentElement.scrollWidth<=n.parentElement.clientWidth+1&&n.getBoundingClientRect().right<=innerWidth")
 p.evaluate("window.failGrant=true")
 scope.click()
 f.get_by_text('Could not confirm comparison permission.',exact=False).wait_for()
 assert scope.is_enabled() and p.evaluate('profile.automatic&&!profile.referenceScope')
 p.evaluate("window.failGrant=false")
 scope.click()
 scope.wait_for(state='hidden')
 assert p.evaluate("""shareChecks.at(-1).extendReferences&&shareChecks.at(-1).confirmed&&
   shareChecks.at(-1).link===profile.link&&!('automatic' in shareChecks.at(-1))&&
   profile.referenceScope==='leaderboard-v1'&&profile.automatic""")
 f.get_by_role('button',name='Overview',exact=True).click()
 f.locator('#nav [data-page=website]').click()
 f.get_by_text('All paired drivers can use your shared telemetry',exact=False).wait_for()
 assert scope.is_hidden() and p.evaluate("shareChecks.filter(m=>m.extendReferences).length===2")
 print('PASS optional Database permission, failure, deliberate retry, no prompt or request on reopening')
 p.evaluate("""()=>{
   delete profile.referenceScope;
   profile.shareRecords=false;
   dispatchEvent(new MessageEvent('message',{source:window,origin:'https://nfsu2.xyz',
      data:{...messages.find(m=>m?.ddEditor==='baseline'),ddEditor:'init',first:false}}));
 }""")
 f.locator('#nav [data-page=website]').click()
 assert f.locator('#bestSharing input[type=checkbox]:visible').count()==1
 assert f.locator('#autoBest').evaluate('n=>n.indeterminate')
 assert scope.is_hidden()
 f.locator('#autoBest').click()
 f.locator('#autoBestCancel').click()
 assert p.evaluate("!shareChecks.some(m=>m.allOnline)")
 f.locator('#autoBest').click()
 f.locator('#autoBestAllow').click()
 assert p.evaluate("shareChecks.at(-1).allOnline&&profile.referenceScope==='leaderboard-v1'&&profile.shareRecords&&profile.automatic&&profile.readRecords")
 f.locator('#autoBest').click()
 assert p.evaluate("shareChecks.at(-1).allOnline&&!profile.shareRecords&&!profile.automatic&&!profile.readRecords")
 assert not errors,errors
 print('PASS single online consent, partial legacy opt-in untouched, cancel, enable all and disable all')
 b.close()
