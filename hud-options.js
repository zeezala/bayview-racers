// The wizard and editor use the same fields. Hidden values are never cleared.
(function(root){
'use strict';
const defaults={
 rev:{'Radial ticks':[300,300],'Radial needle':[300,300],'Retro rising bar':[380,150],
      'Digital RPM':[280,126],'Minimal LED Row':[380,54],'Minimal LED Arc':[320,180]},
 nit:{'Vertical Bar':[26,100],'Bottle icon':[46,100],'Ring around speed':[240,136],'Minimal Line':[180,12]},
 slip:{'Speed Side LEDs':[240,110],'Traction Warning Icon':[85,75],'Four Wheel Monitor':[135,90]}
};
const sizes=new Map();
function switchStyle(v,p,style){
 const previous=v[p+'Style'],w=v[p+'Width'],h=v[p+'Height'];
 if(previous===style)return;
 sizes.set(previous,[w,h]);
 const initial=defaults[p][style]|| (p==='nit'?[180,20]:[220,48]);
 const dims=sizes.get(style)||(style.startsWith('Radial')&&previous.startsWith('Radial')?[w,w]:initial);
 v[p+'Style']=style;
 v[p+'Width']=dims[0];v[p+'Height']=dims[1];
}
function groups(page,v,wizard=false){
 const result=[];
 function group(title,keys,expanded=false){
   const fields=keys.split(/\s+/).filter(Boolean);
   if(fields.length)result.push({title,fields,expanded});
 }
 function effects(p,title='Glow & outline'){
   const glow=v[p+'Glow']||p==='nit'&&v.nitActiveGlow;
   const keys=['Glow',...(glow?['GlowColor','GlowSize','GlowBlur','GlowOpacity']:[]),
     'Outline',...(v[p+'Outline']?['OutlineColor','OutlineWidth']:[])];
   group(title,keys.map(k=>p+k).join(' '));
 }
 if(page==='general'){
   group('Display','units hide master hudScale layoutLocked',true);
   group('Help','descs',true);
   group('HUD profiles','profileMode '+(v.profileMode==='Each car keeps its own HUD settings'?'resetCarProfile':''),true);
 }else if(page==='speed'){
   group('Speed','enabled units '+(v.enabled?'showUnit size font color opacity speedAlign':''),true);
   if(v.enabled){
     group('Position','locked '+(wizard?'center-speed ':'')+(v.showUnit?'unitLocked resetUnit center-unit':''));
     effects('speed','Digit effects');
     if(v.showUnit)effects('unit','Unit effects');
   }
 }else if(page==='gear'){
   group('Gear','gearEnabled '+(v.gearEnabled?'gearSize gearFont gearColor gearOpacity inherit':''),true);
   if(v.gearEnabled){
     group('Position','gearLocked '+(v.gearLocked?'snapSide ':'')+'resetGear'+(wizard?' center-gear':''),true);
     effects('gear');
   }
 }else if(page==='assist'){
   group('Shift indicators','assist '+(v.assist?'up down '+(v.up?'flashColor flashHz':''):''),true);
 }else if(page==='rev'){
   const digital=v.revStyle==='Digital RPM',led=v.revStyle.startsWith('Minimal LED'),arc=v.revStyle==='Minimal LED Arc';
   group('Rev meter','revEnabled '+(v.revEnabled?'revStyle':'')+(v.revEnabled?
     (digital||arc||v.revStyle.startsWith('Radial')?' revSize':' revWidth revHeight')+' revOpacity':''),true);
   if(v.revEnabled){
     if(digital)group('Digits','revFont revShowLabel',true);
     else group(led?'LED layout':'Gauge layout',(wizard?'':led?'revLedCount ':'revTicks ')+
       (arc?'revArc ':'')+'revThickness '+(led?'revHideInactive':''),true);
     group('Colors & brightness','revColor revRed '+(digital?'':'revShift revShiftWidth revIntensity '+
       (led&&v.revHideInactive&&!v.revFlash?'':'revDim')));
     if(led||digital){
       const flag=digital?'revDigitalFlash':'revFlash';
       group('Redline warning',flag+(v[flag]?' revSyncFlash '+(v.revSyncFlash?'':'revFlashHz ')+
         (led?'revFlashMode revFlashColor':''):''));
     }
     effects('rev');
     if(wizard)group('Position','center-rev');
   }
 }else if(page==='nit'){
   const bottle=v.nitStyle==='Bottle icon',ring=v.nitStyle==='Ring around speed';
   const segmented=['Segmented Double Bar','Retro Segments'].includes(v.nitStyle);
   group('Nitrous','nitEnabled '+(v.nitEnabled?'nitStyle '+(bottle?'nitSize':v.nitStyle==='Minimal Line'?'nitWidth':'nitWidth nitHeight')+' nitOpacity':''),true);
   if(v.nitEnabled){
     if(ring)group('Attached to speed','nitDX nitDY',true);
     if(segmented)group('Segments',(wizard?'':'nitCount ')+'nitGap',true);
     group('Behavior','nitHideEmptyCar nitSmooth '+(bottle?'':'nitReverse'));
     group('Percentage','nitPercent '+(v.nitPercent?'nitTextPosition nitTextOffset nitTextSize nitTextFont nitTextColor nitTextOpacity nitTextGlow '+
       (v.nitTextGlow?'nitTextGlowColor nitTextGlowBlur ':'')+'nitTextOutline '+(v.nitTextOutline?'nitTextOutlineColor nitTextOutlineWidth':''):''),true);
     if(bottle)group('Bottle lettering','nitNOS '+(v.nitNOS?'nitNOSColor nitNOSSize':''),true);
     group('Bottle colors','nitColor nitSecondary nitEmpty nitDim nitActiveGlow');
     effects('nit');
     if(wizard&&!ring)group('Position','center-nit');
   }
 }else if(page==='map'){
   group('Minimap','mapEnabled'+(v.mapEnabled?' mapShape mapWidth mapHeight mapOpacity':''),true);
   if(v.mapEnabled){
     group('View','mapTilt mapRange mapAutoZoom mapRotate mapAnchor mapFade');
     group('Road & player','mapRoadColor mapRouteColor mapPlayerColor mapRoadWidth mapRoadOpacity mapArrowSize');
     group('Style','mapOutlineWidth mapOutlineColor mapBackground mapBgColor'+(v.mapMode!=='Eco'?' mapDepth':''));
     if(v.mapMode==='High')group('Light & blur','mapGlow mapGlowColor mapGlowBlur mapCore mapRoadBlur');
   }
 }else if(page==='slip'){
   const icon=v.slipStyle==='Traction Warning Icon',monitor=v.slipStyle==='Four Wheel Monitor',side=v.slipStyle==='Speed Side LEDs';
   group('Wheel slip','slipEnabled '+(v.slipEnabled?'slipStyle '+(icon||monitor?'slipSize':'slipWidth slipHeight')+' slipOpacity':''),true);
   if(v.slipEnabled){
     if(side)group('Attached to speed','slipDX slipDY',true);
     if(icon)group('When inactive','slipRest '+(v.slipRest==='Hidden'?'':'slipRestColor ')+(v.slipRest==='Dimmed'?'slipDim':''),true);
     else group('Indicators',(monitor?'':'slipCount slipGap slipReverse '+(side?'':'slipCenterGap ')+
       (v.slipStyle==='Dual Minimal Segments'?'':'slipShape '))+'slipHideInactive '+(v.slipHideInactive?'':'slipDim'),true);
     group('Warning','slipFlash '+(v.slipFlash?'slipFlashHz':''));
     group('Sensitivity','slipSelection slipSpin slipLock slipLateral slipScale slipSmooth');
     group('Colors','slipColor slipLockColor slipLateralColor '+(icon||v.slipHideInactive&&!monitor?'':'slipEmpty'));
     effects('slip');
   }
 }else if(page==='delta'){
   const bar=!v.dHideBar,text=!v.dHideText;
   group('Display','dHideBar dHideText '+(text&&bar?'deltaLinked ':'')+(bar||text?'dopacity':''),true);
   if(bar)group('Bar','dw dh dr orientation dscale dcenter',true);
   if(text)group('Time','df dfont '+(bar&&v.deltaLinked?'dpos ':'')+'dtextshadow resetDeltaText center-deltaText',true);
   if(bar||text){
     group('Colors & panel','negative positive dframe '+(v.dframe?'dbg dbackground':''));
     if(text)effects('delta','Text effects');
     group('Preview','previewDelta'+(wizard?' center-delta':''));
   }
 }else if(page==='sector'){
   group('Sector box','sw sf sfont sg sopacity ssummary',true);
   group('Timing colors','sl stext spb');
   group('Panel','sbackground sbg sr sframe');
   if(wizard)group('Position','center-sector');
 }else if(page==='racingLine'){
   const speed=v.lineColorMode==='Predictive speed';
   group('On the road',v.lineEnabled?'lineEnabled lineStyle lineColorMode'+(speed?' lineAnticipation':'')+' lineWidth lineOpacity lineAdaptive lineHeight':'lineEnabled',true);
   if(v.lineEnabled){
    if(speed)group('Speed colors','lineSafe lineCaution lineExcess',true);
    else group('Pedal colors','lineGas lineCoast lineBrake',true);
    if(!wizard){
     const timer=v.lineBarMode==='Countdown only';
     group('Braking bar',v.lineBar?'lineBar lineBarMode lineLead lineDrop '+(timer?'':'lineTolerance lineNumber ')+'lineBarSize lineBarOpacity':'lineBar',true);
     if(v.lineBar)group('Countdown text',v.lineCountdownText?'lineCountdownText lineTextSize lineTextFont lineTextOpacity lineTextColor':'lineCountdownText',true);
     if(v.lineBar)group('Bar colors',timer?'lineSlow lineFast':'lineGreen lineFast lineSlow');
    }
    group('Dynamic visibility',v.lineDynamic?'lineDynamic lineStraight lineWarning':'lineDynamic',true);
   }
 }else if(page==='popup'){
   const mode=v.popupPreviewKind||'race';
   if(mode==='analysis')group('Run analysis','hideAnalysis '+(v.hideAnalysis?'':'analysisOpacity analysisLocked'),true);
   else if(mode==='announcement')group('Personal record','hideAnnouncement '+(v.hideAnnouncement?'':'announcementOpacity announcementLocked announcementSeconds'),true);
   else group('Race status','raceOpacity raceLocked',true);
   group('All pop-ups','safeZone',true);
   group('Keyboard shortcuts','key referenceKey settingsKey',true);
 }
 return result;
}
const api={groups,switchStyle,resetSizes:()=>sizes.clear()};
if(typeof module!=='undefined')module.exports=api;else root.DDHudOptions=api;
})(globalThis);
