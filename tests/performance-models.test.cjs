const assert = require('node:assert/strict');
const core = require('../car-telemetry.js');
const timing = require('../timing-engine.js');
const tracks = require('../timing-data.json').config.tracks;

assert.equal(new Set(core.names).size,34);
assert.deepEqual(core.models,require('./cars.json'));
for(const [key,name] of Object.entries(core.models)){
  assert.equal(core.modelKey(name),key);
  assert.equal(core.modelKey(key),key);
  assert.equal(core.modelKey(key.toUpperCase()),key);
  assert.equal(core.modelKey(name.toUpperCase()),key);
}
for(const label of ['MUSTANG','MUSTANGGT','Mustang GT','Ford Mustang GT','FORD MUSTANG GT','ford_mustang-gt']){
  assert.equal(core.modelKey(label),'mustang');
  assert.equal(core.carName(label),core.models.mustang);
}
for(const label of ['GT','FORD GT','MUSTANGGT500','NOTMUSTANG','MUSTANG MACH E','SKYLINEGT-UNKNOWN']){
  assert.equal(core.modelKey(label),null);
}
assert.equal(core.modelKey('LANCER'),core.modelKey('EVO8'));
assert.equal(core.modelKey('MX5'),core.modelKey('MIATA'));
assert.notEqual(core.modelKey('IMPREZA'),core.modelKey('IMPREZA25'));
assert.equal(core.modelKey('unknown'),null);

for(const run of require('../default-references.json')){
  const gates=tracks[run.direction].gates;
  const other={...run,id:'other',points:run.points.map(([t,...rest])=>
    [t+Math.sin(Math.PI*t/run.duration),...rest])};
  for(const mode of ['best','optimal']){
    const cmp=timing.comparison([run,other],gates,mode);
    if(mode==='optimal')assert.equal(new Set(cmp.sources).size,2);
    const full=cmp.stepper(),eco=cmp.stepper(.1);
    let prev,updates=0;
    for(const p of run.points){
      const a=full.step(p),b=eco.step(p);
      assert.deepEqual(b.crossings,a.crossings);
      assert.equal(b.sector,a.sector);
      if(b!==prev)updates++;
      prev=b;
    }
    assert.equal(prev.crossings.length,4);
    assert.ok(updates<run.points.length*.4);
    const reset=run.points.at(-1).slice();
    reset[6]=1;
    assert.match(eco.step(reset).reason,/Reset/);
    console.log(run.direction,mode,updates,'/',run.points.length);
  }
}
