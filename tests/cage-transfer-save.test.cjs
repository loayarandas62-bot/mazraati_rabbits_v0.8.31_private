'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('weight-screen transfer has a separate action outside the weight form and verifies persistence',()=>{
  const formStart=html.indexOf('<form id="farmWeightForm"');
  const formEnd=html.indexOf('</form>',formStart);
  const transferButton=html.indexOf('id="farmWeightTransferBtn"');
  assert(formStart>=0&&formEnd>formStart&&transferButton>formEnd,'transfer action must be outside the weight form');
  assert.match(app,/farmWeightTransferBtn'\)\.addEventListener\('click'/);
  assert.match(app,/event\.preventDefault\(\);event\.stopPropagation\(\)/);
  assert.match(app,/localStorage\.getItem\(KEY\)/);
  assert.match(app,/const savedMove=persisted\?\.cageHistory\?\.some/);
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
test('successful historical cage transfer keeps the selected transfer date visible',()=>{
  const start=app.indexOf("$('farmWeightTransferBtn').addEventListener('click'");
  const end=app.indexOf("$('farmWeightForm').onsubmit",start);
  assert(start>=0&&end>start,'weight-screen transfer handler exists');
  const handler=app.slice(start,end);
  assert.match(handler,/normalizeDateInput\(\$\('farmWeightTransferDate'\)\.value\)/);
  assert.doesNotMatch(handler,/farmWeightTransferDate'\)\.value=today\(\)/,'saving a historical transfer must not replace its date with today');
});

test('weight history and cage search use the rabbit current cage after transfer',()=>{
  const helper=app.match(/^function getWeightCageAtDate\\(rabbit,weight\\)\\{[\\s\\S]*?^\\}/m)?.[0];
  assert(helper,'current-cage helper exists');
  const normalizeCageId=value=>{const raw=String(value??'').trim().toUpperCase().replace(/\\s+/g,'');const match=/^C?0*(\\d+)$/.exec(raw);return match?'C'+String(Number(match[1])):raw};
  const sandbox={normalizeCageId};
  vm.runInNewContext(helper+'\\nthis.get=getWeightCageAtDate;',sandbox);
  assert.equal(sandbox.get({cage:'C5',cageHistory:[{from:'C7',to:'C5',date:'2026-12-20'}]},{cage:'C7',date:'2026-12-18'}),'C5');
  assert.match(app,/const cage=getWeightCageAtDate\\(r,w\\)/);
  assert.match(app,/farmWeightTransferBtn'\\)\\.onclick=event=>/);
});
