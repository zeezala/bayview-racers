/* Standalone read-only perspective map. No game objects, no timing state mutations. */
(function(root){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const road=[],blocks=[],normals=[];
const valid=m=>Array.isArray(m?.pos)&&Number.isFinite(m.pos[0])&&Number.isFinite(m.pos[1])&&Number.isFinite(m.pos[2])&&Number.isFinite(m.yaw);
// Avoid allocating the road or building its spatial index on other tracks.
function supported(m){
 if(m?.track!==7007 || (m.map!=null&&m.map!=='palmont') || !valid(m) || m.car===false)return false;
 const s=m.state;
 if(s&&(s.world===false||s.driving===false||s.menu||s.hudHidden||s.photo||s.drone||s.skate||s.replay))return false;
 const [x,y,z]=m.pos;
 if(x< -1340||x>1400||y< -1150||y>1200||z< -90||z>970)return false;
 return root.DDMinimapArea(x,y,z);
}
function prepare(){
 if(road.length)return;
 road.push(...root.DDMinimapRoad());
 for(let i=0;i<road.length;i++){
  const a=road[Math.max(0,i-1)],b=road[Math.min(road.length-1,i+1)];
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;
  normals.push([-dy/d,dx/d]);
  if(i%32===0){
   const pts=road.slice(i,i+32);
   const center=pts[pts.length>>1];
   const radius=Math.max(...pts.map(p=>Math.hypot(p[0]-center[0],p[1]-center[1],p[2]-center[2])));
   blocks.push({i,end:i+pts.length,center,radius});
  }
 }
}
function near(pos){
 for(const {center:[x,y,z],radius,i,end} of blocks){
  if((x-pos[0])**2+(y-pos[1])**2+(z-pos[2])**2>(radius+65)**2)continue;
  for(let j=i;j<end;j++){
   const p=road[j];
   if(Math.abs(p[2]-pos[2])<28&&(p[0]-pos[0])**2+(p[1]-pos[1])**2<55**2)return true;
  }
 }
 return false;
}
function demo(t){prepare();let u=20+(t*12)%Math.max(1,road.length-45),i=Math.floor(u),f=u-i,p=road[i],q=road[i+3],n=road[i+1];if(!p||!q||!n)return null;return {pos:p.slice(0,3).map((x,j)=>x+(n[j]-x)*f),yaw:Math.atan2(q[1]-p[1],q[0]-p[0]),speed:40+20*Math.sin(t*.3),state:{race:true,world:true,driving:true},track:7007,map:'palmont'};}
function rgba(hex,a){return `rgba(${parseInt(hex.slice(1,3),16)},${parseInt(hex.slice(3,5),16)},${parseInt(hex.slice(5,7),16)},${clamp(a,0,1)})`}
function draw(canvas,v,m,scale=1,active=false,quality='Eco'){
 if(!supported(m))return false;
 prepare();
 if(!near(m.pos))return false;
 const high=quality==='High',eco=quality==='Eco',step=high?1:eco?3:2;
 if(!high)v={...v,mapGlow:0,mapGlowBlur:0,mapRoadBlur:0,mapCore:0,mapDepth:eco?0:v.mapDepth};
 const width=v.mapWidth*scale,height=v.mapHeight*scale;const res=Math.min(high?1.5:eco ? .75 : 1,devicePixelRatio||1,1100/width,850/height);let w=Math.max(1,Math.round(width*res)),h=Math.max(1,Math.round(height*res));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}canvas.style.width=width+'px';canvas.style.height=height+'px';canvas.style.opacity=v.mapOpacity/100;const ctx=canvas.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
 const r=Math.max(60,v.mapRange*(v.mapAutoZoom?1+clamp((m.speed||0)/80,0,1)*.8:1));const yaw=v.mapRotate?m.yaw:0,cos=Math.cos(yaw),sin=Math.sin(yaw),tilt=v.mapTilt*Math.PI/180,ct=Math.cos(tilt),st=Math.sin(tilt),anchorX=w/2,anchorY=h*v.mapAnchor/100;const unit=Math.min(w,h)*.88/r,depth=r*1.1;
 function local(p){const dx=p[0]-m.pos[0],dy=p[1]-m.pos[1];return [sin*dx-cos*dy,cos*dx+sin*dy]}
 function project(x,y){const d=1+y*st/depth;if(d<.19)return null;return [anchorX+x*unit/d,anchorY-y*unit*ct/d]}
 const paths=[new Path2D(),v.mapOutlineWidth||v.mapDepth?new Path2D():null,v.mapCore?new Path2D():null];
 // A nominal 12 m preserves the observed width changes of the road.
 const widthScale=v.mapRoadWidth/24, widths=[0,0,0];
 const backs=[[],[],[]];
 let open=false;
 function close(){
  if(!open)return;
  for(let k=0;k<3;k++){
   const path=paths[k],back=backs[k];
   if(!path)continue;
   for(let j=back.length-2;j>=0;j-=2)path.lineTo(back[j],back[j+1]);
   path.closePath();back.length=0;
  }
  open=false;
 }
 for(const {i,end,center,radius} of blocks){
  const [cx,cy]=local(center);
  if(Math.abs(cx)>r*3+radius||cy< -r*.95-radius||cy>r*4+radius){close();continue}
  for(let j=i;j<end;j++){
   if(j%step&&j!==road.length-1)continue;
   const [x,y]=local(road[j]);
   if(Math.abs(x)>r*3||y< -r*.95||y>r*4){close();continue}
   const half=road[j][3]*widthScale;
   widths[0]=half;widths[1]=half+v.mapOutlineWidth;widths[2]=half*.24;
   const [nx,ny]=normals[j],dx=sin*nx-cos*ny,dy=cos*nx+sin*ny;
   if(1+(y-Math.abs(dy)*widths[1])*st/depth<.19){close();continue}
   for(let k=0;k<3;k++){
    const path=paths[k];if(!path)continue;
    const a=dx*widths[k],b=dy*widths[k],left=project(x+a,y+b),right=project(x-a,y-b);
    if(open)path.lineTo(...left);else path.moveTo(...left);
    backs[k].push(...right);
   }
   open=true;
  }
 }
 close();
 const [roadPath,edgePath,corePath]=paths,main=active?v.mapRouteColor:v.mapRoadColor;
 ctx.save();if(v.mapBackground>0){const bg=ctx.createRadialGradient(anchorX,h*.5,0,anchorX,h*.5,Math.max(w,h)*.5);bg.addColorStop(0,rgba(v.mapBgColor,v.mapBackground/100));bg.addColorStop(1,rgba(v.mapBgColor,0));ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)}
 if(v.mapDepth>0){ctx.save();ctx.translate(0,v.mapDepth*res*scale);ctx.fillStyle=rgba('#000000',.48);ctx.fill(edgePath);ctx.restore()}
 if(v.mapGlow>0){ctx.save();ctx.shadowColor=rgba(v.mapGlowColor,v.mapGlow/100);ctx.shadowBlur=v.mapGlowBlur*res*scale;ctx.fillStyle=rgba(main,v.mapGlow/180);ctx.fill(roadPath);ctx.restore()}
 if(v.mapRoadBlur>0)ctx.filter=`blur(${v.mapRoadBlur*scale*res}px)`;if(v.mapOutlineWidth>0){ctx.fillStyle=rgba(v.mapOutlineColor,.8);ctx.fill(edgePath)}ctx.fillStyle=rgba(main,v.mapRoadOpacity/100);ctx.fill(roadPath);if(v.mapCore>0){ctx.fillStyle=rgba('#ffffff',v.mapCore/100);ctx.fill(corePath)}ctx.restore();
 // Feather only the map plane, never the player arrow. Rectangle uses independent axis fades.
 ctx.save();ctx.globalCompositeOperation='destination-in';const fade=clamp(v.mapFade/100,.001,1);if(v.mapShape==='Wide rectangle'){for(const axis of [0,1]){const n=axis?h:w,g=ctx.createLinearGradient(0,0,axis?0:n,axis?n:0),f=Math.min(.499,fade*.5);g.addColorStop(0,'transparent');g.addColorStop(f,'black');g.addColorStop(1-f,'black');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}}else{ctx.translate(w/2,h/2);ctx.scale(w/2,h/2);const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'black');g.addColorStop(1-fade,'black');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2)}ctx.restore();
 // Arrow remains fixed at the actual car position; heading-up, or oriented in north-up mode.
 ctx.save();ctx.translate(anchorX,anchorY);if(!v.mapRotate)ctx.rotate(-m.yaw);const a=v.mapArrowSize*scale*res;ctx.beginPath();ctx.moveTo(0,-a*.7);ctx.lineTo(a*.48,a*.49);ctx.lineTo(0,a*.25);ctx.lineTo(-a*.48,a*.49);ctx.closePath();ctx.shadowColor=v.mapPlayerColor;ctx.shadowBlur=v.mapGlowBlur*scale*res*.65;ctx.fillStyle=v.mapPlayerColor;ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=rgba('#000000',.55);ctx.lineWidth=Math.max(.6,res);ctx.stroke();ctx.restore();return true;
}
root.DDMinimap={draw,supported,demo};})(globalThis);
