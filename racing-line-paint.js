/* World-space ribbon and markers, shared by the road and the Settings preview.
   Geometry is cached for one PB. The small projection buffers are reused. */
(function(root){
'use strict';
const Core=typeof module!=='undefined'?require('./racing-line.js'):root.DDRacingLine;
const styles=Core.styles;
const NEAR=.08;
function dashGap(speed){return 1.1+4*Math.min(1,Math.max(0,speed)/90);}
function combine(m,v,p){
 for(let i=0;i<16;i++){
  const row=i&12,col=i&3;
  m[i]=v[row]*p[col]+v[row+1]*p[col+4]+v[row+2]*p[col+8]+v[row+3]*p[col+12];
 }
}
// The rear end of the ribbon straddles several older samples. During
// acceleration, comparing today's speed with each of them causes a moving
// yellow sliver. Use one interpolated target at the car for the near band.
function nearCode(path,index,s,speedKmh,prior){
 let i=index;
 while(i>0&&path[i][5]>s&&!path[i-1][6])i--;
 while(i+1<path.length&&path[i+1][5]<=s&&!path[i+1][6])i++;
 const a=path[i],b=path[i+1];
 if(a[6]||!Number.isFinite(a[12]))return 3;
 const f=b&&!b[6]&&Number.isFinite(b[12])&&b[5]>a[5]?Math.max(0,Math.min(1,(s-a[5])/(b[5]-a[5]))):0;
 const target=f?a[12]+f*(b[12]-a[12]):a[12];
 const diff=speedKmh-target;
 if(prior===1&&diff<=4)return 1;
 if(prior===0&&diff>=2&&diff<=12)return 0;
 if(prior===2&&diff>11)return 2;
 return Core.speedCode(speedKmh,target);
}
function create(path,cfg){
 const world=new Float64Array(path.length*5);
 const radius=cfg.lineWidth/200,style=cfg.lineStyle;
 const arrows=style==='Arrows',pitch=arrows?5.5:8,offset=arrows?1.2:0;
 const bySpeed=cfg.lineColorMode==='Predictive speed';
 if(bySpeed)Core.predict(path,cfg.lineAnticipation);
 const colors=bySpeed?[cfg.lineCaution,cfg.lineSafe,cfg.lineExcess,'#b3c2d6']:
                        [cfg.lineCoast,cfg.lineGas,cfg.lineBrake,'#b3c2d6'];
 for(let i=0,j=0;i<path.length;i++,j+=5){
  const p=path[i];
  world[j]=p[1];world[j+1]=p[2];world[j+2]=p[3]+cfg.lineHeight/100;
  world[j+3]=p[8]*radius;world[j+4]=p[9]*radius;
 }
 // Clip-space center and half-width for each cross-section. Keep w until
 // the very last step so a low bumper camera can't open a gap at the bottom.
 const m=new Float64Array(16),strip=new Float64Array(224*6),poly=new Float64Array(452*3);
 let ctx,hw,hh,alpha,speedKmh,limit,s,first,last,count,cursor;
 function project(i){
  const a=i*5,b=(i-first)*6;
  const x=world[a],y=world[a+1],z=world[a+2],dx=world[a+3],dy=world[a+4];
  strip[b]=x*m[0]+y*m[4]+z*m[8]+m[12];
  strip[b+1]=x*m[1]+y*m[5]+z*m[9]+m[13];
  strip[b+2]=x*m[3]+y*m[7]+z*m[11]+m[15];
  strip[b+3]=dx*m[0]+dy*m[4];
  strip[b+4]=dx*m[1]+dy*m[5];
  strip[b+5]=dx*m[3]+dy*m[7];
 }
 function vertex(i,u){
  const a=(i-first)*6;
  poly[count++]=strip[a]+u*strip[a+3];
  poly[count++]=strip[a+1]+u*strip[a+4];
  poly[count++]=strip[a+2]+u*strip[a+5];
 }
 function at(distance,u){
  while(cursor<last-1&&path[cursor+1][5]<distance)cursor++;
  while(cursor>first&&path[cursor][5]>distance)cursor--;
  const p=path[cursor],q=path[cursor+1];
  const t=(distance-p[5])/(q[5]-p[5]||1);
  if(t<=0)return vertex(cursor,u);
  if(t>=1)return vertex(cursor+1,u);
  const a=(cursor-first)*6;
  for(let j=a;j<a+3;j++){
   const k=strip[j]+u*strip[j+3];
   poly[count++]=k+t*(strip[j+6]+u*strip[j+9]-k);
  }
 }
 function fill(code,fade,edges){
  ctx.beginPath();
  let j=count-3,w=poly[j+2];
  for(let i=0;i<count;i+=3){
   const z=poly[i+2];
   if((w<NEAR)!==(z<NEAR)){
    const k=(NEAR-w)/(z-w);
    ctx.lineTo((1+(poly[j]+k*(poly[i]-poly[j]))/NEAR)*hw,
               (1-(poly[j+1]+k*(poly[i+1]-poly[j+1]))/NEAR)*hh);
   }
   if(z>=NEAR)ctx.lineTo((1+poly[i]/z)*hw,(1-poly[i+1]/z)*hh);
   j=i;w=z;
  }
  ctx.closePath();ctx.globalAlpha=alpha*fade;ctx.fillStyle=colors[code];ctx.fill();
  if(edges){
   // Outline the two sides only. End caps create moving seams.
   ctx.beginPath();
   for(let i=0;i<count;i+=3){
    const z=poly[i+2];
    if(z<NEAR)continue;
    const x=(1+poly[i]/z)*hw,y=(1-poly[i+1]/z)*hh;
    if(!i||i===count/2||poly[i-1]<NEAR)ctx.moveTo(x,y);else ctx.lineTo(x,y);
   }
   ctx.lineWidth=1.1;ctx.strokeStyle='#132031';ctx.globalAlpha=alpha*fade*.6;ctx.stroke();
  }
 }
 function band(start,end,code,fade){
  count=0;
  at(start,-1);
  const from=cursor+(path[cursor+1][5]===start?2:1);
  let i=from;
  for(;i<last&&path[i][5]<end;i++)vertex(i,-1);
  at(end,-1);at(end,1);
  for(i--;i>=from;i--)vertex(i,1);
  at(start,1);
  fill(code,fade,true);
 }
 let near=3;
 function color(p){
  if(!bySpeed)return p[4];
  return p[5]<=s+4&&near!==3&&Number.isFinite(p[12])?near:Core.speedCode(speedKmh,p[12]);
 }
 function fadeAt(x){return Math.min(1,(limit-x+s)/Math.min(25,limit*.35));}
 function solid(start,end){
  let a=start,code=color(path[first]),fade=1;
  for(let i=first+1;i<=last;i++){
   const x=Math.min(end,path[i][5]),next=color(path[i]);
   if(x<=a){code=next;continue;}
   fade=fadeAt(x);
   if(x===end||next!==code||fade<1||fadeAt(path[i+1][5])<1){
    band(a,x,code,fade);
    a=x;code=next;
   }
   if(x===end)break;
  }
 }
 function markers(start,end){
  const len=arrows?2.7:pitch-dashGap(speedKmh/3.6);
  // Keep the marks anchored to the lap, even when the gaps change.
  const anchor=Math.floor((start-offset)/pitch)*pitch+offset;
  for(let x=anchor;x<end;x+=pitch){
   const y=x+len;
   if(y<=start||arrows&&(x<start||y>end))continue;
   const a=Math.max(start,x),b=Math.min(end,y),mid=(a+b)/2;
   while(cursor<last-1&&path[cursor+1][5]<mid)cursor++;
   const code=color(path[cursor]),fade=fadeAt(mid);
   if(!arrows){band(a,b,code,fade);continue;}
   count=0;
   at(x,-1);at(y,0);at(x,1);
   // Inset the two arms toward the base midpoint in clip space. The
   // centre stays open even when the path bends within one marker.
   for(let j=0;j<3;j++){
    const base=(poly[j]+poly[6+j])*.5;
    poly[9+j]=base+(poly[6+j]-base)*.62;
    poly[12+j]=base+(poly[3+j]-base)*.62;
    poly[15+j]=base+(poly[j]-base)*.62;
   }
   count=18;
   fill(code,fade,false);
  }
 }
 function draw(context,view,width,height,index,progress,opacity,distance,speed){
  if(opacity<=0||distance<=0)return;
  ctx=context;s=progress;alpha=opacity;limit=distance;speedKmh=speed*3.6;
  if(bySpeed)near=nearCode(path,index,s,speedKmh,near);
  combine(m,view.view,view.proj);
  const rect=view.rect;
  hw=width*(rect?rect[2]:1)*.5;hh=height*(rect?rect[3]:1)*.5;
  ctx.save();
  if(rect){
   ctx.translate(rect[0]*width,rect[1]*height);
   ctx.beginPath();ctx.rect(0,0,hw*2,hh*2);ctx.clip();
  }
  const start=s-1.2-(arrows?3:0);
  let i=index;
  while(i>0&&path[i][5]>start)i--;
  while(i<path.length&&i<index+220){
   if(path[i][5]-s>=limit)break;
   if(path[i][6]){
    if(cfg.lineAdaptive&&path[i][5]>=s)break;
    i++;continue;
   }
   first=cursor=i;
   while(i<path.length&&i<index+220&&i-first<224&&!path[i][6]&&path[i][5]-s<limit)project(i++);
   last=i-1;
   if(last<=first)continue;
   const from=Math.max(start,path[first][5]),to=path[last][5];
   if(to<=from)continue;
   if(style==='Solid')solid(from,to);
   else markers(from,to);
  }
  ctx.restore();ctx=null;
 }
 return {draw};
}
const api={create,styles,dashGap,nearCode};
if(typeof module!=='undefined')module.exports=api;else root.DDLinePainter=api;
})(globalThis);
