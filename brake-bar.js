/* One horizontal speed scale per corner. Distances in m, live input in m/s.
   The reference, deadband and minimum drop always use km/h, even on an MPH HUD. */
(function(root){
'use strict';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const fonts={Mono:'ui-monospace,Consolas,monospace',System:'system-ui,sans-serif',Arial:'Arial,sans-serif',Condensed:'"Arial Narrow",Arial,sans-serif',Impact:'Impact,sans-serif'};
const hasText=cfg=>cfg.lineCountdownText&&cfg.lineTextOpacity>0;
const onlyTimer=cfg=>cfg.lineBarMode==='Countdown only'||cfg.lineBarOpacity===0;
const CUE_MS=450;
function progress(p,pos){
 const along=(pos[0]-p[1])*p[9]-(pos[1]-p[2])*p[8];
 return p[5]+clamp(along,-8,8);
}
function frame(zones,s,speed,cfg,held=null,first=0){
 if(!cfg.lineBar||!Number.isFinite(s)||!(speed>=0))return null;
 for(let i=first;i<zones.length;i++){
  const z=zones[i];
  const drop=z.entry-z.target;
  if(s>=z.end||drop<=cfg.lineDrop+1e-7)continue;
  const distance=z.start-s;
  const lead=distance/Math.max(1,speed);
  if(distance>0&&z!==held&&(speed<1||lead>cfg.lineLead))return null;
  if(onlyTimer(cfg)){
   if(distance<=-10)continue;
   return {zone:z,countdown:clamp(lead/cfg.lineLead,0,1),
    flash:distance<=0?clamp(1+distance/10,0,1):0};
  }
  const delta=speed*3.6-z.target;
  const tol=cfg.lineTolerance,unit=.72/Math.max(drop,4*tol);
  const state=Math.abs(delta)<=tol+1e-7?'hit':delta>0?'fast':'slow';
  return {zone:z,state,marker:clamp(.25+delta*unit,0,1),band:tol*unit,
    countdown:clamp(lead/cfg.lineLead,0,1),
    flash:distance<=0?clamp(1+distance/10,0,1):0,
    alpha:clamp((z.end-s)/Math.min(10,z.end-z.apex),0,1)};
 }
 return null;
}
// Cache the relevant zones once. The common path visits just the next
// braking point. Move the cursor back if the driver reverses or resets.
function tracker(all,cfg){
 const text=hasText(cfg);
 const list=cfg.lineBar&&(cfg.lineBarOpacity>0||text)?all.filter(z=>z.entry-z.target>cfg.lineDrop+1e-7):[];
 let first=0,cue=null,until=-Infinity;
 const passed=onlyTimer(cfg)?(z,s)=>s>=z.start+10:(z,s)=>s>=z.end;
 return {count:list.length,read(s,speed,held,now){
  while(first>0&&!passed(list[first-1],s))first--;
  while(first<list.length&&passed(list[first],s))first++;
  let f=frame(list,s,speed,cfg,held,first);
  if(!text)return f;
  if(f?.countdown>0){cue=null;return f;}
  // Use the display clock, not a timer or a new telemetry loop. A fast
  // car can pass the whole 10 m strip in much less than a readable flash.
  const at=f?.flash>0?f.zone:held;
  if(at&&at!==cue&&s>=at.start&&s<at.start+16&&s<at.end){
   cue=at;until=now+CUE_MS;
  }
  if(cue&&now<until&&s>=cue.start&&s<cue.end){
   f??={zone:cue,textOnly:true};
   f.brake=true;
  }
  return f;
 }};
}
function bounds(cfg){
 const timer=cfg.lineBarMode==='Countdown only';
 const above=timer?15:50,base=timer?15:30;
 const below=hasText(cfg)?base+Math.ceil(cfg.lineTextSize*1.3)+4:base;
 return {above,below};
}
// Logical CSS pixels. This is shared by the editor and every render scale.
function layout(cfg,width,height){
 const {above,below}=bounds(cfg);
 const scale=Math.min(width/320,height/(above+below+4),Math.max(.7,Math.min(width/1280,height/720))*cfg.lineBarSize/100);
 const x=clamp(width*cfg.lineBarX,152*scale,width-152*scale);
 const y=clamp(height*cfg.lineBarTop,above*scale,height-below*scale);
 return {x,y,scale};
}
function drawText(ctx,f,cfg,x,y,scale){
 const text=f.brake?'BRAKE':(Math.max(1,Math.ceil(f.countdown*cfg.lineLead*10-1e-7))/10).toFixed(1);
 const fontSize=cfg.lineTextSize;
 const baseline=(cfg.lineBarMode==='Countdown only'?9:27)+fontSize*.6;
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 ctx.globalAlpha*=cfg.lineTextOpacity/100;
 ctx.font='bold '+fontSize+'px '+fonts[cfg.lineTextFont];
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
 ctx.lineWidth=Math.max(2,fontSize*.12);ctx.strokeStyle='#0a101ecc';
 ctx.strokeText(text,0,baseline,286);
 ctx.fillStyle=f.brake?'#ff394e':cfg.lineTextColor;
 ctx.fillText(text,0,baseline,286);
 ctx.restore();
}
function draw(ctx,f,cfg,x,y,scale,mph){
 if(hasText(cfg)&&(f.countdown>0||f.brake))drawText(ctx,f,cfg,x,y,scale);
 if(f.textOnly||cfg.lineBarOpacity===0)return;
 const left=-136,width=272,center=left+width*.25;
 if(cfg.lineBarMode==='Countdown only'){
  const remaining=f.countdown>0?f.countdown:1;
  ctx.save();
  ctx.translate(x,y);ctx.scale(scale,scale);
  ctx.globalAlpha*=cfg.lineBarOpacity/100*(f.countdown?1:f.flash);
  box(left+width*(1-remaining),-2,width*remaining,4,2,f.countdown?cfg.lineSlow:cfg.lineFast);
  ctx.restore();return;
 }
 const hit=f.state==='hit',color=hit?cfg.lineGreen:f.state==='slow'?cfg.lineSlow:cfg.lineFast;
 const marker=left+width*f.marker,half=width*f.band;
 ctx.save();
 ctx.translate(x,y);ctx.scale(scale,scale);
 ctx.globalAlpha*=f.alpha*cfg.lineBarOpacity/100;
 function box(x,y,w,h,r,fill){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
 }
 // Green remains fixed. A single moving pointer is the live speed.
 box(left-9,-14,width+18,28,8,'rgba(7,13,22,.89)');
 box(left,-6,width,12,3,'#334254');
 if(hit){ctx.shadowBlur=14*scale;ctx.shadowColor=cfg.lineGreen;}
 box(center-half,-8,2*half,16,2,cfg.lineGreen);
 ctx.shadowBlur=0;
 box(center-1,-10,2,20,1,'#ffffff');
 if(f.countdown>0){
  const length=width*f.countdown;
  box(left+width-length,17,length,4,2,cfg.lineSlow);
 }else if(f.flash>0){
  ctx.save();ctx.globalAlpha*=f.flash;
  box(left,17,width,4,2,cfg.lineFast);ctx.restore();
 }
 if(cfg.lineNumber){
  box(center-27,-43,54,27,6,'rgba(7,13,22,.92)');
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold 21px system-ui, sans-serif';ctx.fillStyle=cfg.lineGreen;
  ctx.fillText(String(Math.round(f.zone.target/(mph?1.609344:1))),center,-30);
 }
 ctx.beginPath();ctx.moveTo(marker-7,-11);ctx.lineTo(marker+7,-11);
 ctx.lineTo(marker+3,-2);ctx.lineTo(marker+3,10);ctx.lineTo(marker-3,10);
 ctx.lineTo(marker-3,-2);ctx.closePath();
 ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#07101c';ctx.stroke();
 ctx.strokeStyle='#fff';ctx.lineWidth=1.6;ctx.stroke();
 ctx.fillStyle=color;ctx.fill();
 ctx.restore();
}
const api={progress,frame,bounds,layout,draw,tracker,CUE_MS};
if(typeof module!=='undefined')module.exports=api;else root.DDBrakeBar=api;
})(globalThis);
