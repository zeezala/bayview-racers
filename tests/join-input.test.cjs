const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require.resolve('../join-input.js'),'utf8');
for(const atLoad of [false,true]){
 const listeners={},queue=[],log=[];
 const pad={index:0,connected:true,mapping:'standard',buttons:[]};
 const button=pad.buttons[12]={pressed:false,value:0};
 let pads=atLoad?[pad]:[],calls=0;
 const ctx=vm.createContext({
  window:{},document:{hidden:false},performance:{now:()=>100},
  navigator:{getGamepads(){calls++;return pads}},
  DDLifecycle:{check:()=>true,cleanup(){},on(_,event,fn){listeners[event]=fn},raf(fn){queue.push(fn)}}
 });
 vm.runInContext(code,ctx);
 ctx.__ddJoinInput.handle=(_,source)=>log.push(source);
 function frame(){assert.equal(queue.length,1);queue.shift()()}
 frame();
 assert.equal(calls,1);
 if(!atLoad)assert.equal(queue.length,0);
 pads=[pad];
 listeners.gamepadconnected({gamepad:pad});
 listeners.gamepadconnected({gamepad:pad});
 button.pressed=true;frame();frame();
 assert.deepEqual(log,['Gamepad D-pad UP']);
 button.pressed=false;frame();
 button.value=1;frame();
 assert.equal(log.length,2);
 pads=[];listeners.gamepaddisconnected({gamepad:pad});frame();
 assert.equal(queue.length,0);
 pads=[pad];listeners.gamepadconnected({gamepad:pad});frame();
 assert.equal(log.length,3);
 listeners.keydown({key:'Enter',composedPath:()=>[]});
 assert.equal(log.at(-1),'Enter');
}
console.log('PASS gamepad discovery, idle, held button, reconnect and keyboard');
