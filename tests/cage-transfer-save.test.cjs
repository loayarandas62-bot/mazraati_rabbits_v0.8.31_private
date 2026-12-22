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
test('historical cage transfer keeps its selected date after saving',()=>{
 const start=app.indexOf("$('farmWeightTransferBtn').addEventListener('click'");
 const end=app.indexOf("$('farmWeightForm').onsubmit",start);
 assert(start>=0&&end>start,'weight-screen transfer handler exists');
 const handler=app.slice(start,end);
 assert.match(handler,/commitArabicDateInput\(transferDateDisplay,transferDateInput\)/);\n assert.match(handler,/normalizeDateInput\(transferDateInput\.value\)/);
 assert.doesNotMatch(handler,/farmWeightTransferDate'\)\.value=today\(\)/,'selected historical date must not be reset to today');
});

test('a dated cage transfer reconciles only affected measurement cage labels',()=>{
  const normStart=app.indexOf('function normalizeCageId('),normEnd=app.indexOf('function normalizeRabbitCageFields',normStart);
  const helperStart=app.indexOf('function getWeightCageAtDate('),transferStart=app.indexOf('function applyRabbitCageTransfer(',helperStart);
  const transferEnd=app.indexOf('function matchesWeightCageSearch(',transferStart);
  assert(normStart>=0&&normEnd>normStart&&helperStart>=0&&transferStart>helperStart&&transferEnd>transferStart);
  const source=app.slice(normStart,normEnd)+'\n'+app.slice(helperStart,transferStart);
  const sandbox={normalizeDateInput:value=>String(value||''),validDate:value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')),today:()=> '2026-12-22'};
  vm.runInNewContext(source+'\n'+app.slice(transferStart,transferEnd)+'\nthis.apply=applyRabbitCageTransfer;',sandbox);
  const rabbit={cage:'C7',cageHistory:[],weights:[{date:'2026-12-18',value:4200,cage:'C7'},{date:'2026-12-21',value:4300,cage:'C7'}]};
  const result=sandbox.apply(rabbit,'C5','2026-12-20');
  assert.equal(result.ok,true);assert.equal(rabbit.cage,'C5');
  assert.equal(rabbit.weights[0].cage,'C7','measurements before transfer retain their original cage');
  assert.equal(rabbit.weights[1].cage,'C5','measurements on/after transfer receive the new cage');
});

test('dated transfer reconciles measurement labels so display and cage search agree',()=>{
 const normStart=app.indexOf('function normalizeCageId('),normEnd=app.indexOf('function normalizeRabbitCageFields',normStart);
 const helperStart=app.indexOf('function getWeightCageAtDate('),transferStart=app.indexOf('function applyRabbitCageTransfer(',helperStart),transferEnd=app.indexOf('function matchesWeightCageSearch(',transferStart);
 assert(normStart>=0&&normEnd>normStart&&helperStart>=0&&transferStart>helperStart&&transferEnd>transferStart);
 const source=app.slice(normStart,normEnd)+'\\n'+app.slice(helperStart,transferEnd);
 const sandbox={normalizeDateInput:value=>String(value||''),validDate:value=>/^\\d{4}-\\d{2}-\\d{2}$/.test(String(value||'')),today:()=> '2026-12-22'};
 vm.runInNewContext(source+'\\nthis.apply=applyRabbitCageTransfer;this.get=getWeightCageAtDate;this.matches=matchesWeightCageSearch;',sandbox);
 const rabbit={cage:'C7',cageHistory:[],weights:[{date:'2026-12-18',value:4200,cage:'C7'},{date:'2026-12-21',value:4300,cage:'C7'}]};
 const result=sandbox.apply(rabbit,'C5','2026-12-20');
 assert.equal(result.ok,true);assert.equal(rabbit.cage,'C5');
 assert.equal(sandbox.get(rabbit,rabbit.weights[0]),'C7');
 assert.equal(sandbox.get(rabbit,rabbit.weights[1]),'C5');
 assert.equal(sandbox.matches(rabbit,rabbit.weights[1],'C5'),true);
 assert.equal(sandbox.matches(rabbit,rabbit.weights[1],'C7'),false);
});
test('transfer click explicitly commits the visible Arabic date before reading it',()=>{
 const start=app.indexOf("$('farmWeightTransferBtn').addEventListener('click'");
 const end=app.indexOf("$('farmWeightForm').onsubmit",start);
 assert(start>=0&&end>start);
 const handler=app.slice(start,end);
 assert.match(handler,/commitArabicDateInput\(transferDateDisplay,transferDateInput\)/);
 assert.match(handler,/normalizeDateInput\(transferDateInput\.value\)/);
});
