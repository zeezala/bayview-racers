/* Only fields of the documented read-only car / car-info feed. */
(function(root){'use strict';
const n=v=>typeof v==='number'&&Number.isFinite(v)?Math.round(v*10000)/10000:null;
const b=v=>typeof v==='boolean'?Number(v):null;
const text=(v,max=80)=>typeof v==='string'?v.slice(0,max):null;
const base=['receivedMs','gameTime','frame','x','y','z','speed','rpm','gear','throttle','brake','steer','pitch','roll','airborne','resets','impacts','landings','yaw','vx','vy','vz','susp0','susp1','susp2','susp3','raceTime','progress'];
const extra=[['rpmIdle',m=>n(m.rpmIdle)],['rpmRedline',m=>n(m.rpmRedline)],['rpmMax',m=>n(m.rpmMax)],['speedFwd',m=>n(m.speedFwd)],['distance',m=>n(m.distance)],['dt',m=>n(m.dt)],['clutch',m=>n(m.clutch)],['engineLoad',m=>n(m.engineLoad)],['handbrake',m=>n(m.handbrake)],['steerAngle',m=>n(m.steerAngle)],['nitrous',m=>n(m.nitrous)],['nitrousOn',m=>b(m.nitrousOn)],['turbo',m=>b(m.turbo)],['boost',m=>n(m.boost)],['slipAngle',m=>n(m.slipAngle)],['impactDv',m=>n(m.events?.impactDv)],['impactSpeed',m=>n(m.events?.impactSpeed)],['impactWith',m=>['wall','car','other','none'].includes(m.events?.impactWith)?m.events.impactWith:null],['landingSpeed',m=>n(m.events?.landingSpeed)],['landingAir',m=>n(m.events?.landingAir)],['shiftsUp',m=>n(m.events?.shiftsUp)],['shiftsDown',m=>n(m.events?.shiftsDown)],['nitrousStarts',m=>n(m.events?.nitrousStarts)],['track',m=>n(m.track)],['raceKind',m=>text(m.race?.kind)],['raceName',m=>text(m.race?.name)],['lap',m=>n(m.race?.lap)],['lapTime',m=>n(m.race?.lapTime)],['lastLap',m=>n(m.race?.lastLap)],['raceLength',m=>n(m.race?.length)],['raceReverse',m=>b(m.race?.reverse)],['wet',m=>n(m.wet)],['rain',m=>n(m.rain)]];
for(const [field,prefix] of [['velLocal','localV'],['accel','accel'],['angVel','angVel']])for(const [i,axis] of ['X','Y','Z'].entries())extra.push([prefix+axis,m=>n(m[field]?.[i])]);
for(const [i,axis] of ['X','Y','Z'].entries())extra.push(['impactDir'+axis,m=>n(m.events?.impactDir?.[i])]);
for(const field of ['spin','slipLong','slipLat','ground','surface'])for(let i=0;i<4;i++)extra.push([field+i,m=>field==='surface'?text(m.wheels?.surface?.[i],40):field==='ground'?b(m.wheels?.ground?.[i]):n(m.wheels?.[field]?.[i])]);
for(const field of ['world','driving','race','roam','network','countdown','finished','menu','paused','cutscene','autopilot','replay'])extra.push(['state_'+field,m=>b(m.state?.[field])]);
const columns=[...base,...extra.map(x=>x[0])];
const strings=new Set(['impactWith','raceKind','raceName',...Array.from({length:4},(_,i)=>'surface'+i)]);
const fields=['mass','rating','topSpeed','power','rearShare','gears','reverseRatio','nitrousMax'];
function info(m){if(!m||typeof m!=='object')return null;const out={carModel:text(m.carModel,48),carKey:n(m.carKey),name:text(m.name),drivetrain:text(m.drivetrain,8)};for(const k of fields)out[k]=n(m[k]);for(const k of ['gearRatios','finalDrive'])out[k]=Array.isArray(m[k])?m[k].slice(0,20).map(n):null;out.curve=m.curve&&typeof m.curve==='object'?{rpm:Array.isArray(m.curve.rpm)?m.curve.rpm.slice(0,20).map(n):null,torque:Array.isArray(m.curve.torque)?m.curve.torque.slice(0,20).map(n):null}:null;return out;}
function append(row,m){return [...row,...extra.map(x=>x[1](m))];}
function validate(rows,cols){return Array.isArray(rows)&&rows.length<=60000&&Array.isArray(cols)&&[base,columns].some(c=>c.length===cols.length&&c.every((v,i)=>cols[i]===v))&&rows.every(p=>Array.isArray(p)&&p.length===cols.length&&p.every((v,i)=>v===null||Number.isFinite(v)||(strings.has(cols[i])&&typeof v==='string'&&v.length<=80)));}
const version=globalThis.chrome?.runtime?.getManifest?.()?.version || '1.0.1';
const api={base,columns,append,info,validate,version};if(typeof module!=='undefined')module.exports=api;else root.DDFeed=api;
})(globalThis);
