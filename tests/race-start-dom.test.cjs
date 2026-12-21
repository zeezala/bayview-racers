/* Standalone synthetic state-machine regression suite. */
const assert=require('node:assert/strict');const {Gate,panel,highwayPanel}=require('../race-start-dom.js');
const feed={car:true,track:7007,brake:1,speed:0,rpm:800,throttle:0,gear:1,state:{world:true,countdown:false}};
const wait=n=>panel(`Canyon race 23 players Starts in ${n} s`),ready=panel('Canyon race 27 players Get ready'),live=n=>panel(`Canyon race 0:00.${n}`);
// DD-027. ES waiting text from the tester. Other translations are illustrative.
const locales=[
 ['Canyon race','23 players','Starts in 4 s','Get ready'],
 ['Course de canyon','23 joueurs','Départ dans 4 s','Préparez-vous'],
 ['Canyon-Rennen','23 Spieler','Start in 4 s','Mach dich bereit'],
 ['Gara nel canyon','23 giocatori','Inizia tra 4 s','Preparati'],
 ['Carrera en el cañón','23 jugadores','Empieza en 4 s','¡Prepárate!'],
 ['Canyonrace','23 spelers','Begint over 4 s','Maak je klaar'],
 ['Canyonlopp','23 spelare','Startar om 4 s','Gör dig redo'],
 ['Canyonløb','23 spillere','Starter om 4 s','Gør dig klar'],
 ['협곡 레이스','23명','4초 후 시작','준비'],
 ['峽谷賽','23位玩家','4秒後開始','準備'],
 ['渓谷レース','23人','あと4秒','準備'],
 ['Гонка в каньоне','23 игрока','Старт через 4 с','Приготовьтесь'],
 ['แข่งในหุบเขา','23 คน','เริ่มใน 4 วินาที','เตรียมตัว'],
 ['Corrida no cânion','23 jogadores','Começa em 4 s','Prepare-se'],
 ['Wyścig w kanionie','23 graczy','Start za 4 s','Przygotuj się'],
 ['Kanyon yarışı','23 oyuncu','4 saniye sonra','Hazır ol'],
 ['Kanyonverseny','23 játékos','Kezdés 4 s','Készülj'],
 ['Гонка в каньйоні','23 гравці','Старт через 4 с','Приготуйтеся'],
 ['Závod v kaňonu','23 hráčů','Začíná za 4 s','Připrav se'],
 ['Preteky v kaňone','23 hráčov','Štart o 4 s','Priprav sa'],
 ['Αγώνας στο φαράγγι','23 παίκτες','Εκκίνηση σε 4 δ','Ετοιμαστείτε']
];
const highways=['Highway race','Course sur autoroute','Autobahnrennen','Gara in autostrada','Carrera en la autopista','Snelwegrace','Motorvägslopp','Motorvejsløb','고속도로 레이스','高速公路賽','高速道路レース','Гонка на шоссе','แข่งทางหลวง','Corrida na rodovia','Wyścig na autostradzie','Otoyol yarışı','Autópálya verseny','Гонка на шосе','Závod na dálnici','Preteky na diaľnici','Αγώνας στον αυτοκινητόδρομο'];
for(const [i,[title,people,countdown,prompt]] of locales.entries()){
 for(const [phase,want] of [[countdown,wait(4)],[prompt,ready],['0:00.2',live(2)]]){
   const row=[highways[i],people,phase,'Ghost cars: Always','9'].join('\n');
   assert.deepEqual(highwayPanel(row),want,row);
   assert.equal(panel(row),null);
   assert.equal(highwayPanel([title,people,phase].join('\n')),null);
 }
 const read=phase=>panel([title,people,phase,'Coches fantasma: Cerca','9'].join('\n'));
 assert.deepEqual(read(countdown),wait(4),title);
 assert.deepEqual(read(prompt),ready,title);
 assert.deepEqual(read('0:00.2'),live(2),title);
}
assert.deepEqual(panel('Carrera en el cañón23 jugadoresEmpieza en 4 sCoches fantasma: Cerca9'),wait(4));
assert.equal(panel('Carrera en el cañón 23 jugadores Mejor vuelta: 0:00.2'),null);
assert.equal(panel('Carrera en el cañón 23 jugadores Empieza en 91 s'),null);
assert.equal(panel('Carrera en el cañón 23 jugadores 0:00.1 0:00.2'),null);
assert.equal(panel('Carrera en autopista 23 jugadores Empieza en 4 s'),null);
assert.equal(panel('Chat Carrera en el cañón 23 jugadores Empieza en 4 s'),null);
// DD-011: extra UI rows and key caps must not participate in the clock.
assert.deepEqual(panel('CANYON RACE · 1 player\nStart in: 11 seconds\nControls: [9]'),wait(11));
assert.deepEqual(panel('Canyon race\nBest lap: 1:59.97\nGet ready…'),ready);
assert.deepEqual(panel('Canyon race\n0:00.2\nBest lap: 1:59.97'),live(2));
assert.equal(panel('Canyon race\nBest lap:\n0:00.2'),null);
assert.equal(panel('Canyon race\n0:00.2\n0:00.4'),null);
for(const [state,expected] of [['Starts in 11 s',wait(11)],['Get ready',ready],['0:00.2',live(2)]]){
 for(const layout of [
   'Canyon race 20 players '+state+' Ghost cars: Always 9',
   'Canyon race20 players'+state+'Ghost cars: Always9',
   'Canyon race\n20 players\n'+state+'\nGhost cars: Always\n9',
   'Canyon race\n1 player\nOther option: Off\n'+state+'\nNew field: On\n7',
   'Canyon race\n'+state+'\nAdditional UI row'
 ])assert.deepEqual(panel(layout),expected,layout);
}
for(const invalid of ['Canyon race 20 players Ghost cars: Always 9','Canyon race 0:00.0\nGet ready',
 'Canyon race 0:00.0\nHighway race','Canyon race\nBest time: 0:00.0',
 'Canyon race 0:00.0123','Canyon race\nStarts in 91 s\nGhost cars: Always 9',
 'chat Canyon race 0:00.0 Ghost cars: Always 9'])assert.equal(panel(invalid),null,invalid);
const seq=()=>{const g=new Gate();g.baseline(null);g.observe(wait(17),100);g.observe(wait(0),17100);g.observe(ready,17200);return g;};
let g=seq();assert.equal(g.frame(feed,21000),null);assert.equal(g.observe(live(0),21200),'live');let a=g.frame(feed,21210);assert.equal(a.goAt,21200);assert.equal(g.frame(feed,21220),null);
g=seq();g.observe(live(2),21400);a=g.frame({...feed,throttle:1},21420);assert.equal(a.goAt,21200);assert.equal(a.liveSeconds,.2);
g=seq();g.observe(null,18000);assert.equal(g.expire(18351),true);assert.equal(g.observe(live(0),21200),null);assert.equal(g.frame(feed,21200),null);
g=seq();g.observe(null,18000);assert.equal(g.observe(wait(17),18100),'joined');g.observe(ready,35000);g.observe(live(0),39000);assert.equal(g.frame(feed,39010).goAt,39000);
g=new Gate();g.baseline(wait(17));g.observe(ready,18000);g.observe(live(0),22000);assert.equal(g.frame(feed,22000),null);g.observe(null,23000);assert.equal(g.observe(wait(17),24000),'joined');
g=new Gate();g.observe(wait(1),1000);assert.equal(g.observe(live(0),6000),'live');assert.equal(g.frame(feed,6010).ready,false);
g=new Gate();g.observe(wait(17),1000);assert.equal(g.observe(live(0),4000),'live-rejected');assert.equal(g.frame(feed,4000),null);
g=seq();assert.equal(g.observe(panel('Canyon race 0:40.0'),21200),'live-rejected');assert.equal(g.frame(feed,21200),null);
g=seq();g.observe(live(0),21200);assert.equal(g.frame({...feed,track:999},21210),null);assert.equal(g.frame({...feed,state:{countdown:true}},21210),null);assert.equal(g.frame({...feed,gear:-1},21210),null);assert.equal(g.frame(feed,21701),null);
g=new Gate();assert.equal(g.observe(ready,100),null);assert.equal(g.observe(live(0),4100),null);assert.equal(g.frame({...feed,throttle:1},4100),null);
assert.equal(panel('START'),null);assert.equal(panel('YOU\'RE IN'),null);assert.equal(panel('chat Canyon race 0:00.0'),null);assert.deepEqual(panel('Enter to leave Canyon race 23 players Starts in 17 s'),wait(17));assert.equal(panel('Canyon race0:05.2').seconds,5.2);assert.equal(panel('Canyon race27 playersGet ready').phase,'ready');
console.log('PASS: panel grammar, sequence, clock origin, no throttle, one-shot, cancellation/rejoin, stale panel, missed ready, late clock rejection, invalid telemetry, no panel/no GO');
g=seq();assert.equal(g.suspend(),true);g.observe(null,18000);assert.equal(g.expire(20000),false);assert.equal(g.resume(ready,21000),'resumed-ready');g.observe(live(0),22000);assert.equal(g.frame(feed,22010).goAt,22000);
g=seq();g.suspend();assert.equal(g.resume(live(0),22000),'cancelled');assert.equal(g.frame(feed,22010),null);
g=seq();g.suspend();assert.equal(g.resume(wait(10),18000),'joined');g.observe(ready,28000);g.observe(live(0),32000);assert.equal(g.frame(feed,32010).goAt,32000);
console.log('PASS: photo suspension, waiting/ready recovery, no start during photo mode');

// A short redraw at GO is not a trip to the menu. A longer interruption
// requires a fresh lobby panel, even when the last known feed was still in queue.
const queued={...feed,mode:{canyon:{on:true}},carModel:'COROLLA',carKey:1,events:{resets:0}};
g=seq();g.rememberLobby(queued,'uphill');g.observe(null,21000);
assert.equal(g.interruptionReason(queued,null,21050),null);
assert.equal(g.observe(live(0),21100),'live');
assert.equal(g.frame(queued,21110).goAt,21100);
for(const timer of [false,true]){
 g=new Gate();g.observe(wait(6),100);g.rememberLobby(queued,'uphill');g.observe(null,600);
 if(timer)assert.equal(g.expire(1200),false);
 g.observe(ready,6200);assert.equal(g.suspended,true);
 assert.equal(g.lobbyFrame(queued,ready,6220,'uphill',null),'resumed-ready');
 assert.equal(g.observe(live(0),9300),'live');assert.equal(g.frame(queued,9350).goAt,9300);
}
console.log('PASS: queue panel redraw and recovery after simultaneous feed and panel gap');

// DD-247. The game reports raceHidden while its Ready label is still visible.
// Exercise the same ordering as the panel watcher and recorder.domFrame.
function redrawStart({gap=100,before={},during={},after={},grid='downhill',clock=1,late=false}={}){
 const gate=seq(),base={...queued,hud:{raceHidden:true}};
 gate.rememberLobby(base,'downhill');
 const tick=(m,s,t,place='downhill')=>{
  const reason=gate.interruptionReason(m,s,t);
  if(reason||gate.interruption||gate.lobby?.redraw)gate.lobbyFrame(m,s,t,place,reason);
 };
 tick({...base,...before},ready,20990);
 gate.observe(null,21000);
 tick({...base,...during},null,21002,grid);
 assert.equal(gate.frame(base,21003),null);
 gate.observe(live(clock),21000+gap);
 const m={...base,...after},now=21000+gap+(late?501:2);
 tick(m,live(clock),now);
 const result=gate.frame(m,now);
 assert.equal(gate.frame(m,now+1),null);
 return result;
}
for(const gap of [10,100,349,350])assert.equal(redrawStart({gap}).goAt,21000+gap-100);
for(const scenario of [
 {gap:351},{gap:900},{clock:6},{late:true},{grid:null},{grid:'uphill'},
 {before:{hud:{raceHidden:false}}},{before:{mode:{}}},{during:{car:false}},
 ...['menu','paused','photo','drone','skate','hudHidden','autopilot','replay','finished']
  .map(flag=>({during:{state:{world:true,[flag]:true}}})),
 ...[{events:{resets:1}},{mode:{canyon:{on:false}}},{track:4000},{speed:9},
     {carModel:'MIATA'},{carKey:2},{state:{world:false}}]
  .flatMap(patch=>[{during:patch},{after:patch}])
])assert.equal(redrawStart(scenario),null,JSON.stringify(scenario));
console.log('PASS: Canyon Ready redraw with pre-existing raceHidden, timing boundaries and false GO guards');
// Hybrid detector must fail closed for an owned attempt, not permanently disable fallback.
const {FallbackGuard}=require('../race-start-dom.js');
let f=new FallbackGuard();g=new Gate();
assert.equal(f.begin(100,g),true);assert.equal(f.allows(g),true);
f.observe(wait(17),200);g.observe(wait(17),200);assert.equal(f.allows(g),false);assert.equal(f.begin(250,g),false);
f.observe(null,500);g.observe(null,500);assert.equal(f.begin(700,g),false);assert.equal(g.expire(900),true);f.veto(900);assert.equal(f.allows(g),false);assert.equal(f.begin(1000,g),false);assert.equal(f.begin(1300,g),true);assert.equal(f.allows(g),true);
f.observe(wait(17),1400);g.observe(wait(17),1400);g.suspend();f.observe(null,1500);assert.equal(f.begin(3000,g),false);assert.equal(f.allows(g),false);g.resume(wait(10),3100);f.observe(wait(10),3100);assert.equal(f.allows(g),false);
f=new FallbackGuard();g=new Gate();f.observe(live(0),100);g.baseline(live(0));assert.equal(f.allows(g),false);f.observe(null,500);g.observe(null,500);assert.equal(f.begin(1000,g),true);
console.log('PASS: hybrid fallback ownership, cancellation veto, fresh rejoin, photo suspension, stale panel');
// Run termination: never infer a missing clock when the run was fallback-only.
const {RunGuard}=require('../race-start-dom.js');let r=new RunGuard();
r.start(true);assert.equal(r.panel(null,1000,1,false),null);assert.equal(r.panel(null,2999,2.999,false),null);assert.equal(r.panel(live(0),3000,3,false),null);assert.equal(r.panel(null,3100,3.1,false),null);assert.equal(r.panel(null,5100,5.1,false),'canyon-clock-ended');
r.start(true);r.panel(null,1000,1,false);assert.equal(r.panel(null,5000,5,true),null);assert.equal(r.panel(null,6000,6,false),null);assert.equal(r.panel(null,8000,8,false),'canyon-clock-ended');
r.start(false);assert.equal(r.panel(null,1000,1,false),null);assert.equal(r.panel(null,10000,10,false),null);r.panel(panel('Canyon race 0:10.0'),10000,10,false);r.panel(null,11000,11,false);assert.equal(r.panel(null,13000,13,false),'canyon-clock-ended');
r.start(false);assert.equal(r.panel(panel('Canyon race 0:40.0'),1000,1,false),null);r.panel(null,2000,2,false);assert.equal(r.panel(null,5000,5,false),null);
r.start(false);assert.equal(r.delta(45,1000,50,130,true),null);assert.equal(r.delta(44.9,1200,50.2,130,true),null);assert.equal(r.delta(46,1400,50.4,130,true),null);assert.equal(r.delta(null,1600,50.6,130,false),null);for(let t=2000;t<3000;t+=200)assert.equal(r.delta(45,t,t/1000+50,130,true),null);assert.equal(r.delta(45,3000,53,130,true),'delta-limit');
r.start(false);assert.equal(r.delta(80,1000,80,130,false),null);assert.equal(r.delta(80,3000,82,130,true),null);assert.equal(r.delta(80,4000,83,130,true),null);assert.equal(r.delta(null,175000,175,130,false),'reference-time-limit');assert.equal(r.delta(null,175000,175,null,false),null);
console.log('PASS: running clock loss, transient panel, photo/menu suspension, fallback-only, late clock adoption, sustained +45 and reference ceiling');

// DD-207: two drivers at the same point in an active race must not get
// different cancellation decisions just because they chose different rivals.
const clockAt=seconds=>({phase:'live',seconds});
for(const panelStart of [true,false]){
 for(const duration of [75,105,null]){
  r.start(panelStart);
  for(let t=118000;t<=122000;t+=100){
   assert.equal(r.panel(clockAt(Math.floor(t/500)/2),t,t/1000,false),null);
   assert.equal(r.delta(48,t,t/1000,duration,true),null);
  }
  // A short redraw must not cut the two-second clock-loss grace period short.
  assert.equal(r.panel(null,122500,122.5,false),null);
  assert.equal(r.delta(null,124499,124.499,duration,false),null);
  assert.equal(r.delta(null,124500,124.5,duration,false),'canyon-clock-ended');
  assert.equal(r.panel(null,124500,124.5,false),'canyon-clock-ended');
 }
}
// Last clock tick 400 ms before a 1.8 s redraw: still within the panel grace.
r.start(true);
r.panel(clockAt(119.5),119500,119.5,false);
r.panel(clockAt(120),120000,120,false);
assert.equal(r.panel(null,120400,120.4,false),null);
assert.equal(r.panel(clockAt(122.2),122200,122.2,false),null);
assert.equal(r.delta(48,122200,122.2,75,true),null);
// A frozen or unrelated clock, a single reading or progress in a previous
// race must not disable either of the original fallback limits.
r.start(true);
r.panel(clockAt(117),117000,117,false);
r.panel(clockAt(117.5),117500,117.5,false);
for(let t=117600;t<=120000;t+=100)r.panel(clockAt(117.5),t,t/1000,false);
assert.equal(r.delta(null,120000,120,75,false),'reference-time-limit');
r.start(true);
r.panel(clockAt(1),119000,119,false);
r.panel(clockAt(2),120000,120,false);
assert.equal(r.delta(null,120000,120,75,false),'reference-time-limit');
r.start(false);
r.panel(clockAt(119.5),119500,119.5,false);
r.panel(clockAt(120),120000,120,false);
assert.equal(r.delta(null,120000,120,75,false),null);
r.start(false);
r.panel(clockAt(120),120000,120,false);
assert.equal(r.delta(null,120000,120,75,false),'reference-time-limit');
for(let t=120000;t<121000;t+=100)assert.equal(r.delta(50,t,t/1000,130,true),null);
assert.equal(r.delta(50,121000,121,130,true),'delta-limit');
console.log('PASS DD-207: slow verified races, both fallback limits, stale clocks, new attempt and loss timeout');
