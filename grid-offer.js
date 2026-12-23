/* Only scheduled for an existing, connected driver upgrading from record-only sharing. */
function createGridOffer(life,link,safe){
  'use strict';
  let host,checking=false,claimed=false,done=false,name='';
  const stop=()=>{
    done=true;
    life.cancelInterval(timer);
    host?.remove();
    host=null;
  };
  function show(){
    host=document.createElement('div');
    host.id='bvr-grid-offer';
    host.style.cssText='all:initial;position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;z-index:2147483647';
    const root=host.attachShadow({mode:'closed'});
    root.innerHTML=`<style>
      *{box-sizing:border-box}
      section{pointer-events:auto;color:#edf5ff;background:linear-gradient(145deg,#17283c,#101925 64%);
        border:1px solid #405470;border-radius:15px;box-shadow:0 12px 50px #000a;
        width:min(440px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;
        font:15px/1.48 system-ui,sans-serif;padding:22px;scrollbar-color:#405470 transparent}
      header{color:#93bffd;letter-spacing:.1em;font-size:12px;font-weight:750;display:flex;align-items:center;gap:14px}
      b{font:italic 1000 21px 'Arial Black',sans-serif;color:white;letter-spacing:-.05em}
      i{color:#53e6ff}h2{font-size:23px;margin:12px 0;line-height:1.2}
      p{margin:10px 0;color:#d0ddee}strong{color:white;overflow-wrap:anywhere}
      small{display:block;color:#a8bcd3;font-size:13px}footer{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
      button{flex:auto;cursor:pointer;border:1px solid #405470;background:#202e40;color:#eff6ff;
        font:650 14px system-ui;padding:10px;border-radius:8px}
      #allow{background:#a6c4f7;color:#11243c}button:hover,button:focus-visible{outline:2px solid #61e6ff}
      button:disabled{opacity:.6;cursor:default}[role=status]{color:#ffcf77;font-size:13px}
    </style>
    <section role="dialog" aria-labelledby="title" aria-describedby="scope later">
      <header><b>BV<i>R</i></b> DATABASE COMPARISONS</header>
      <h2 id="title">Share telemetry at any position?</h2>
      <p id="scope"><strong></strong>, your full telemetry is currently available to other paired drivers only for weekly and all-time records.</p>
      <p>Allow all paired drivers to compare against your full telemetry in Database and Race Coach at any leaderboard position, including runs you already shared.</p>
      <small id="later">No additional runs will be uploaded. Choose Not now to keep your current settings. You can change this later in Website connection.</small>
      <footer><button id="defer">Not now</button><button id="allow">Allow all positions</button></footer>
      <p role="status" hidden></p>
    </section>`;
    root.querySelector('strong').textContent=name;
    const defer=root.getElementById('defer'),allow=root.getElementById('allow'),status=root.querySelector('[role=status]');
    defer.onclick=stop;
    root.onkeydown=e=>{if(e.key==='Escape')stop()};
    allow.onclick=async e=>{
      if(!e.isTrusted||done||allow.disabled||!safe())return;
      allow.disabled=true;
      status.hidden=false;status.textContent='Saving…';
      try{
        const reply=await life.send({type:'dd-grid-offer',action:'allow',link,confirmed:true});
        if(reply?.accepted)return stop();
      }catch{ /* The existing connection remains intact. */ }
      if(done)return;
      allow.disabled=false;
      status.textContent='Could not confirm sharing. Try again or choose Not now.';
    };
    life.mountOverlay(host);
  }
  async function tick(){
    if(done||checking)return;
    if(host){if(!safe())stop();return}
    if(!safe())return;
    if(claimed){show();return}
    checking=true;
    try{
      const state=await life.send({type:'dd-share-settings',probe:true});
      if(done)return;
      if(!state?.connected||link!==state.link||state.referenceScope||!state.shareRecords)return stop();
      if(!safe())return;
      name=state.nickname;
      const reply=await life.send({type:'dd-grid-offer',action:'claim',link});
      if(done||!reply?.show)return stop();
      claimed=true;
      if(safe())show();
    }catch{stop()}finally{checking=false}
  }
  const timer=life.interval(tick,500);
  life.cleanup(stop);
  return {stop,link};
}
