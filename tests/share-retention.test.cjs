const assert = require('node:assert/strict');
const {plan, MB} = require('../retention.js');

const row = (id, duration, demoCourse) => ({
  id, duration, demoCourse, carModel: 'COROLLA', direction: 'downhill',
  source: 'own', date: '2021-01-01', bytes: 24 * MB, resetCount: 0,
  routeClass: demoCourse === 'downhill-with-jump' ? 'jump' : 'road',
  splits: Array(5).fill(duration / 5)
});
const rows = [
  row('older-garage-pb', 90),
  row('pending-road', 103, 'downhill-no-jump'),
  row('pending-jump', 104, 'downhill-with-jump'),
  row('slower', 115, 'downhill-no-jump')
];
const opts = {policy:{auto:true, maxMB:32}};
assert.deepEqual(plan(rows, opts).remove, ['slower']);
assert.deepEqual(plan(rows, {policy:{auto:false}}).remove, []);
assert.deepEqual(plan(rows.map(r => ({...r, demoCourse:undefined})), opts).remove,
  ['slower', 'pending-jump', 'pending-road']);
console.log('PASS: retention protects deferred PBs for both Downhill routes without changing legacy cleanup');
