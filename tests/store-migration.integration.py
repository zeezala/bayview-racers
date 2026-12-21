"""Real unpacked installs in a disposable profile. No connection to a game or server."""
import gzip
import zipfile
import sys
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

src=Path(__file__).resolve().parents[1]
def copy_build(path):
    path.mkdir()
    for f in src.iterdir():
        if f.is_file() and f.suffix in ('.js','.json','.html','.css','.png'):
            (path/f.name).write_bytes(f.read_bytes())

def start(pw,profile,path):
    ctx=pw.chromium.launch_persistent_context(str(profile),channel='chromium',headless=True,
        args=[f'--disable-extensions-except={path}',f'--load-extension={path}'])
    worker=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker',timeout=8000)
    page=ctx.new_page()
    page.set_default_timeout(6000)
    page.on('dialog',lambda dialog:dialog.accept())
    page.goto(worker.url.replace('background.js','dashboard.html?tools=1'))
    assert page.evaluate("typeof DDDB!=='undefined' && typeof DDBackup!=='undefined'")
    return ctx,page

with TemporaryDirectory() as temp,sync_playwright() as pw:
    root=Path(temp)
    old=root/'manual'
    new=root/'store'
    copy_build(old)
    if len(sys.argv)>1:
        with zipfile.ZipFile(sys.argv[1]) as archive:
            new.mkdir()
            for item in archive.namelist():
                assert Path(item).name==item
                (new/item).write_bytes(archive.read(item))
    else:
        copy_build(new)
    ctx,page=start(pw,root/'first',old)
    original=page.evaluate("chrome.runtime.id")
    page.evaluate("""async()=>{
      const runs=await (await fetch('default-references.json')).json();
      const run=DDDB.clean({...runs.find(r=>r.direction==='uphill'),carModel:'COROLLA',carKey:1,
        id:'migration-run',source:'own',driver:'Pilot',captureVersion:chrome.runtime.getManifest().version},'own');
      const data=await (await fetch('timing-data.json')).json();
      run.splits=DeadfallTiming.sectors(run,data.config.tracks.uphill.gates).splits;
      const highway=DDDB.clean({...run,id:'highway-test',direction:'highway',duration:60,
        points:[[-1191,-309],[-950,-800],[0,-900],[950,-600],[700,100],[-700,150],[-1191,-313]]
          .map(([x,y],i)=>[i*10,x,y,25,30,0,0])},'own');
      highway.integrity=await DDIntegrity.seal(highway);
      await DDDB.saveLive(highway);
      run.telemetryColumns=DDFeed.base;
      run.telemetry=run.points.slice(0,20).map(p=>{
        const sample=DDFeed.base.map(()=>null);
        sample[0]=p[0]*1000;
        sample[9]=0.7;
        return sample;
      });
      run.demoCourse='uphill';
      run.integrity=await DDIntegrity.seal(run);
      await DDDB.saveLive(run);
      await chrome.storage.local.set({ddDriverName:'Pilot',ddEcoDelta:true,ddSetupGuideDone:true,
        ddPerformance:{deltaMode:'Medium',drivingMode:'Eco'},
        ddRacingLine:{lineRate:35,lineResolution:75,lineAhead:140,lineBarTop:.61,lineBarX:.72,
           lineBarMode:'Countdown only',lineStyle:'Arrows',lineCountdownText:true,lineTextOpacity:67,
           lineBarOpacity:42,lineTextFont:'Impact',lineColorMode:'Predictive speed',lineAnticipation:.7},
        ddHighwayRefs:{COROLLA:highway.id},ddIncludeJump:false,ddMasterOpacity:0.75,ddSelectedRefs:{'COROLLA|uphill':run.id},
        ddLocalBoardV1:{enabled:true,automatic:true,profile:{device:'fixture-only'}}});
    }""")
    with page.expect_download() as download:
        page.evaluate("document.getElementById('backup').click()")
    file=root/'garage.json.gz'
    download.value.save_as(file)
    backup=json.loads(gzip.decompress(file.read_bytes()))
    assert 'ddLocalBoardV1' not in backup['settings'] and 'fixture-only' not in str(backup)
    assert 'demoCourse' not in next(r for r in backup['runs'] if r['id']=='migration-run')
    ctx.close()
    ctx,page=start(pw,root/'second',new)
    assert page.evaluate("chrome.runtime.getManifest().name")=="Bayview Racers"
    target=page.evaluate("chrome.runtime.id")
    assert original!=target
    for attempt in range(2):
        page.locator('#file').set_input_files(file)
        expect(page.locator("#fileInfo")).not_to_contain_text("Reading")
        page.evaluate("document.getElementById('importMode').value='restore';document.getElementById('import').click()")
        expect(page.locator("#import")).to_be_enabled()
        report=page.inner_text('#backupReport')
        assert 'settings verified' in report and 'malformed 0' in report,(attempt,report)
        if attempt: assert 'Added 0' in report,report
    def verify():
        assert page.evaluate("""async()=>{
          const prefs=await chrome.storage.local.get(null);
          const r=await DDDB.get('migration-run');
          const h=await DDDB.get('highway-test');
          return h && await DDIntegrity.verify(h)==='matched' && prefs.ddHighwayRefs.COROLLA===h.id &&
            r && r.telemetry.length===20 && r.telemetry[0][9]===0.7 && r.source==='own' && !r.demoCourse && await DDIntegrity.verify(r)==='matched' &&
            prefs.ddDriverName==='Pilot' && prefs.ddEcoDelta && prefs.ddSetupGuideDone &&
            prefs.ddPerformance.deltaMode==='Medium' && prefs.ddPerformance.drivingMode==='Eco' &&
            prefs.ddRacingLine.lineBarMode==='Countdown only' && prefs.ddRacingLine.lineCountdownText &&
            prefs.ddRacingLine.lineStyle==='Arrows' && prefs.ddRacingLine.lineBarTop===.61 && prefs.ddRacingLine.lineBarX===.72 &&
            prefs.ddRacingLine.lineTextOpacity===67 && prefs.ddRacingLine.lineBarOpacity===42 &&
            prefs.ddRacingLine.lineRate===35 && prefs.ddRacingLine.lineResolution===75 && prefs.ddRacingLine.lineAhead===140 &&
            prefs.ddRacingLine.lineTextFont==='Impact' && prefs.ddRacingLine.lineColorMode==='Predictive speed' &&
            prefs.ddRacingLine.lineAnticipation===.7 &&
            prefs.ddSelectedRefs['COROLLA|uphill']===r.id && prefs.ddIncludeJump===false &&
            prefs.ddMasterOpacity===0.75 && !prefs.ddLocalBoardV1;
        }""")
    verify()
    ctx.close()
    manifest=json.loads((new/'manifest.json').read_text())
    manifest['version']='1.0.0.1'
    (new/'manifest.json').write_text(json.dumps(manifest))
    ctx,page=start(pw,root/'second',new)
    assert target==page.evaluate("chrome.runtime.id")
    assert page.evaluate('DDFeed.version')==manifest['version']
    verify()
    ctx.close()
    print('PASS two extension IDs, backup, merge twice, upgrade and privacy')
