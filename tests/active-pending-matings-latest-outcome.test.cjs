'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('app.js', 'utf8');
const helper = source.match(/^function activePendingMatings\([^\n]+$/m)?.[0];
const kitHelper = source.match(/^const isKitRecord=[^\n]+$/m)?.[0];
assert.ok(helper && kitHelper, 'active pending and kit helpers must exist');
function run(matings, rabbits=[{id:'F1',sex:'أنثى',archived:false}]) {
  const context = {db:{matings,rabbits}};
  vm.createContext(context);
  vm.runInContext(kitHelper+'\n'+helper+'\nthis.run=activePendingMatings;',context);
  return Array.from(context.run());
}
test('latest completed mating prevents an older pending mating from resurfacing',()=>{
  const rows=run([
    {id:'old',female:'F1',date:'2026-10-01',due:'2026-10-31',done:false},
    {id:'new',female:'F1',date:'2026-11-20',due:'2026-12-20',done:true,actualBirth:'2026-12-19'}
  ]);
  assert.equal(rows.length,0);
});
test('latest canceled or no-pregnancy mating prevents older pending dates from resurfacing',()=>{
  for(const latest of [
    {id:'new',female:'F1',date:'2026-11-20',due:null,done:true,cancelledAt:'2026-11-21'},
    {id:'new',female:'F1',date:'2026-11-20',due:'2026-12-20',done:true,outcome:'لم يحدث حمل'}
  ]) {
    assert.equal(run([{id:'old',female:'F1',date:'2026-10-01',due:'2026-10-31',done:false},latest]).length,0);
  }
});
test('only the newest still-pending mating is returned for an active female',()=>{
  const rows=run([
    {id:'old',female:'F1',date:'2026-10-01',due:'2026-10-31',done:false},
    {id:'new',female:'F1',date:'2026-11-20',due:'2026-12-20',done:false}
  ]);
  assert.deepEqual(rows.map(x=>x.id),['new']);
});
test('archived females never contribute upcoming births',()=>{
  assert.equal(run([{id:'new',female:'F1',date:'2026-11-20',due:'2026-12-20',done:false}],[{id:'F1',sex:'أنثى',archived:true}]).length,0);
});
