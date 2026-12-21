const assert=require('node:assert/strict');
const fs=require('node:fs');
const db=Function(fs.readFileSync(require.resolve('../run-db.js'),'utf8')+';return DDDB;')();
const startMethod='Visible Canyon live clock + corroborating panel sequence and telemetry';
function run(t, direction='uphill'){
 return {id:'late',carModel:'COROLLA',direction,duration:129.4584167412218,startMethod,
   points:[[t,1,2,3,0,0,0],[129.4584167412218,4,5,6,40,0,0]]};
}
for(const dir of ['uphill','downhill']){
 for(const t of [0,.0999,.1,.1022,.75]){
  const original=run(t,dir),saved=db.clean(original,'own');
  assert.equal(saved.duration,original.duration);
  assert.deepEqual(saved.points,original.points);
  const restored=db.clean({...saved,demoCourse:'uphill'},'imported');
  assert.deepEqual(restored.points,original.points);
  assert.equal(restored.demoCourse,undefined);
 }
}
for(const r of [run(.7501),run(.1022,'highway'),{...run(.1),startMethod:'fallback'}])
 assert.throws(()=>db.clean(r,'own'),/first sample/);
for(const [field,value,reason] of [[0,-1,/order/],[4,-1,/speed/],[1,NaN,/format/]]){
 const r=run(.1022);r.points[0][field]=value;
 assert.throws(()=>db.clean(r,'own'),reason);
}
assert.throws(()=>db.clean({...run(.1022),duration:130},'own'),/finish sample/);
console.log('PASS DD-113 late Canyon sample, limits, diagnostic reasons, import and Highway');
