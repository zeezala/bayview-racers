

const $=id=>document.getElementById(id);
$('settingsVersion').textContent=globalThis.chrome?.runtime?.getManifest?.().version||'';
 const B=(id,n,d,v=true)=>({id,n,d,t:'bool',v}),R=(id,n,d,v,min,max,step=1,unit='')=>({id,n,d,t:'range',v,min,max,step,unit}),S=(id,n,d,v,opts)=>({id,n,d,t:'select',v,opts}),C=(id,n,d,v)=>({id,n,d,t:'color',v}),A=(id,n,d)=>({id,n,d,t:'action'}); const font=['Mono','System','Arial','Condensed','Impact'],styles=['Segment Outline','Digital Arcade','Sport Italic','Clean Racing','Slim Arcade','Retro LCD'];
const pages={general:{title:'HUD overview',intro:'Adjust all driving displays together.',groups:[['HUD visibility','Control all driving overlays at once.',[B('hide','Hide all HUDs','Temporarily hides the speed, gear, delta and sector overlays.',false),R('master','Master opacity','Changes transparency of all driving HUDs together.',100,0,100,1,'%')]],['Shortcuts & guidance','Make the interface work your way.',[{id:'key',n:'Run Analysis keybind',d:'Opens the latest analysis when available. Press again to close. Click the key to change it.',t:'key',v:'F'},B('descs','Show field descriptions','Keeps short explanations visible. Help icons remain available when turned off.'),A('guide','Restart setup guide','Walks you through the most important settings again.')]]]},speed:{title:'Speed HUD',intro:'Customize your speed display and its unit label.',groups:[['Visibility & layout','Move the speed group without losing your chosen spacing.',[B('enabled','Show speed','Shows current vehicle speed.'),B('locked','Lock speed position','Unlock to drag the entire speed group.'),B('showUnit','Show unit label','Displays KM/H or MPH below the speed.'),B('unitLocked','Lock unit position','Unlock to move the unit independently.'),A('resetUnit','Reset unit offset','Restores the default distance from the speed number.'),A('reset','Reset group position','Returns the entire group to the center of the screen.')]],['Appearance','Adjust the look and readability.',[R('size','Speed size','Changes speed number size.',56,20,150,2,'px'),R('opacity','Opacity','Changes only the speed display transparency.',100,10,100,1,'%'),C('color','Speed color','Changes speed digit color.','#ffffff'),S('font','Speed font','Choose one of six speed digit styles. Digital styles use drawn segments.',styles[3],styles),S('units','Units','Applies to every car, the HUD, Racing Line, Run Analysis and Database.','km/h',['km/h','mph'])]]]},gear:{title:'Gear HUD',intro:'Control the gear display independently of speed.',groups:[['Visibility & position','Keep the gear display attached or move it independently.',[B('gearEnabled','Show gear','Displays the current gear.'),B('gearLocked','Lock gear position','Unlock to drag the gear relative to speed.'),S('snapSide','Default gear side','Determines the default side relative to the speed number.','Right',['Right','Left']),A('resetGear','Reset gear offset','Restores the default gear spacing.')]],['Appearance','Inherits speed styling until independently customized.',[R('gearSize','Gear size','Changes gear digit size.',34,12,150,2,'px'),R('gearOpacity','Opacity','Changes gear display transparency.',100,10,100,1,'%'),C('gearColor','Gear color','Changes gear digit color.','#ffffff'),S('gearFont','Gear font','Changes gear digit style independently.',styles[3],styles),A('inherit','Reset to speed settings','Returns gear to inherited speed styling.')]]]},assist:{title:'Gear assist',intro:'Choose when the HUD suggests an upshift or downshift.',groups:[['Shift indicators','Visual prompts only. The extension never shifts for you.',[B('assist','Gear assist','Enables gear shift hints.'),B('up','Upshift indicator','Shows a hint when RPM exceeds the upshift threshold.'),B('down','Downshift indicator','Shows a hint below the downshift threshold; never in first, neutral or reverse.'),R('upRpm','Upshift RPM','RPM threshold for the upshift hint.',8800,1000,20000,100),R('downRpm','Downshift RPM','RPM threshold for the downshift hint.',4000,1000,20000,100),C('flashColor','Upshift flash color','Color of the flash in compatible speed styles.','#ff3030'),R('flashHz','Flash rate','Flashes per second while a shift is recommended. Preview shows a simulated shift.',2,.5,10,.1,' Hz')]]]},delta:{title:'Delta bar',intro:'See how much time you gain or lose against your reference.',groups:[['Visibility & layout','Choose which elements you want visible and where they appear.',[B('dHideText','Hide delta text','Hides only the number, leaving the bar visible.',false),B('dHideBar','Hide delta bar','Hides only the bar, leaving the number visible.',false),S('dpos','Text position','Places the delta number above or below the bar.','Top',['Top','Bottom']),S('orientation','Bar orientation','Choose which side represents slower (+) and faster (−).','+ left / − right',['+ left / − right','− left / + right']),A('resetDeltaText','Reset text position','Returns the number to its default offset from the bar.')]],['Size & style','Make the delta fit your HUD layout.',[R('dw','Bar width','Total width of the delta bar.',240,100,650,5,'px'),R('dh','Bar height','Thickness of the colored bar.',8,3,32,1,'px'),R('df','Text size','Size of the live delta number.',30,14,72,1,'px'),R('dopacity','Opacity','Transparency of the delta widget.',100,10,100,1,'%'),S('dfont','Font','Typeface of the delta number.','Mono',font),R('dr','Corner radius','Rounds the corners of the bar.',3,0,16,1,'px')]],['Colors & behavior','Tune how gains and losses are displayed.',[C('positive','Slower (+)','Color when you are losing time.','#ff454f'),C('negative','Faster (−)','Color when you are gaining time.','#65ed69'),R('dscale','Full scale','Delta at which the bar becomes completely filled.',2,.5,10,.5,'s'),B('dcenter','Center marker','Marks the zero point of the bar.'),B('dtextshadow','Text shadow','Adds a shadow to improve readability.')]],['Background & frame','Optional backing behind the delta.',[B('dframe','Panel / frame','Adds a background and outline behind the delta.',false),C('dbg','Panel color','Color of the optional backing.','#202733'),R('dbackground','Panel opacity','Transparency of the backing.',75,0,100,1,'%')]]]},sector:{title:'Sector box',intro:'Customize splits, sector deltas and lap summaries.',groups:[['Size & typography','Choose the dimensions of the timing box.',[R('sw','Width','Width of the sector box.',275,220,460,5,'px'),R('sf','Font size','Size of sector timing text.',13,10,24,1,'px'),S('sfont','Font','Typeface of sector timings.','Mono',font),R('sg','Row spacing','Space between sector rows.',6,2,14,1,'px'),R('sopacity','Opacity','Transparency of the whole timing box.',100,10,100,1,'%')]],['Colors & background','Control contrast and record colors.',[C('sbg','Background','Background color of the sector box.','#202733'),R('sbackground','Background opacity','Transparency of the box background.',88,0,100,1,'%'),C('sl','Label color','Color of sector labels.','#f9d65b'),C('stext','Time color','Color of sector times.','#f5f5f5'),C('spb','Personal best color','Color of personal best indicators.','#c28aff'),R('sr','Corner radius','Rounds the corners of the sector box.',6,0,16,1,'px'),B('sframe','Panel border','Shows a border around the box.'),B('ssummary','Show Last / Best / Opt','Displays last, best and optimal lap times below splits.',false)]]]},layout:{title:'Preview & layout',intro:'Preview the timing HUD without starting a race.',groups:[['Live preview','Move and test HUD widgets before racing.',[B('preview','Preview timing HUDs','Shows timing widgets outside a race.'),R('previewDelta','Preview delta','Simulates a time gain or loss for design testing.',-.62,-3,3,.01,'s'),A('resetDesign','Reset timing design','Restores the default timing HUD appearance.')]]]},data:{title:'Database & backup',intro:'Your runs and preferences are stored locally.',groups:[['Your data','Manage history and backups in the Database.',[A('dashboard','Open Database','View your saved runs, references, storage settings and extended analysis.'),A('backup','Full backup','Export your saved runs and preferences from the Database.'),A('hudPreset','HUD preset','Export HUD appearance and positions without run history.')]]]},diag:{title:'Diagnostics',intro:'Advanced troubleshooting. Usually not needed for normal racing.',groups:[['Telemetry','Record the official car feed for bug reports.',[B('ui','Record feed-state transitions','Includes state transitions in the diagnostic log.',false),A('record','Record','Starts a diagnostic recording.'),A('stop','Stop','Stops diagnostic recording.'),A('export','Export JSON','Exports the diagnostic data for troubleshooting.')]]]} };

// Revised design: automatic on-screen and inline previews, no preview switch.
const linkField=(id,n,d)=>({id,n,d,t:'link',v:true});
function replaceField(page,id,f){for(const g of pages[page].groups){const ix=g[2].findIndex(x=>x.id===id);if(ix>=0){g[2][ix]=f;return}}}
function changeField(page,id,props){for(const g of pages[page].groups)for(const f of g[2])if(f.id===id)Object.assign(f,props)}
replaceField('speed','locked',B('locked','Lock speed group','When locked, the whole group stays in place. Unlock to drag it.',false));
replaceField('speed','unitLocked',linkField('unitLocked','Attach unit label','Click the two puzzle pieces to detach the unit. Drag it independently on the game screen. Reattach to keep its offset.'));
replaceField('gear','gearLocked',linkField('gearLocked','Attach gear to speed','Detach the gear with the puzzle button to drag it independently. Reattaching preserves the chosen offset.'));
pages.delta.groups[0][2].splice(2,0,linkField('deltaLinked','Attach delta text to bar','Detach the delta number to drag it independently of the bar. Reattach to move both together.'));
changeField('speed','size',{v:108,max:260});changeField('gear','gearSize',{v:52,max:190});changeField('delta','dw',{v:340,max:1000});changeField('delta','dh',{v:10,max:60});changeField('delta','df',{v:40,max:160});changeField('sector','sw',{v:310,max:850});changeField('sector','sf',{v:16,max:64});changeField('sector','sg',{max:36});
pages.layout.title='HUD layout';pages.layout.intro='All HUDs appear automatically while Settings is open. Drag directly on the game screen.';pages.layout.groups=[['Position & scale','Your layout stays in the same relative position at different resolutions.',[R('hudScale','Overall HUD scale','Scales the driving HUDs together, on top of their individual size settings.',100,50,250,5,'%'),B('layoutLocked','Lock all positions','Stops accidental dragging while editing.',false),A('resetDesign','Reset HUD layout','Resets HUD styling and positioning to the clean default. Does not affect runs.')]],['Preview state','Simulate both directions of delta.',[R('previewDelta','Example delta','Changes the live example, not your actual lap comparison.',-.62,-3,3,.01,'s')]]];
pages.general.groups.unshift(['Default layout','A balanced ready-to-race layout, with all widgets aligned.',[A('preset','Reset HUD layout','Applies default HUD sizes, colors and screen positions. Existing custom layouts are never overwritten by an update.')]]);

for(const group of pages.assist.groups)group[2]=group[2].filter(f=>!['upRpm','downRpm'].includes(f.id));
pages.assist.groups[0][2].find(f=>f.id==='up').d='Flash at your chosen shift point. Neutral and top gear still warn at redline.';
pages.assist.groups[0][2].find(f=>f.id==='down').d='Optional lower gear hint only when the projected RPM is safe and the lower gear gives more tractive force.';
pages.assist.groups[0][2].find(f=>f.id==='flashColor').d='Shift warning color, independent of digit style.';

const vd=DDVisual.defaults;
const fxFields=(p)=>[B(p+'Glow','Outer glow','Add a colored halo around the digits.',vd[p+'Glow']),C(p+'GlowColor','Glow color','Color of the halo.',vd[p+'GlowColor']),R(p+'GlowSize','Glow spread','Size of the halo.',vd[p+'GlowSize'],0,20,1,'px'),R(p+'GlowBlur','Glow blur','Softness of the halo.',vd[p+'GlowBlur'],0,40,1,'px'),R(p+'GlowOpacity','Glow opacity','Transparency of the halo.',vd[p+'GlowOpacity'],0,100,1,'%'),B(p+'Outline','Outline','Add a visible border.',vd[p+'Outline']),C(p+'OutlineColor','Outline color','Color of the border.',vd[p+'OutlineColor']),R(p+'OutlineWidth','Outline thickness','Width of the border.',vd[p+'OutlineWidth'],0,8,.5,'px')];
for(const [page,prefix,label] of [['speed','speed','Speed digits'],['speed','unit','Unit label'],['gear','gear','Gear digits'],['delta','delta','Delta text']])pages[page].groups.push([label+' effects','Customize readability and appearance independently.',fxFields(prefix)]);
pages.rev={title:'Rev meter',intro:'Choose a gauge for your engine speed.',groups:[['Design & size','Choose a minimal gauge, then drag it into position.',[B('revEnabled','Show RPM HUD','Enable the customizable tachometer.',vd.revEnabled),S('revStyle','Gauge style','Radial ticks, needle, or a wide rising digital bar.',vd.revStyle,['Radial ticks','Radial needle','Retro rising bar',...DDExtra.revStyles]),R('revWidth','Width','Wide enough for a full-width racing display.',vd.revWidth,120,2400,10,'px'),R('revHeight','Height','Independent vertical dimension.',vd.revHeight,24,800,2,'px'),R('revTicks','Segments','Number of illuminated marks. High segment counts may reduce FPS, especially with glow effects or on lower-end hardware.',vd.revTicks,12,100,1),R('revThickness','Tick thickness','Relative thickness of illuminated marks.',vd.revThickness,15,100,1,'%')]],['Colors & intensity','RPM limit and shift window follow the actual car.',[C('revColor','Normal RPM','Active segment and needle color.',vd.revColor),C('revRed','Redline','Color above the engine redline.',vd.revRed),C('revShift','Perfect shift marker','Calculated upshift window; not shown on the final gear.',vd.revShift),R('revShiftWidth','Shift window','Width of highlighted shift band as percent of RPM scale.',vd.revShiftWidth,1,8,1,'%'),R('revIntensity','Lit intensity','Brightness of active marks.',vd.revIntensity,10,100,1,'%'),R('revDim','Unlit intensity','Brightness of inactive marks.',vd.revDim,0,100,1,'%'),R('revOpacity','Opacity','Overall transparency.',vd.revOpacity,10,100,1,'%')]],['Glow & outline','Customize the segment edges and glow.',fxFields('rev')]]};
const resetFields=[['speed','speed','Speed group'],['speed','unit','Unit label'],['gear','gear','Gear'],['delta','delta','Delta bar'],['delta','deltaText','Delta text'],['sector','sector','Sector box'],['rev','rev','Rev meter']];for(const [page,id,label] of resetFields){const f=A('center-'+id,'Reset '+label.toLowerCase()+' position','Moves this element to the center of the game screen, without changing its design. Attached sub-elements are detached first.');if(id==='speed')pages[page].groups[0][2]=pages[page].groups[0][2].filter(x=>x.id!=='reset');pages[page].groups[0][2].unshift(f);pages.layout.groups[0][2].push({...f})}
pages.presets={title:'HUD presets',intro:'Save a complete appearance, switch styles or recolor Speed, Gear and RPM together.',groups:[]};let editorRace=false,presetNames=[],presetNotice='',presetBusy=false,globalColorApplied=false,chosenPreset='Retro',presetNameDraft='';
pages.colors={title:'Global Colors',intro:'Synchronize the appearance of Speed, Gear and RPM.',groups:[]};
const extraField=(p,k,label,desc,min,max,step=1,unit='')=>R(p+k,label,desc,vd[p+k],min,max,step,unit);
const commonExtra=p=>[R(p+'Width','Width','Independent width.',vd[p+'Width'],24,1200,2,'px'),R(p+'Height','Height','Independent height.',vd[p+'Height'],10,600,2,'px'),R(p+'Opacity','Opacity','Overall transparency.',vd[p+'Opacity'],0,100,1,'%'),R(p+'Count','Segments / LEDs','Number of segments per side.',vd[p+'Count'],2,40),R(p+'Gap','Spacing','Space between segments.',vd[p+'Gap'],0,30),R(p+'DX','Attached X offset','Horizontal offset for integrated styles.',0,-400,400,1,'px'),R(p+'DY','Attached Y offset','Vertical offset for integrated styles.',0,-400,400,1,'px'),B(p+'Reverse','Reverse fill','Reverse the filling direction.',false),A('center-'+p,'Reset position','Center standalone indicator.')];
const fxExtra=p=>[C(p+'Empty','Resting / empty color','Unfilled parts.',vd[p+'Empty']),R(p+'Dim','Resting opacity','Visibility of inactive parts.',vd[p+'Dim'],0,100),...fxFields(p)];
pages.nit={title:'Nitrous',intro:'Two full bottles, based on the live car feed. Ring stays attached to Speed; standalone styles can be dragged.',groups:[['Design','Choose a style and customize both bottles.',[B('nitEnabled','Show nitrous HUD','Enable this optional indicator.',false),S('nitStyle','Style','Eight styles including an integrated speed ring and bottle.',vd.nitStyle,DDExtra.nitStyles),...commonExtra('nit'),B('nitPercent','Show percentage','Percentage of total capacity.',false),B('nitHideEmptyCar','Hide without nitrous','Hide for cars without a fitted bottle.',true),B('nitActiveGlow','Active glow','Glow while the bottle is burning.',true),B('nitSmooth','Smooth animation','Smooth small changes in fill.',true)]],['Colors & effects','Primary and additional bottle colors.',[C('nitColor','Primary color','First bottle.',vd.nitColor),C('nitSecondary','Secondary color','Second bottle.',vd.nitSecondary),...fxExtra('nit')]]]};
pages.slip={title:'Wheel Slip',intro:'Optional actual tyre slip; not a traction-control intervention signal.',groups:[['Design','Left and right are independent.',[B('slipEnabled','Show Wheel Slip HUD','Off by default.',false),S('slipStyle','Style','Choose an LED arrangement or flashing icon.',vd.slipStyle,DDExtra.slipStyles),...commonExtra('slip'),S('slipShape','LED shape','Round, square or line.',vd.slipShape,['Round','Square','Line']),R('slipCenterGap','Center gap','Space between left and right groups.',vd.slipCenterGap,0,200),B('slipHideInactive','Hide inactive LEDs','Hide unlit LEDs.',false),S('slipRest','Resting icon','Visibility without detected slip.',vd.slipRest,['Dimmed','Visible','Hidden']),B('slipFlash','Severe slip flash','Flash for severe slip.',true),R('slipFlashHz','Flash frequency','Flashes per second.',vd.slipFlashHz,.5,5,.5,' Hz')]],['Sensitivity','Measured slip velocity in m/s; thresholds are adjustable.',[S('slipSelection','Wheel selection','Select wheels for analysis.',vd.slipSelection,['All','Driven','Front','Rear']),R('slipSpin','Wheelspin threshold','Positive longitudinal slip.',vd.slipSpin,.2,15,.1,' m/s'),R('slipLock','Lock-up threshold','Negative longitudinal slip magnitude.',vd.slipLock,.2,15,.1,' m/s'),R('slipLateral','Lateral threshold','Sideways tyre slip.',vd.slipLateral,.2,15,.1,' m/s'),R('slipScale','Full scale multiplier','Threshold multiplied by this value is full scale.',vd.slipScale,1.2,8,.1),B('slipSmooth','Smooth / hysteresis','Reduce flicker near threshold.',true)]],['Colors & effects','Customize each slip type.',[C('slipColor','Wheelspin color','Positive slip.',vd.slipColor),C('slipLockColor','Lock-up color','Negative slip.',vd.slipLockColor),C('slipLateralColor','Lateral color','Sideways slip.',vd.slipLateralColor),C('slipRestColor','Resting icon color','Inactive traction icon.',vd.slipRestColor),...fxExtra('slip')]]]};
pages.rev.groups.push(['Digital RPM & LED modes','These new options affect only the three new styles; legacy styles remain unchanged.',[R('revLedCount','LED count','Independent count for the two new LED styles.',12,4,40,1,''),S('revFont','Digital font','Same six speed fonts.',vd.revFont,['1','2','3','4','5','6']),B('revShowLabel','Show RPM label','Display RPM below the digits.',true),R('revArc','LED arc angle','Angle of the LED arc.',180,60,300,5,'°'),B('revHideInactive','Hide inactive LEDs','Unlit LEDs invisible.',false),B('revFlash','Redline flash','All LEDs flash at redline by default.',true),R('revFlashHz','Flash frequency','Flashes per second. High rates may be uncomfortable.',4,.5,10,.5,' Hz'),C('revFlashColor','Flash color','Color during redline warning.',vd.revFlashColor),S('revFlashMode','Flash mode','All or currently lit LEDs.',vd.revFlashMode,['All','Lit']),B('revDigitalFlash','Flash digital RPM','Blink digits at redline.',false),B('revSyncFlash','Sync with speed frequency','Use the same flash rate as Speed.',false)]]);
pages.performance={title:'Performance',intro:'Choose a preset or adjust each display separately.',groups:[
 ['Racing Line','',[
  R('lineRate','Refresh rate','Maximum redraws per second.',30,15,60,5,' Hz'),
  R('lineResolution','Resolution','Lower values draw fewer pixels without changing the size on screen.',70,50,100,5,'%'),
  R('lineAhead','Look ahead','Maximum distance to draw. Shorter distances reduce rendering work.',80,60,300,10,' m')
 ]]
]};
pages.general.groups.push(['HUD profiles','Global or individual settings by car model. Switches apply on Done.',[S('profileMode','HUD Profile Mode','New cars inherit the global HUD. Individual settings are saved locally.','One global HUD setting',['One global HUD setting','Each car keeps its own HUD settings']),A('resetCarProfile','Reset to Global HUD','Replace this car’s HUD settings with global settings. Other cars are not changed.')]]);
pages.speed.groups.push(['Digit alignment','Choose the fixed anchor for changing speed digits.',[S('speedAlign','Speed Alignment','Choose where the digits grow.','Center',['Left','Center','Right'])]]);pages.nit.groups.push(['Percentage & bottle lettering','Independent text controls.',[S('nitTextPosition','Text Position','Above or below the HUD.','Below',['Above','Below']),R('nitTextSize','Text Size','Percentage font size.',20,8,90,1,'px'),S('nitTextFont','Text Font','Choose one of the six speed fonts.','4',['1','2','3','4','5','6']),C('nitTextColor','Text Color','Percentage color.','#ffffff'),R('nitTextOffset','Text Offset','Distance from indicator.',4,0,80,1,'px'),R('nitTextOpacity','Text Opacity','Independent text opacity.',100,10,100,1,'%'),B('nitTextGlow','Text glow','Enable percentage glow.',false),C('nitTextGlowColor','Text glow color','Percentage glow color.','#39caff'),R('nitTextGlowBlur','Text glow blur','Glow radius.',5,0,40),B('nitTextOutline','Text outline','Outline the percentage text.',false),C('nitTextOutlineColor','Text outline color','Percentage outline.','#111820'),R('nitTextOutlineWidth','Text outline width','Outline thickness.',1,0,8),B('nitNOS','NOS lettering','Show vertical NOS label.',true),C('nitNOSColor','NOS Color','Bottle lettering color.','#ffffff'),R('nitNOSSize','NOS Size','Bottle lettering size.',18,6,60,1,'px')]]);pages.general.groups[2][2]=pages.general.groups[2][2].filter(f=>f.id!=='key');pages.popup={title:'Pop-up Windows',intro:'Position and behavior of race and analysis notifications. Settings are global.',groups:[['Race Notification','Drag the title on the game screen.',[R('raceOpacity','Opacity','Race window opacity.',100,10,100,1,'%'),B('raceLocked','Lock race position','Prevent accidental dragging.',false)]],['Run Analysis','Drag the post-race launcher.',[R('analysisOpacity','Opacity','Analysis launcher opacity.',100,10,100,1,'%'),B('analysisLocked','Lock analysis position','Prevent accidental dragging.',false),B('hideAnalysis',"Don't show Run Analysis",'Hide the automatic launcher; the keybind and database still work.',false)]],['Interface & shortcuts','Ctrl + Shift + K resets interface positions.',[B('safeZone','Restrict to Mouse Safe Zone','Keep interactive elements inside the central 4:3 area.',true),{id:'key',n:'Pop-up Keybind',d:'Toggle jump inclusion in Downhill Ready; open Run Analysis after a race.',t:'key',v:'F'},{id:'referenceKey',n:'Switch Best / Optimal',d:'Switch reference during Ready.',t:'key',v:'B'},{id:'settingsKey',n:'Open Settings',d:'Open settings even if the menu is inaccessible.',t:'key',v:'K'}]]]};pages.website={title:'Website connection',intro:'Your driver name comes from your Bayview Racers profile. Change it on the website.',groups:[]};
pages.racingLine={title:'Racing Line',intro:'Follow a saved lap or choose an online reference at Ready. Downhill uses your jump filter.',groups:[
 ['On the road','',[
  B('lineEnabled','Show racing line','Follow your best or a selected personal or online reference. Turning the line on does not change your delta.',false),
  R('lineWidth','Width','Width of the ribbon on the road.',95,25,240,5,' cm'),
  R('lineOpacity','Opacity','Maximum visibility of the ribbon.',80,10,100,1,'%'),
  S('lineStyle','Style','Dashes spread out as you speed up. Arrows mark the path with open tips.','Solid',DDLinePainter.styles),
  S('lineColorMode','Color mode','Reference inputs follow your best run. Predictive speed compares your speed with the lowest speed just ahead on that run.','Reference inputs',['Reference inputs','Predictive speed']),
  R('lineAnticipation','Speed lookahead','Look this far into the reference so colors change before a braking point.',.6,.2,1.2,.1,' s'),
  C('lineSafe','On pace','At or below the upcoming reference speed.','#36ed8c'),
  C('lineCaution','Ease off','Above the upcoming speed.','#ffd451'),
  C('lineExcess','Slow down','Well above the upcoming speed.','#ff394e'),
  B('lineAdaptive','Shorten at blind bends','Fade the line near crests and tight turns. Walls and traffic may still obscure the road.',true),
  R('lineHeight','Height offset','Lower the ribbon if it floats above the road.',-32,-100,50,1,' cm')
 ]],
 ['Pedal colors','',[
  C('lineGas','Throttle','Your best run was on the gas.','#36ed8c'),
  C('lineCoast','Coast','Neither pedal was pressed. Missing data appears in blue-grey.',DDRacingLine.settings().lineCoast),
  C('lineBrake','Brake','Braking takes priority over throttle.','#ff394e')
 ]],
 ['Dynamic visibility','',[
  B('lineDynamic','Dim at full throttle','Brighten the line as you approach braking or coasting on your best run.',true),
  R('lineStraight','Full throttle brightness','Relative to the opacity above.',22,0,100,1,'%'),
  R('lineWarning','Warning lead time','Start brightening this long before the next brake or coast zone.',2.5,1,5,.5,' s')
 ]],
 ['Braking bar','',[
  B('lineBar','Show braking bar','Follow the pointer from right to left as you slow down. Hit the green zone at the lowest speed of your best run through this corner.',true),
  S('lineBarMode','Display','Choose Countdown only for a shrinking strip and a brief flash at the braking point.','Full bar',['Full bar','Countdown only']),
  R('lineLead','Countdown','The thin strip runs out at the braking point. Timing follows your current speed.',2,1,3,.5,' s'),
  R('lineDrop','Speed drop over','Show only when your best run slowed by more than this amount while braking.',20,5,100,5,' km/h'),
  R('lineTolerance','Target range ±','The white tick is your target. The green zone extends this far on each side.',5,1,15,1,' km/h'),
  B('lineNumber','Target speed','Show the target in your speedometer units. Turn off for colors only.',true),
  R('lineBarSize','Bar size','Scale the whole braking bar.',100,60,160,5,'%'),
  R('lineBarOpacity','Bar opacity','Controls the whole bar including the target speed. The countdown text has its own opacity.',100,0,100,1,'%'),
  B('lineCountdownText','Show countdown text','Show seconds and tenths below the bar, then a red BRAKE cue at the braking point.',false),
  R('lineTextSize','Text size','Size of the countdown and BRAKE.',26,12,64,1,' px'),
  S('lineTextFont','Font','Font for the countdown and BRAKE.','Mono',font),
  R('lineTextOpacity','Text opacity','Applies to the countdown and BRAKE independently of bar opacity.',100,0,100,1,'%'),
  C('lineTextColor','Countdown color','The BRAKE cue always appears in red.','#ffffff'),
  C('lineGreen','On target','Target range and glow.','#67fa89'),
  C('lineFast','Too fast','Pointer to the right of the target range.','#ff445a'),
  C('lineSlow','Too slow','Pointer to the left of the target range.','#ff9f3c')
 ]]
]};
pages.map={title:'Minimap',intro:'Deadfall Junction only. Follows your car in free roam and races. Hide the original minimap in Game settings (F9).',groups:[["Visibility & geometry","A perspective view of the known Deadfall road. No other world maps yet.",[B("mapEnabled","Show minimap HUD","Only appears near the Deadfall Junction road.",false),S("mapShape","Shape","Choose a borderless ellipse or wide rectangle.","Floating",["Floating", "Wide rectangle"]),R("mapWidth","Width","Independent horizontal size.",620,160,1600,1," px"),R("mapHeight","Height","Independent vertical size.",440,120,1100,1," px"),R("mapTilt","Perspective tilt","Real perspective projection: higher values compress the distant road.",48,0,70,1,"\u00b0"),R("mapRange","Visible range","Approximate distance covered, in world metres.",400,80,1500,1," m"),B("mapAutoZoom","Speed-sensitive zoom","Show more road at higher speeds.",true),B("mapRotate","Heading up","Rotate with the car, or keep world orientation.",true),R("mapAnchor","Player vertical position","Move the arrow lower to see more road ahead.",66,35,78,1,"%"),R("mapFade","Edge softness","0 is a crisp edge, higher values dissolve into transparency.",38,0,90,1,"%"),R("mapRoadBlur","Road edge blur","Softens the road itself, independently of the outer fade. May cost FPS.",0,0,12,1," px")]],["Road & player","Customize the projected road and the live player marker.",[C("mapRoadColor","Free roam road color","Color of the known road outside an event.","#b4c0c8"),C("mapRouteColor","Race route color","Highlighted road when the race is active.","#80ff68"),C("mapPlayerColor","Player arrow color","Independent arrow color.","#ffffff"),R("mapRoadWidth","Road thickness","12 m follows the recorded road width. Increase for a bolder line.",12,5,90,1," m"),R("mapRoadOpacity","Road opacity","Transparency of the road layer.",90,10,100,1,"%"),R("mapOpacity","Map opacity","Overall minimap transparency.",100,10,100,1,"%"),R("mapArrowSize","Arrow size","Size of the player marker.",28,8,90,1," px")]],["Light & depth","Optional glow, raised road, center highlight and background haze.",[R("mapGlow","Glow intensity","Brightness of the soft bloom.",65,0,100,1,"%"),C("mapGlowColor","Glow color","Color of the projected road light.","#80ff68"),R("mapGlowBlur","Glow blur","Spread of the bloom.",18,0,45,1," px"),C("mapOutlineColor","Road edge color","Optional edge around the road itself.","#193529"),R("mapOutlineWidth","Road edge width","0 disables the road outline.",2,0,12,1," m"),R("mapDepth","Road depth","Subtle raised shadow below the road.",3,0,20,1," px"),R("mapCore","Light core","White highlight down the center of the road.",22,0,100,1,"%"),C("mapBgColor","Background color","Optional translucent haze.","#152730"),R("mapBackground","Background opacity","0 leaves only the floating roads.",0,0,90,1,"%")]]]};
let values={snapToGrid:false,...DDRacingLine.settings(),...DDPerformance.settings()};Object.values(pages).forEach(p=>p.groups.forEach(g=>g[2].forEach(f=>values[f.id]=f.v))); const nav=[
 ['', [['general','Overview'],['performance','Performance']]],
 ['DRIVING HUD',[['speed','Speed'],['gear','Gear'],['assist','Gear assist'],['rev','Rev meter'],['nit','Nitrous'],['slip','Wheel Slip'],['map','Minimap']]],
 ['RACE HUD',[['delta','Delta bar'],['sector','Sector box'],['racingLine','Racing Line']]],
 ['', [['popup','Pop-up Windows'],['presets','HUD presets'],['colors','Global Colors'],['data','Database & backup'],['website','Website connection'],['diag','Diagnostics']]]
];
function renderNav(){
 const root=$('nav'),scroll=root.scrollTop;
 root.replaceChildren();
 for(const [label,links] of nav){
   const section=el('div','nav-section');
   if(label)section.append(el('div','label',label));
   for(const [id,title] of links){
     const control=button(title,()=>{active=id;capture=false;render()},id===active?'active':'');
     control.dataset.page=id;
     if(id===active)control.setAttribute('aria-current','page');
     section.append(control);
   }
   root.append(section);
 }
 root.scrollTop=scroll;
}
let active='general',capture=false,until=0,timer=null,available=false;
function el(tag,cls,txt){let x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x}function button(txt,fn,cls){let b=el('button',cls,txt);b.onclick=fn;return b}
Object.assign(pages.general,{title:'HUD overview',intro:'Adjust all driving displays together. Choose a widget on the left to fine-tune it.'});
Object.assign(pages.nit,{title:'Nitrous',intro:'Display the remaining charge in both bottles.'});
Object.assign(pages.slip,{title:'Wheel slip',intro:'See which tires are losing grip.'});
Object.assign(pages.popup,{title:'Pop-up Windows',intro:'Choose a notification to preview and move it on screen.'});
Object.assign(pages.assist,{intro:'Visual shift hints for your current car and gearbox.'});
Object.assign(pages.gear,{intro:'Use the speed style or customize your gear display.'});
pages.popup.groups.push(['Personal record','',[
 B('hideAnnouncement','Hide record announcement','Your records are still saved. Sharing preferences stay the same.',false),
 R('announcementOpacity','Opacity','Personal record announcement opacity.',100,10,100,1,'%'),
 B('announcementLocked','Lock position','Prevent accidental dragging.',false),
 R('announcementSeconds','Duration','How long each announcement stays on screen.',5,2,12,1,' s')
]]);
for(const f of pages.popup.groups.at(-1)[2])values[f.id]=f.v;
const fieldsById=new Map(Object.values(pages).flatMap(p=>p.groups.flatMap(g=>g[2])).map(f=>[f.id,f]));
for(const [id,label] of Object.entries({showUnit:'Show units',speedAlign:'Alignment',profileMode:'HUD profile',
 revStyle:'Style',revEnabled:'Show rev meter',nitEnabled:'Show nitrous',slipEnabled:'Show wheel slip',gearLocked:'Attach gear to speed',
 hideAnalysis:'Hide analysis shortcut',safeZone:'Mouse safe zone',key:'Run analysis / jump filter',
 revSyncFlash:'Use shift flash rate',revFlashHz:'Flash rate',nitTextPosition:'Position',nitTextSize:'Size',nitTextFont:'Font',nitTextOffset:'Offset',
 nitTextColor:'Color',nitTextOpacity:'Opacity',nitNOSSize:'Letter size',nitNOSColor:'Letter color'}))fieldsById.get(id).n=label;
Object.assign(fieldsById.get('revStyle'),{d:'Select a dial, bar, digital readout or LED layout.'});
Object.assign(fieldsById.get('revLedCount'),{d:'More LEDs can reduce performance.'});
Object.assign(fieldsById.get('nitStyle'),{d:'The ring follows Speed. Drag other indicators anywhere.'});
const expandedGroups=new Map();
let previewVisual=DDVisual.config(values);
function optionField(id,wizard){
 let f=fieldsById.get(id);
 if(id==='units'&&active==='general'&&!wizard)f={...f,n:'Speed units'};
 if(id==='lineDrop'||id==='lineTolerance'){
  // Keep the unrounded physical value until the user actually moves the slider.
  const converted=DDUnits.mph;
  const show=n=>+DDUnits.number(n,converted||!Number.isInteger(n)?1:0);
  f={...f,min:show(f.min),max:show(f.max),unit:' '+DDUnits.label,
    step:(converted||(values[id]-f.min)%f.step!==0) ? .1 : f.step,read:show,write:DDUnits.kmh};
 }
 if(id==='lineSafe')f={...f,d:'At or below the upcoming speed, allowing '+DDUnits.limit(3)+'.'};
 if(id==='lineCaution'||id==='lineExcess')f={...f,d:'More than '+DDUnits.limit(id==='lineCaution'?3:12)+' over the upcoming speed.'};
 if(['revSize','nitSize','slipSize'].includes(id)){
   const rev=id==='revSize';
   f={...R(id,'Size','Resizes the entire display without stretching it.',0,rev?120:id==='nitSize'?54:24,rev?800:600,1,'px'),
     storage:rev?'revWidth':id==='nitSize'?'nitHeight':'slipHeight'};
 }
 if(id==='revThickness'&&values.revStyle.startsWith('Minimal'))f={...f,n:'LED size',d:'Diameter of each light.'};
 if(id==='revShiftWidth'&&values.revStyle.startsWith('Minimal'))f={...f,n:'Marker thickness',unit:'px',d:'Width of the shift marker outline.'};
 if(!f)throw Error('Missing HUD setting '+id);
 if(values.lineBarMode==='Countdown only'){
  if(id==='lineSlow')f={...f,n:'Countdown',d:'Color of the strip before braking.'};
  if(id==='lineFast')f={...f,n:'Brake now',d:'Brief flash when you reach the braking point.'};
 }
 const row=field(f);
 if(wizard){
   row.id='setup-'+id;
   row.querySelectorAll('.desc,.help,.bubble,.flash-test-note').forEach(n=>n.remove());
 }
 return row;
}
function appendOptions(container,page,wizard=false){
 const groups=DDHudOptions.groups(page,values,wizard);
 for(const {title,fields,expanded} of groups){
   const key=(wizard?'setup-':'')+page+'-'+title;
   const box=el('details','card options');
   box.open=expandedGroups.get(key)??expanded;
   box.addEventListener('toggle',()=>{if(box.isConnected)expandedGroups.set(key,box.open)});
   box.append(el('summary',null,title));
   if(page==='racingLine'&&fields.includes('lineBar')&&values.lineBar){
    const tools=el('div','bar-tools');
    tools.append(el('span',null,values.layoutLocked?'Unlock the layout in Overview to move the bar.':'Drag the bar on screen. Minimize Settings to see its exact race position.'),
     button('Reset position',()=>{values.lineBarX=.5;values.lineBarTop=.4;stageBar()}));
    box.append(tools);
   }
   for(const id of fields){
    box.append(optionField(id,wizard));
    if(id==='lineColorMode'&&values.lineColorMode==='Predictive speed'){
     box.append(el('div','line-info','Your speed vs. the lowest reference speed just ahead. Ease off above +'+DDUnits.limit(3)+'. Slow down above +'+DDUnits.limit(12)+'.'));
    }
   }
   if(page==='map'&&fields.includes('mapEnabled')){
    box.append(button('Performance · '+values.mapMode+' · '+DDPerformance.mapHz[values.mapMode]+' Hz →',()=>{
     active='performance';render();$('performance-map').scrollIntoView({block:'nearest'});
    },'line-performance-link'));
   }
   if(!wizard&&page==='racingLine'&&fields.includes('lineEnabled')&&values.lineEnabled){
    const link=button('Performance  ·  '+values.lineRate+' Hz  /  '+values.lineResolution+'%  /  '+values.lineAhead+' m  →',()=>{active='performance';render();$('performance-line').scrollIntoView({block:'nearest'})},'line-performance-link');
    box.append(link);
   }
   container.append(box);
 }
 if(page==='assist'&&values.assist&&values.up)container.append(shiftCard());
}
function refreshOptions(focusId){
 const wizard=setupStep>=0,container=wizard?setup.querySelector('.setup-fields'):$('content');
 if(!container)return;
 const scroll=container.scrollTop;
 const selector=focusId?'#'+(wizard?'setup-':'field-')+focusId+' .control :is(input,select,button)':null;
 const target=selector&&container.querySelector(selector);
 const offset=target?.getBoundingClientRect().top;
 render();
 const next=wizard?setup.querySelector('.setup-fields'):$('content');
 if(!next)return;
 const control=selector&&next.querySelector(selector);
 next.scrollTop=scroll;
 if(control){
   if(focusId==='lineEnabled')next.scrollTop=0;
   else if(offset!=null)next.scrollTop+=control.getBoundingClientRect().top-offset;
   control.focus({preventScroll:true});
 }
}
function renderPerformance(container){
 const api=DDPerformance,presets=Object.keys(api.presets),root=el('div','performance');
 const visible=!values.hide&&values.master>0;
 const onDriving=values.enabled||values.gearEnabled||values.revEnabled||
  (values.nitEnabled&&values.nitStyle!=='Ring around speed')||
  (values.slipEnabled&&values.slipStyle!=='Speed Side LEDs');
 const parts=[];
 function group(key,title,modes,choose){
  const card=el('section','performance-row'),top=el('div','performance-title');
  card.id='performance-'+key;
  const readout=el('span'),row=el('div','mode-buttons');
  row.setAttribute('role','group');row.setAttribute('aria-label',title);
  top.append(el('h3',null,title),readout);
  for(const name of modes){
   const b=button(name,()=>{choose(name);refresh()});
   b.dataset.mode=name;b.setAttribute('aria-pressed','false');
   row.append(b);
  }
  const status=el('div','performance-detail');
  card.append(top,row,status);
  root.append(card);
  function show(selected,enabled,detail){
   for(const b of row.children)b.setAttribute('aria-pressed',String(b.dataset.mode===selected));
   readout.textContent=selected==='Custom'?selected:'';
   status.classList.toggle('is-off',!enabled);
   if(key!=='preset'){
    const prefix=enabled?'On':!visible?'Off · HUD hidden':'Off';
    status.replaceChildren(el('strong',null,prefix),document.createTextNode('  ·  '+detail));
   }else status.textContent=detail;
  }
  return {card,show};
 }
 const all=group('preset','Preset',presets,name=>api.apply(values,name));
 const driving=group('driving','Driving HUD',['Eco','Normal'],name=>values.drivingMode=name);
 const map=group('map','Minimap · Deadfall Junction only',presets,name=>values.mapMode=name);
 const delta=group('delta','Delta bar',presets,name=>values.deltaMode=name);
 const line=group('line','Racing Line',presets,name=>api.apply(values,name,true));
 const details=el('details','performance-tune');
 details.append(el('summary',null,'Fine-tune Racing Line'));
 for(const key of ['lineRate','lineResolution','lineAhead']){
  const control=optionField(key,false);
  control.querySelector('input').addEventListener('input',refresh);
  parts.push([key,control]);details.append(control);
 }
 line.card.append(details);
 function refresh(){
  all.show(api.selection(values),true,'Apply to all displays or mix the settings below.');
  const eco=values.drivingMode==='Eco';
  driving.show(values.drivingMode,visible&&onDriving,
    (eco?'15':'30')+' Hz speed & gear  ·  '+(eco?'10':'20')+' Hz revs, nitrous & slip');
  map.show(values.mapMode,visible&&values.mapEnabled&&values.mapOpacity>0,
    api.mapHz[values.mapMode]+' Hz · '+({Eco:'Reduced resolution',Medium:'Road depth',High:'Full effects'})[values.mapMode]);
  delta.show(values.deltaMode,visible&&(!values.dHideBar||!values.dHideText)&&values.dopacity>0,
    'Up to '+(1000/api.deltaMs[values.deltaMode])+' updates/s'+(values.dHideBar&&!values.dHideText?' · Time only':''));
  line.show(api.selection(values,true),visible&&values.lineEnabled,
    values.lineRate+' Hz  ·  '+values.lineResolution+'% resolution  ·  '+values.lineAhead+' m ahead');
  for(const [key,row] of parts){
   row.querySelector('input').value=values[key];
   row.querySelector('output').textContent=values[key]+fieldsById.get(key).unit;
  }
 }
 refresh();
 const note=el('section','performance-note');
 note.append(el('h3',null,'How much work does High add?'),
  el('p',null,'Compared with Eco, High allows up to 5× as many delta redraws. Normal refreshes the driving HUD twice as often. Minimap on High allows 4× as many updates and enables glow and blur. Racing Line on High draws up to twice as often with about twice as many pixels per frame.'),
  el('p',null,'In our 1080p Downhill tests, High used 1.3–2× as much script time for Racing Line as Eco. Actual FPS depends on your PC.'),
  el('p',null,'Timing, delta calculations and recording stay at full precision in every mode.'));
 root.append(note);container.append(root);
}
function render(){
 renderNav();
 const q=$('quickCenter'),id=({speed:'speed',gear:'gear',rev:'rev',nit:'nit',slip:'slip',map:'map',delta:'delta',sector:'sector'})[active];
 q.hidden=!id||(id==='speed'?!values.enabled:id==='delta'?values.dHideBar&&values.dHideText:values[id+'Enabled']===false);
 q.onclick=()=>centerWidget(id);
 const p=pages[active],c=$('content');
 c.replaceChildren(previewHeader(p));
 if(active==='racingLine'&&values.lineEnabled){
  sampleControls(c.firstElementChild);
  const state=diagnosticState?.racingLine;
  if(editorRace&&state?.enabled){
   const note=!state.reference?'No personal best for this car and race.':!state.samples?'Loading your best run…':
    !state.camera?'Waiting for the game camera.':state.visible?'Racing line active.':'Racing line hidden.';
   c.firstElementChild.append(el('p','intro',note));
  }
 }
 if(active==='popup')c.append(popupPreviewControls());
 if(active==='performance')renderPerformance(c);
 else if(active==='diag')renderDiagnostics(c);
 else if(active==='presets')renderPresets(c);
 else if(active==='colors')renderGlobalColors(c);
 else if(active==='website')renderSharing(c);
 else if(active==='data'){
   const [title,desc,fields]=p.groups[0],card=el('section','card');
   card.append(el('h3',null,title),el('p',null,desc),...fields.map(field));
   c.append(card);
 }else{
   appendOptions(c,active);
 }
 c.scrollTop=0;preview();
}
Object.assign(values,{shiftMode:'auto',shiftRpm1:0,shiftRpm2:0,shiftRpm3:0,shiftRpm4:0,shiftRpm5:0});
const defaultValues={...values};
const basePositions={map:[.15,.78],speed:[.5,.83],delta:[.5,.14],sector:[.16,.35],rev:[.5,.7],nit:[.5,.92],slip:[.5,.75]};
let positions=JSON.parse(JSON.stringify(basePositions));
let offsets={unit:[0,0],gear:[0,0],deltaText:[0,0]};let inlineZoom=100,panelMinimized=false,panelXY=null;
const linked={unit:'unitLocked',gear:'gearLocked',deltaText:'deltaLinked'};
function puzzleIcon(joined){return `<svg viewBox="0 0 46 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2 4H12V7a3 3 0 1 0 6 0V4H23V10a3 3 0 1 1 0 6V24H2Z" fill="currentColor" fill-opacity=".12"/><g class="piece2"><path d="M23 4H43V24H34V21a3 3 0 1 0-6 0V24H23V16a3 3 0 1 0 0-6Z" fill="currentColor" fill-opacity=".14"/></g></svg>`}
let presetRequested=false;function resetPreset(){DDHudOptions.resetSizes();presetRequested=true;const keep=Object.fromEntries(['units','deltaMode','mapMode','drivingMode','lineRate','lineResolution','lineAhead','key','ui','descs','profileMode','safeZone','snapToGrid','raceLocked','analysisLocked','raceOpacity','analysisOpacity','hideAnalysis','announcementPos','announcementOpacity','announcementLocked','announcementSeconds','hideAnnouncement','settingsKey','referenceKey','readyPos','analysisPos'].map(k=>[k,values[k]]));Object.assign(values,defaultValues,keep);values.inherit=false;positions=JSON.parse(JSON.stringify(basePositions));offsets={unit:[0,0],gear:[0,0],deltaText:[0,0]};render()}
function centerWidget(id){if(id==='nit'||id==='slip'){values[id+'DX']=0;values[id+'DY']=0;}if(positions[id])positions[id]=[.5,.5];else if(linked[id]){const parent=id==='deltaText'?'delta':'speed';values[linked[id]]=false;offsets[id]=[.5-positions[parent][0],.5-positions[parent][1]]}if(id==='speed')values.locked=false;values.layoutLocked=false;refreshOptions();return true}
function posOf(id){if(positions[id])return positions[id];const parent=id==='deltaText'?'delta':'speed';const b=positions[parent];return [b[0]+offsets[id][0],b[1]+offsets[id][1]]}

const segmentMap={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg'};
const segmentShapes={a:'11,4 43,4 49,10 43,16 11,16 5,10',b:'45,18 51,12 57,18 57,43 51,49 45,43',c:'45,55 51,49 57,55 57,80 51,86 45,80',d:'11,82 43,82 49,88 43,94 11,94 5,88',e:'3,55 9,49 15,55 15,80 9,86 3,80',f:'3,18 9,12 15,18 15,43 9,49 3,43',g:'11,43 43,43 49,49 43,55 11,55 5,49'};
function digitPaint(n,value,style){const text=String(value);if(n.dataset.digitValue===text&&n.dataset.digitStyle===style)return;n.dataset.digitValue=text;n.dataset.digitStyle=style;n.replaceChildren();n.style.fontFamily='Arial,sans-serif';n.style.fontStyle='normal';n.style.fontWeight='850';n.style.letterSpacing='-.06em';n.style.transform='';if(![styles[0],styles[1],styles[5]].includes(style)||!/^\d+$/.test(text)){n.textContent=text;if(style===styles[2]){n.style.fontStyle='italic';n.style.fontWeight='900';n.style.letterSpacing='-.09em'}if(style===styles[4]){n.style.fontFamily='ui-monospace,Consolas,monospace';n.style.fontWeight='400';n.style.letterSpacing='-.09em'}return}const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${text.length*63} 98`);svg.setAttribute('aria-label',text);svg.style.cssText=`display:block;height:.94em;width:${text.length*.605}em;overflow:visible`;for(const [i,d] of [...text].entries()){const g=document.createElementNS(ns,'g');g.setAttribute('transform',`translate(${i*63} 0)`);for(const [k,poly] of Object.entries(segmentShapes)){const active=segmentMap[d].includes(k),q=document.createElementNS(ns,'polygon');q.setAttribute('points',poly);if(style===styles[0]){q.setAttribute('fill','none');q.setAttribute('stroke','currentColor');q.setAttribute('stroke-width',active?'2.7':'1');q.setAttribute('opacity',active?'1':'.1')}else{q.setAttribute('fill','currentColor');q.setAttribute('opacity',active?'1':style===styles[5]?'.12':'0');if(style===styles[5])q.setAttribute('transform','translate(5 5) scale(.83 .90)');}g.append(q)}svg.append(g)}if(style==='Digital Arcade'&&(n.id==='number'||n.dataset.hudDigits==='speed')){const bounds={'0':[3,57],'1':[45,57],'2':[3,57],'3':[5,57],'4':[3,57],'5':[3,57],'6':[3,57],'7':[5,57],'8':[3,57],'9':[3,57]},left=bounds[text[0]][0],right=(text.length-1)*63+bounds[text.at(-1)][1],width=right-left+2;svg.setAttribute('viewBox',`${left-1} 0 ${width} 98`);svg.style.width=(width/63*.605)+'em';}n.append(svg)}
function mixHex(a,b,t){const ch=(v,i)=>parseInt(v.slice(1+i*2,3+i*2),16);return '#'+[0,1,2].map(i=>Math.round(ch(a,i)+(ch(b,i)-ch(a,i))*t).toString(16).padStart(2,'0')).join('')}
const demoSplits=[['24.51','−0.28','gain'],['26.38','+0.34','loss'],['25.19','−0.41','pb'],['23.76','+0.12','loss'],['26.13','−0.23','gain']];
let sectorEpoch=0;let flashPreviewUntil=0;let previewClock=0,previewSpeed=164,previewGear=3,previewIsShift=false,previewDeltaValue=-.62,previewPlaying=true,previewLast=performance.now();
function updateSectorPreview(){const count=Math.min(5,Math.floor(((previewClock-sectorEpoch)%18)/3));for(const row of document.querySelectorAll('[data-preview-sector]')){const i=Number(row.dataset.previewSector),v=demoSplits[i],done=i<count;row.children[1].textContent=done?v[0]:'—';row.children[2].textContent=done?v[1]:'—';const c=done?(v[2]==='pb'?'#c899ff':v[2]==='gain'?values.negative:values.positive):values.stext;row.children[1].style.color=c;row.children[2].style.color=c;}}
function visualDelta(){return previewPlaying?previewDeltaValue:values.previewDelta}
function refreshAnimatedNodes(now){const dt=Math.min(.1,(now-previewLast)/1000);previewLast=now;if(previewPlaying)previewClock+=dt;const loop=previewClock%12;const k=loop/12;previewSpeed=Math.round(280*k);previewGear=previewSpeed<90?1:previewSpeed<159?2:previewSpeed<210?3:previewSpeed<250?4:5;previewIsShift=(previewGear<5&&([90,159,210,250][previewGear-1]-previewSpeed)<13);previewDeltaValue=Math.sin(previewClock*.9)*values.dscale;const testFlash=now<flashPreviewUntil;const show=testFlash||(values.assist&&values.up&&previewIsShift&&previewPlaying);const flashing=show&&(matchMedia('(prefers-reduced-motion: reduce)').matches||Math.floor(now/1000*values.flashHz*2)%2===0);
for(const n of document.querySelectorAll('[data-hud-digits]')){const role=n.dataset.hudDigits,isGear=role==='gear';let v=isGear?previewGear:Math.round(DDUnits.value(previewSpeed));if(!previewPlaying){v=isGear?3:Math.round(DDUnits.value(164))}digitPaint(n,v,isGear?values.gearFont:values.font);n.style.color=isGear?values.gearColor:flashing?values.flashColor:values.color;DDVisual.effect(n,isGear?'gear':'speed',previewVisual);}
for(const n of document.querySelectorAll('[data-delta-number]')){n.textContent=textDelta();n.style.color=deltaColor();n.style.visibility='visible';DDVisual.effect(n,'delta',previewVisual)}for(const f of document.querySelectorAll('[data-delta-fill]')){const d=visualDelta(),w=Math.min(50,Math.abs(d)/values.dscale*50),right=(d<0)===(values.orientation==='+ left / − right');f.style.width=w+'%';f.style.left=(right?50:50-w)+'%';f.style.background=deltaColor()}for(const n of document.querySelectorAll('.preview-hint')){n.style.visibility=show?'visible':'hidden';n.style.color=values.flashColor}for(const n of document.querySelectorAll('[data-rev-preview]'))paintRevPreview(n);for(const n of document.querySelectorAll('[data-extra-preview]'))paintExtraPreview(n,n.dataset.extraPreview);if(values.lineEnabled&&values.lineBar&&previewPlaying&&setupStep<0&&now-lastBarPreview>=50){lastBarPreview=now;previewBraking()}if(previewPlaying&&(active==='map'||values.mapEnabled)&&now-lastMapPreview>=1000/Math.min(30,DDPerformance.mapHz[values.mapMode])){
 lastMapPreview=now;
 for(const c of document.querySelectorAll('[data-map-preview]')){
  if(c.getClientRects().length)DDMinimap.draw(c,previewVisual,DDMinimap.demo(previewClock),1,true,values.mapMode);
 }
}
updateSectorPreview();requestAnimationFrame(refreshAnimatedNodes)}

function textDelta(){return (visualDelta()>=0?'+':'−')+Math.abs(visualDelta()).toFixed(2)}
function deltaColor(){return DDVisual.deltaTint(visualDelta()>=0?values.positive:values.negative,.65+.35*Math.min(1,Math.abs(visualDelta())/Math.max(.01,values.dscale)))}
function getScale(){return Math.min(innerWidth/2560,innerHeight/1440)*values.hudScale/100}
// Speed, gear and unit match the live renderer's fixed boxes. Three-digit envelope stays constant.
function speedNumber(){const n=el('div','hud-number fixed-speed');n.dataset.hudDigits='speed';digitPaint(n,Math.round(DDUnits.value(164)),values.font);n.style.fontSize=values.size+'px';n.style.justifyContent=({Left:'flex-start',Center:'center',Right:'flex-end'})[values.speedAlign]||'center';n.style.color=values.color;n.style.opacity=values.opacity/100;return n}
function gearNode(){const n=el('div','hud-number fixed-gear');n.dataset.hudDigits='gear';digitPaint(n,3,values.gearFont);n.style.fontSize=values.gearSize+'px';n.style.color=values.gearColor;n.style.opacity=values.gearOpacity/100;return n}
function unitNode(){let u=el('div','hud-unit fixed-unit');const t=el('span',null,values.units.toUpperCase());u.append(t);DDVisual.effect(t,'unit',previewVisual);u.style.fontSize=values.size+'px';u.style.color=values.color;u.style.opacity=values.opacity/100;return u}
const speedParts=['speed','gear','unit'];
function speedOffsets(id){const o=offsets[id],k=getScale();if(!o||(!o.some(Boolean)&&values[linked[id]]!==false))return DDVisual.speedOffset(id,values.size,values.gearSize,values.snapSide==='Left'?'left':'right');return [o[0]*innerWidth/k,o[1]*innerHeight/k]}
function layoutSpeed(k=getScale(),w=innerWidth,h=innerHeight){return DDVisual.speedLayout({size:values.size,gearSize:values.gearSize,speedOn:values.enabled,gearOn:values.gearEnabled,unitOn:values.showUnit,unit:speedOffsets('unit'),gear:speedOffsets('gear'),x:positions.speed[0],y:positions.speed[1],scale:k,width:w,height:h})}
function speedPart(id){return id==='speed'?speedNumber():id==='gear'?gearNode():unitNode()}
function speedNode(includeUnit=true,includeGear=true){const x=el('div','speed-composite');const l=DDVisual.speedLayout({size:values.size,gearSize:values.gearSize,speedOn:values.enabled,gearOn:values.gearEnabled&&includeGear,unitOn:values.showUnit&&includeUnit,unit:speedOffsets('unit'),gear:speedOffsets('gear'),x:.5,y:.5,scale:1,width:10000,height:10000});x.style.width=(l.maxX-l.minX)+'px';x.style.height=(l.maxY-l.minY)+'px';for(const i of l.items.filter(i=>i.active)){const n=speedPart(i.id);n.style.position='absolute';n.style.left=(i.dx-i.w/2-l.minX)+'px';n.style.top=(i.dy-i.h/2-l.minY)+'px';x.append(n)}return x}
function resizeSpeedOffsets(id,next){const oldSize=values.size,oldGear=values.gearSize,oldK=getScale(),prev=Object.fromEntries(['unit','gear'].map(k=>[k,speedOffsets(k)]));values[id]=next;if(id==='gearSize')values.inherit=false;syncInheritedGear();const k=getScale(),size=values.size,gear=values.gearSize;for(const name of ['unit','gear']){const d=prev[name],ow=name==='unit'?oldSize*.85:oldGear*.76,oh=name==='unit'?oldSize*.25:oldGear,nw=name==='unit'?size*.85:gear*.76,nh=name==='unit'?size*.25:gear;offsets[name]=[DDVisual.resizeAxis(d[0],oldSize*2.16,ow,size*2.16,nw)*k/innerWidth,DDVisual.resizeAxis(d[1],oldSize,oh,size,nh)*k/innerHeight]}}

function deltaText(){let n=el('div','hud-delta',textDelta());n.dataset.deltaNumber='1';n.style.fontSize=values.df+'px';n.style.color=deltaColor();n.style.fontFamily=values.dfont==='Mono'?'ui-monospace,monospace':values.dfont+',sans-serif';if(!values.dtextshadow)n.style.textShadow='none';return n}
function deltaNode(includeText=true){let x=el('div','hud-delta');x.style.opacity=values.dopacity/100;x.style.width=values.dw+'px';if(values.dframe){x.style.background=values.dbg+Math.round(values.dbackground*2.55).toString(16).padStart(2,'0');x.style.padding='8px';x.style.border='1px solid #637188';x.style.borderRadius='8px'}let n=includeText&&!values.dHideText?deltaText():null;if(n&&values.dpos==='Top')x.append(n);if(!values.dHideBar){let bar=el('div','hud-bar');bar.style.height=values.dh+'px';bar.style.borderRadius=values.dr+'px';let fill=el('i');fill.dataset.deltaFill='1';let w=Math.min(50,Math.abs(visualDelta())/values.dscale*50);fill.style.width=w+'%';fill.style.background=deltaColor();let right=(visualDelta()<0)===(values.orientation==='+ left / − right');fill.style.left=(right?50:50-w)+'%';bar.append(fill);if(values.dcenter)bar.append(el('em'));x.append(bar)}if(n&&values.dpos==='Bottom')x.append(n);return x}
function sectorNode(){const x=el('div','hud-sector');x.style.width=values.sw+'px';x.style.fontSize=values.sf+'px';x.style.fontFamily=values.sfont==='Mono'?'ui-monospace,monospace':values.sfont+',sans-serif';x.style.opacity=values.sopacity/100;x.style.background=values.sbg+Math.round(values.sbackground*2.55).toString(16).padStart(2,'0');x.style.color=values.stext;x.style.borderRadius=values.sr+'px';if(!values.sframe)x.style.border='0';const t=el('div','sector-title');t.append(el('span',null,'SECTOR'),el('span',null,'TIME / DELTA'));x.append(t);demoSplits.forEach((v,i)=>{const r=el('div','sector-row');r.dataset.previewSector=i;r.style.marginTop=values.sg+'px';const label=el('span',null,'S'+(i+1));label.style.color=values.sl;r.append(label,el('span',null,'—'),el('span',null,'—'));x.append(r)});if(values.ssummary){const r=el('div','sector-row');r.style.marginTop='12px';r.append(el('span',null,'BEST'),el('span',null,'02:05.97'),el('span',null,'—'));x.append(r)}return x}
function setWidgetPos(w,id){if(id==='nit'&&values.nitStyle==='Ring around speed'||id==='slip'&&values.slipStyle==='Speed Side LEDs'){const l=layoutSpeed(),k=getScale();w.style.left=l.x+values[id+'DX']*k+'px';w.style.top=l.y+values[id+'DY']*k+'px';w.style.transform='translate(-50%,-50%) scale('+k+')';w.style.pointerEvents='none';return}if(speedParts.includes(id)){const l=layoutSpeed(),i=l.items.find(i=>i.id===id);w.style.left=(l.x+i.dx)+'px';w.style.top=(l.y+i.dy)+'px';w.style.transform='translate(-50%,-50%) scale('+getScale()+')';return;}let p=posOf(id),k=Math.min(getScale(),Math.max(1,innerWidth-16)/Math.max(1,w.offsetWidth),Math.max(1,innerHeight-16)/Math.max(1,w.offsetHeight));const x=Math.max(w.offsetWidth*k/2,Math.min(innerWidth-w.offsetWidth*k/2,p[0]*innerWidth)),y=Math.max(w.offsetHeight*k/2,Math.min(innerHeight-w.offsetHeight*k/2,p[1]*innerHeight));w.style.left=x+'px';w.style.top=y+'px';w.style.transform='translate(-50%,-50%) scale('+k+')'}
const gridToggle=button('Snap to Grid',()=>{
 values.snapToGrid=!values.snapToGrid;
 gridToggle.setAttribute('aria-checked',String(values.snapToGrid));
},'grid-toggle');
gridToggle.id='snapGrid';
gridToggle.setAttribute('role','switch');
gridToggle.title='Align the center of the display to the nearest grid point while dragging.';
function placeGridToggle(){
 const wizard=setupStep>=0;
 gridToggle.hidden=wizard&&(setupStep<=presetsStep||setupStep===connectionStep||active==='racingLine')||!wizard&&$('panel').hidden&&!panelMinimized;
 gridToggle.setAttribute('aria-checked',String(!!values.snapToGrid));
 if(gridToggle.hidden)return;
 if(!wizard&&panelMinimized){$('restorePanel').after(gridToggle);return}
 const row=wizard?setup.querySelector('.setup-header'):document.querySelector('.head-actions');
 if(row&&gridToggle.parentElement!==row)row.insertBefore(gridToggle,wizard?row.lastElementChild:row.firstElementChild);
}
function dragPreview(e,node,origin,move,{popup=false,end}={}){
 const panel=setupStep>=0?setup:$('panel'),rect=panel.getBoundingClientRect();
 node.classList.add('dragging');
 DDHudGrid.drag(e,{
   origin,box:popup?node:null,safe:popup&&values.safeZone,snap:values.snapToGrid,
   move(x,y,ev){
     panel.classList.toggle('drag-through',ev.clientX>=rect.left&&ev.clientX<=rect.right&&ev.clientY>=rect.top&&ev.clientY<=rect.bottom);
     move(x,y);
   },
   end(moved,blocked){
     node.classList.remove('dragging');
     panel.classList.remove('drag-through');
     end?.(blocked);
   }
 });
}
function addWidget(id,node,editable,detached=false){if(!node.childNodes.length)return;let w=el('div','widget'+(editable?' editing':'')+(detached?' detached':''));w.dataset.widgetId=id;w.dataset.hint=detached?'DETACHED · DRAG TO MOVE':'DRAG TO MOVE';w.append(node);if(editable&&['unit','gear'].includes(id)){const b=button('',()=>{const f=linked[id];if(values[f]!==false){const l=layoutSpeed(),i=l.items.find(x=>x.id===id);offsets[id]=[i.dx/innerWidth,i.dy/innerHeight];}values[f]=!values[f];refreshOptions();},'widget-puzzle');b.innerHTML=puzzleIcon(values[linked[id]]!==false);b.title=values[linked[id]]!==false?'Detach from Speed':'Attach to Speed';b.onpointerdown=e=>e.stopPropagation();w.append(b);}$('liveHud').append(w);setWidgetPos(w,id);
 if(!editable)return;
 w.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary||e.target.closest('button'))return;
   e.preventDefault();
   const sp=speedParts.includes(id),parent=sp&&(id==='speed'||values[linked[id]]!==false);
   const layout=sp?layoutSpeed():null,item=sp?layout.items.find(i=>i.id===id):null;
   const box=w.getBoundingClientRect();
   const origin=sp?[layout.x+(parent?0:item.dx),layout.y+(parent?0:item.dy)]:[box.left+box.width/2,box.top+box.height/2];
   dragPreview(e,w,origin,(x,y)=>{
     const xx=Math.max(.035,Math.min(.965,x/innerWidth)),yy=Math.max(.04,Math.min(.96,y/innerHeight));
     if(parent)positions.speed=[xx,yy];
     else if(positions[id])positions[id]=[xx,yy];
     else{
       const b=sp?[layout.x/innerWidth,layout.y/innerHeight]:positions[id==='deltaText'?'delta':'speed'];
       offsets[id]=[xx-b[0],yy-b[1]];
     }
     if(sp){
       for(const widget of $('liveHud').querySelectorAll('[data-widget-id]')){
         const name=widget.dataset.widgetId;
         if(speedParts.includes(name)||['nit','slip'].includes(name))setWidgetPos(widget,name);
       }
     }else{
       setWidgetPos(w,id);
       if(id==='delta'){
         const label=$('liveHud').querySelector('[data-widget-id="deltaText"]');
         if(label)setWidgetPos(label,'deltaText');
       }
     }
   });
 };
}
function revNode(){const n=el('div');n.dataset.revPreview='1';paintRevPreview(n);return n}function paintRevPreview(n){const max=Number(liveVehicle?.rpmMax)||9000,red=Number(liveVehicle?.rpmRedline)||max*.94;const ratio=.12+.88*Math.min(1,(previewClock%4)/3);const gear=liveVehicle?.gear>0?liveVehicle.gear:1;
const rpm=values.shiftMode==='manual'?values['shiftRpm'+gear]:0;
const target=gear>=liveVehicle?.info?.gears?null:(rpm&&rpm<=max?rpm:liveVehicle?.shiftPoints?.[gear-1]||max*.98);
DDVisual.draw(n,previewVisual,{max,red,rpm:max*ratio,target,now:performance.now(),speedFlashHz:values.flashHz,digit:(el,rpm,f)=>digitPaint(el,rpm,styles[Number(f)-1])},1);}
function extraNode(p){const n=el('div');n.dataset.extraPreview=p;paintExtraPreview(n,p);return n}
function paintExtraPreview(n,p){const v=previewVisual,t=previewClock;if(p==='nit'){const amount=2*(.5+.5*Math.sin(t*.7));if(v.nitStyle==='Ring around speed'){v.nitWidth=Math.max(v.nitWidth,values.size*2.5);v.nitHeight=Math.max(v.nitHeight,values.size*1.4)}DDExtra.drawNit(n,v,{primary:Math.min(1,amount),secondary:Math.max(0,amount-1),total:amount/2,active:Math.cos(t*.7)<0,digit:(n,x,f)=>digitPaint(n,x,styles[Number(f)-1])},1)}else{if(v.slipStyle==='Speed Side LEDs'){v.slipWidth=Math.max(v.slipWidth,values.size*2.8);v.slipHeight=Math.max(v.slipHeight,values.size)}const score=Math.max(0,Math.sin(t*1.4)),l={spin:score,lock:0,lateral:0},r={spin:score*.55,lock:0,lateral:0};DDExtra.drawSlip(n,v,{left:l,right:r,wheels:[{scores:r},{scores:l},{scores:l},{scores:r}]},1)}}
function extraInline(p){const n=extraNode(p);if(p==='nit'&&values.nitStyle==='Ring around speed'||p==='slip'&&values.slipStyle==='Speed Side LEDs'){const wrap=el('div');wrap.style.cssText='position:relative;display:grid;place-items:center';wrap.append(n);const speed=speedNumber();speed.style.cssText+=';position:absolute;inset:auto;';wrap.append(speed);return wrap}return n}
function renderStage(){DDHudGrid.cancel();placeGridToggle();popupPreview();if(editorRace||setupStep===welcomeStep){$('liveHud').replaceChildren();$('liveHud').hidden=true;stageBar();return;}const root=$('liveHud'),editing=(!$('panel').hidden||panelMinimized||document.body.classList.contains('setup-active'))&&!values.layoutLocked;root.replaceChildren();root.style.opacity=values.master/100;root.hidden=values.hide;if(values.enabled)addWidget('speed',speedNumber(),editing&&!values.locked);if(values.showUnit&&values.enabled)addWidget('unit',unitNode(),editing&&(!values.unitLocked||!values.locked),!values.unitLocked);if(values.gearEnabled)addWidget('gear',gearNode(),editing&&(!values.gearLocked||!values.locked),!values.gearLocked);if(!values.dHideBar||(!values.dHideText&&values.deltaLinked))addWidget('delta',deltaNode(values.deltaLinked),editing);if(!values.deltaLinked&&!values.dHideText)addWidget('deltaText',deltaText(),editing,true);addWidget('sector',sectorNode(),editing);if(values.mapEnabled)addWidget('map',mapNode(),editing);if(values.revEnabled)addWidget('rev',revNode(),editing);if(values.nitEnabled)addWidget('nit',extraNode('nit'),editing&&values.nitStyle!=='Ring around speed');if(values.slipEnabled)addWidget('slip',extraNode('slip'),editing&&values.slipStyle!=='Speed Side LEDs');document.body.classList.toggle('stage-editing',editing);stageBar()}
function mapNode(){
 const n=el('div'),c=el('canvas');
 c.style.display='block';c.dataset.mapPreview='1';n.append(c);
 DDMinimap.draw(c,previewVisual,DDMinimap.demo(previewClock),1,true,values.mapMode);
 return n;
}
let lastMapPreview=0;
function inlinePreview(){const b=$('inlineBody');if(!b)return;b.replaceChildren();let n=active==='map'?mapNode():['nit','slip'].includes(active)?extraInline(active):active==='rev'?revNode():active==='delta'?deltaNode(true):active==='sector'?sectorNode():speedNode(true,true);b.append(n);if(active==='assist'&&values.assist&&values.up){let k=el('div','preview-hint','▲ UPSHIFT');k.style.color=values.flashColor;n.append(k)}let area=$('inlineArea');b.style.transform='none';let w=b.scrollWidth||n.offsetWidth||200,h=b.scrollHeight||n.offsetHeight||100;let fit=DDVisual.fitScale(w,h,Math.max(1,area.clientWidth-32),Math.max(1,area.clientHeight-68),inlineZoom);b.style.transform='translate(-50%,-50%) scale('+fit+')';}
function syncInheritedGear(){if(values.inherit){values.gearSize=Math.max(12,Math.round(values.size*.6));values.gearColor=values.color;values.gearFont=values.font;values.gearOpacity=values.opacity}}

function popupPreview(){const old=$('popup-settings-preview');if(active!=='popup'||editorRace||(!$('analysis').hidden)||($('panel').hidden&&!panelMinimized&&!document.body.classList.contains('setup-active'))){old?.remove();return;}const kind=values.popupPreviewKind||'race',key=kind==='race'?'readyPos':kind+'Pos';for(const tab of document.querySelectorAll('[data-popup-preview-tab]')){const on=tab.dataset.popupPreviewTab===kind;tab.className=on?'primary':'ghost';tab.setAttribute('aria-pressed',String(on));}let node=old;if(!node||node.dataset.kind!==kind){node?.remove();node=el('section','popup-settings-preview '+kind+'-preview');node.id='popup-settings-preview';node.dataset.kind=kind;const handle=el('div','popup-preview-drag','PREVIEW · DRAG TO MOVE');handle.tabIndex=0;node.append(handle);if(kind==='race'){node.append(el('small','preview-status','RACE STATUS'),el('strong','preview-heading','READY FOR DOWNHILL'),el('span','preview-reference','Reference · Best Lap'),el('b','preview-time','01:59.97'));const refs=el('div','preview-refs');refs.append(el('span','selected','Best'),el('span',null,'Optimal'));node.append(refs,el('div','preview-jump','☑ Include runs with jump'),el('small','preview-key-hint'));
const ladder=el('div','preview-ladder');
ladder.append(el('span',null,'LADDER'),el('span',null,'Toyota Corolla · Downhill  ▾'));node.append(ladder);}else if(kind==='announcement'){
 const placement=el('div','preview-rank');
 placement.append(el('b',null,'4 / 25'),el('small',null,'WEEKLY POSITION'));
 node.append(el('strong','record-label','NEW PERSONAL BEST'),el('b','record-time','01:59.970'),el('div','record-gain','−0.420 s'),placement);
}else{const row=el('div','preview-analysis-row'),keycap=el('b','preview-keycap'),text=el('div');text.append(el('small','preview-status','RUN COMPLETE'),el('strong','preview-heading','Run Analysis'),el('small','preview-key-hint'));row.append(keycap,text,el('span',null,'›'));node.append(row,el('div','preview-progress'));}document.body.append(node);
 handle.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary||values[kind+'Locked'])return;
   e.preventDefault();
   const {width,height}=node.getBoundingClientRect();
   const unlock=document.getElementById('allowOutsideZone');
   if(unlock)unlock.hidden=true;
   dragPreview(e,node,null,(x,y)=>{
     node.style.left=x+'px';node.style.top=y+'px';
     values[key]=[x/Math.max(1,innerWidth-width),y/Math.max(1,innerHeight-height)];
   },{popup:true,end:blocked=>{
     clearEditorOverlap(node);
     if(unlock)unlock.hidden=!blocked;
   }});
 };
}node.style.zIndex='';node.style.opacity=String((values[kind+'Opacity']??100)/100);const handle=node.querySelector('.popup-preview-drag');handle.textContent=values[kind+'Locked']?'PREVIEW · POSITION LOCKED':'PREVIEW · DRAG TO MOVE';handle.style.cursor=values[kind+'Locked']?'default':'move';if(kind!=='announcement')node.querySelector('.preview-key-hint').textContent=kind==='race'?values.referenceKey+' · Switch Best / Optimal · '+values.key+' · Jump filter':'Press '+values.key+' to open'+(values.hideAnalysis?' · Auto-show OFF':'');if(kind==='analysis')node.querySelector('.preview-keycap').textContent=values.key;const [l,r,b]=popupBounds(node),pos=values[key];node.style.left=Math.max(l,Math.min(r,pos?pos[0]*Math.max(1,innerWidth-node.offsetWidth):(innerWidth-node.offsetWidth)/2))+'px';node.style.top=Math.max(0,Math.min(b,pos?pos[1]*Math.max(1,innerHeight-node.offsetHeight):kind==='announcement'?Math.max(62,innerHeight*.13):Math.max(62,innerHeight*.065)))+'px';clearEditorOverlap(node);}
// Shift only the sample, never the saved game coordinates.
function clearEditorOverlap(node){
 const panel=document.body.classList.contains('setup-active')?$('setupWizard'):$('panel');
 const hint=panel.querySelector('.popup-hint small');
 if(hint)hint.textContent='Drag the preview to move it.';
 if(panel.hidden||panel.classList.contains('minimized'))return;
 const view=node.getBoundingClientRect(),box=panel.getBoundingClientRect();
 if(view.right<=box.left||view.left>=box.right||view.bottom<=box.top||view.top>=box.bottom)return;
 const left=box.left-view.width-16,right=box.right+16,[min,max]=popupBounds(node);
 if(left>=min)node.style.left=left+'px';
 else if(right<=max)node.style.left=right+'px';
 else if(box.bottom+view.height+12<=innerHeight)node.style.top=(box.bottom+12)+'px';
 else if(box.top>=view.height+12)node.style.top=(box.top-view.height-12)+'px';
 else node.style.zIndex='4';
 if(hint)hint.textContent='Minimize to see the actual position.';
}

function popupBounds(node){return DDHudGrid.bounds(node.offsetWidth,node.offsetHeight,values.safeZone)}
function popupPreviewControls(){
 const wrap=el('div','popup-preview-tools'),c=el('div','popup-preview-controls');
 const mode=values.popupPreviewKind||'race';
 for(const [id,title] of [['race','Race status'],['analysis','Run Analysis'],['announcement','Announcement']]){
   const tab=button(title,()=>{values.popupPreviewKind=id;render()},id===mode?'primary':'ghost');
   tab.dataset.popupPreviewTab=id;
   tab.setAttribute('aria-pressed',String(mode===id));c.append(tab);
 }
 const reset=button('Reset position',()=>{values[mode==='race'?'readyPos':mode+'Pos']=null;popupPreview()},'ghost');
 const hint=el('div','popup-hint');
 hint.append(el('small',null,editorRace?'Preview available after the race.':'Drag the preview to move it.'),reset);
 const unlock=button('Turn off Mouse safe zone',()=>{
   values.safeZone=false;
   refreshOptions();
 },'ghost');
 unlock.id='allowOutsideZone';
 unlock.hidden=true;
 wrap.append(c,hint,unlock);return wrap;
}



let previewKmh=190,lastBarPreview=-Infinity;
function sampleControls(header){
 const demo=el('canvas','road-sample');demo.id='racing-line-preview';
 demo.width=960;demo.height=300;
 demo.setAttribute('aria-label','Racing Line preview on a sample corner');
 const row=el('label','road-sample-speed');
 const slider=el('input');slider.type='range';slider.min=40;slider.max=350;slider.value=previewKmh;slider.step=5;
 slider.setAttribute('aria-label','Preview speed');
 const out=el('output');out.id='road-sample-speed';
 row.append(el('span',null,'Preview speed'),slider,out);
 slider.oninput=()=>{previewKmh=Number(slider.value);paintRoadPreview()};
 const strip=el('div','line-key');strip.id='line-key';
 const predictive=values.lineColorMode==='Predictive speed';
 for(const name of (predictive?['On pace','Ease off','Slow down']:['Throttle','Coast','Brake']))strip.append(el('span',null,name));
 const box=el('div','road-preview-box');
 box.append(demo,row,strip);
 header.after(box);
}
function paintRoadPreview(){
 const canvas=$('racing-line-preview');
 if(!canvas||!values.lineEnabled)return;
 const shown=DDUnits.format(previewKmh);
 $('road-sample-speed').textContent=shown;
 $('road-sample-speed').parentElement.querySelector('input').setAttribute('aria-valuetext',shown);
 DDLinePreview.draw(canvas,values,previewKmh);
 const key=$('line-key');
 const colors=values.lineColorMode==='Predictive speed'?[values.lineSafe,values.lineCaution,values.lineExcess]:[values.lineGas,values.lineCoast,values.lineBrake];
 colors.forEach((color,i)=>key.children[i].style.setProperty('--pedal',color));
}
function placeBar(w,avoidPanel=false){
 let {x,y,scale}=DDBrakeBar.layout(values,innerWidth,innerHeight);
 // As with the popup preview, never save a nudge caused by the editor panel.
 const {above,below}=DDBrakeBar.bounds(values);
 if(avoidPanel&&!$('panel').hidden){
  const r=$('panel').getBoundingClientRect(),pad=152*scale+18;
  if(y+below*scale>r.top&&y-above*scale<r.bottom&&x+pad>r.left&&x-pad<r.right){
   if(r.left>=2*pad)x=r.left-pad;
   else if(innerWidth-r.right>=2*pad)x=r.right+pad;
   else if(r.top>=(above+below+8)*scale)y=r.top-(below+4)*scale;
   // On narrow screens the free area may already contain the sectors.
   const sector=$('liveHud').querySelector('[data-widget-id="sector"]')?.getBoundingClientRect();
   if(sector&&sector.width&&x-pad<sector.right&&x+pad>sector.left&&y-above*scale<sector.bottom+30&&
      y+below*scale>sector.top&&sector.bottom+(above+below)*scale+54<innerHeight)y=sector.bottom+above*scale+44;
  }
 }

 w.style.left=x+'px';w.style.top=y+'px';
 w.style.transformOrigin='50% '+above+'px';
 w.style.transform='translate(-50%,-'+above+'px) scale('+scale+')';
 return {x,y};
}
function stageBar(){
 const visible=values.lineEnabled&&values.lineBar&&!values.hide&&values.master>0&&
  (!$('panel').hidden||panelMinimized)&&!document.body.classList.contains('setup-active')&&$('analysis').hidden;
 let w=$('brake-widget');
 if(!visible){w?.remove();return;}
 if(!w){
  w=el('div','widget');w.id='brake-widget';w.dataset.widgetId='brakeBar';
  w.dataset.hint='BRAKING BAR · DRAG TO MOVE';
  const display=el('canvas');display.id='braking-preview';display.width=608;display.height=160;
  display.setAttribute('aria-label','Braking bar preview');
  w.append(display);document.body.append(w);
  w.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary||values.layoutLocked)return;
   e.preventDefault();
   const origin=[parseFloat(w.style.left),parseFloat(w.style.top)];
   dragPreview(e,w,origin,(x,y)=>{
     values.lineBarX=x/innerWidth;values.lineBarTop=y/innerHeight;
     const placed=placeBar(w);
     values.lineBarX=placed.x/innerWidth;values.lineBarTop=placed.y/innerHeight;
   });
  };
 }
 w.classList.toggle('editing',!values.layoutLocked);
 const timer=values.lineBarMode==='Countdown only';
 w.classList.toggle('timer-only',timer);
 const canvas=$('braking-preview'),{above,below}=DDBrakeBar.bounds(values);
 const h=2*(above+below);
 if(canvas.height!==h)canvas.height=h;
 canvas.style.height=(above+below)+'px';
 w.style.opacity=values.master/100;
 placeBar(w,true);previewBraking();
}
function previewBraking(){
 const canvas=$('braking-preview');
 if(!canvas)return;
 const lead=values.lineLead,drop=Math.max(values.lineDrop+5,85);
 const timer=values.lineBarMode==='Countdown only',still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const cue=values.lineCountdownText&&values.lineTextOpacity>0;
 const t=still?(timer||cue?-lead*.65:2):previewClock%(lead+(timer?(cue?DDBrakeBar.CUE_MS/1000:.18):3.5))-lead;
 const zone={start:0,entry:155+drop,target:155,apex:100,end:160};
 const speed=(zone.entry-drop*Math.max(0,Math.min(1,t/1.6))-Math.min(20,Math.max(0,(t-2.5)*35)))/3.6;
 let sample=DDBrakeBar.frame([zone],t<0?t*speed:t*35,speed,values,zone);
 if(cue&&t>=0&&t*1000<DDBrakeBar.CUE_MS){
  sample??={zone,textOnly:true};
  sample.brake=true;
 }
 const ctx=canvas.getContext('2d');
 ctx.clearRect(0,0,canvas.width,canvas.height);
 if(sample)DDBrakeBar.draw(ctx,sample,values,304,timer?30:100,2,values.units==='mph');
}
function preview(){
 if(active==='racingLine'&&values.lineEnabled)paintRoadPreview();
 syncInheritedGear();previewVisual=DDVisual.config(values);renderStage();inlinePreview();$('popupKey').textContent=values.key;$('pressText').textContent='Press '+values.key+' to open or click here';$('content').classList.toggle('hide-desc',!values.descs)}
function previewHeader(p){let h=el('div','editor-head');h.append(el('h2',null,p.title),el('p','intro',p.intro));if(['speed','gear','assist','rev','nit','slip','map','delta','sector'].includes(active)){let a=el('div','preview-area');a.id='inlineArea';a.append(el('div','preview-meta','LIVE DESIGN PREVIEW'));let b=el('div','preview-body');b.id='inlineBody';a.append(b);let z=el('label','preview-scale','Zoom');let i=el('input');i.type='range';i.min=25;i.max=100;i.value=inlineZoom;i.oninput=()=>{inlineZoom=+i.value;inlinePreview()};z.append(i,button('Fit',()=>{inlineZoom=100;i.value=100;inlinePreview()},'fit-btn'));a.append(z);let pb=button(previewPlaying?'Pause':'Play',()=>{previewPlaying=!previewPlaying;pb.textContent=previewPlaying?'Pause':'Play';},'preview-pause');a.append(pb);h.append(a);let l=el('div','preview-instructions');l.append(el('span',null,editorRace?'Live race · actual HUD remains visible':'Live preview · also visible on the game screen'),el('span',null,editorRace?'Changes apply on Done · move HUDs after the race':'Drag outlined HUD to position'));h.append(l)}return h}
function field(f){const row=el('div','field');row.id='field-'+f.id;const left=el('div');const name=el('div','name',f.n);let help=button('?',()=>{help.setAttribute('aria-expanded',help.getAttribute('aria-expanded')!=='true')},'help');help.setAttribute('aria-label','Help: '+f.n);const bubble=el('div','bubble',f.d);name.append(help,bubble);left.append(name,el('div','desc',f.d));let ctl=el('div','control'),i;if(f.t==='link'){i=button('',()=>{values[f.id]=!values[f.id];const k=Object.keys(linked).find(k=>linked[k]===f.id);if(!values[f.id]&&k){if(k==='gear'&&!offsets[k].some(Boolean))offsets[k]=[.065,0];if(k==='unit'&&!offsets[k].some(Boolean))offsets[k]=[0,.045];if(k==='deltaText'&&!offsets[k].some(Boolean))offsets[k]=[0,-.045]}refreshOptions(f.id)},'puzzle'+(values[f.id]?'':' detached'));i.innerHTML=puzzleIcon(values[f.id]);i.title=values[f.id]?'Attached – click to detach':'Detached – click to attach';i.setAttribute('aria-pressed',String(!values[f.id]));ctl.append(el('small',null,values[f.id]?'Attached':'Detached'))}else if(f.t==='bool'){i=el('input','switch');i.type='checkbox';i.checked=values[f.id];i.onchange=()=>{
 if(f.id==='lineEnabled'&&i.checked&&setupStep>0&&!setupLocks?.lineEnabled)values.lineBar=false;
 values[f.id]=i.checked;refreshOptions(f.id)}}else if(f.t==='range'){i=el('input');i.type='range';i.min=f.min;i.max=f.max;i.step=f.step;i.value=f.read?f.read(values[f.id]):values[f.storage||f.id];let out=el('output',null,i.value+(f.unit||''));i.oninput=()=>{if(['size','gearSize','hudScale'].includes(f.id))resizeSpeedOffsets(f.id,Number(i.value));else{values[f.storage||f.id]=f.write?f.write(Number(i.value)):Number(i.value);if(f.storage)DDVisual.fitShape(values,f.id.slice(0,-4));if(f.id==='revArc')DDVisual.fitShape(values,'rev');if(f.id==='gearOpacity')values.inherit=false;}if(f.id==='previewDelta')previewPlaying=false;if(f.id==='flashHz')flashPreviewUntil=performance.now()+2400;out.textContent=i.value+(f.unit||'');preview()};if(f.id==='flashHz'){i.addEventListener('pointerdown',()=>flashPreviewUntil=performance.now()+2400);i.addEventListener('pointermove',e=>{if(e.buttons)flashPreviewUntil=performance.now()+2400});left.append(el('div','flash-test-note','Live flash test · high rates may be uncomfortable.'));}ctl.append(i,out)}else if(f.t==='select'){i=el('select');f.opts.forEach(o=>{let opt=el('option',null,['revFont','nitTextFont'].includes(f.id)?styles[Number(o)-1]:o);opt.value=o;i.append(opt)});i.value=values[f.id];i.onchange=()=>{if(['revStyle','nitStyle','slipStyle'].includes(f.id)){
 const p=f.id.slice(0,-5);
 DDHudOptions.switchStyle(values,p,i.value);
 DDVisual.fitShape(values,p);
}else values[f.id]=i.value;
if(f.id==='gearFont')values.inherit=false;
if(f.id==='snapSide')offsets.gear=[0,0];
refreshOptions(f.id);
}}else if(f.t==='color'){i=el('input');i.type='color';i.value=values[f.id];i.oninput=()=>{values[f.id]=i.value;if(['gearColor','gearFont'].includes(f.id))values.inherit=false;if(f.id==='snapSide')offsets.gear=[0,0];preview()}}else if(f.t==='key'){i=button(values[f.id],()=>{capture=f.id;i.textContent='Press a key…'},'key')}else{i=button(f.id==='guide'?'Start':['preset','resetDesign'].includes(f.id)?'Apply preset':f.id.startsWith('center-')?'Reset position':f.id.startsWith('reset')||f.id==='inherit'?'Reset':f.id==='dashboard'?'Open':f.id==='record'?'Record':f.id==='stop'?'Stop':'Export',()=>{if(f.id==='inherit'){values.inherit=true;syncInheritedGear();refreshOptions(f.id)}else if(f.id.startsWith('center-')){centerWidget(f.id.slice(7))}else if(f.id==='guide'){showSetup(0)}else if(['preset','resetDesign'].includes(f.id)){resetPreset()}else if(f.id==='reset'){centerWidget('speed')}else if(['resetUnit','resetGear','resetDeltaText'].includes(f.id)){let k={resetUnit:'unit',resetGear:'gear',resetDeltaText:'deltaText'}[f.id];offsets[k]=[0,0];values[linked[k]]=true;render()}else{sendEditor('action',{action:f.id});}})}if(!ctl.contains(i))ctl.append(i);i.setAttribute('aria-label',f.n);row.append(left,ctl);return row}

let raceReminderTimer=null;let finishAt=0;let reminderDismissed=false;function finish(){closeDemoAnalysis();clearTimeout(raceReminderTimer);finishAt=Date.now();reminderDismissed=false;$('nextRace').hidden=true;/* Tutorial finish is simulated: no race reminder. Live integration schedules +50s only on actual finish. */clearInterval(timer);available=true;until=Date.now()+45000;$('analysis').hidden=true;$('popup').hidden=false;tick();timer=setInterval(tick,100)}function tick(){const ms=Math.max(0,until-Date.now());$('count').textContent='Auto-hide in '+Math.ceil(ms/1000)+'s';$('progress').style.width=ms/450+'%';if(ms===0){available=false;$('popup').hidden=true;clearInterval(timer)}}let demoGuideRestore=null;function openDemoAnalysis(){const iframe=$('analysisFrame');iframe.dataset.key=values.key;const src='hud-tutorial-analysis.html?units='+(values.units==='mph'?'mph':'kmh');if(iframe.getAttribute('src')!==src)iframe.src=src;$('analysis').hidden=false;if(setupStep>0&&active==='popup'){demoGuideRestore=setupPos?[...setupPos]:null;setupPos=null;setup.style.left='auto';setup.style.top='12px';setup.style.right='16px';document.body.classList.add('analysis-open');popupPreview()}}
function closeDemoAnalysis(){if($('analysis').hidden)return;endAnalysisTour();$('nextRace').hidden=true;$('analysis').hidden=true;document.body.classList.remove('analysis-open');$('analysisFrame').removeAttribute('src');if(setupStep>0&&active==='popup'){setupPos=demoGuideRestore;setup.style.left='auto';setup.style.top='12px';setup.style.right='16px';placeSetup();popupPreview();}available=false}
window.addEventListener('message',e=>{if(e.source===$('analysisFrame').contentWindow&&e.data?.ddDemo==='close')closeDemoAnalysis()});
function toggle(){if(!$('analysis').hidden){closeDemoAnalysis();return}if(!available)return;clearInterval(timer);$('popup').hidden=true;openDemoAnalysis()}document.addEventListener('keydown',e=>{if(capture){e.preventDefault();if(e.key!=='Escape'&&!['Shift','Control','Alt','Meta'].includes(e.key)){const key=e.key.length===1?e.key.toUpperCase():e.key;if(!/^F(?:8|9|10|11|12)$/i.test(key)&&!['key','referenceKey','settingsKey'].some(k=>k!==capture&&String(values[k]).toUpperCase()===key.toUpperCase()))values[capture]=key;}capture=false;render();return}if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,select,textarea,[contenteditable=true]'))return;if(e.key.toUpperCase()===values.key.toUpperCase()&&(available||!$('analysis').hidden)){e.preventDefault();toggle()}});$('popup').onclick=toggle;$('popup').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}};$('closeAnalysis').onclick=toggle;$('simulate').onclick=finish;$('done').onclick=$('closePanel').onclick=()=>{$('panel').hidden=true;$('openPanel').hidden=false;renderStage()};$('openPanel').onclick=()=>{$('panel').hidden=false;$('openPanel').hidden=true;renderStage();inlinePreview()};
let lastViewport=[innerWidth,innerHeight];
window.addEventListener('resize',()=>{
 const [w,h]=lastViewport,ratio=Math.min(innerWidth/2560,innerHeight/1440)/Math.min(w/2560,h/1440);
 const draftOffsets=setupDraft?.offsets||offsets;
 for(const id of ['unit','gear']){
   const [x,y]=draftOffsets[id];
   draftOffsets[id]=[x*w*ratio/innerWidth,y*h*ratio/innerHeight];
 }
 lastViewport=[innerWidth,innerHeight];
 if(setupStep===presetsStep&&setupPreset)requestSetupPreview();
 else preview();
});
$('popup').hidden=true;
let liveVehicle=null;
function shiftCard(){
 const card=el('section','card shift-card');
 const head=el('div','shift-head'),modes=el('div','popup-preview-controls');
 const note=el('p'),grid=el('div','shift-grid'),tip=el('small','shift-tip');
 const info=liveVehicle?.info,limit=liveVehicle?.rpmMax;
 head.append(el('h3',null,'Shift points'),modes);
 modes.setAttribute('role','group');modes.setAttribute('aria-label','Shift points');
 card.append(head,note,grid,tip);
 function showMode(mode){
   values.shiftMode=mode;
   for(const node of modes.children){
     const active=node.dataset.mode===mode;
     node.className=active?'primary':'ghost';
     node.setAttribute('aria-pressed',String(active));
   }
   grid.hidden=tip.hidden=mode==='auto';
   note.textContent=mode==='auto'?'Shift points adjust to your car and gearbox.':'Enter RPM for each shift. Leave a field empty for Auto.';
 }
 for(const [mode,label] of [['auto','Automatic'],['manual','Manual']]){
   const tab=button(label,()=>{
     showMode(mode);
     if(mode==='manual')card.scrollIntoView({block:'nearest'});
   });
   tab.dataset.mode=mode;modes.append(tab);
 }
 const gears=Number.isInteger(info?.gears)?info.gears:0;
 const model=gears?(info.name||info.carModel||'Current car')+' · '+gears+'-speed':'';
 function explain(){
   const above=limit&&[1,2,3,4,5].some(g=>(!gears||g<gears)&&values['shiftRpm'+g]>limit);
   tip.textContent=[model,gears&&gears<6?'Only the gears on this car are active.':'',
     above?'Above '+Math.floor(limit)+' RPM this car uses Auto.':''].filter(Boolean).join(' · ');
 }
 for(let gear=1;gear<=5;gear++){
   const key='shiftRpm'+gear,label=gear+' → '+(gear+1);
   const item=el('label','shift-item'),input=el('input');
   const auto=liveVehicle?.shiftPoints?.[gear-1];
   input.type='number';input.inputMode='numeric';input.min='1000';input.max='20000';input.step='1';
   input.value=values[key]||'';input.placeholder=auto?String(Math.round(auto)):'Auto';
   input.setAttribute('aria-label',label+' RPM');
   input.oninput=()=>{
     if(!input.validity.valid){
       tip.textContent='Use a whole number from 1,000 to 20,000 RPM, or clear the field for Auto.';
       return;
     }
     values[key]=input.value===''?0:input.valueAsNumber;
     explain();
   };
   input.onblur=()=>{input.value=values[key]||'';explain()};
   item.append(el('span',null,label),input);
   if(gears&&gear>=gears)item.append(el('small',null,(gear+1)+'-speed'));
   grid.append(item);
 }
 explain();showMode(values.shiftMode);
 return card;
}

const setup=document.createElement('section');setup.id='setupWizard';setup.hidden=true;setup.className='setup-wizard';document.body.append(setup);
const stageSteps=[
 ['Welcome','Welcome to Bayview Racers','Track your speed, check your sector times and see where you gain on your best run.',[]],
 ['Presets','HUD presets','Pick a layout for a live preview.',[]],
 ['Speed & gear','Speed & gear','Your speed unit also applies to the Database and Run Analysis. Use the other tabs for gear, shift hints and wheel slip.',['speed','gear','assist','slip']],
 ['Rev meter','Rev meter','Try a dial, bar or digital gauge. Fine-tune segment counts later in Settings.',['rev']],
 ['Nitrous','Nitrous','See both bottles on Highway. The ring follows your speed display. Other styles move independently.',['nit']],
 ['Delta bar','Delta bar','Compare your pace with the selected lap. Negative means faster, positive means slower.',['delta']],
 ['Sector box','Sector box','See each split as you drive. Deadfall Junction has five sectors and Highway has three.',['sector']],
 ['Racing Line','Racing Line','Trace a saved lap or a selected online reference. Preview pedal inputs or see when to slow down.',['racingLine']],
 ['Pop-ups','Pop-up Windows','Move each window by its header. At Ready, expand online records to choose a reference for one race.',['popup']],
 ['Connection','Website connection','Pair with Bayview Racers to join the leaderboards. Local timing and the Database work offline.',[]]
];
let setupStep=-1,setupMinimized=false,setupPos=null,drivingPage='speed';
let setupLocks=null,setupPreset='',setupUnit='',quickPath='',applyingPreset=false;
const welcomeStep=0,presetsStep=1,firstManualStep=2,connectionStep=stageSteps.length-1;
let manualOrigin=welcomeStep;

// Keep the entire editor draft, including unsaved edits, separate from the
// animated preview. Presets use Apply. Race HUD only commits on Finish setup.
let setupDraft=null,setupRequest=0;
function restoreSetupDraft(){
 ++setupRequest;
 if(!setupDraft)return;
 ({values,positions,offsets}=setupDraft);
 setupDraft=null;
 DDUnits.select(values.units);
}
function requestSetupPreview(){
 if(!setupPreset||setupStep!==presetsStep||editorRace||applyingPreset)return;
 parent.postMessage({ddEditor:'preset-preview',name:setupPreset,request:++setupRequest},'https://nfsu2.xyz');
}
function showSetupPreview(x){
 if(setupStep!==presetsStep||applyingPreset||x.request!==setupRequest||x.name!==setupPreset)return;
 setupDraft??={values,positions,offsets};
 values={...setupDraft.values,...x.values,units:setupUnit,layoutLocked:true,lineEnabled:false,lineBar:false};
 positions=x.positions;
 offsets=x.offsets;
 DDUnits.select(setupUnit);
 preview();
}

function startManualSetup(){
 manualOrigin=setupStep;
 if(manualOrigin===presetsStep){
   restoreSetupDraft();
   values.units=setupUnit;DDUnits.select(setupUnit);
 }
 quickPath='';showSetup(firstManualStep);
}
function startRaceSetup(){
 quickPath='race';
 setupUnit=values.units;
 setupDraft={values,positions,offsets};
 // Preserve positions, styles, shortcuts and race notifications.
 values={...values,layoutLocked:true,hide:false,enabled:false,gearEnabled:false,assist:false,
   revEnabled:false,nitEnabled:false,slipEnabled:false,mapEnabled:false,lineEnabled:false,lineBar:false,
   dHideBar:false,dHideText:false,master:values.master||100,dopacity:values.dopacity||100,sopacity:values.sopacity||100};
 showSetup(connectionStep);
}
function setupWelcome(){
 const choices=el('div','setup-fields setup-welcome');
 function path(label,description,icon,select){
   const b=button('',select,'setup-path');
   b.setAttribute('aria-label',label);
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
   const lines=document.createElementNS(svg.namespaceURI,'path');
   lines.setAttribute('d',icon);svg.append(lines);
   const words=el('span');
   words.append(el('strong',null,label),el('small',null,description));
   const arrow=el('span','setup-path-arrow','›');arrow.setAttribute('aria-hidden','true');
   b.append(svg,words,arrow);choices.append(b);
 }
 if(systemNames.length)path('Explore presets',
   'Preview '+systemNames.length+' layouts in the game and apply your favorite.',
   'M3 4h7v7H3z M14 4h7v4h-7z M3 15h7v5H3z M14 12h7v8h-7z',()=>showSetup(presetsStep));
 path('Set up manually','Choose what to show and place each display where you want it.',
   'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h6m4 0h8M7 4h4v4H7zM13 10h4v4h-4zM9 16h4v4H9z',startManualSetup);
 path('Race HUD only','Keep the game’s gauges. Show just the Delta bar and Sector box.',
   'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0M10 4v10m5-9v10M5 9c5-4 9 4 15 0',startRaceSetup);
 return choices;
}
function gameHudTip(){
 const tip=el('p','game-hud-tip');
 tip.append(el('strong',null,'nfsu2.xyz (F9) → Settings → Game'),
   'Hide the game’s gauges, minimap or other HUD elements individually.');
 return tip;
}
function setupUnits(){
 const units=el('div','mode-buttons');
 units.setAttribute('role','group');units.setAttribute('aria-label','Speed units');
 for(const value of ['km/h','mph']){
   const control=button(value==='mph'?'MPH':'KM/H',()=>{
     setupUnit=value;
     for(const btn of units.children)btn.setAttribute('aria-pressed',String(btn===control));
     if(setupDraft){values.units=value;DDUnits.select(value);preview()}
   });
   control.setAttribute('aria-pressed',String(value===setupUnit));
   control.value=value;units.append(control);
 }
 return units;
}
function setupChoices(){
 const box=el('div','setup-fields setup-choices');
 if(systemNames.length){
   const grid=el('div','setup-presets');
   grid.setAttribute('role','group');grid.setAttribute('aria-label','HUD presets');
   const choose=(row,value)=>{for(const btn of row.children)btn.setAttribute('aria-pressed',String(btn.value===value))};
   for(const name of systemNames){
     const control=button(name,()=>{setupPreset=name;choose(grid,name);requestSetupPreview()});
     control.value=name;grid.append(control);
   }
   choose(grid,setupPreset);
   const apply=button('Apply preset →',()=>{
     if(presetBusy||!systemNames.includes(setupPreset))return;
     applyingPreset=true;presetBusy=true;presetNotice='Applying '+setupPreset+'…';
     showSetup(presetsStep);
     // Keep the draft independent until the host confirms the preset.
     sendEditor('preset',{op:'load',name:setupPreset,system:true,values:{...(setupDraft?.values||values),units:setupUnit}});
   },'primary');
   apply.id='setup-apply';
   box.append(grid,
    el('p','setup-note','Includes the Delta bar and Sector box.'),
    el('h3',null,'Speed units'),setupUnits(),gameHudTip(),apply);
 }
 const manual=button('Set up manually',startManualSetup,'ghost');
 manual.id='setup-manual';
 const notice=el('p','setup-note',presetNotice);
 notice.setAttribute('role','status');
 box.append(manual,notice);
 for(const btn of box.querySelectorAll('button'))btn.disabled=presetBusy;
 return box;
}

function pairLink(){
 const link=el('a','pair-link','Pair on website ↗');
 link.href='https://bvracers.xyz/';
 link.target='_blank';link.rel='noopener noreferrer';
 return link;
}

function setupConnection(){
 const box=el('div','setup-fields setup-connection');
 if(quickPath==='race')box.append(el('h3',null,'Speed units'),setupUnits());
 const card=el('section','card');
 card.id='setup-pairing';
 const summary=el('h3'),detail=el('p','setup-note'),link=pairLink(),retry=button('Check again',check,'ghost');
 const info=el('div');
 info.setAttribute('role','status');
 info.append(summary,detail);
 card.append(info,link,retry);
 box.append(card,el('p','setup-note','Press '+values.settingsKey+' in game to reopen Settings. Use the stopwatch to open your Database, compare runs or share eligible times.'));
 let revision=0;
 async function check(){
   const request=++revision;
   retry.disabled=true;link.hidden=true;
   summary.textContent='Checking connection…';card.dataset.ready='false';detail.textContent='';
   try{
     const state=await chrome.runtime.sendMessage({type:'dd-share-settings',probe:true});
     if(!card.isConnected||request!==revision)return;
     if(typeof state?.automatic!=='boolean')throw Error();
     if(state.link&&state.dev&&state.connected){
       card.dataset.ready='true';
       summary.textContent='Ready · '+state.nickname;
       detail.textContent=onlineEnabled(state)?'Auto-sharing is on. If prompted, confirm public sharing in your website profile.':
        'Paired. Review online features in Settings → Website connection.';
     }else{
       link.hidden=false;
       summary.textContent=state.link&&state.dev?'Paired · Currently offline':'Not paired';
       detail.textContent=state.link&&state.dev?'Check your connection or reconnect on the website. You can finish setup offline.':
         'Sign in, choose Connect extension and confirm pairing. Come back here to check the connection, or finish offline.';
     }
   }catch{
     if(!card.isConnected||request!==revision)return;
     summary.textContent='Connection unavailable';
     detail.textContent='Try again later. You can finish setup offline.';
     link.hidden=false;
   }finally{
     if(request===revision)retry.disabled=false;
   }
 }
 card.refreshSharing=check;
 setup.append(box);
 check();
}
function placeSetup(){if(!setupPos||setup.hidden)return;let r=setup.getBoundingClientRect();const x=Math.max(12,Math.min(innerWidth-r.width-12,setupPos[0])),y=Math.max(12,Math.min(innerHeight-r.height-12,setupPos[1]));setup.style.left=x+'px';setup.style.top=y+'px';setup.style.right='auto';setupPos=[x,y]}
function setupHeader(tag){const header=el('div','setup-header');header.append(el('small','setup-tag',tag));const minimize=button(setupMinimized?'＋':'−',()=>{setupMinimized=!setupMinimized;setup.classList.toggle('minimized',setupMinimized);minimize.textContent=setupMinimized?'＋':'−';minimize.title=setupMinimized?'Expand guide':'Minimize guide';minimize.setAttribute('aria-label',minimize.title);minimize.setAttribute('aria-expanded',String(!setupMinimized));placeSetup();fitSetupSample();popupPreview()},'ghost');minimize.title=setupMinimized?'Expand guide':'Minimize guide';minimize.setAttribute('aria-label',minimize.title);minimize.setAttribute('aria-expanded',String(!setupMinimized));header.append(minimize);header.title='Drag to move the guide';header.onpointerdown=e=>{if(e.button!==0||e.target.closest('button'))return;e.preventDefault();const r=setup.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;header.setPointerCapture(e.pointerId);header.onpointermove=ev=>{setupPos=[ev.clientX-dx,ev.clientY-dy];placeSetup()};header.onpointerup=header.onpointercancel=()=>{header.onpointermove=null;popupPreview()}};return header}
window.addEventListener('resize',placeSetup);
function fitSetupSample(){const a=setup.querySelector('.setup-sample'),n=a?.firstElementChild;if(!n)return;n.style.zoom='1';n.style.transform='none';const w=n.offsetWidth||1,h=n.offsetHeight||1;const fit=DDVisual.fitScale(w,h,Math.max(1,a.clientWidth-16),Math.max(1,a.clientHeight-16),100);n.style.transform='translate(-50%,-50%) scale('+fit+')'}
function setupSample(){
 if(active==='slip'||active==='nit')return extraInline(active);
 if(active==='rev')return revNode();
 if(active==='delta')return deltaNode(true);
 if(active==='sector')return sectorNode();
 return speedNode();
}
function showSetup(i){
 const entering=i!==setupStep;
 if(entering&&setupStep===presetsStep)restoreSetupDraft();
 if(entering&&setupStep===connectionStep&&quickPath==='race'){
   if(i<0)setupDraft=null;
   else restoreSetupDraft();
   quickPath='';
 }
 if(setupStep<0&&i>=0){
   setupLocks={locked:values.locked,layoutLocked:values.layoutLocked,lineEnabled:values.lineEnabled};
   setupPreset=systemNames[0]||'';quickPath='';presetNotice='';
   values.locked=false;values.layoutLocked=false;
   values.popupPreviewKind='race';
   $('content').replaceChildren();
 }
 if(entering){
   if(i===presetsStep)setupUnit=values.units;
   setupPos=null;setup.style.left='auto';setup.style.top='12px';setup.style.right='16px';
   clearInterval(timer);available=false;$('popup').hidden=true;closeDemoAnalysis();
 }
 setupStep=i;
 setup.hidden=i<0;
 document.body.classList.toggle('setup-active',i>=0);
 if(i<0){
   clearTimeout(raceReminderTimer);$('nextRace').hidden=true;
   setupMinimized=false;setup.classList.remove('minimized');
   setup.replaceChildren();
   $('panel').hidden=true;$('openPanel').hidden=false;
   values.layoutLocked=setupLocks?.layoutLocked??false;
   values.locked=setupLocks?.locked??false;
   setupLocks=null;active='general';capture=false;
   renderStage();sendEditor('close',{setupDone:true});return;
 }
 const [name,title,desc,pagesForStep]=stageSteps[i];
 if(i===firstManualStep&&entering)drivingPage='speed';
 active=i===firstManualStep?drivingPage:pagesForStep[0]||'general';
 if(entering&&active==='sector')sectorEpoch=previewClock;
 $('panel').hidden=true;$('openPanel').hidden=true;
 setup.classList.toggle('minimized',setupMinimized);
 const total=connectionStep-presetsStep,step=i-presetsStep,short=quickPath&&i===connectionStep;
 const quickTitle=quickPath==='race'?'Race HUD only':setupPreset+' · '+setupUnit;
 const header=setupHeader(short?quickTitle:step>0?'STEP '+step+' OF '+total:i===welcomeStep?'HUD SETUP':'BAYVIEW RACERS');
 if(i===welcomeStep){
   const logo=el('img','setup-brand');
   logo.src='icon48.png';logo.alt='';logo.draggable=false;
   header.prepend(logo);
 }
 setup.replaceChildren(header);
 if(step>0&&!short){
   const dots=el('div','setup-dots');
   for(let j=1;j<=total;j++)dots.append(el('i',j<=step?'on':''));
   setup.append(dots);
 }
 setup.append(el('h2',null,title),el('p','setup-desc',desc));
 if(i===welcomeStep){
   setup.append(setupWelcome());
 }else if(i===presetsStep){
   if(editorRace)setup.querySelector('.setup-desc').textContent='Live preview is available after the race.';
   setup.append(setupChoices());
 }else if(i===connectionStep){
   setupConnection();
 }else{
   if(active==='racingLine'){
     if(values.lineEnabled)sampleControls(setup.querySelector('.setup-desc'));
   }else if(active!=='popup'){
     const sample=el('div','setup-sample');sample.append(setupSample());setup.append(sample);
     const play=button(previewPlaying?'Pause':'Play',()=>{previewPlaying=!previewPlaying;play.textContent=previewPlaying?'Pause':'Play'},'ghost');
     play.setAttribute('aria-label','Toggle preview animation');
     const bar=el('div','setup-caption');
     bar.append(el('small',null,'Drag on screen to move'),play);setup.append(bar);
   }
   if(i===firstManualStep){
     const tabs=el('div','popup-preview-controls setup-tabs');
     for(const [id,title] of [['speed','Speed'],['gear','Gear'],['assist','Gear assist'],['slip','Wheel slip']]){
       const tab=button(title,()=>{drivingPage=id;showSetup(firstManualStep)},active===id?'primary':'ghost');
       tab.setAttribute('aria-pressed',String(active===id));tabs.append(tab);
     }
     setup.append(tabs);
   }
   const fields=el('div','setup-fields');setup.append(fields);
   if(active==='popup')fields.append(popupPreviewControls());
   for(const page of pagesForStep.filter(page=>page===active)){
     appendOptions(fields,page,true);
   }
   if(active==='popup'&&values.popupPreviewKind==='analysis'){
     fields.append(button('Try run analysis',()=>{available=true;toggle()},'ghost'));
   }
 }
 const actions=el('div','setup-actions');
 if(i!==connectionStep){
   const skip=button('Skip guide',()=>showSetup(-1),'ghost');
   skip.disabled=presetBusy;actions.append(skip);
 }
 if(i!==welcomeStep){
   const back=short?(quickPath==='race'?welcomeStep:presetsStep):i===firstManualStep?manualOrigin:i-1;
   const previous=button('Back',()=>showSetup(back),'ghost');
   previous.disabled=presetBusy;actions.append(previous);
   if(step>0){
     const last=i===connectionStep;
     actions.append(button(last?'Finish setup':'Continue →',()=>showSetup(last?-1:i+1),'primary'));
   }
 }else actions.append(el('small','setup-note','Reopen with '+values.settingsKey+' → Setup'));
 setup.append(actions);
 preview();placeSetup();fitSetupSample();
 if(entering&&i===presetsStep)requestSetupPreview();
}
const oldPreview=preview;
preview=function(){
 oldPreview();
 if(setupStep>=firstManualStep){
   const sample=setup.querySelector('.setup-sample');
   if(sample){sample.replaceChildren(setupSample());fitSetupSample()}
 }
};
const renderSettings=render;
render=function(){
 DDUnits.select(values.units);
 if(setupStep>=0)showSetup(setupStep);else renderSettings();
};
$('guideBtn').onclick=()=>{if(!presetBusy)showSetup(welcomeStep)};





// Setup must not obscure the post-run popup or the draggable HUD outside the wizard.

requestAnimationFrame(refreshAnimatedNodes);

function showRaceReminder(){/* Disabled in design preview: no actual race has finished. */}
$('dismissRace').onclick=()=>{reminderDismissed=true;$('nextRace').hidden=true};
const tourSteps=[['Welcome to Run Analysis','This is what you see after you finish a run. Your run is saved automatically. Let’s explore each part of the analysis.'],['Your time vs reference','Your finish time and the difference against your selected reference. Green means faster; red means slower.'],['Sector comparison','Click a sector to zoom in and dim the rest of the track. Try scrolling down over the map: the other sectors gradually brighten until the full lap is visible again.'],['Track insights','The map highlights the minisectors where you gained or lost time. Use the filters to explore specific events.'],['Brake comparison','This selected braking point shows the measured braking difference against your reference. Hover the blue markers to see the details.'],['Crash contacts','Orange markers show reported contacts with a measured speed loss. Hover a contact to inspect the speed before and after the impact.'],['Open in Database','Open the full Database for deeper analysis, speed traces and other runs. This link is not connected in the design prototype.']];
let tourIndex=-1,tourRect=null;
function setAnalysisTour(i){tourIndex=i;$('analysisTour').hidden=false;document.body.classList.add('touring');$('tourCount').textContent='RUN ANALYSIS GUIDE · '+(i+1)+' / '+tourSteps.length;$('tourTitle').textContent=tourSteps[i][0];$('tourText').textContent=tourSteps[i][1];$('tourBack').disabled=i===0;$('tourNext').textContent=i===tourSteps.length-1?'Finish guide':'Next →';$('analysisFrame').contentWindow.postMessage({ddDemo:'tour',step:i},'*');}
function endAnalysisTour(){if(tourIndex<0)return;tourIndex=-1;tourRect=null;$('analysisTour').hidden=true;document.body.classList.remove('touring');$('analysisFrame').contentWindow?.postMessage({ddDemo:'tour-end'},'*');}
function positionTour(x,y){const card=$('tourCard'),w=card.offsetWidth,h=card.offsetHeight;card.style.left=Math.max(8,Math.min(innerWidth-w-8,x))+'px';card.style.top=Math.max(8,Math.min(innerHeight-h-8,y))+'px';}
function spotlight(r){const frame=$('analysisFrame').getBoundingClientRect(),pad=5,x=Math.max(0,frame.x+r.x-pad),y=Math.max(0,frame.y+r.y-pad),right=Math.min(innerWidth,frame.x+r.x+r.w+pad),bottom=Math.min(innerHeight,frame.y+r.y+r.h+pad);tourRect={x,y,right,bottom};const zones=[[0,0,innerWidth,y],[0,y,x,bottom-y],[right,y,innerWidth-right,bottom-y],[0,bottom,innerWidth,innerHeight-bottom]];[...$('analysisTour').querySelectorAll('.tour-shade')].forEach((n,i)=>{const [l,t,w,h]=zones[i];Object.assign(n.style,{left:l+'px',top:t+'px',width:Math.max(0,w)+'px',height:Math.max(0,h)+'px'})});Object.assign($('analysisTour').querySelector('.tour-focus').style,{left:x+'px',top:y+'px',width:(right-x)+'px',height:(bottom-y)+'px'});const c=$('tourCard');if(innerWidth-right>=c.offsetWidth+20)positionTour(right+14,Math.max(12,y));else if(x>=c.offsetWidth+20)positionTour(x-c.offsetWidth-14,y);else if(innerHeight-bottom>=c.offsetHeight+12)positionTour(x,bottom+10);else positionTour(Math.max(8,innerWidth-c.offsetWidth-12),Math.max(8,y-c.offsetHeight-10));}
$('tourNext').onclick=()=>tourIndex===tourSteps.length-1?endAnalysisTour():setAnalysisTour(tourIndex+1);$('tourBack').onclick=()=>setAnalysisTour(Math.max(0,tourIndex-1));$('tourSkip').onclick=endAnalysisTour;
$('tourDrag').onpointerdown=e=>{if(e.button!==0)return;const h=$('tourDrag'),r=$('tourCard').getBoundingClientRect(),dx=e.clientX-r.x,dy=e.clientY-r.y;h.setPointerCapture(e.pointerId);h.onpointermove=v=>positionTour(v.clientX-dx,v.clientY-dy);h.onpointerup=h.onpointercancel=()=>h.onpointermove=null;};
window.addEventListener('message',e=>{if(e.source!==$('analysisFrame').contentWindow)return;/* Tutorial analysis is optional; no automatic multi-step tour. */if(e.data?.ddDemo==='spotlight'&&tourIndex===e.data.step){if(tourIndex===4||tourIndex===5){const suffix=e.data.markerCount?' The selected event details are shown on the map.':' No matching event in this example.';$('tourText').textContent=tourSteps[tourIndex][1]+suffix;}spotlight(e.data.rect);}});
window.addEventListener('resize',()=>{if(tourIndex>=0)$('analysisFrame').contentWindow.postMessage({ddDemo:'tour-position'},'*')});

let initialized=false;
function sendEditor(type,extra={}){if(!initialized&&type!=='ready')return;parent.postMessage({ddEditor:type,...(setupDraft||{values,positions,offsets}),presetRequested,globalColors:globalColorApplied,...extra},'https://nfsu2.xyz');}
window.addEventListener('message',e=>{if(e.source!==parent||e.origin!=='https://nfsu2.xyz'||e.data?.ddEditor!=='init')return;restoreSetupDraft();const x=e.data;editorRace=!!x.activeRace;diagnosticState=x.diagnostic||{};presetNames=x.presets||[];systemNames=x.systems||[];liveVehicle=x.vehicle;DDHudOptions.resetSizes();Object.assign(values,x.values);for(const [k,d] of [['key','F'],['referenceKey','B'],['settingsKey','K']])if(/^F(?:8|9|10|11|12)$/i.test(values[k]))values[k]=d;positions={...basePositions,...structuredClone(x.positions)};offsets=structuredClone(x.offsets);initialized=true;active='general';presetRequested=false;globalColorApplied=false;render();sendEditor('baseline');if(x.first)showSetup(welcomeStep);else{$('panel').hidden=false;renderStage()}});
$('done').onclick=$('closePanel').onclick=()=>sendEditor('close');
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!capture&&setupStep<0&&$('analysis').hidden)sendEditor('close')});
let systemNames=[];
function renderPresets(c){const card=(title,desc)=>{let b=el('section','card');b.append(el('h3',null,title),el('p',null,desc));c.append(b);return b};const status=el('div','preset-status',presetNotice);status.setAttribute('role','status');c.append(status);function ask(op,extra={}){if(presetBusy)return;presetBusy=true;presetNotice='Working…';render();sendEditor('preset',{op,...extra})}const built=card('System presets','Delta bar and Sector box on. Racing Line, Brake bar and Wheel slip off. Your speed unit stays the same.');const builtRow=el('div','preset-buttons');for(const name of systemNames){const b=button(name,()=>ask('load',{name,system:true}));b.disabled=presetBusy;builtRow.append(b)}built.append(builtRow,gameHudTip());const own=card('Your presets','Save your current layout, all HUD styling, visibility, effects and positions. Does not change lap references or runs.');const sel=el('select');sel.setAttribute('aria-label','Saved HUD preset');if(!presetNames.length)sel.append(el('option',null,'No saved presets'));else for(const name of presetNames){let o=el('option',null,name);o.value=name;sel.append(o)}if(!presetNames.includes(chosenPreset))chosenPreset=presetNames[0]||'';sel.value=chosenPreset;sel.onchange=()=>{chosenPreset=sel.value;render()};own.append(sel);const actions=el('div','preset-buttons');for(const [label,op] of [['Load','load'],['Overwrite','save'],['Export','export'],['Delete','delete']]){const b=button(label,()=>{if((label==='Delete'||label==='Overwrite')&&!confirm(label+' '+chosenPreset+'?'))return;ask(op,{name:chosenPreset,overwrite:label==='Overwrite'})});b.disabled=presetBusy||!chosenPreset;actions.append(b)}own.append(actions);const name=el('input');name.type='text';name.maxLength=60;name.placeholder='Preset name';name.value=presetNameDraft;name.setAttribute('aria-label','New preset name');name.oninput=()=>presetNameDraft=name.value;const save=button('Save as preset',()=>ask('save',{name:name.value}),'primary');save.disabled=presetBusy;const row=el('div','preset-save');row.append(name,save);own.append(row);const io=card('Import / Export','Share appearance only. No driver history or telemetry.');const inp=el('input');inp.type='file';inp.accept='.json,application/json';inp.setAttribute('aria-label','Import HUD preset file');inp.onchange=async()=>{try{const f=inp.files[0];if(!f)return;if(f.size>1000000)throw Error('Preset file too large');ask('import',{file:JSON.parse(await f.text())})}catch(e){presetNotice=e.message;render()}};io.append(inp,button('Export current HUD',()=>ask('export-current')));}
let globalColorNotice='';
function renderGlobalColors(c){const card=(title,desc)=>{let b=el('section','card');b.append(el('h3',null,title),el('p',null,desc));c.append(b);return b};const global=card('Global colors','Apply the same main, glow and outline colors to Speed, Gear, RPM, Nitrous and Wheel Slip. Redline, shift warning and delta colors stay independent.');const inputs={};for(const [k,label,initial] of [['main','Main color',values.color],['glow','Glow color',values.speedGlowColor],['outline','Outline color',values.speedOutlineColor]]){let r=el('label','global-color-row');r.append(el('span',null,label));let i=el('input');i.type='color';i.value=initial;inputs[k]=i;r.append(i);global.append(r)}let effects=el('label','global-color-row'),check=el('input');check.type='checkbox';effects.append(el('span',null,'Also sync glow / outline enabled state and strength from Speed'),check);if(globalColorNotice)global.append(el('p','preset-status',globalColorNotice));global.append(effects,button('Apply to Speed · Gear · RPM · Nitro · Slip',()=>{values.color=values.gearColor=values.revColor=inputs.main.value;values.nitColor=values.slipColor=inputs.main.value;for(const k of ['speed','gear','rev','nit','slip']){values[k+'GlowColor']=inputs.glow.value;values[k+'OutlineColor']=inputs.outline.value;if(check.checked)for(const fx of ['Glow','GlowSize','GlowBlur','GlowOpacity','Outline','OutlineWidth'])values[k+fx]=values['speed'+fx]}values.inherit=false;globalColorApplied=true;globalColorNotice='Global colors applied to preview · Done or Save as preset.';render()},'primary'));}
window.addEventListener('message',e=>{if(e.source!==parent||e.origin!=='https://nfsu2.xyz')return;const x=e.data;if(x?.ddEditor==='preset-preview'){showSetupPreview(x);return}
if(x?.ddEditor==='units'){
 const draft=setupDraft?.values||values;
 if(!x.before||draft.units===x.before){
   // Follow the other tab only while this preview still uses the original unit.
   if(quickPath==='race'&&values.units===draft.units)setupUnit=values.units=x.value;
   draft.units=x.value;
   render();
 }
 return;
}if(x?.ddEditor==='race-state'){editorRace=!!x.active;
 if(setupStep===presetsStep){
   showSetup(presetsStep);
   if(!editorRace)requestSetupPreview();
 }else preview();
 return;
}if(x?.ddEditor==='preset-error'){applyingPreset=false;presetBusy=false;presetNotice=x.notice;render();return}if(x?.ddEditor!=='preset-result')return;presetBusy=false;presetNames=x.presets||[];presetNotice=x.notice||'';if(x.refresh){restoreSetupDraft();const snap=values.snapToGrid;DDHudOptions.resetSizes();Object.assign(values,x.values);for(const [k,d] of [['key','F'],['referenceKey','B'],['settingsKey','K']])if(/^F(?:8|9|10|11|12)$/i.test(values[k]))values[k]=d;positions=structuredClone(x.positions);offsets=structuredClone(x.offsets);presetRequested=false;globalColorApplied=false;sendEditor('baseline');values.snapToGrid=snap}if(setupStep===presetsStep&&x.refresh&&applyingPreset){
  applyingPreset=false;
  setupLocks={locked:values.locked,layoutLocked:values.layoutLocked,lineEnabled:values.lineEnabled};
  values.locked=false;values.layoutLocked=false;
  quickPath='preset';presetNotice='';DDUnits.select(values.units);showSetup(connectionStep);
  return;
}
if(x.file){const url=URL.createObjectURL(new Blob([JSON.stringify(x.file,null,2)],{type:'application/json'})),a=el('a');a.href=url;a.download=x.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}render()});
let diagnosticState={},diagnosticNotice='';
function updateDiagnosticPanel(){const d=diagnosticState,s=$('diag-live-status');if(!s)return;s.textContent=(d.recording?'● RECORDING':'Not recording')+' · '+(d.live?'Feed connected':'Waiting for feed')+' · '+(d.samples||0)+' samples · '+(d.rate||0)+' Hz';s.style.color=d.recording?'#ff8992':d.live?'#76dba0':'#e5bc70';$('diag-buffer-status').textContent=(d.bufferSeconds||0)+' s buffered · '+(d.bufferSamples||0)+' samples · timing: '+(d.mode||'unknown')+' · join: '+(d.joinPending?'pending':'none');$('diag-reason-status').textContent='Last observed start condition: '+(d.lastReason||'none');$('diag-action-status').textContent=diagnosticNotice;$('diag-record').disabled=!!d.recording;$('diag-stop').disabled=!d.recording;$('diag-export').disabled=!d.manualExportReady;const mode=$('diag-dom-status');if(mode&&d.highway){
 const h=d.highway;
 mode.textContent='Highway panel: '+(h.health?.phase||h.health?.state||'unavailable')+' · Telemetry/GPS fallback: '+(h.fallbackAllowed?'available':'blocked by panel evidence')+' · GO source: '+(h.source||'not started');
}else if(mode){mode.textContent='Canyon panel: '+(!d.panelWatcher?'unavailable':d.domPhase?.blocked?'unverified panel':d.domPhase?.missing?'panel missing':d.domPhase?.phase||'waiting')+' · Telemetry/GPS fallback: '+(d.fallbackAllowed?'available':'blocked by panel evidence')+' · GO source: '+(d.detectorSource||'not started')+(d.lastInvalidation?' · Last invalidation: '+d.lastInvalidation.reason:'');}}
function renderDiagnostics(c){const b=el('section','card');b.append(el('h3',null,'Manual recording'),el('p',null,'Independent of race timing. Record before joining or during any race; export a snapshot even while recording. Close Settings to drive.'));const s=el('p');s.id='diag-live-status';s.setAttribute('role','status');b.append(s);const controls=el('div','preset-buttons');for(const [id,label] of [['record','Record'],['stop','Stop'],['export','Export JSON']]){const a=button(label,()=>sendEditor('diagnostic',{action:id}));a.id='diag-'+id;controls.append(a);}b.append(controls);c.append(b);const q=el('section','card');q.append(el('h3',null,'Report missed start'),el('p',null,'The most recent 60 seconds of official telemetry and detector events are kept locally in RAM. No manual recording required. Export immediately after a missed start. Nothing is uploaded.'));for(const id of ['diag-buffer-status','diag-reason-status','diag-action-status']){const a=el('p');a.id=id;q.append(a);}q.append(button('Report missed start',()=>sendEditor('diagnostic',{action:'missed'}),'primary'));c.append(q);const g=el('section','card');g.append(el('h3',null,'Race start detector'),el('p',null,'Canyon and Highway use the visible race panel first. Guarded telemetry and GPS are the backup for fresh join attempts without panel evidence. A cancelled, waiting or unverified panel cannot be overridden by the backup. Both use a single race timer. An unfinished run is invalidated after confirmed clock loss or the +45 s limit; invalid runs are not saved.'));const ds=el('p');ds.id='diag-dom-status';g.append(ds);c.append(g);updateDiagnosticPanel();}
window.addEventListener('message',e=>{if(e.source!==parent||e.origin!=='https://nfsu2.xyz'||e.data?.ddEditor!=='diagnostic-state')return;diagnosticState=e.data.diagnostic||{};if(e.data.notice)diagnosticNotice=e.data.notice;updateDiagnosticPanel();});
// Commit only on deliberate close/action; previews are local and never write runs.
sendEditor('ready');

(()=>{const panel=$('panel'),head=panel.querySelector('.head'),restore=$('restorePanel');let min=$('minimizePanel');if(!min){min=button('−',()=>{});min.id='minimizePanel';min.title='Minimize settings';min.setAttribute('aria-label','Minimize settings');$('closePanel').before(min)}
function clampPanel(){if(!panelXY||panel.hidden)return;let r=panel.getBoundingClientRect();const x=Math.max(0,Math.min(innerWidth-r.width,panelXY[0])),y=Math.max(0,Math.min(innerHeight-r.height,panelXY[1]));panel.style.left=x+'px';panel.style.top=y+'px';panel.style.right='auto';panel.style.bottom='auto';panelXY=[x,y]}
min.onclick=()=>{panelMinimized=true;panel.hidden=true;restore.hidden=false;renderStage()};restore.onclick=()=>{panelMinimized=false;restore.hidden=true;panel.hidden=false;clampPanel();renderStage();inlinePreview()};head.title='Drag to move Settings';head.onpointerdown=e=>{if(e.button!==0||e.target.closest('button,input,select'))return;const r=panel.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;panel.style.height=r.height+'px';panel.style.maxHeight='calc(100vh - 16px)';panelXY=[r.left,r.top];head.setPointerCapture(e.pointerId);head.onpointermove=v=>{panelXY=[v.clientX-dx,v.clientY-dy];clampPanel()};head.onpointerup=head.onpointercancel=head.onlostpointercapture=()=>{head.onpointermove=null;popupPreview()}};window.addEventListener('resize',()=>{clampPanel();inlinePreview()});})();


// One explicit choice controls future online sharing. A legacy partial
// preference stays untouched until the driver chooses to change it.
function onlineEnabled(s){
 return !!(s.automatic&&s.highwayConsent&&!s.needsConsent&&s.readRecords&&s.shareRecords);
}
const onlineTerms=[
 'Publicly share future weekly bests for each car and route directly to bvracers.xyz, even when slower than your all-time best. Show leaderboard records before each race.',
 'Anyone visiting the website can see your name, car, route, time, finish date and time, race week, BoP and analysis with sampled positions, speed, pedals and Canyon sector times or Highway nitrous. The service also receives the run ID and extension version.',
 'Full telemetry is also sent for supported uploads, even without a record. It includes 3D positions, timing, controls, airborne state, resets and impacts. All paired drivers can use your shared telemetry, including previously shared laps, for temporary comparisons in Database and Race Coach at any leaderboard position. Weekly and all-time records are also available at Ready.',
 'Turning this off stops automatic uploads and reference exchange. Existing uploads stay online.'
].join('\n\n');
function renderSharing(container){
 const card=el('section','card');
 card.id='bestSharing';
 card.append(el('h3',null,'Best time sharing'));
 const status=el('p','desc');
 status.setAttribute('role','status');
 function setting(id,title,info){
   const row=el('label','field'), left=el('div'), ctl=el('div','control');
   const name=el('div','name',title), input=el('input','switch');
   input.type='checkbox';input.id=id;input.disabled=true;
   left.append(name,el('div','desc',info));ctl.append(input);row.append(left,ctl);card.append(row);
   return {input,name,row};
 }
 const pairing=el('div','field'),intro=el('div'),tools=el('div','control');
 const identity=el('div','name','Bayview Racers'),hint=el('div','desc');
 const code=el('input');
 code.id='bvrCode';code.placeholder='Pairing code';code.maxLength=24;
 code.autocomplete='off';code.spellcheck=false;code.setAttribute('aria-label','Bayview Racers pairing code');
 code.style.cssText='max-width:100%;width:150px;box-sizing:border-box;font:14px monospace;text-transform:uppercase';
 tools.style.flexWrap='wrap';
 const pair=button('Connect',()=>{
   if(state.link){
     const local=state.stableOwner?'Pair again with this profile on the website to see these runs again.':'This code identifies only this connection. Back up your runs before disconnecting. A new code opens a separate library.';
     ask({unpair:true,link:state.link},'Disconnect '+state.nickname+'? Existing times stay on Bayview Racers.\n\n'+local);
     return;
   }
   const pairCode=code.value.trim().toUpperCase();
   if(/^DEV-[A-F0-9]{20}$/.test(pairCode)){
     ask({pairCode,dev:true,automatic:true,withAnalysis:true,allOnline:true,consentScope:'leaderboard-v1'},'Connect to bvracers.xyz?\n\nRuns recorded while unpaired will belong to this profile. Pairing sends no past runs. Database → Share best times sends all eligible unshared bests, including earlier weeks.\n\n'+onlineTerms);
     return;
   }
   status.textContent='Enter the pairing code from your Bayview Racers profile.';code.focus();
 },'primary');
 pair.id='bvrPair';
 intro.append(identity,hint);tools.append(code,pair);pairing.append(intro,tools);card.append(pairing);
 const board=setting('useBoard','Use local leaderboard · Delta',
   'Deadfall Junction · All car models. Start the demo server on this PC.');
 const auto=setting('autoBest','Auto-share new best times',
   'Automatic sharing starts with future records. Share best times includes all eligible earlier weeks.');
 const off=button('Turn all off',()=>update(onlineChange(false)),'ghost');off.hidden=true;
 const website=pairLink();website.hidden=true;
 const consent=el('div','tour'), question=el('p');
 const allow=button('Confirm',()=>update(change),'primary'),cancel=button('Cancel',restore,'ghost');
 allow.id='autoBestAllow';cancel.id='autoBestCancel';
 consent.append(question,allow,off,cancel);consent.hidden=true;
 const check=button('Check connection',()=>update({}),'ghost');
 check.hidden=true;
 card.append(consent,status,check);container.append(website);
 container.append(card);
 const grid=el('section','card'),details=el('p',null,
   'Let all paired drivers temporarily compare their runs with your full telemetry in Database and Race Coach at any leaderboard position. This includes previously shared runs. No new runs are uploaded.');
 details.id='gridScopeDetails';
 const extend=button('Allow all positions',event=>{
   if(!event.isTrusted||grid.hidden||extend.disabled||!state?.link||!state.connected)return;
   update({extendReferences:true,link:state.link,confirmed:true,consentScope:'leaderboard-v1'});
 });
 extend.id='allowGridReferences';
 extend.setAttribute('aria-describedby',details.id);
 grid.hidden=true;
 grid.append(el('h3',null,'Database comparisons · Optional'),details,extend);
 container.append(grid);
 let state,change,revision=0;
 function busy(value){
   code.disabled=pair.disabled=value;
   board.input.disabled=auto.input.disabled=check.disabled=value;
   extend.disabled=value||!state?.connected;
 }
 function restore(){
   change=null;consent.hidden=true;busy(false);
   board.input.checked=!!state.board;
   auto.input.checked=state.dev?onlineEnabled(state):!!state.automatic;
   auto.input.indeterminate=!!(state.dev&&!auto.input.checked&&(state.automatic||state.readRecords||state.shareRecords));
   grid.hidden=!(state.link&&state.dev&&auto.input.checked&&state.referenceScope!=='leaderboard-v1');
   off.hidden=true;website.hidden=!!state.link;
   auto.row.querySelector('.desc').textContent=state.dev?
     (auto.input.indeterminate?'Your existing choices are active.':
       auto.input.checked&&state.referenceScope!=='leaderboard-v1'?
       'Auto-sharing is on. Other paired drivers can use your full telemetry only while you hold a current weekly or all-time record.':
       auto.input.checked?'Auto-sharing is on. All paired drivers can use your shared telemetry at any leaderboard position in Database and Race Coach.':
       'Auto-share new weekly bests and analysis. Send full telemetry with supported uploads, including manual shares. Show online records at Ready.'):
     'Automatic sharing starts with future records. Share best times includes all eligible earlier weeks.';
   board.row.hidden=true;code.hidden=!!state.link;auto.input.disabled=!state.link;
   if(state.link)code.value='';
   identity.textContent=state.link?'Bayview Racers · '+state.nickname:'Bayview Racers';
   hint.textContent=state.link?(state.needsConsent?'Auto-sharing paused. Confirm again to share weekly bests with finish date and time, race week, BoP when known and run analysis.':state.dev?'Online · bvracers.xyz · Share best times publishes all eligible unshared bests, including earlier weeks.':'Direct sharing on this PC · All car models.'):
     'Open bvracers.xyz → Connect extension.';
   pair.textContent=state.link?'Disconnect':'Connect';
   auto.name.textContent=state.link?(state.dev?'Online features':'Auto-share new records · '+state.nickname):state.board?'Auto-share new best times · Delta':'Auto-share new best times';
   check.hidden=!state.board;
 }
 async function update(options){
   const id=++revision;
   busy(true);consent.hidden=true;status.textContent=options.extendReferences?'Saving comparison permission…':'Checking settings…';
   try{
     const result=await chrome.runtime.sendMessage({type:'dd-share-settings',probe:true,...options});
     if(!card.isConnected||id!==revision)return;
     if(options.pairCode && result?.blocked){
       restore();
       BVRBlockNotice(status);
       return;
     }
     if(typeof result?.automatic!=='boolean'||(options.extendReferences&&
       (result.link!==options.link||result.referenceScope!=='leaderboard-v1')))throw Error();
     state=result;restore();
     status.textContent=state.link?(state.connected?'Connected · Bayview Racers · '+state.nickname:
       'Unavailable · Sign in again on bvracers.xyz and retry. Retry saved times in Database.'):
       !state.board?'Offline · Connect your Bayview Racers profile to share times.':
       state.connected?'Connected · Delta · 127.0.0.1:8765':
       'Disconnected · Start the demo server, then check again. Retry saved times in Database.';
     status.style.color=state.board?(state.connected?'#97e3b2':'#ffd36e'):'#ffd36e';
   }catch{
     if(id!==revision)return;
     if(state)restore();
     status.textContent=options.pairCode?'Could not connect. Request a fresh code on Bayview Racers.':'Could not verify settings. Try again.';
     if(options.extendReferences){
       status.textContent='Could not confirm comparison permission. Check your connection and try again.';
       status.style.color='#ffd36e';
     }
     check.hidden=false;check.disabled=false;
   }
 }
 function ask(options,text){
   restore();change={...options,confirmed:true};busy(true);
   restore();change={...options,confirmed:true};busy(true);
   allow.textContent=options.pairCode?'Connect & share':options.allOnline?'Enable & share':'Confirm';
   question.textContent=text;consent.hidden=false;off.hidden=!(options.allOnline&&state.link&&auto.input.indeterminate);
   cancel.focus({preventScroll:true});
   consent.scrollIntoView({block:'nearest'});
 }
 board.input.onchange=()=>state.board?update({connect:false}):ask({connect:true},
   'Connect as Delta to 127.0.0.1:8765? Sharing sends run ID, course, model, time, measurement and version to this PC. Automatic sharing starts off.');
 function onlineChange(enabled){
   return {automatic:enabled,allOnline:true,consentScope:'leaderboard-v1',board:true,link:state.link,withAnalysis:true,confirmed:true};
 }
 auto.input.onchange=()=>{
   if(state.dev){
     if(onlineEnabled(state))return update(onlineChange(false));
     return ask(onlineChange(true),'Enable all online features for '+state.nickname+'?\n\n'+onlineTerms);
   }
   if(state.automatic)return update({automatic:false,board:!!state.board,link:state.link});
   ask({automatic:true,board:!!state.board,link:state.link,withAnalysis:false},state.link?
     'Send future best times as '+state.nickname+' directly to Bayview Racers on this PC? Run ID, course, model, time, measurement and version are shared.':
     state.board?'Automatically send future best times as Delta to the local leaderboard on this PC?':
     'Automatically simulate sharing as Nova? Your times will not appear on the leaderboard.');
 };
 card.refreshSharing=()=>update({});
 update({});
}
globalThis.chrome?.storage?.onChanged?.addListener((changes,area)=>{
 if(area==='local'&&(changes.bvrSeason1Board||changes.bvrSeason1Offline)){
   $('bestSharing')?.refreshSharing?.();$('setup-pairing')?.refreshSharing?.();
 }
});
