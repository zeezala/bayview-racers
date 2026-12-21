const assert=require('node:assert/strict');
const {classify}=require('../route-classify');
const road=require('../default-references.json').find(r=>r.direction==='downhill');
const strict=points=>classify({direction:'downhill',points},true);
for(const stride of [1,5,12,20]){
  for(let offset=0;offset<stride;offset++){
    const points=road.points.filter((_,i)=>i%stride===offset);
    assert.equal(strict(points),'road');
  }
}
const entry=[0,-795,310,532],bend=[4,-945,328,508],turn=[5,-956,383,495],
  low=[6,-921,452,485],high=[6,-921,452,521],jump=[3,-900,450,500],exit=[9,-1030,330,467];
assert.equal(strict([entry,jump,exit]),'jump');
assert.equal(strict([entry,high,exit]),'jump');
assert.equal(strict([entry,bend,turn,low,exit]),'road');
assert.equal(strict([entry,bend,turn,high,exit]),'unknown');
assert.equal(strict([entry,bend,turn,low.slice(0,3),exit]),'unknown');
assert.equal(strict([entry,jump,bend,turn,low,exit]),'unknown');
assert.equal(strict([entry,bend,low,exit]),'unknown');
assert.equal(strict([entry,bend,turn,low]),'unknown');
assert.equal(strict([bend,turn,low,exit]),'unknown');
assert.equal(strict([entry,exit]),'unknown');
console.log('PASS road replay, sparse samples, jump and unresolved overlap');
