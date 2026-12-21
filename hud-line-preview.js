/* A short sample corner in Settings. It shares the live painter and needs
   no feed, saved run, camera subscription or background animation. */
(function(root){
'use strict';
let path;
function makePath(){
 const previewPath=[];
for(let i=0;i<=200;i++){
 const y=i*.75,x=-1.85*Math.sin(y/5.8)+Math.max(0,y-9)*.26;
 // Include a coast segment longer than a dash interval at every preview speed.
 const pedal=y<4?1:y<12?0:y<29?2:1;
 const kmh=y<32?210:y<57?210-(y-32)*3:Math.min(210,135+(y-57)*1.6);
 const p=previewPath.at(-1),t=p?p[0]+.75/(kmh/3.6):0;
 previewPath.push([t,x,y,0,pedal,y,false,pedal===1,kmh/3.6]);
}
 return root.DDRacingLine.prepare(previewPath);
}
const view={view:[1,0,0,0,0,0,1,0,0,1,0,0,0,-6,8,1],
 proj:[1.55,0,0,0,0,2.2,0,0,0,.68,1,1,0,0,-.5,0]};
function draw(canvas,v,kmh){
 path??=makePath();
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
 function gradient(y,end,startColor,endColor){
  const g=ctx.createLinearGradient(0,y,0,end);
  g.addColorStop(0,startColor);g.addColorStop(1,endColor);return g;
 }
 function point(p,dx){
  const z=p[2]+8;
  return [(1+1.55*(p[1]+dx)/z)*.5*w,(.32+2.2*6.32/z)*.5*h];
 }
 function stripe(l,r,color,from=0,to=path.length-1){
  ctx.fillStyle=color;ctx.beginPath();
  for(let i=from;i<=to;i++)ctx.lineTo(...point(path[i],l));
  for(let i=to;i>=from;i--)ctx.lineTo(...point(path[i],r));
  ctx.closePath();ctx.fill();
 }
 ctx.fillStyle=gradient(0,.27*h,'#1a2e50','#d78968');ctx.fillRect(0,0,w,h);
 ctx.fillStyle='#ffcf79';ctx.beginPath();ctx.arc(w*.71,h*.23,h*.09,0,Math.PI*2);ctx.fill();
 for(const [color,ridge] of [['#313d56',[.1,.15,.07,.19,.15,.23,.09,.16,.24,.14,.08]],
  ['#152636',[.16,.22,.11,.21,.23,.27,.25,.24,.2,.11,.14]]]){
  ctx.beginPath();ctx.moveTo(0,h);ridge.forEach((y,i)=>ctx.lineTo(i*w/10,y*h));
  ctx.lineTo(w,h);ctx.fillStyle=color;ctx.fill();
 }
 ctx.fillStyle=gradient(.29*h,h,'#233546','#13202a');
 ctx.fillRect(0,.29*h,w,.71*h);
 stripe(-5.4,5.4,gradient(.24*h,h,'#535965','#242f40'));
 for(const side of [-1,1]){
  stripe(side*5.25,side*5.4,'#a9b5b8');
  stripe(side*4.82,side*4.92,'#c7c9c3');
  for(let i=0;i<190;i+=8){
   stripe(side*5,side*5.34,'#bd6559',i,i+4);
   stripe(side*2.5,side*2.57,'#acb1b8',i,i+4);
  }
 }
 const painter=root.DDLinePainter.create(path,v);
 const limit=root.DDRacingLine.visibleDistance(path,0,view.view,v);
 painter.draw(ctx,view,w,h,0,0,v.lineOpacity/100,limit,kmh/3.6);
}
root.DDLinePreview={draw};
})(globalThis);
