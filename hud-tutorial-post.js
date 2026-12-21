/* Post-run analysis uses the same fixed gates and reference selected before GO. */
(()=>{'use strict';
DDUnits.select(new URLSearchParams(location.search).get('units'));
const E=globalThis.DeadfallTiming,M=globalThis.DDMini;
const finite=Number.isFinite,df=E.formatDelta,fmt=E.formatTime,split=x=>finite(x)?x.toFixed(2):'—';
function pointAt(p,t){let l=0,h=p.length-1;while(l<h){const m=(l+h)>>1;if(p[m][0]<t)l=m+1;else h=m;}const b=p[l],a=p[Math.max(0,l-1)],f=b[0]>a[0]?Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]))):0;return a.map((v,i)=>v+(b[i]-v)*f);} 
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function lerp(a,b,f){return a+(b-a)*f;}
function hexToRgb(h){const s=h.replace('#','');return [parseInt(s.slice(0,2),16),parseInt(s.slice(2,4),16),parseInt(s.slice(4,6),16)];}
function rgbToHex([r,g,b]){return '#'+[r,g,b].map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');}
function mixColor(a,b,f){const ra=hexToRgb(a),rb=hexToRgb(b);return rgbToHex([lerp(ra[0],rb[0],f),lerp(ra[1],rb[1],f),lerp(ra[2],rb[2],f)]);}
const C=DDRunAnalysisView.colors;
function miniColor(q){
  if(!finite(q?.delta))return C.base;
  const mag=clamp(Math.abs(q.delta)/0.30,0,1); // 0.30 s is already huge for a minisector
  if(q.pb) return mixColor('#7a5ea8',C.pb,0.35+mag*0.65);
  return q.delta<0?mixColor('#426254',C.fast,0.25+mag*0.75):mixColor('#6a4a50',C.slow,0.25+mag*0.75);
}
const {calculate,telemetry}=globalThis.DDRunAnalysis;
const host=document.createElement('div');host.id='deadfall-run-analysis';host.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647';
const root=DDRunAnalysisView.mount(host,true);
const $=id=>root.getElementById(id),el=(tag,text,cl)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cl)n.className=cl;return n;},svg=(tag,attr)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attr))n.setAttribute(k,v);return n;};
function mount(){const parent=document.fullscreenElement||document.body||document.documentElement;if(host.parentNode!==parent)parent.append(host);}mount();document.addEventListener('fullscreenchange',mount);for(const type of ['keydown','keyup','keypress'])root.addEventListener(type,e=>e.stopPropagation());
let generation=0,model=null,current=null,filter='overview',sector=null,active=false,dismissed=false,openedOnce=false,launcherDeadline=0,launcherTimer=null;const kinds={loss:'Losses',gain:'Gains',brake:'Braking',impact:'Contacts'};
function front(){const parent=document.fullscreenElement||document.body||document.documentElement;if(parent.lastElementChild!==host)parent.append(host);}const LAUNCHER_TIMEOUT_MS=45000;
function clearLauncherTimer(){if(launcherTimer!==null){clearTimeout(launcherTimer);launcherTimer=null;}}
function visibility(){if(!openedOnce&&launcherDeadline&&performance.now()>=launcherDeadline){dismissed=true;clearLauncherTimer();}$('launch').hidden=!current||active||dismissed||!$('panel').hidden;}
function scheduleLauncherExpiry(){clearLauncherTimer();if(!current||openedOnce||dismissed||!launcherDeadline)return;const key=current.key;launcherTimer=setTimeout(()=>{launcherTimer=null;if(current?.key===key&&!openedOnce){visibility();if(!dismissed)scheduleLauncherExpiry();}},Math.max(1,launcherDeadline-performance.now()));}
$('launch').onclick=()=>{if(dismissed||active)return;openedOnce=true;clearLauncherTimer();$('panel').hidden=false;front();if(model)draw();visibility();};document.addEventListener('fullscreenchange',()=>{if(!$('panel').hidden)requestAnimationFrame(front);});$('min').onclick=()=>{parent.postMessage({ddDemo:'close'},'*');$('panel').hidden=true;visibility();};$('close').onclick=()=>{parent.postMessage({ddDemo:'close'},'*');dismissed=true;clearLauncherTimer();$('panel').hidden=true;visibility();};
function renderConfirm(){const c=$('confirm');c.replaceChildren();if(!current?.confirm){c.hidden=true;return;}c.hidden=false;c.append(el('small','Confirm official time · estimate until confirmed'));const line=el('div'),value=el('span',fmt(current.run.duration));value.id='confirmValue';let t=Math.round(current.run.duration*100)/100;for(const d of [-.1,-.01,.01,.1]){const b=el('button',(d>0?'+':'')+d.toFixed(2));b.onclick=()=>{t=Math.round((t+d)*100)/100;value.textContent=fmt(t);};line.append(b);}c.append(value,line);const b=el('button','Confirm & save');b.onclick=async()=>{b.disabled=true;try{if(!await current.confirm(t))c.append(el('small',' Not saved. Check time or retry.'));}finally{b.disabled=false;}};c.append(b);} 
$('extended').onclick=async()=>{if(!current||current.confirm)return;const b=$('extended');b.disabled=true;try{const res=await demoChrome.runtime.sendMessage({type:'dd-open-analysis',id:current.run.id});if(!res||res.error)throw Error(res?.error||'No response');}catch(e){$('status').textContent=e.message;}finally{b.disabled=!!current?.confirm;}};
function render(){if(!current)return;$('extended').disabled=true;$('extended').title=current.confirm?'Confirm & save first':'Database is not connected in this tutorial prototype';const r=current.run,c=current.comparison;$('metaText').textContent=r.carModel+' · '+r.direction.toUpperCase()+' · '+(c.label||'Best Lap');$('lap').textContent=fmt(r.duration);const d=finite(c.duration)?r.duration-c.duration:null;$('lapDelta').textContent=df(d);$('lapDelta').className=finite(d)?d<0?'gain':d>0?'loss':'neutral':'neutral';$('status').textContent='Recorded result · auto-save in live build';$('status').className=!current.confirm&&finite(c.pb)&&r.duration<c.pb-.005?'pb':'';$('confirm').hidden=true;$('launchSummary').replaceChildren(DDLaunchView.render(r));const s=E.sectors(r,current.gates);$('sectors').replaceChildren();for(let i=0;i<5;i++){const t=s.splits[i],delta=finite(t)&&finite(c.splits[i])?t-c.splits[i]:null,b=el('button',undefined,'sector');b.append(el('small','S'+(i+1)),el('strong',split(t)),el('span',df(delta),delta<0?'gain':delta>0?'loss':'neutral'));b.onclick=()=>{sector=sector===i+1?null:i+1;view=null;draw();};$('sectors').append(b);}draw();}
let view=null;
window.addEventListener('resize',()=>{if(current&&model&&!$('panel').hidden)draw();});
function draw(){
  for(const [i,b] of [...$('sectors').children].entries())b.setAttribute('aria-pressed',String(sector===i+1));const map=$('map');map.replaceChildren();$('filters').replaceChildren();
  if(!model){map.append(el('small','Loading detailed telemetry…'));return;}
  for(const [id,label] of [['overview','Overview'],['loss','Losses'],['gain','Gains'],['brake','Brake Comparison'],['impact','Crash contacts']]){
    const b=el('button',label);b.setAttribute('aria-pressed',String(filter===id));b.onclick=()=>{filter=id;draw();};$('filters').append(b);
  }
  const reset=el('button','Full lap / reset');reset.onclick=()=>{sector=null;view=null;draw();};$('filters').append(reset);const minus=el('button','−');minus.setAttribute('aria-label','Zoom out');const plus=el('button','+');plus.setAttribute('aria-label','Zoom in');$('filters').append(minus,plus);
  const zoomLabel=el('span',undefined,'mapzoom');$('filters').append(zoomLabel);
  const r=current.run,p=r.points,s=model.sectors,rows=model.rows;
  const t0=sector?s.times[sector-1]:0,t1=sector?(s.times[sector]??r.duration):r.duration;
  const subset=p.filter(v=>v[0]>=t0&&v[0]<=t1),qPts=subset.length>1?subset:p;
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const v of p){minX=Math.min(minX,v[1]);maxX=Math.max(maxX,v[1]);minY=Math.min(minY,v[2]);maxY=Math.max(maxY,v[2]);}
  const pad=30,W=600,H=310,k=Math.min((W-pad*2)/Math.max(1,maxX-minX),(H-pad*2)/Math.max(1,maxY-minY)),cx=(maxX+minX)/2,cy=(maxY+minY)/2,xy=(x,y)=>[W/2+(x-cx)*k,H/2-(y-cy)*k];
  const focusPts=qPts.map(v=>xy(v[1],v[2]));
  const fx0=Math.min(...focusPts.map(v=>v[0])),fx1=Math.max(...focusPts.map(v=>v[0])),fy0=Math.min(...focusPts.map(v=>v[1])),fy1=Math.max(...focusPts.map(v=>v[1]));
  const focusZ=sector?clamp(Math.min((W-70)/Math.max(1,fx1-fx0),(H-58)/Math.max(1,fy1-fy0)),1.08,8):1;
  const rootSvg=svg('svg',{viewBox:`0 0 ${W} ${H}`,role:'group',tabindex:'0','aria-label':'Interactive run track insights. Plus/minus zoom, arrow keys pan, zero resets.'});map.append(rootSvg);
  const tooltip=el('div',undefined,'tooltip');tooltip.hidden=true;map.append(tooltip);
  let drag=null;const hideTip=()=>tooltip.hidden=true;
  function showTip(text,e,heading){if(drag)return;tooltip.replaceChildren();if(heading)tooltip.append(el('strong',heading));tooltip.style.whiteSpace="pre-line";tooltip.append(document.createTextNode(text));tooltip.hidden=false;const b=map.getBoundingClientRect();const x=e.clientX-b.left,y=e.clientY-b.top;tooltip.style.left=Math.max(4,Math.min(map.clientWidth-tooltip.offsetWidth-4,x+12))+'px';tooltip.style.top=Math.max(4,Math.min(map.clientHeight-tooltip.offsetHeight-4,y+12))+'px';}
  const pts=vs=>vs.map(v=>xy(v[1],v[2]).map(n=>n.toFixed(2)).join(',')).join(' ');
  function segPoints(a,b){return [pointAt(p,a),...p.filter(v=>v[0]>a&&v[0]<b),pointAt(p,b)];}
  const common={fill:'none','stroke-linejoin':'round','vector-effect':'non-scaling-stroke'};
  const baseTrack=svg('polyline',{...common,points:pts(p),stroke:C.track,'stroke-width':8,'stroke-linecap':'round','pointer-events':'none'});rootSvg.append(baseTrack);if(sector)rootSvg.append(svg('polyline',{...common,points:pts(qPts),stroke:C.track,'stroke-width':8,'stroke-linecap':'round','pointer-events':'none'}));const contextPaths=[];
  for(const row of rows){
    if(!finite(row.start)||!finite(row.end)||row.end<=row.start)continue;
    const path=svg('polyline',{...common,points:pts(segPoints(row.start,row.end)),stroke:miniColor(row),'stroke-width':5.5,'stroke-linecap':'butt','data-mini':row.id,'pointer-events':'stroke'});
    if(sector&&row.sector!==sector){path.dataset.context='true';contextPaths.push(path);}path.addEventListener('pointermove',e=>showTip(finite(row.delta)?df(row.delta)+' s':'—',e));path.addEventListener('pointerleave',hideTip);rootSvg.append(path);
  }
  const marks=[];
  function marker(note,color,length,width,boundary=false,label=''){
    const a=pointAt(p,Math.max(0,note.t-.12)),b=pointAt(p,Math.min(r.duration,note.t+.12));
    const [ax,ay]=xy(a[1],a[2]),[bx,by]=note.tangent?xy(a[1]+note.tangent[0],a[2]+note.tangent[1]):xy(b[1],b[2]),[x,y]=xy(note.x,note.y),d=Math.hypot(bx-ax,by-ay),nx=d>.0001?-(by-ay)/d:0,ny=d>.0001?(bx-ax)/d:1;
    const group=svg('g',{'data-marker':boundary?'boundary':note.kind,'pointer-events':boundary?'none':'auto'});
    const line=svg('line',{stroke:color,'stroke-width':width,'stroke-linecap':'round','vector-effect':'non-scaling-stroke','pointer-events':'none'});group.append(line);
    let target=null,tag=null;
    if(boundary&&label){tag=svg('text',{fill:'#eef2f8','font-size':9,'font-weight':600,'paint-order':'stroke',stroke:'#10141b','stroke-width':2,'pointer-events':'none'});tag.textContent=label;group.append(tag);}
    if(!boundary){group.dataset.noteTitle=note.title||'';group.setAttribute('tabindex','0');group.setAttribute('role','button');group.setAttribute('aria-label',note.title||'Track event');group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();const r=group.getBoundingClientRect();showTip(DDRunAnalysis.noteDetail(note),{clientX:r.left+r.width/2,clientY:r.top},note.title)}});target=svg('line',{stroke:'transparent','stroke-width':10,'vector-effect':'non-scaling-stroke','pointer-events':'stroke'});target.addEventListener('pointermove',e=>showTip(DDRunAnalysis.noteDetail(note),e,note.title));target.addEventListener('pointerleave',hideTip);target.addEventListener('click',e=>showTip(DDRunAnalysis.noteDetail(note),e,note.title));group.append(target);}
    rootSvg.append(group);marks.push({line,target,tag,x,y,nx,ny,length});
  }
  for(let i=0;i<5;i++){if(sector&&sector!==i+1)continue;const t=s.times[i];if(!finite(t))continue;const q=pointAt(p,t);marker({t,x:q[1],y:q[2]},'#f2f4f8',6,1.7,true,'S'+(i+1));}
  const finish=sector?(s.times[sector]??r.duration):r.duration;if(finite(finish)){const q=pointAt(p,finish);marker({t:finish,x:q[1],y:q[2]},'#f2f4f8',6,1.7,true,sector&&sector<5?'S'+(sector+1):'F');}
  for(const note of model.notes.filter(v=>filter===v.kind&&(!sector||v.id?.startsWith('S'+sector+'.'))))marker(note,note.kind==='brake'?C.brake:note.kind==='impact'?C.impact:note.kind==='gain'?C.fast:C.slow,6,2.4);
  if(!view)view=sector?{x:(fx0+fx1)/2-W/(2*focusZ),y:(fy0+fy1)/2-H/(2*focusZ),z:focusZ}:{x:0,y:0,z:1};
  function updateView(){
    view.z=clamp(view.z,1,12);view.x=clamp(view.x,0,W-W/view.z);view.y=clamp(view.y,0,H-H/view.z);rootSvg.setAttribute('viewBox',`${view.x} ${view.y} ${W/view.z} ${H/view.z}`);zoomLabel.textContent=Math.round(view.z*100)+'%';const contextOpacity=sector?1-.84*clamp((view.z-1)/Math.max(.08,focusZ-1),0,1):1;baseTrack.setAttribute('opacity',sector?contextOpacity:1);for(const path of contextPaths)path.setAttribute('opacity',contextOpacity);
    const matrix=rootSvg.getScreenCTM(),screenScale=matrix?Math.hypot(matrix.a,matrix.b)||view.z:view.z;const labelBounds=[];for(const m of marks){const l=m.length/screenScale;for(const e of [m.line,m.target].filter(Boolean)){e.setAttribute('x1',m.x-m.nx*l);e.setAttribute('y1',m.y-m.ny*l);e.setAttribute('x2',m.x+m.nx*l);e.setAttribute('y2',m.y+m.ny*l);}if(m.tag){m.tag.setAttribute('x',m.x+m.nx*(l+3/screenScale));m.tag.setAttribute('y',m.y+m.ny*(l+3/screenScale));m.tag.setAttribute('font-size',11/screenScale);m.tag.setAttribute('stroke-width',2/screenScale);m.tag.style.visibility='visible';const b=m.tag.getBoundingClientRect(),bounds=rootSvg.getBoundingClientRect();if(b.left<bounds.left||b.right>bounds.right||b.top<bounds.top||b.bottom>bounds.bottom||labelBounds.some(q=>b.left<q.right+4&&b.right>q.left-4&&b.top<q.bottom+3&&b.bottom>q.top-3))m.tag.style.visibility='hidden';else labelBounds.push(b);}}
  }
  function local(e){const matrix=rootSvg.getScreenCTM();return matrix?new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()):null;}
  function zoomTo(next,q){hideTip();next=clamp(next,1,12);if(next<=1.002){sector=null;view=null;draw();return}q=q||{x:view.x+W/(2*view.z),y:view.y+H/(2*view.z)};const ratio=view.z/next;view.x=q.x-(q.x-view.x)*ratio;view.y=q.y-(q.y-view.y)*ratio;view.z=next;updateView();}
  minus.onclick=()=>zoomTo(view.z/1.35);plus.onclick=()=>zoomTo(view.z*1.35);
  rootSvg.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?H:1);zoomTo(view.z*Math.exp(-d*.0018),local(e));},{passive:false});
  rootSvg.addEventListener('keydown',e=>{if(e.target!==rootSvg)return;const moves={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]};if(moves[e.key]){e.preventDefault();view.x+=moves[e.key][0]/view.z;view.y+=moves[e.key][1]/view.z;hideTip();updateView()}else if(['+','=','-','0','Escape'].includes(e.key)){e.preventDefault();if(e.key==='0'||e.key==='Escape')reset.click();else zoomTo(view.z*(e.key==='-'?1/1.35:1.35))}});
  rootSvg.addEventListener('pointerdown',e=>{if(e.button!==0||view.z<=1||e.target.closest('[data-marker]:not([data-marker=boundary])'))return;const matrix=rootSvg.getScreenCTM();if(!matrix)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,vx:view.x,vy:view.y,matrix:matrix.inverse()};rootSvg.setPointerCapture(e.pointerId);hideTip();e.preventDefault();});
  rootSvg.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const m=drag.matrix,dx=e.clientX-drag.x,dy=e.clientY-drag.y;view.x=drag.vx-(m.a*dx+m.c*dy);view.y=drag.vy-(m.b*dx+m.d*dy);updateView();});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])rootSvg.addEventListener(type,()=>{drag=null;});rootSvg.addEventListener('pointerleave',hideTip);
  updateView();
  $('caveat').textContent='Crash contacts: measured speed drop ≥'+DDUnits.limit(10)+' within 200 ms around a reported contact. Not proof of a wall hit.'+(model.t.impacts===null?' Contact/speed telemetry unavailable.':'');
}
async function present(data,preserve=false){const token=++generation;current=data;model=null;filter='overview';sector=null;view=null;if(!preserve){dismissed=false;openedOnce=false;launcherDeadline=performance.now()+LAUNCHER_TIMEOUT_MS;$('panel').hidden=true;}visibility();scheduleLauncherExpiry();render();try{const result=await demoChrome.runtime.sendMessage({type:'dd-post-analysis',car:data.run.carModel,direction:data.run.direction,ids:[...new Set(data.comparison.sources)]});if(token!==generation)return;if(result?.error)throw Error(result.error);if(!result?.template)throw Error('Fixed track template unavailable');const refs=new Map((data.refs||[]).map(r=>[r.id,r]));for(const r of result.refs||[])refs.set(r.id,r);model=calculate(data.run,data.gates,result.template,[...refs.values()],data.comparison);render();}catch(e){if(token!==generation)return;$('map').replaceChildren(el('small','Detailed analysis unavailable: '+e.message));}}
function confirmed(data){if(current?.key!==data.key)return;present(data,true);if(!$('panel').hidden)front();visibility();}
let tourStep=-1;
function reportTour(){if(tourStep<0)return;const selector=['#panel','.race-summary','.sector-area','.map-area','.map-area','.map-area','#extended'][tourStep];const n=root.querySelector(selector);if(!n)return;const r=n.getBoundingClientRect(), mapRect=tourStep===2?root.querySelector('.map-area').getBoundingClientRect():r;const x=Math.min(r.x,mapRect.x),y=Math.min(r.y,mapRect.y),right=Math.max(r.right,mapRect.right),bottom=Math.max(r.bottom,mapRect.bottom);parent.postMessage({ddDemo:'spotlight',step:tourStep,rect:{x,y,w:right-x,h:bottom-y},detail:$('map').querySelector('.tooltip:not([hidden])')?.textContent||'',markerCount:$('map').querySelectorAll('[data-marker]:not([data-marker=boundary])').length},'*');}
function showTour(i){if(!model)return;tourStep=i; if(i===2){sector=1;filter='overview';view=null;draw();}if(i===3){sector=null;filter='overview';view=null;draw();}if(i===4||i===5){sector=null;filter=i===4?'brake':'impact';view=null;draw();const target=$('map').querySelector('[data-marker="'+filter+'"] line[stroke="transparent"]');if(target){const r=target.getBoundingClientRect();target.dispatchEvent(new PointerEvent('pointermove',{clientX:r.x+r.width/2,clientY:r.y+r.height/2,bubbles:true}));}}if(i===6){sector=null;filter='overview';view=null;draw();}reportTour();}
window.addEventListener('message',e=>{if(e.source!==parent)return;if(e.data?.ddDemo==='tour')showTour(e.data.step);if(e.data?.ddDemo==='tour-position')reportTour();if(e.data?.ddDemo==='tour-end'){tourStep=-1;}});window.addEventListener('resize',reportTour);
globalThis.DDPostRun={demoOpen:()=>{$('launch').click();},present,confirmed,active(v){active=v;if(v)$('panel').hidden=true;visibility();},calculate,telemetry};
})();

DDPostRun.present(demoData).then(()=>{DDPostRun.demoOpen();parent.postMessage({ddDemo:"analysis-ready"},"*")});document.addEventListener('keydown',e=>{if(e.key.toUpperCase()===(window.frameElement?.dataset.key||'F').toUpperCase()&&!e.repeat&&!e.target.matches('input,textarea,select'))parent.postMessage({ddDemo:'close'},'*')});