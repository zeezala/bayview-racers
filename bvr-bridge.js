// Isolated content script. Never enumerate the garage on the website.
(()=>{
  if(location.origin!=='https://bvracers.xyz'||window!==top||!document.querySelector('#lap'))return;
  const version=chrome.runtime.getManifest?.()?.version;
  if(version)document.documentElement.dataset.bvrVersion=version;
  document.documentElement.dataset.deltaPicker='1';
  document.dispatchEvent(new Event('delta-picker-ready'));
  // The account label is a change signal only. Check the site's own profile
  // before updating the display name for a previously confirmed owner.
  const label=document.getElementById('profileName');
  if(label){
    let generation=0;
    async function checkName(){
      const ticket=++generation,name=label.textContent.trim();
      if(!/^[A-Za-z0-9_-]{2,20}$/.test(name))return;
      try{
        const type='dd-bvr-driver-name';
        const state=await chrome.runtime.sendMessage({type,name});
        if(ticket!==generation||!state?.checkProfile)return;
        const response=await fetch('/profile',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
        if(!response.ok)return;
        const {current}=await response.json();
        if(ticket!==generation||current?.name!==name||!current.linked||!current.paired||current.blocked||
           !Number.isSafeInteger(current.id))return;
        await chrome.runtime.sendMessage({type,name,owner:current.id});
      }catch{} // The last confirmed nickname is available offline.
    }
    new MutationObserver(checkName).observe(label,{childList:true,characterData:true,subtree:true});
    checkName();
  }
  let pairing;
  document.documentElement.dataset.bvrPair='1';
  document.dispatchEvent(new Event('bvr-pair-ready'));
  document.addEventListener('click',async event=>{
    const button=event.target.closest?.('#driverPanel[open] #pairExtension');
    if(!event.isTrusted||!button)return;
    const ticket=crypto.randomUUID();
    pairing={button,ticket};
    try{
      const answer=await chrome.runtime.sendMessage({type:'dd-bvr-open-pair',ticket});
      if(!answer?.opened)throw Error();
    }catch{
      if(pairing?.ticket===ticket){
        pairing=null;
        button.dispatchEvent(new Event('bvr-pair-error'));
      }
    }
  },true);
  chrome.runtime.onMessage.addListener((message,sender,reply)=>{
    if(message?.type!=='dd-bvr-pair-bridge'||sender.id!==chrome.runtime.id||
       !sender.url?.startsWith(chrome.runtime.getURL('bvr-pair.html')+'#'))return;
    if(!pairing||message.ticket!==pairing.ticket){reply({error:true});return}
    const request=pairing;
    if(message.step==='done'){
      pairing=null;
      request.button.dispatchEvent(new Event('bvr-paired'));
      reply({ok:true});
      return;
    }
    (async()=>{
      const stillOpen=()=>pairing===request&&request.button.isConnected&&request.button.closest('#driverPanel[open]');
      if(!stillOpen())throw Error();
      const options={redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)};
      const response=await fetch('/profile',options);
      if(!response.ok)throw Error();
      const {current:d}=await response.json();
      if(!d?.linked||!stillOpen())throw Error();
      if(d.blocked)return {blocked:true};
      if(message.step==='read'){
        request.owner=d.id;request.name=d.name;
        return {owner:d.id,name:d.name,paired:!!d.paired};
      }
      if(message.step!=='code'||request.owner!==d.id||request.name!==d.name)throw Error();
      const grant=await fetch('/profile',{...options,method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({owner:d.id,action:'pairDelta'})});
      if(grant.status===403 && (await grant.json()).reason==='DRIVER_BLOCKED')return {blocked:true};
      if(!grant.ok||!stillOpen())throw Error();
      const {code}=await grant.json();
      return {code};
    })().then(reply).catch(()=>reply({error:true}));
    return true;
  });
  let pending;
  // Comparing a local trace does not require pairing. For a paired garage
  // verify the web session both before opening it and before handing it data.
  async function comparisonLink(){
    const read=async()=>{
      const board=(await chrome.storage.local.get('bvrSeason1Board')).bvrSeason1Board;
      return board?.enabled?board.profile:null;
    };
    const profile=await read();
    if(!profile?.link)return null;
    if(!profile.dev||!Number.isSafeInteger(profile.owner)||profile.owner<=0)throw Error();
    const response=await fetch('/profile',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error();
    const {current}=await response.json();
    if(current?.id!==profile.owner||!current.linked||!current.paired||current.blocked||
       (await read())?.link!==profile.link)throw Error();
    return profile.link;
  }
  function notify(button,data){
    button.dispatchEvent(new CustomEvent('delta-choice',{detail:JSON.stringify(data)}));
  }
  document.addEventListener('click',async event=>{
    const button=event.target.closest?.('#lap[open] button[data-delta-car]');
    if(!event.isTrusted||!button)return;
    const ticket=crypto.randomUUID();
    const request=pending={button,ticket};
    try{
      request.link=await comparisonLink();
      if(pending!==request||!button.closest('#lap[open]'))return;
      const answer=await chrome.runtime.sendMessage({type:'dd-bvr-picker',ticket,car:button.dataset.deltaCar,
        course:button.dataset.deltaCourse,ms:Number(button.dataset.deltaTime)});
      if(!answer?.opened)throw Error();
      if(pending?.ticket===ticket)button.dispatchEvent(new Event('delta-opened'));
    }catch{
      if(pending?.ticket===ticket){pending=null;notify(button,{error:true})}
    }
  },true);
  chrome.runtime.onMessage.addListener((message,sender,reply)=>{
    if(message?.type!=='dd-bvr-choice'||sender.id!==chrome.runtime.id||
       !sender.url?.startsWith(chrome.runtime.getURL('bvr-picker.html')+'#'))return;
    if(!pending||pending.ticket!==message.ticket||!pending.button.isConnected||
       !pending.button.closest('#lap[open]')){reply({accepted:false});return}
    const request=pending;
    (async()=>{
      if(!message.choice?.error&&await comparisonLink()!==request.link)throw Error();
      if(pending!==request||!request.button.isConnected||!request.button.closest('#lap[open]'))throw Error();
      pending=null;
      notify(request.button,message.choice);
      reply({accepted:true});
    })().catch(()=>{
      if(pending===request){pending=null;notify(request.button,{error:true})}
      reply({accepted:false});
    });
    return true;
  });
})();
