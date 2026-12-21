'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const perf=require('../hud-performance.js'),line=require('../racing-line.js');
const painter=require('../racing-line-paint.js'),bar=require('../brake-bar.js');
const options=require('../hud-options.js');
const base={...perf.settings(),...line.settings()};
assert.equal(perf.selection(base),'Eco');
assert.equal(base.lineEnabled,false);
assert.equal(base.lineStyle,'Solid');
assert.equal(base.lineBarMode,'Full bar');
assert.equal(base.lineColorMode,'Reference inputs');
assert.equal(perf.settings({},false).deltaMode,'High');
assert.equal(perf.settings({},true).deltaMode,'Eco');
const old=line.settings({lineBarY:-20,lineAhead:160,lineGas:'#112233',lineWidth:120});
assert.equal(old.lineBarTop,.2);
assert.equal(old.lineAhead,80);
assert.equal(old.lineGas,'#112233');assert.equal(old.lineWidth,120);
assert.equal(line.settings({lineAhead:240}).lineAhead,240);
assert.equal(line.settings({lineBarTop:-10,lineBarX:2}).lineBarX,1);
assert.equal(line.settings({lineRate:1,lineResolution:400}).lineResolution,100);
assert.equal(line.settings({lineStyle:'not a style'}).lineStyle,'Solid');
for(const name of Object.keys(perf.presets)){
 const test={...base,lineWidth:155,lineBarTop:.12,lineEnabled:false};
 perf.apply(test,name);
 assert.equal(perf.selection(test),name);
 assert.equal(perf.selection({...perf.settings(test),...line.settings(test)}),name);
 assert.equal(test.lineBarTop,.12);assert.equal(test.lineWidth,155);
 assert.equal(test.lineEnabled,false);
 test.lineResolution=65;
 assert.equal(perf.selection(test),'Custom');
 perf.apply(test,'High',true);
 assert.equal(test.deltaMode,name);
 assert.equal(test.lineRate,60);assert.equal(test.lineAhead,160);
}
console.log('PASS Eco default, legacy migration, independent per-widget settings, custom budgets');

// Use the actual production renderer and count paints at 50 valid matches/s.
const src=fs.readFileSync(require.resolve('../recorder.js'),'utf8');
const code=src.slice(src.indexOf('function showDelta('),src.indexOf('function traceDeltaPaint('));
assert.ok(src.includes('match=cmp.stepper(0)'));
for(const [deltaMode,n] of [['Eco',10],['Medium',17],['High',50]]){
 const el={style:{},classList:{contains:()=>false,toggle(){}}};
 const g={mode:'running',DDPerformance:perf,displayBudget:{deltaMode},design:{dscale:1},masterOpacity:100,
  hudHidden:false,lastPaint:-Infinity,bar:el,B:()=>el,hasDeltaOffset:()=>false,visual:{},count:0,
  tint:()=>'',clamp:a=>a,df:String,DDVisual:{effect(){}},traceDeltaPaint(){g.count++}};
 vm.runInNewContext(code,g);
 for(let i=0;i<50;i++){
  g.showDelta(.013*i,i*20);
  assert.equal(g.displayedDelta,.013*i);
 }
 assert.equal(g.count,n);
 g.showDelta(1.233,981,true);assert.equal(g.count,n+1);
 g.hudHidden=true;g.showDelta(5,2000);assert.equal(g.count,n+1);
}
console.log('PASS all reference updates kept, budgets affect paints only, forced finish and hidden delta');

const fake={points:[]};
for(let i=0;i<=120;i++)fake.points.push([i*.1,0,i*4,0,i<50?60:Math.max(30,60-(i-50)*4),0,0]);
const path=line.prepare(line.compact(fake));
assert.equal(line.acquire(path,[0,320,0]),80);
assert.equal(line.acquire(path,[0,320,22]),-1);
line.predict(path,.6);
assert.equal(path[42][12],216);
assert.ok(path[48][12]<210,'slowing is signalled before the drop');
assert.equal(line.speedCode(216,path[46][12]),2);
assert.equal(line.speedCode(160,160),1);
assert.equal(line.speedCode(163,160),1);
assert.equal(line.speedCode(164,160),0);
assert.equal(line.speedCode(172,160),0);
assert.equal(line.speedCode(173,160),2);
assert.equal(line.speedCode(173,null),3);
path[50][6]=2;line.predict(path,1);
assert.equal(path[49][12],216);assert.equal(path[50][12],null);
path[50][6]=false;
for(const pb of require('../default-references.json')){
 const snapshot=JSON.stringify(pb);
 const track=line.prepare(line.compact(pb));
 for(const lead of [.2,.6,1.2]){
  line.predict(track,lead);
  for(let i=0;i<track.length;i++){
   let target=null;
   for(let j=i;j<track.length&&track[j][0]<=track[i][0]+lead&&!track[j][6];j++){
    if(!Number.isFinite(track[j][11]))break;
    target=Math.min(target??Infinity,track[j][11]*3.6);
   }
   assert.equal(track[i][12],target);
  }
 }
 assert.equal(snapshot,JSON.stringify(pb));
}
console.log('PASS predictive speed, early braking, missing signal, jumps, original PBs untouched');
const zone={start:200,entry:240,target:155,apex:280,end:300};
const timer={...base,lineEnabled:true,lineBarMode:'Countdown only'};
const tr=bar.tracker([zone,{...zone,start:440,end:520}],timer);
assert.equal(tr.read(99,50),null);
assert.equal(tr.read(100,50).countdown,1);
const half=tr.read(150,50);assert.equal(half.countdown,.5);
assert.ok(!('state'in half)&&!('band'in half)&&!('marker'in half));
assert.equal(tr.read(200,40).flash,1);assert.equal(tr.read(210,40),null);
assert.equal(tr.read(340,50).countdown,1);assert.equal(tr.read(600,50),null);
assert.equal(tr.read(150,50).countdown,.5);
assert.equal(bar.tracker([zone],{...timer,lineBar:false}).count,0);
let ink=0;
bar.draw({save(){},restore(){},translate(){},scale(){},beginPath(){},roundRect(x,y,w,h){assert.equal(w,136);assert.equal(h,4)},fill(){ink++}},half,timer,0,0,1,false);
assert.equal(ink,1);
const fields=options.groups('racingLine',timer).flatMap(g=>g.fields);
assert.ok(fields.includes('lineLead')&&fields.includes('lineBarMode'));
for(const name of ['lineNumber','lineTolerance','lineGreen','lineBarY'])assert.ok(!fields.includes(name));
assert.equal(bar.layout({...timer,lineBarX:.72,lineBarTop:.62},1600,900).x,1152);
console.log('PASS countdown-only draws one strip, no target/needle, reverse and exit, position');
assert.deepEqual(painter.styles,['Solid','Dynamic dashes','Arrows']);
assert.ok(painter.dashGap(20)<painter.dashGap(50)&&painter.dashGap(50)<painter.dashGap(90));
const camera={view:[1,0,0,0,0,0,1,0,0,1,0,0,0,-1.2,-1.5,1],
 proj:[1,0,0,0,0,2,0,0,0,0,1,1,0,0,0,0]};
for(const style of painter.styles){
 let fills=0;
 const point=(x,y)=>assert.ok(Number.isFinite(x)&&Number.isFinite(y));
 const ctx={beginPath(){},closePath(){},save(){},restore(){},moveTo:point,lineTo:point,stroke(){},fill(){fills++}};
 for(const lineColorMode of ['Reference inputs','Predictive speed']){
  const draw=painter.create(path,{...base,lineStyle:style,lineColorMode}).draw;
  draw(ctx,camera,1280,720,0,0,0,80,40);assert.equal(fills,0);
  draw(ctx,camera,1280,720,0,0,1,80,40);assert.ok(fills>0);
  fills=0;
 }
}
console.log('PASS three styles in both color modes and zero launch opacity');

// The red cue has a fixed readable duration at any road speed, independently
// of the bar opacity. A zero-opacity widget consumes no tracking work.
const cfg={...timer,lineCountdownText:true,lineTextOpacity:65,lineTextFont:'Impact',lineBarOpacity:30};
const track=bar.tracker([zone],cfg);
const countdown=track.read(149,50,null,0);
const warning=track.read(200,50,countdown.zone,1020);
assert.ok(warning.brake);
const held=track.read(215,50,zone,1360);
assert.ok(held.brake&&held.textOnly);
assert.equal(track.read(224,50,zone,1470),null);
const stack=[],inkText=[],inkBars=[];
const canvas={globalAlpha:.8,save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
 translate(){},scale(){},beginPath(){},roundRect(){},strokeText(){},
 fillText(t,x,y){inkText.push([t,x,y,this.globalAlpha,this.fillStyle,this.font])},
 fill(){inkBars.push(this.globalAlpha)}};
bar.draw(canvas,countdown,cfg,0,0,1,false);
assert.equal(inkText[0][0],'1.1');assert.equal(inkText[0][1],0);assert.ok(inkText[0][2]>2);
assert.equal(inkText[0][3],.52);assert.match(inkText[0][5],/26px Impact/);
assert.equal(inkBars[0],.24);
bar.draw(canvas,warning,cfg,0,0,1,true);
assert.equal(inkText[1][0],'BRAKE');assert.equal(inkText[1][4],'#ff394e');
bar.draw(canvas,held,cfg,0,0,1,false);
assert.equal(inkText.length,3);assert.equal(inkBars.length,2);
assert.equal(canvas.globalAlpha,.8);
assert.equal(bar.tracker([zone],{...cfg,lineBarOpacity:0,lineTextOpacity:0}).count,0);
bar.draw(canvas,countdown,{...cfg,lineBarOpacity:0},0,0,1,false);
assert.equal(inkText.length,4);assert.equal(inkBars.length,2);
for(const lineBarMode of ['Full bar','Countdown only']){
 const big={...cfg,lineBarMode,lineBarTop:1,lineBarX:1,lineBarSize:160,lineTextSize:64};
 const {above,below}=bar.bounds(big);
 for(const [w,h] of [[320,130],[1366,768],[5120,1440]]){
  const pos=bar.layout(big,w,h);
  assert.ok(pos.y+below*pos.scale<=h+.001&&pos.y-above*pos.scale>=0);
  assert.ok(pos.x+152*pos.scale<=w+.001);
 }
}
console.log('PASS centered tenths, 450 ms BRAKE cue, zero/independent opacity and edge clamping');

// No line-specific work while idle. In-flight answers must not resurrect
// the camera, and changing a preference while disabled must not load a lap.
(async()=>{
 const subscriptions=new Set(),timers=new Set(),pending=new Set();
 const events=[],errors=[];
 let change,cleanup,resolvePending,requests=0,sessions=0,now=1;
 const context={window:{addEventListener(k,f){subscriptions.add(f)},removeEventListener(k,f){subscriptions.delete(f)},
  postMessage(m){events.push(m.nfsu2)}},document:{hidden:false},location:{origin:'https://test.invalid'},
  DDRacingLine:line,DDBrakeBar:bar,DDLinePainter:painter,performance:{now:()=>now},console};
 vm.runInNewContext(fs.readFileSync(require.resolve('../racing-line-view.js'),'utf8'),context);
 const life={active:true,guard:f=>f,report:e=>errors.push(String(e)),storageOn:f=>change=f,
  cleanup:f=>cleanup=f,get:async()=>({}),send:()=>{requests++;return new Promise(cb=>resolvePending=cb)},
  interval(fn){timers.add(fn);return fn},cancelInterval:id=>timers.delete(id),
  raf(fn){pending.add(fn);return fn},cancelRaf:id=>pending.delete(id)};
 let enabled=false;
 const app=context.DDRacingLineView.install(life,()=>{
  sessions++;
  return enabled?{id:'pb',car:'COROLLA',direction:'uphill',opacity:1}:null;
 });
 await new Promise(setImmediate);
 const set=(on,rate)=>change({ddRacingLine:{newValue:{lineEnabled:on,lineRate:rate}}},'local');
 const drive=(hidden=false)=>app.sample?.({track:7007,carModel:'COROLLA',pos:[0,0,0],state:{world:true,menu:hidden},speed:20},++now);
 const idle=()=>{assert.equal(subscriptions.size+timers.size+pending.size,0);assert.equal(app.status().listening,false)};
 set(false,60);for(let n=0;n<100;n++)drive();
 idle();assert.equal(requests+events.length+sessions,0);
 set(true,30);drive();idle();assert.equal(requests,0);
 enabled=true;drive(true);idle();assert.equal(requests,0);
 drive();assert.equal(requests,1);idle();
 set(false,30);resolvePending({path:line.compact(fake)});
 await new Promise(setImmediate);
 idle();assert.equal(app.status().samples,0);assert.equal(events.length,0);
 for(let i=0;i<5;i++){
  set(true,60);drive();resolvePending({path:line.compact(fake)});
  await new Promise(setImmediate);
  assert.equal(subscriptions.size,1);assert.equal(timers.size,1);
  [...subscriptions][0]({source:context.window,origin:context.location.origin,data:{...camera,nfsu2:'view',state:{world:true}}});
  assert.equal(pending.size,1);
  set(false,30);idle();assert.equal(app.status().samples,0);
 }
 assert.deepEqual(errors,[]);assert.equal(events.length,5);assert.ok(events.every(e=>e==='view-on'));
 cleanup();idle();
 console.log('PASS no PB request or camera work while disabled, late response ignored, five start/stop cycles with no leaked listeners, timers or frames');
})().catch(err=>{console.error(err);process.exitCode=1});
