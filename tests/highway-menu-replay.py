"""DD-192. Offline replay of the owner's 2026-12-21 Highway Options recording."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

from browser_setup import launch_browser
from canyon_fixture import read, setup_canyon
from finish_storage import verify_finish, verify_interrupted


def recording(path, include_result=False):
    doc = json.loads(path.read_bytes())
    columns = ('receivedMs gameTime frame x y z speed rpm gear throttle brake airborne '
               'resets impacts track nitrousOn state_world state_driving state_roam '
               'state_menu state_paused state_countdown state_finished').split()
    indices = [doc['columns'].index(key) for key in columns]
    rows = [[r[i] for i in indices] for r in doc['samples'] if r[0] <= 126500]
    events = []
    for e in doc['events']:
        t, kind, value = e['receivedMs'], e['type'], e['value']
        if kind == 'race-context':
            if not include_result and t>125600:
                continue
            events.append([t, 'context', value])
        elif kind == 'highway-panel':
            events.append([t, 'panel', value])
        elif kind == 'highway-join-input':
            assert value['source'] == 'Enter'
            events.append([t, 'join', None])
        elif kind == 'start-rejection' and value.get('source') == 'Enter' and value['state']['menu']:
            events.append([t, 'menu-key', None])
    car = doc['started']['carInfo']
    assert [v['seconds'] for _, k, v in events if k == 'panel' and v['phase'] == 'waiting'] == [23, 15]
    assert sum(k == 'menu-key' for _, k, _ in events) == 3
    return rows, sorted(events), car['carModel'], car['carKey']


def replay(browser, trace, options, include_result=False):
    page, errors = setup_canyon(browser, read('default-references.json')[0])
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    try:
        result = page.evaluate(r"""async ([rows,events,carModel,carKey,options])=>{
          const send=chrome.runtime.sendMessage, saves=[], visible={};
          chrome.runtime.sendMessage=async m=>{
            if(m.type==='dd-finish-pending')window.checkpoint=m;
            if(m.type!=='dd-highway-save')return send(m);
            calls.push(m.type);
            window.capture=m;
            const r=m.run;
            if(r.points.at(-1)[0]!==r.duration||r.points.some((v,i)=>i&&v[0]<=r.points[i-1][0]))
                throw Error('Bad time axis');
            if(m.finishEvidence&&DDHighway.measured(r,m.after))throw Error('Missing evidence accepted');
            saves.push({duration:r.duration,measured:DDHighway.measured(r,m.after,m.finishEvidence),
              game:r.finishMethod.startsWith('Game finishTime')});
            return {saved:true};
          };
          // Diagnostics retain panel phases, not the original HTML or player count.
          const header='Highway race\n17 players\n';
          function text(s){
            if(!s.phase)return '';
            if(s.phase==='waiting')return header+'Starts in '+s.seconds+' s\nGhost cars: Always\n9';
            if(s.phase==='ready')return header+'Get ready\nGhost cars: Always\n9';
            const seconds=(s.seconds%60).toFixed(1).padStart(4,'0');
            return 'Highway race '+Math.floor(s.seconds/60)+':'+seconds;
          }
          const popup=document.querySelector('#bvr-highway-status');
          let i=0, ctx={};
          for(const row of rows){
            const [ms,time,frame,x,y,z,speed,rpm,gear,throttle,brake,airborne,resets,impacts,track,
              nitrousOn,world,driving,roam,menu,paused,countdown,finished]=row;
            while(i<events.length&&events[i][0]<=ms){
              const [at,kind,value]=events[i++];
              clock(at);
              if(kind==='context')ctx=value;
              if(kind==='panel'){
                document.getElementById('gamepanel').innerText=text(value);
                await Promise.resolve();
              }
              if(kind==='join'||(options&&kind==='menu-key')){
                window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter'}));
              }
            }
            clock(ms);
            feed([ms,x,y,z,speed],brake,{time,frame,track,carModel,carKey,gear,rpm,throttle,
              airborne:!!airborne,nitrousOn:!!nitrousOn,events:{...ctx.events,resets,impacts},
              mode:ctx.mode,bop:ctx.bop,race:ctx.race,hud:ctx.hud,
              state:{world:!!world,roam:!!roam,driving:options?!!driving:true,menu:options&&!!menu,
                paused:options&&!!paused,countdown:!!countdown,finished:!!finished}});
            for(const t of [23000,25000,32000,46000]){
              if(ms>=t&&!(t in visible))visible[t]=popup.style.display!=='none'?
                popup.shadowRoot.querySelector('#tag').textContent:null;
            }
          }
          if(!window.checkpoint||(!saves.length&&popup.shadowRoot.querySelector('#label').textContent!=='Awaiting game time…'))
            throw Error('Missing Highway preview');
          clock(130000);
          for(let n=0;n<40&&!saves.length;n++)await new Promise(resolve=>setTimeout(resolve,25));
          // Let lifecycle.send and save confirm the in-memory write.
          await new Promise(resolve=>setTimeout(resolve,0));
          const values=key=>historyDD.filter(([k])=>k===key).map(([,v])=>v);
          return {visible,joins:values('highway-join-input').length,
            starts:values('highway-go').map(v=>v.goAt),resets:values('highway-reset'),
            refs:calls.filter(k=>k==='dd-highway-reference').length,finishes:values('highway-finish').map(v=>v.elapsed),
            sectors:values('highway-sector').map(v=>v.elapsed),saves,confirmed:values('highway-saved').length};
        }""", [*trace, options])
        assert not errors, errors
        if include_result and options:
            verify_interrupted(browser,page.evaluate('JSON.stringify(checkpoint)'))
            verify_finish(browser,page.evaluate('JSON.stringify(capture)'),76.177,
                          checkpoint=page.evaluate('JSON.stringify(checkpoint)'))
    finally:
        page.close()
    print('Options' if options else 'Control', result, flush=True)
    assert result['starts'] == [47901.88], result
    assert result['joins'] == result['refs'] == 1 and not result['resets'], result
    assert result['visible']['23000'] and result['visible']['32000'], result
    assert bool(result['visible']['25000']) != options, result
    assert result['visible']['46000'] == 'READY FOR HIGHWAY', result
    assert len(result['sectors']) == 2 and len(result['finishes']) == 1, result
    # Regression target from the control run, not an official server time.
    assert round(result['finishes'][0] * 1000) == 76203, result
    assert result['confirmed'] == 1, result
    expected=76.177 if include_result else result['finishes'][0]
    assert result['saves'] == [{'duration': expected, 'measured': True, 'game':include_result}], result
    return result['sectors'], result['finishes']


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('diagnostic', type=Path)
    path = parser.parse_args().diagnostic
    trace = recording(path)
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        try:
            control = replay(browser, trace, False)
            resumed = replay(browser, trace, True)
            assert resumed == control, (resumed, control)
            for options in (False, True):
                assert replay(browser, recording(path,True),options,True)==control
            print('PASS Highway Options, same start, sectors, measured finish and single mock save')
        finally:
            browser.close()
