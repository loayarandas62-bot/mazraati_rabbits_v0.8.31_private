'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('cage transfer is independently saveable without adding a weight',()=>{
  assert.match(html,/id="farmWeightTransferDate"/);
  assert.match(html,/id="farmWeightTransferBtn"/);
  assert.match(app,/\$\('farmWeightTransferBtn'\)\.onclick=\(\)=>\{/);
  assert.match(app,/if\(save\(\)\)\{[^}]*تم حفظ نقل الأرنب/);
});

test('cage transfer history preserves chronological cage lookup for weight search',()=>{
  const normalize=app.match(/^function normalizeCageId\(value\)\{.*?^\}/ms)?.[0];
  const date=app.match(/^function normalizeDateInput\(value\)\{.*?^\}/ms)?.[0];
  const valid=app.match(/^function validDate\(value\)\{.*?^\}/ms)?.[0];
  const transfer=app.match(/^function applyRabbitCageTransfer\(rabbit,cageValue,dateValue\)\{[\s\S]*?^\}/m)?.[0];
  assert(normalize&&date&&valid&&transfer,'transfer helpers exist');
  const sandbox={today:()=> '2026-12-22'};
  vm.runInNewContext(normalize+'\n'+date+'\n'+valid+'\n'+transfer+'\nthis.apply=applyRabbitCageTransfer;',sandbox);
  const rabbit={cage:'C4',cageHistory:[]};
  let result=sandbox.apply(rabbit,'5','2026-12-10');
  assert.equal(result.ok,true);assert.equal(rabbit.cage,'C5');
  result=sandbox.apply(rabbit,'C7','2026-12-22');
  assert.equal(result.changed,true);assert.equal(rabbit.cage,'C7');
  assert.deepEqual(JSON.parse(JSON.stringify(rabbit.cageHistory)),[
    {from:'C4',to:'C5',date:'2026-12-10'},
    {from:'C5',to:'C7',date:'2026-12-22'}
  ]);
  assert.match(app,/\$\('farmWeightCageSearch'\)\.oninput=renderWeights/);
  assert.match(app,/matchesWeightCageSearch\(r,w,cageQuery\)/);
});
