'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('weights screen contains the inline B weaning register, not a separate weaning tab',()=>{
  assert.ok(html.includes('id="farmWeaningList"'));
  assert.ok(!html.includes('data-tab="weaning"'));
  assert.ok(!html.includes('id="weaningPanel"'));
  assert.ok(html.includes('id="weightsPanel"'));
  assert.ok(html.includes('id="farmWeightList"'));
  assert.ok(app.includes('active.filter(isWeaningListRecord)'));
  assert.ok(app.includes("$('farmWeaningList').addEventListener('submit'"));
});

test('cage lookup remains in weights; the additional standalone cages screen is absent',()=>{
  const weights=html.slice(html.indexOf('id="weightsPanel"'),html.indexOf('id="statsPanel"'));
  assert.match(weights,/id="farmWeightCage"/);
  assert.match(weights,/id="farmWeightCageSearch"/);
  assert.doesNotMatch(html,/data-tab="cages"|id="cagesPanel"|id="cageSummary"|id="cageStats"/);
  assert.match(app,/function applyRabbitCageTransfer\(rabbit,cageValue,dateValue\)/);
  assert.match(app,/\$\('farmWeightCageSearch'\)\.oninput=renderWeights/);
});

test('weaning entry has exactly two manual fields and keeps existing one-time saved values',()=>{
  const start=app.indexOf("const weaningRows=active.filter(isWeaningListRecord)");
  const end=app.indexOf("const changeText=x.change?",start);
  assert.ok(start>=0&&end>start);
  const section=app.slice(start,end);
  assert.match(section,/data-weaning-weight/);
  assert.match(section,/data-weaning-age/);
  assert.match(section,/formatDate\(r\.weaningDate\)/);
  assert.doesNotMatch(section,/data-weaning-date|data-weaning-cage/);
  assert.match(app,/r\.weaningWeight=nextWeight;r\.weaningAge=nextAge/);
  assert.match(app,/بيانات الفطام مسجلة مسبقاً ولا يمكن إدخالها مرة ثانية/);
});

test('main render refreshes weights and the inline weaning register without a cage tab renderer',()=>{
  assert.ok(app.includes('renderWeights();renderStats();'));
  assert.ok(!app.includes('renderCages'));
  assert.ok(app.includes("$('farmWeightSearch').oninput=renderWeights"));
});
