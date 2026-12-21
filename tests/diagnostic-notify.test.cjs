// Actual production callback, with controlled iframe lifecycle and failure injection.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'..','recorder.js'),'utf8');
const a=src.indexOf('let diagNotifyFailedFrame=null;'),b=src.indexOf('\nfunction diagnosticAction(',a);assert.ok(a>=0&&b>a);
let sent=[],errors=[];const ctx=vm.createContext({diagNotify:null,editorFrame:null,editorBaseline:null,editorOrigin:'chrome-extension://example',diagStatus:()=>({mode:'running'}),life:{active:true,report:e=>errors.push(e.message)}});vm.runInContext(src.slice(a,b),ctx);
const frame={isConnected:true,contentWindow:{postMessage:(data,origin)=>sent.push({data,origin})}};
ctx.diagNotify();ctx.editorFrame=frame;ctx.diagNotify();assert.equal(sent.length,0);
ctx.editorBaseline={};ctx.life.active=false;ctx.diagNotify();ctx.life.active=true;frame.isConnected=false;ctx.diagNotify();frame.isConnected=true;assert.equal(sent.length,0);
ctx.diagNotify('test');assert.equal(sent.length,1);assert.equal(sent[0].origin,ctx.editorOrigin);assert.equal(sent[0].data.notice,'test');assert.equal(sent[0].data.diagnostic.mode,'running');
frame.contentWindow=null;ctx.diagNotify();assert.equal(sent.length,1);
frame.contentWindow={postMessage:()=>{throw Error('test failure')}};ctx.diagNotify();ctx.diagNotify();assert.deepEqual(errors,['test failure']);
frame.contentWindow={postMessage:(data,origin)=>sent.push({data,origin})};ctx.diagNotify();assert.equal(sent.length,2);
frame.contentWindow={postMessage:()=>{throw Error('second failure')}};ctx.diagNotify();assert.deepEqual(errors,['test failure','second failure']);
ctx.editorFrame=null;ctx.diagNotify();assert.equal(sent.length,2);
console.log('PASS: diagnostic notification absent/loading/detached/inactive/null window, strict origin, errors contained and deduplicated, recovery');
