/* Appearance-only presets. Raw layout coordinates use the existing backup format. */
const DDPresets=(()=>{const key='ddHUDPresetsV1',MAX=50;
const retro={"ddTimingHUDV1":{"deltaPos":[0.48846905538456015,0.015000000000000003,"topNorm"],"menuPos":[1665.2000732421875,142],"sectorsPos":[0.22457396725182358,0.8825307976779192,"topNorm"],"design":{"dHideBar":false,"dHideText":false,"dbackground":22,"dbg":"#000000","dcenter":true,"ddead":0,"df":33,"dfont":"system","dframe":true,"dh":25,"dopacity":100,"dpos":"bottom","dr":16,"dscale":3,"dtextshadow":true,"dw":650,"negative":"#65ed69","orientation":"plus-left","positive":"#ff454f","sbackground":88,"sbg":"#202733","sf":13,"sfont":"mono","sframe":true,"sg":6,"sl":"#f9d65b","sopacity":100,"spb":"#c28aff","sr":6,"ssummary":false,"stext":"#f5f5f5","sw":220}},"ddSpeedHudV2":{"assist":true,"color":"#ff9500","down":true,"downRpm":4000,"enabled":true,"flashColor":"#ff3030","flashHz":8,"font":"2","gearColor":"#ffae00","gearDX":143.05643923091318,"gearDY":-0.49700598802399026,"gearEnabled":true,"gearFont":"2","gearLocked":true,"gearOpacity":100,"gearSize":49,"groupLayout":1,"gx":0.57,"gy":0.2,"inherit":false,"locked":true,"opacity":100,"showUnit":false,"size":82,"snap":true,"snapSide":"right","unitDX":-144.8623456212575,"unitDY":-2.129750187125723,"unitLocked":true,"units":"kmh","up":true,"upRpm":8800,"x":0.6519530713558197,"y":0.6508648683290361},"ddMainMenuPos":[0.007531496819310385,0.013572854672125476,"relative"],"ddMasterOpacity":100,"ddHUDScale":100,"ddEditorPrefs":{},"ddVisualV1":{"speedGlow":true,"speedGlowColor":"#fe7216","speedGlowSize":13,"speedGlowBlur":2,"speedGlowOpacity":39,"speedOutline":true,"speedOutlineColor":"#000000","speedOutlineWidth":0.5,"gearGlow":true,"gearGlowColor":"#ff9500","gearGlowSize":0,"gearGlowBlur":8,"gearGlowOpacity":26,"gearOutline":true,"gearOutlineColor":"#000000","gearOutlineWidth":1,"unitGlow":false,"unitGlowColor":"#50e8ed","unitGlowSize":2,"unitGlowBlur":8,"unitGlowOpacity":70,"unitOutline":false,"unitOutlineColor":"#000000","unitOutlineWidth":1,"deltaGlow":false,"deltaGlowColor":"#50e8ed","deltaGlowSize":2,"deltaGlowBlur":8,"deltaGlowOpacity":70,"deltaOutline":false,"deltaOutlineColor":"#000000","deltaOutlineWidth":1,"revEnabled":true,"revStyle":"Retro rising bar","revWidth":930,"revHeight":258,"revTicks":24,"revThickness":68,"revColor":"#ff7b00","revRed":"#ff000d","revShift":"#9effbb","revIntensity":93,"revDim":27,"revOpacity":100,"revGlow":true,"revGlowColor":"#ff6600","revGlowSize":20,"revGlowBlur":2,"revGlowOpacity":38,"revOutline":false,"revOutlineColor":"#000000","revOutlineWidth":1,"revShiftWidth":3,"revX":0.8031249940395355,"revY":0.8913090136078142}};
// DD-159. Normalized centers, dimensions in HUD units on the 2560 × 1440 design surface.
const designs=[
['Linea',[1190,136,4],[1036,68,4],['Minimal LED Row',1280,1110,420,46],[2,1280,1334,420,12]],
['Halo',[1210,126,4],[1054,84,4],['Minimal LED Arc',1280,1012,400,130],[3,1280,1344,280,10]],
['Duo',[1216,132,4],[1080,76,4],['Minimal LED Row',1100,1080,230,46],[1,1460,1080,230,18]],
['Orbit',[1192,116,4],[1344,76,4],['Radial ticks',1280,976,310,310],[5,1280,976,36,152]],
['Micro',[1170,112,5],[1322,66,5],['Digital RPM',1280,1010,220,100],[3,1280,1090,250,10]],
['Puls',[1198,116,2],[1348,66,2],['Minimal LED Arc',1280,966,450,180],[7,1280,1010,84,180]],
['Horizont',[1164,122,6],[1038,74,6],['Retro rising bar',1280,916,520,88],[4,1280,1326,520,48]],
['Zenit',[1222,118,4],[1090,68,4],['Radial needle',1280,966,300,300],[0,1280,1356,316,26]]
];
const systems=[...designs.map(row=>row[0]),'Retro'];
function system(name){
 if(name==='Retro')return appearance(retro);
 const i=systems.indexOf(name);
 if(i<0)throw Error('Unknown system preset');
 const [,[sy,size,font],[gy,gearSize,gFont],r,n]=designs[i];
 const speed={size,gearSize,font:String(font),gearFont:String(gFont),enabled:true,gearEnabled:true,showUnit:true,assist:true,up:true,flashColor:'#ff735e',flashHz:2,color:'#ffffff',gearColor:'#a0e3ff',x:.5,y:sy/1440,gearDX:0,gearDY:gy-sy,unitDX:0,unitDY:size*.66,groupLayout:1,inherit:false};
 const input={revEnabled:true,revStyle:r[0],revX:r[1]/2560,revY:r[2]/1440,revWidth:r[3],revHeight:r[4],revTicks:i===6?24:32,revThickness:i===3?72:80,revLedCount:[16,14,9,16,10,16,22,18][i],revArc:i===5?184:140,revColor:'#eff7ff',revRed:'#ff8776',revGlow:false,revSyncFlash:true,revFlashColor:speed.flashColor,revShift:'#ff977e',revDim:34,
 nitCount:i===6?24:12,nitGap:4,nitNOSSize:22,revFont:'4',revShowLabel:true,revDigitalFlash:true,nitEnabled:true,nitStyle:DDExtra.nitStyles[n[0]],nitX:n[1]/2560,nitY:n[2]/1440,nitWidth:n[3],nitHeight:n[4],nitColor:'#72c9f8',nitSecondary:'#b2e9ff',nitEmpty:'#8496a9',nitDim:54,nitGlow:false,nitActiveGlow:false,nitPercent:false};
 return appearance({
  ddSpeedHudV2:speed,ddTimingHUDV1:{deltaPos:[.5,.04,'topNorm'],sectorsPos:[.025,.30,'topNorm'],design:{dHideText:false,dHideBar:false}},
  ddVisualV1:input,ddHudHidden:false,ddMasterOpacity:100,ddHUDScale:100
 });
}
function appearance(raw){const a=DDBackup.sanitize(raw,true);delete a.ddRunAnalysisKey;delete a.ddHUDPresetsV1;if(typeof raw.ddHudHidden==='boolean')a.ddHudHidden=raw.ddHudHidden;if(!a.ddSpeedHudV2||!a.ddTimingHUDV1||!a.ddVisualV1)throw Error('Preset must contain speed, timing and visual settings.');return a}
function library(raw){if(!Array.isArray(raw)||raw.length>MAX)throw Error('Invalid preset library');const seen=new Set();return raw.map(x=>{const name=typeof x?.name==='string'?x.name.trim():'';if(!name||name.length>60||['clean racing','retro'].includes(name.toLowerCase())||seen.has(name.toLowerCase()))throw Error('Invalid or duplicate preset name');seen.add(name.toLowerCase());return {name,settings:appearance(x.settings)}})}
function file(settings){return {format:'deadfall-hud-preset',version:2,track:'Deadfall Junction',exportedAt:new Date().toISOString(),settings:appearance(settings)}}
function parse(f){if(f?.format!=='deadfall-hud-preset'||f.version!==2||f.track!=='Deadfall Junction')throw Error('Unsupported preset file');return appearance(f.settings)}
return {key,MAX,systems,system,appearance,library,file,parse,retro:()=>appearance(retro)};})();
