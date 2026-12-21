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
  assert.match(app,/const saved=save\(\)/);
  assert.match(app,/تم حفظ نقل الأرنب/);
});

test('cage transfer history preserves chronological cage lookup for weight search',()=>{
  const transfer=app.match(/^function applyRabbitCageTransfer\(rabbit,cageValue,dateValue\)\{[\s\S]*?^\}/m)?.[0];
  assert(transfer,'transfer helper exists');
  const normalizeCageId=value=>{const raw=String(value??'').trim().toUpperCase().replace(/\s+/g,'');const match=/^C?0*(\d+)$/.exec(raw);return match?'C'+String(Number(match[1])):raw};
  const sandbox={
    normalizeCageId,
    normalizeDateInput:value=>String(value||''),
    validDate:value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')),
    today:()=> '2026-12-22'
  };
  vm.runInNewContext(transfer+'\nthis.apply=applyRabbitCageTransfer;',sandbox);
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


test('weights cage search follows the rabbit current cage after transfer',()=>{
  const search=app.match(/^function matchesWeightCageSearch\(rabbit,weight,query\)\{[\s\S]*?^\}/m)?.[0];
  assert(search,'current-cage search helper exists');
  const normalizeCageId=value=>{const raw=String(value??'').trim().toUpperCase().replace(/\s+/g,'');const match=/^C?0*(\d+)$/.exec(raw);return match?'C'+String(Number(match[1])):raw};
  const sandbox={normalizeCageId};
  vm.runInNewContext(search+'\nthis.matches=matchesWeightCageSearch;',sandbox);
  const rabbit={cage:'C1'};
  const oldWeight={date:'2026-11-01',cage:'C4'};
  assert.equal(sandbox.matches(rabbit,oldWeight,'C1'),true);
  assert.equal(sandbox.matches(rabbit,oldWeight,'C4'),false);
});

test('weights transfer handler verifies persisted current cage before success message',()=>{
  const handler=app.match(/\$\('farmWeightTransferBtn'\)\.onclick=\(\)=>\{[\s\S]*?\};/)?.[0];
  assert(handler,'transfer button handler exists');
  assert.match(handler,/const saved=save\(\)/);
  assert.match(handler,/JSON\.parse\(localStorage\.getItem\(KEY\)\|\|'null'\)/);
  assert.match(handler,/normalizeCageId\(persistedRabbit\.cage\)!==transfer\.cage/);
  assert.match(handler,/لم يُحفظ نقل القفص/);
});
