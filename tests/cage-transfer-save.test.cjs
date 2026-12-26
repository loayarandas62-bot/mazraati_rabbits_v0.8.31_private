'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('cage transfer can be saved independently from the weights screen without recording a weight',()=>{
  assert.match(html,/id="farmWeightTransferForm"/);
  assert.match(html,/id="farmWeightTransferDate"/);
  assert.match(html,/id="farmWeightTransferBtn"/);
  assert.match(html,/id="farmWeightCage"/);
  assert.ok(app.includes('<h3>نقل القفص</h3><form id="cageForm"'),'cage transfer form remains in rabbit details');
  assert.match(app,/\$\('cageForm'\)\.onsubmit/);
  assert.match(app,/\$\('farmWeightTransferBtn'\)\.addEventListener\('click'/);
  assert.match(app,/const snapshot=JSON\.parse\(localStorage\.getItem\(KEY\)\|\|'null'\)/);
    assert.match(app,/if\(!persisted\|\|normalizeCageId\(persisted\.cage\|\|''\)!==transfer\.cage\|\|!savedMove\)/);
  assert.match(app,/function applyRabbitCageTransfer\(/);
});

test('cage transfer history persists chronological moves and updates current cage',()=>{
  const transfer=app.match(/^function applyRabbitCageTransfer\(rabbit,cageValue,dateValue\)\{[\s\S]*?^\}/m)?.[0];
  assert(transfer,'transfer helper exists');
  const normalizeCageId=value=>{const raw=String(value??'').trim().toUpperCase().replace(/\s+/g,'');const match=/^C?0*(\d+)$/.exec(raw);return match?'C'+String(Number(match[1])):raw};
  const sandbox={normalizeCageId,normalizeDateInput:value=>String(value||''),validDate:value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')),today:()=> '2026-12-22'};
  vm.runInNewContext(transfer+'\nthis.apply=applyRabbitCageTransfer;',sandbox);
  const rabbit={cage:'C4',cageHistory:[]};
  let result=sandbox.apply(rabbit,'5','2026-12-10');
  assert.equal(result.ok,true);assert.equal(result.changed,true);assert.equal(rabbit.cage,'C5');
  result=sandbox.apply(rabbit,'C7','2026-12-22');
  assert.equal(result.changed,true);assert.equal(rabbit.cage,'C7');
  assert.deepEqual(JSON.parse(JSON.stringify(rabbit.cageHistory)),[{from:'C4',to:'C5',date:'2026-12-10'},{from:'C5',to:'C7',date:'2026-12-22'}]);
  assert.match(app,/\$\('farmWeightCageSearch'\)\.oninput=renderWeights/);
  assert.match(app,/matchesWeightCageSearch\(r,w,cageQuery\)/);
});
