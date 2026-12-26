'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('cage transfer is managed only from the rabbit record, never from the weights screen',()=>{
  assert.match(app,/id="cageForm"/);
  assert.match(app,/\$\('cageForm'\)\.onsubmit/);
  assert.match(app,/applyRabbitCageTransfer\(r,next,date\)/);
  assert.doesNotMatch(html,/farmWeightTransfer(Form|Btn|Date)/);
  assert.doesNotMatch(app,/farmWeightTransfer(Btn|Date)/);
  const weightSubmit=app.match(/\$\('farmWeightForm'\)\.onsubmit=([^\n]+)/)?.[1]||'';
  assert.ok(weightSubmit);
  assert.doesNotMatch(weightSubmit,/applyRabbitCageTransfer/);
  assert.match(weightSubmit,/cage=normalizeCageId\(r\?\.cage\|\|''\)/);
  assert.match(weightSubmit,/r\.weights\.push\(\{value,date,cage\}\)/);
});

test('cage history helper records dated moves and updates the current cage',()=>{
  const transfer=app.match(/^function applyRabbitCageTransfer\(rabbit,cageValue,dateValue\)\{[\s\S]*?^\}/m)?.[0];
  assert(transfer,'rabbit-record transfer helper exists');
  const normalizeCageId=value=>{const raw=String(value??'').trim().toUpperCase().replace(/\s+/g,'');const match=/^C?0*(\d+)$/.exec(raw);return match?'C'+String(Number(match[1])):raw};
  const sandbox={normalizeCageId,normalizeDateInput:value=>String(value||''),validDate:value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')),today:()=> '2026-12-22'};
  vm.runInNewContext(transfer+'\nthis.apply=applyRabbitCageTransfer;',sandbox);
  const rabbit={cage:'C4',cageHistory:[]};
  let result=sandbox.apply(rabbit,'5','2026-12-10');
  assert.equal(result.ok,true);assert.equal(result.changed,true);assert.equal(rabbit.cage,'C5');
  result=sandbox.apply(rabbit,'C7','2026-12-22');
  assert.equal(result.changed,true);assert.equal(rabbit.cage,'C7');
  assert.deepEqual(JSON.parse(JSON.stringify(rabbit.cageHistory)),[{from:'C4',to:'C5',date:'2026-12-10'},{from:'C5',to:'C7',date:'2026-12-22'}]);
});

test('weights screen shows current cage read-only and keeps cage search',()=>{
  assert.match(html,/id="farmWeightCage" type="text" readonly/);
  assert.match(app,/\$\('farmWeightCageSearch'\)\.oninput=renderWeights/);
});
