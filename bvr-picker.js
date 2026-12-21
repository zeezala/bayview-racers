(()=>{
  'use strict';
  const query=new URLSearchParams(location.hash.slice(1));
  const car=query.get('car'),course=query.get('course'),target=Number(query.get('ms'));
  const names={highway:'Highway Race','uphill':'Uphill','downhill-no-jump':'Downhill · No jump','downhill-with-jump':'Downhill · With jump'};
  const $=id=>document.getElementById(id);
  const clock=ms=>String(Math.floor(ms/60000)).padStart(2,'0')+':'+(ms%60000/1000).toFixed(3).padStart(6,'0');
  let gates,selected,expectedLink,expired=false;
  const boardLink=board=>board?.enabled===false?null:board?.profile?.link??null;
  async function activeLink(){
    if(DDDB.scope)return (await DDDB.scope()).link;
    return boardLink((await chrome.storage.local.get('bvrSeason1Board')).bvrSeason1Board);
  }
  function expire(){
    expired=true;
    selected=null;
    $('entries').replaceChildren();
    $('compare').disabled=true;
    $('compare').textContent='Compare selected';
    $('state').textContent='Profile changed. Reopen the chooser from Bayview Racers.';
  }
  chrome.storage.onChanged.addListener((changes,area)=>{
    const change=changes.bvrSeason1Board;
    if(area==='local'&&change&&boardLink(change.oldValue)!==boardLink(change.newValue))expire();
  });
  async function stillActive(){
    if(await activeLink()!==expectedLink)expire();
    return !expired;
  }
  $('cancel').onclick=()=>window.close();
  function match(run){
    if(!run||run.source!=='own'||run.failed||(run.estimated&&course!=='highway')||run.resetCount!==0||
       run.direction!==(course==='highway'?'highway':course==='uphill'?'uphill':'downhill')||
       (DD1250Core.modelKey(run.carModel)||DD1250Core.modelKey(run.carName))!==car)return null;
    if(run.direction==='downhill'&&DDRoute.classify(run,true)!==(course==='downhill-no-jump'?'road':'jump'))return null;
    if(course==='highway'){
      if(!DDHighway.complete(run)||Math.round(run.points.at(-1)[0]*1000)!==Math.round(run.duration*1000))return null;
      return {id:run.id,date:run.date,ms:Math.round(run.duration*1000)};
    }
    const info=DeadfallTiming.sectors(run,gates);
    const ms=Math.round(run.duration*1000);
    if(!info.valid||info.splits.some(t=>!(t>=.001))||Math.round(run.points.at(-1)[0]*1000)!==ms)return null;
    return {id:run.id,date:run.date,ms,splits:info.splits};
  }
  async function load(){
    if(!Object.hasOwn(names,course)||!Object.hasOwn(DD1250Core.models,car))throw Error();
    expectedLink=await activeLink();
    if(expired)return;
    $('car').textContent=DD1250Core.models[car];
    $('course').textContent=names[course]+'  ·  Online '+clock(target);
    const data=await (await fetch('timing-data.json')).json();
    if(course!=='highway')gates=data.config.tracks[course==='uphill'?'uphill':'downhill'].gates;
    const entries=await DDDB.pickerEntries(model=>{
      const key=DD1250Core.modelKey(model);
      return !key||key===car;
    },match);
    if(!await stillActive())return;
    entries.sort((a,b)=>a.ms-b.ms||String(b.date).localeCompare(String(a.date)));
    $('state').textContent=entries.length?entries.length+' matching '+(entries.length===1?'run':'runs')+' · Fastest first':
      'No matching runs. Finish a clean run with this car on this route. Imported runs are excluded.';
    if(!entries.length)manual();
    for(const entry of entries){
      const button=document.createElement('button');
      button.className='entry';button.setAttribute('aria-pressed','false');
      const detail=document.createElement('span'),time=document.createElement('strong'),date=document.createElement('small');
      time.textContent=clock(entry.ms);
      date.textContent=entry.date?new Date(entry.date).toLocaleString():'Date unavailable';
      detail.append(time,date);
      const delta=document.createElement('span'),gap=entry.ms-target;
      delta.textContent=gap?(gap>0?'+':'')+(gap/1000).toFixed(3)+' s':'Same time';
      delta.style.color=gap>0?'#ffa194':gap<0?'#69efa5':'#aec2d0';
      button.append(detail,delta);
      button.onclick=()=>{
        selected=entry;
        for(const other of $('entries').children){
          other.classList.toggle('selected',other===button);
          other.setAttribute('aria-pressed',String(other===button));
        }
        $('compare').textContent='Compare '+clock(entry.ms);
        $('compare').disabled=false;
      };
      $('entries').append(button);
    }
  }
  async function send(choice){
    if(expired||(!choice.error&&!await stillActive()))return;
    const answer=await chrome.tabs.sendMessage(Number(query.get('tab')),{
      type:'dd-bvr-choice',ticket:query.get('ticket'),choice
    },{documentId:query.get('doc')});
    if(!answer?.accepted)throw Error();
    window.close();
  }
  function manual(){
    $('compare').disabled=false;
    $('compare').textContent='Use JSON instead';
    $('compare').onclick=()=>send({error:true,manual:true}).catch(()=>window.close());
  }
  $('compare').onclick=async()=>{
    if(!selected)return;
    const entry=selected;
    $('compare').disabled=true;$('entries').inert=true;
    try{
      const run=await DDDB.get(entry.id);
      const current=match(run);
      if(!current||current.ms!==entry.ms||current.date!==entry.date)throw Error();
      const trace=DDShareDemo.analysisTrace(run,current.splits);
      await send({ms:current.ms,trace});
    }catch{
      if(expired)return;
      $('state').textContent='Run or comparison no longer available. Reopen the chooser from the original time.';
      $('state').scrollIntoView();manual();
    }
  };
  load().catch(()=>send({error:true}).catch(()=>{
    $('state').textContent='Could not read the garage. Reopen the chooser from Bayview Racers.';
  }));
})();
