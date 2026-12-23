(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const params=new URLSearchParams(location.hash.slice(1));
  const bridge=step=>chrome.tabs.sendMessage(Number(params.get('tab')),
    {type:'dd-bvr-pair-bridge',step,ticket:params.get('ticket')},{documentId:params.get('doc')});
  let driver,busy=false;
  const destination=()=>driver?'bvracers.xyz · BVR–'+String(driver.owner).padStart(5,'0'):'bvracers.xyz';
  $('cancel').onclick=()=>window.close();
  function blocked(){
    fail();
    $('driver').textContent='Pairing blocked';
    BVRBlockNotice($('status'));
  }
  function fail(){
    $('status').textContent='Could not confirm pairing. Reopen the driver settings on bvracers.xyz and try again, or use a manual code.';
    $('choices').hidden=$('confirm').hidden=true;
    $('cancel').disabled=false;
    $('cancel').textContent='Close';
    $('driver').textContent='Check your profile';
    $('destination').textContent=destination();
  }
  $('allOnline').onchange=()=>{$('confirm').disabled=busy||!$('allOnline').checked};
  $('confirm').onclick=async e=>{
    if(!e.isTrusted||busy||!driver||!$('allOnline').checked)return;
    busy=true;
    for(const element of document.querySelectorAll('input, button'))element.disabled=true;
    $('status').textContent='Connecting…';
    try{
      const grant=await bridge('code');
      if(grant?.blocked)return blocked();
      const {code}=grant;
      if(!code)throw Error();
      const result=await chrome.runtime.sendMessage({type:'dd-bvr-confirm-pair',owner:driver.owner,
        name:driver.name,code,consent:true,automatic:true,allOnline:true,consentScope:'leaderboard-v1'});
      if(result?.blocked)return blocked();
      if(!result?.paired)throw Error();
      $('choices').hidden=$('confirm').hidden=true;
      $('driver').textContent='Connected · '+driver.name;
      $('status').textContent=result.referenceScope==='leaderboard-v1'?
        'Auto-sharing is on. If prompted, confirm public sharing in your website profile.':
        'Connected. Leaderboard telemetry could not be confirmed. Retry in Website connection.';
      $('destination').textContent='bvracers.xyz';
      $('cancel').textContent='Done';
      $('cancel').disabled=false;
      await bridge('done').catch(()=>{});
    }catch{fail()}
  };
  bridge('read').then(d=>{
    if(d?.blocked)return blocked();
    if(!d?.owner||!d.name)throw Error();
    driver=d;
    $('driver').textContent='Pair with '+d.name;
    $('destination').textContent=destination()+' · This replaces any previous pairing.';
    $('choices').hidden=false;
  }).catch(fail);
})();
