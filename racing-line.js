/* Compact, read-only view of a saved lap. Seconds for path points, ms for feed rows. */
(function(root){
'use strict';
const styles=['Solid','Dynamic dashes','Arrows'];
const defaults={
 lineEnabled:false,lineWidth:95,lineOpacity:80,lineAhead:80,lineHeight:-32,
 lineRate:30,lineResolution:70,lineStyle:'Solid',lineColorMode:'Reference inputs',lineAnticipation:.6,
 lineSafe:'#36ed8c',lineCaution:'#ffd451',lineExcess:'#ff394e',
 linePalette:2,lineGas:'#36ed8c',lineBrake:'#ff394e',lineCoast:'#b0b0b0',
 lineDynamic:true,lineStraight:22,lineWarning:2.5,lineAdaptive:true,
 lineBar:true,lineBarMode:'Full bar',lineDrop:20,lineTolerance:5,lineLead:2,lineNumber:true,
 lineBarOpacity:100,lineCountdownText:false,lineTextSize:26,lineTextFont:'Mono',
 lineTextOpacity:100,lineTextColor:'#ffffff',lineBarSize:100,lineBarX:.5,lineBarTop:.4,lineGreen:'#67fa89',lineFast:'#ff445a',lineSlow:'#ff9f3c'
};
function settings(input={}){
 const out={...defaults};
 for(const k of ['lineEnabled','lineDynamic','lineAdaptive','lineBar','lineNumber','lineCountdownText'])if(typeof input?.[k]==='boolean')out[k]=input[k];
 for(const k of ['lineTextColor','lineSafe','lineCaution','lineExcess','lineGas','lineBrake','lineCoast','lineGreen','lineFast','lineSlow'])if(/^#[a-f0-9]{6}$/i.test(input?.[k]))out[k]=input[k];
 // Older builds saved all three default colors when the line was enabled.
 // Only migrate that exact palette. A new explicit yellow stays yellow.
 if(input?.linePalette==null&&input?.lineGas==='#36ed8c'&&input?.lineBrake==='#ff394e'&&input?.lineCoast==='#ffd451'){
  out.lineCoast=defaults.lineCoast;
 }
 for(const [k,min,max] of [['lineWidth',25,240],['lineOpacity',10,100],['lineAhead',60,300],
   ['lineHeight',-100,50],['lineStraight',0,100],['lineDrop',5,100],['lineTolerance',1,15],['lineBarSize',60,160],
   ['lineBarOpacity',0,100],['lineTextOpacity',0,100],['lineTextSize',12,64],['lineRate',15,60],['lineResolution',50,100]]){
  if(Number.isFinite(input?.[k]))out[k]=Math.max(min,Math.min(max,k==='lineDrop'||k==='lineTolerance'?input[k]:Math.round(input[k])));
 }
 // Older builds stored a vertical offset relative to 40% of the screen.
 if(Number.isFinite(input?.lineBarY))out.lineBarTop=.4+Math.max(-25,Math.min(25,input.lineBarY))/100;
 for(const k of ['lineBarX','lineBarTop'])if(Number.isFinite(input?.[k]))out[k]=Math.max(0,Math.min(1,input[k]));
 // Migrate the former stock distance to Eco. Keep individually tuned distances.
 if(input?.lineRate==null&&input?.lineAhead===160)out.lineAhead=defaults.lineAhead;
 if(styles.includes(input?.lineStyle))out.lineStyle=input.lineStyle;
 if(['Mono','System','Arial','Condensed','Impact'].includes(input?.lineTextFont))out.lineTextFont=input.lineTextFont;
 if(input?.lineBarMode==='Countdown only')out.lineBarMode=input.lineBarMode;
 if(input?.lineColorMode==='Predictive speed')out.lineColorMode=input.lineColorMode;
 if(Number.isFinite(input?.lineAnticipation))out.lineAnticipation=Math.max(.2,Math.min(1.2,input.lineAnticipation));
 if(Number.isFinite(input?.lineLead))out.lineLead=Math.max(1,Math.min(3,input.lineLead));
 if(Number.isFinite(input?.lineWarning))out.lineWarning=Math.max(1,Math.min(5,input.lineWarning));
 return out;
}
// Codes: 0 coast, 1 throttle, 2 brake, 3 no reliable input. A gap isn't a lift.
function compact(run,zones=null){
 const detector=zones?zoneDetector(zones):null;
 const cols=run.telemetryColumns||[], ti=cols.indexOf('receivedMs'),
       gi=cols.indexOf('throttle'),bi=cols.indexOf('brake'),hi=cols.indexOf('impacts');
 let feed=[],last=-Infinity;
 if(ti>=0&&gi>=0&&bi>=0)for(const r of run.telemetry||[]){
  if(Number.isFinite(r?.[ti])&&r[ti]>=last){feed.push(r);last=r[ti];}
 }
 const path=[],pts=run.points;
 let j=0,s=0,previous=null;
 for(let i=0;i<pts.length;i++){
  const p=pts[i],t=p[0]*1000;
  while(j+1<feed.length&&Math.abs(feed[j+1][ti]-t)<Math.abs(feed[j][ti]-t))j++;
  const r=feed[j],gas=r?.[gi],brake=r?.[bi];
  const known=r&&Math.abs(r[ti]-t)<=150&&Number.isFinite(gas)&&Number.isFinite(brake);
  const pedal=!known?3:brake>.1?2:gas>.1?1:0;
  const step=previous?Math.hypot(p[1]-previous[1],p[2]-previous[2],p[3]-previous[3]):0;
  const gap=previous&&(p[0]-previous[0]>.4||step>24||p[6]!==previous[6]);
  s+=step;
  const q=path.at(-1),air=!!p[5];
  // Retain every transition, not just regularly spaced positions.
  detector?.sample(p,s,pedal,air||gap,r?.[hi]);
  if(q&&gap)q[6]=2; // Distinguish a hard break from contact jitter.
  if(!q||gap||s-q[5]>=2.25||pedal!==q[4]||air!==!!previous?.[5]||i===pts.length-1)
   path.push([p[0],p[1],p[2],p[3],pedal,s,air,known&&gas>=.95&&pedal===1,Number.isFinite(p[4])?p[4]:null]);
  else if(!known||gas<.95)q[7]=false;
  previous=p;
 }
 detector?.close();
 return path;
}
function prepare(path){
 // Smooth only very short, flat airborne flags on an otherwise continuous
 // road. Never bridge recording gaps, resets or a sustained jump.
 for(let i=1;i<path.length-1;i++){
  if(path[i][6]!==true||path[i-1][6])continue;
  const first=i;
  while(i<path.length&&path[i][6]===true)i++;
  if(!path[i]||path[i][6]||path[i][0]-path[first][0]>.12)continue;
  const a=path[first-1],b=path[i];
  let flat=true;
  for(let j=first;j<i;j++){
   const p=path[j],t=(p[5]-a[5])/(b[5]-a[5]||1);
   if(Math.abs(p[3]-a[3]-t*(b[3]-a[3]))>.12)flat=false;
  }
  if(flat)for(let j=first;j<i;j++)path[j][6]=false;
 }
 // Precompute road normals and the next sustained lift or brake zone.
 let next=Infinity,end=Infinity,after=Infinity;
 for(let i=path.length-1;i>=0;i--){
  const p=path[i],a=path[i-1]||p,b=path[i+1]||p;
  const dx=b[1]-a[1],dy=b[2]-a[2],len=Math.hypot(dx,dy)||1;
  if(p.length<11)p[11]=p[8]??null; // saved speed in m/s before repurposing the wire slots
  p[8]=-dy/len;p[9]=dx/len;
  if(b[4]!==p[4]||b===p){end=b[0];after=next;}
  if(p[4]===2||p[4]===0&&end-p[0]>=.16)next=p[5];
  else if(p[4]===0)next=after;
  p[10]=next-p[5];
 }
 return path;
}
// A sliding minimum of the PB speed (km/h) from this point through the
// selected lead time. Prepared once, never across missing samples or jumps.
function predict(path,lead){
 const queue=new Int32Array(path.length);
 let head=0,tail=0;
 for(let i=path.length-1;i>=0;i--){
  const p=path[i];
  if(p[6]||!Number.isFinite(p[11])||p[11]<0){
   head=tail=0;p[12]=null;continue;
  }
  while(head<tail&&path[queue[head]][0]>p[0]+lead)head++;
  while(head<tail&&path[queue[tail-1]][11]>=p[11])tail--;
  queue[tail++]=i;
  p[12]=path[queue[head]][11]*3.6;
 }
 return path;
}
function speedCode(speedKmh,target){
 if(!Number.isFinite(target)||!Number.isFinite(speedKmh))return 3;
 const excess=speedKmh-target;
 return excess>12?2:excess>3?0:1;
}
function acquire(path,pos){
 let nearest=-1,distance=35*35;
 for(let i=0;i<path.length;i++){
  const p=path[i],dz=p[3]-pos[2];
  if(Math.abs(dz)>12||p[6])continue;
  const d=(p[1]-pos[0])**2+(p[2]-pos[1])**2+dz*dz;
  if(d<distance){nearest=i;distance=d;}
 }
 return nearest;
}
function locate(path,pos,index,refTime){
 if(!pos||pos.length<3||!Number.isFinite(pos[0])||!Number.isFinite(pos[1])||!Number.isFinite(pos[2]))return -1;
 if(Number.isFinite(refTime)){
  let lo=0,hi=path.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(path[mid][0]<refTime)lo=mid+1;else hi=mid;}
  index=lo;
 }
 const start=path[index][5];
 let i=index,dist=35*35,best=-1;
 while(i>0&&path[i-1][5]>=start-30)i--;
 for(;i<path.length&&path[i][5]<=start+110;i++){
  const p=path[i],dz=p[3]-pos[2];
  if(Math.abs(dz)>12)continue;
  const d=(p[1]-pos[0])**2+(p[2]-pos[1])**2+dz*dz;
  if(d<dist){best=i;dist=d;}
 }
 return best;
}
// The grid slot may be offset from the PB. In the first 200 m scale
// the existing opacity, including full-throttle dimming, by race progress.
function launchOpacity(metres){
 return Math.max(0,Math.min(1,metres/200));
}
function brightness(p,speed,cfg){
 if(!cfg.lineDynamic||!p[7]||speed<15)return 1;
 const seconds=p[10]/speed,lead=cfg.lineWarning,min=cfg.lineStraight/100;
 return min+(1-min)*Math.max(0,Math.min(1,(lead-seconds)/(.6*lead)));
}
// Work on original samples in the worker, before thinning the ribbon. The
// start and apex are distances along this particular lap, never live timers.
function zoneDetector(out){
 let active=null,priorTime=null,priorImpacts=null,priorSpeed=0,lastHit=-Infinity;
 function close(){
  if(!active)return;
  const {start,entry,target,apex,held,exit}=active;
  if(held>=.12&&apex>start&&entry>target&&target>0)
   out.push({start,entry,target,apex,end:Math.max(exit,apex+Math.max(10,target/3.6*.42))});
  active=null;
 }
 function sample(p,s,pedal,broken,impacts){
  const t=p[0],speed=p[4]*3.6;
  const hit=Number.isFinite(impacts)&&Number.isFinite(priorImpacts)&&impacts>priorImpacts;
  priorImpacts=impacts;
  const dt=t-priorTime;priorTime=t;
  // A single light contact is common on kerbs. Ignore an abrupt loss of
  // speed on impact and stop tracking when a wall is taking off speed.
  const collision=hit&&(priorSpeed-speed>Math.max(5,dt*140)||t-lastHit<.5);
  priorSpeed=speed;
  if(hit)lastHit=t;
  if(pedal===3||broken||collision||!Number.isFinite(speed)||speed<0){
   // Never infer a braking target from a jump, crash, reset or missing input.
   close();return;
  }
  if(active){
   const since=t-active.lastBrake;
   if(since>1.5||t-active.time>8||t-active.minAt>.15&&speed>active.target+4||
      since>.65&&t-active.minAt>.4)close();
  }
  if(!active&&pedal===2){
   active={time:t,lastBrake:t,start:s,entry:speed,target:speed,minAt:t,apex:s,exit:s,held:0};
  }
  if(!active)return;
  if(pedal===2){
   if(dt>0&&dt<=.25&&t>active.time&&t-active.lastBrake<=dt+.0001)active.held+=dt;
   active.lastBrake=t;
  }
  if(speed<active.target){active.target=speed;active.minAt=t;active.apex=s;}
  active.exit=s;
 }
 return {sample,close};
}
// Stop the ribbon at a likely crest or blind bend. Only the reference's
// elevation profile is known, not walls or the game's depth buffer.
function visibleDistance(path,index,view,cfg){
 if(!cfg.lineAdaptive)return cfg.lineAhead;
 const origin=path[index],s=origin[5],limit=cfg.lineAhead;
 const cx=-(view[12]*view[0]+view[13]*view[1]+view[14]*view[2]);
 const cy=-(view[12]*view[4]+view[13]*view[5]+view[14]*view[6]);
 const cz=-(view[12]*view[8]+view[13]*view[9]+view[14]*view[10]);
 let horizon=-Infinity,crest=limit,tx=0,ty=0;
 for(let i=index;i<path.length&&i<index+220;i++){
  const p=path[i],dist=p[5]-s;
  if(dist>limit)break;
  if(dist<3)continue;
  if(p[6])return dist;
  const dx=p[1]-origin[1],dy=p[2]-origin[2];
  const r=Math.hypot(p[1]-cx,p[2]-cy);
  if(r<2)continue;
  const slope=(p[3]+cfg.lineHeight/100-cz)/r;
  if(slope>horizon){horizon=slope;crest=dist;}
  else if(dist-crest>=4&&(horizon-slope)*r>.26)return Math.max(16,crest);
  if(!tx&&!ty&&dist>=8){
   const len=Math.hypot(dx,dy)||1;
   tx=dx/len;ty=dy/len;
  }
  // Heading change as well as lateral displacement avoids cutting off
  // near-straight roads when the car is offset from the old line.
  if(dist>=22){
   const dev=Math.abs(ty*dx-tx*dy);
   const dot=tx*p[9]-ty*p[8];
   if(dot<.4||dev>9&&dot<.8||dev>21)return dist;
  }
 }
 return limit;
}
const api={styles,settings,compact,prepare,predict,speedCode,locate,acquire,brightness,launchOpacity,visibleDistance};
if(typeof module!=='undefined')module.exports=api;else root.DDRacingLine=api;
})(globalThis);
