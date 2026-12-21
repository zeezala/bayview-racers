// Read-only user input intent. No simulated keys, game DOM inspection or game state access.
(()=>{'use strict';
const life=globalThis.DDLifecycle;if(!life?.check()||globalThis.__ddStarted_join_input)return;globalThis.__ddStarted_join_input=true;
 const state={last:0,lastSource:null,handle:null,trace:null,traceQueue:[]};globalThis.__ddJoinInput=state;life.cleanup(()=>{state.handle=null;state.trace=null;state.traceQueue=[];state.last=0;state.lastSource=null;});
 const editable='input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]';
 const blocked=()=>!!document.activeElement?.matches(editable);
 function trace(type,value,at=performance.now()){if(state.trace)state.trace(type,value,at);else{state.traceQueue.push({type,value,at});if(state.traceQueue.length>100)state.traceQueue.shift();}}
 function signal(source){const now=performance.now();if(state.handle)state.handle(now,source);else{state.last=now;state.lastSource=source;}}
 life.on(window,'keydown',e=>{
  if(!['Enter','ArrowUp'].includes(e.key)||e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.composedPath().some(x=>x instanceof Element&&(x.id?.startsWith('bvr-')||x.id?.startsWith('deadfall-')||x.matches(editable)))||blocked()){trace('join-input-filtered',{source:e.key,reason:'editable-or-extension-focus'});return;}
  signal(e.key);
 },true);
 // Standard Gamepad mapping: button 12 is D-pad Up (Xbox, PlayStation etc.).
 // Poll only this one button, edge-triggered; no other buttons/axes are read.
 const held=new Map();
 // Keep frame-accurate edge detection while a standard controller is in use.
 // No recurring frame callback on a keyboard-only PC.
 let scheduled=false;
 function wake(){
  if(!scheduled){scheduled=true;life.raf(poll);}
 }
 function poll(){
  scheduled=false;
  try{
   if(typeof navigator.getGamepads==='function'){
    const present=new Set();let rising=false;
    for(const pad of navigator.getGamepads()||[]){
     if(!pad||pad.connected===false||pad.mapping!=='standard')continue;
     present.add(pad.index);const b=pad.buttons?.[12];const down=!!(b&&(b.pressed||b.value>=.5));
     if(down&&!held.get(pad.index))rising=true;held.set(pad.index,down);
    }
    for(const index of held.keys())if(!present.has(index))held.delete(index);
    if(rising){if(!document.hidden&&!blocked())signal('Gamepad D-pad UP');else trace('join-input-filtered',{source:'Gamepad D-pad UP',reason:'hidden-or-editable-focus'});}
   }
  }catch(_){held.clear();/* Keyboard still works. */}
  if(held.size)wake();
 }
 life.on(window,'gamepaddisconnected',e=>held.delete(e.gamepad.index));
 if(typeof navigator.getGamepads==='function'){
  life.on(window,'gamepadconnected',wake);
  wake(); // Discover pads which were already connected before this script ran.
 }
})();
