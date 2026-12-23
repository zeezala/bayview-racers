"""DD-292: round trip the real capture message through an isolated local worker."""
from pathlib import Path
import runpy

fixture = runpy.run_path(str(Path(__file__).with_name('ownership.integration.py')))


def verify_interrupted(browser, checkpoint, *, public=True):
    """Close the sender after the durable write, then reopen the same local library."""
    p, errors = fixture['isolated_page'](browser)
    try:
        p.context.set_offline(True)
        fixture['worker']['install'](p)
        pending = p.evaluate("""async ([json,publicBuild])=>{
          const gate=JSON.parse(json);
          const key=publicBuild?'bvrSeason1Board':'ddLocalBoardV1';
          await chrome.storage.local.set({[key]:{enabled:true,automatic:true,withAnalysis:true,weeklyConsent:true,
            highwayConsent:true,profile:{dev:true,nickname:'Tester',device:'H'.repeat(43),link:'test',owner:7}}});
          const now=Date.now();
          Date.now=()=>now;
          const reply=await call(gate.type,{...gate,captureLink:'test'},true);
          const r=await DDDB.get(gate.run.id);
          if(!reply.saved||reply.share||r.demoCourse||r.pendingUntil!==now+5000||
             await DDIntegrity.verify(r)!=='matched'||DDRaceContext.timeSource(r)!=='Awaiting game time…')
            throw Error('Invalid initial capture: '+JSON.stringify(reply));
          return {id:r.id,until:r.pendingUntil,duration:r.duration,digest:r.integrity.digest,weekId:r.weekId};
        }""", [checkpoint,public])
        # A fresh worker has no timer, in-memory recorder or deferred final message.
        p.reload()
        fixture['worker']['install'](p)
        result = p.evaluate("""async ([saved,publicBuild])=>{
          Date.now=()=>saved.until+1;
          const local=fetch, requests=[];
          window.fetch=async (url,options)=>{
            if(String(url).startsWith(location.origin+'/'))return local(url,options);
            requests.push(options.method);
            if(options.method!=='GET'||url!==(publicBuild?'https://bvracers.xyz/extension/results':
                'https://dev.bvracers.xyz/extension/results'))throw Error('Unexpected request');
            return Response.json({owner:7,results:[]});
          };
          const r=await DDDB.get(saved.id), list=await DDDB.list();
          if(!r||list.length!==1||r.pendingUntil||r.demoCourse||r.weekId!==saved.weekId||
             r.duration!==saved.duration||r.integrity.digest!==saved.digest||await DDIntegrity.verify(r)!=='matched')
            throw Error('Local backup changed');
          const manual=await call('dd-share-available');
          if(!manual.ok||manual.shared.length||manual.available)throw Error('Unconfirmed time was eligible');
          return [DDRaceContext.timeSource(r),requests];
        }""", [pending,public])
        assert result==['Backup time',['GET']] and not errors,(result,errors)
        print('PASS close before game time, one sealed local backup, no POST',flush=True)
    finally:
        p.close()


def verify_finish(browser, message, expected, *, public=True, checkpoint=None):
    p, errors = fixture['isolated_page'](browser)
    try:
        p.context.set_offline(True)
        fixture['worker']['install'](p)
        result = p.evaluate("""async ([json,publicBuild,checkpoint])=>{
          const m=JSON.parse(json);
          // Highway only offers sharing on a paired device. Keep every request
          // inside this isolated profile, with a synthetic empty history.
          mem[publicBuild?'bvrSeason1Board':'ddLocalBoardV1']={enabled:true,automatic:true,withAnalysis:true,weeklyConsent:true,
            highwayConsent:true,profile:{dev:true,nickname:'Tester',device:'H'.repeat(43),link:'test',owner:7}};
          const local=fetch,posts=[];
          window.fetch=async (url,options)=>{
            if(!String(url).startsWith(publicBuild?'https://bvracers.xyz/extension/':'https://dev.bvracers.xyz/extension/'))return local(url,options);
            if(options.method==='GET')return Response.json({owner:7,results:[]});
            posts.push(JSON.parse(options.body));
            return Response.json({id:42,active:true,hasTrace:true});
          };
          if(checkpoint){
            const gate=JSON.parse(checkpoint);
            if(gate.run.id!==m.run.id || gate.run.finishedAt!==m.run.finishedAt ||
               gate.run.weekId!==m.run.weekId)throw Error('Different checkpoint');
            const staged=await call(gate.type,{...gate,captureLink:'test'},true);
            const pending=await DDDB.get(m.run.id);
            if(!staged.saved||!pending?.pendingUntil||pending.demoCourse||posts.length||
               await DDIntegrity.verify(pending)!=='matched')throw Error('Unsafe or missing checkpoint');
          }
          const reply=await call(m.type,{...m,captureLink:'test'},true);
          if(reply.error)throw Error(reply.error);
          const rows=await DDDB.list(), r=await DDDB.get(m.run.id);
          if(r.pendingUntil||!r.demoCourse)throw Error('Not finalized');
          const parts=r.direction==='highway'?DDHighway.sectorTimes(r.points,r.duration).map(ms=>ms/1000):r.splits;
          const trace=DDShareDemo.analysisTrace(r,parts);
          return {saved:reply.saved,ms:reply.share?.timeMs,posted:posts.map(x=>x.timeMs),
            course:r.demoCourse,marker:m.shareCapture,count:rows.length,duration:r.duration,
            end:trace.points.at(-1)[0],splits:parts,source:r.finishMethod,integrity:await DDIntegrity.verify(r)};
        }""", [message,public,checkpoint])
        assert not errors,errors
        assert result['count']==1 and result['saved'] and result['integrity']=='matched',result
        assert result['source'].startswith('Game finishTime') and result['duration']==expected,result
        assert result['ms']==result['end']==round(expected*1000),result
        assert result['posted']==[result['ms']],result
        assert min(result['splits'])>0 and abs(sum(result['splits'])-expected)<1e-6,result
        print('PASS IndexedDB, integrity, share, sectors',result,flush=True)
    finally:
        p.close()
