'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('weights screen contains the inline B weaning register, not a separate tab',()=>{
  assert.ok(html.includes('id="farmWeaningList"'));
  assert.ok(!html.includes('data-tab="weaning"'));
  assert.ok(!html.includes('id="weaningPanel"'));
  assert.ok(html.includes('id="weightsPanel"'));
  assert.ok(html.includes('id="farmWeightList"'));
  assert.ok(html.includes('data-tab="cages"'));
  assert.ok(html.includes('id="cagesPanel"'));
  assert.ok(html.includes('id="cageHistoryList"'));
});

test('inline weaning register reads B records and supports editing saved date, weight, age, and cage',()=>{
  assert.ok(app.includes('active.filter(isWeaningListRecord)'));
  assert.ok(app.includes('weaningDate'));
  assert.ok(app.includes('weaningWeight'));
  assert.ok(app.includes('weaningAge'));
  assert.ok(app.includes('weaningCage'));
  assert.ok(app.includes("$('farmWeaningList').addEventListener('submit'"));
  assert.ok(app.includes('يمكن تعديل بيانات الفطام المسجلة'));
  assert.ok(app.includes('value="${esc(r.weaningDate||\'\')}"'));
});

test('cage register shows historical movements without writing farm data',()=>{
  const start=app.indexOf('function renderCages(){');
  const end=app.indexOf('function renderStats(){',start);
  assert.ok(start>=0&&end>start);
  const section=app.slice(start,end);
  assert.ok(section.includes('cageHistory'));
  assert.ok(section.includes('cageHistoryList'));
  assert.ok(!/\bsave\s*\(/.test(section));
});

test('main render refreshes weights and cage registers',()=>{
  assert.ok(app.includes('renderWeights();renderCages();renderStats();'));
  assert.ok(app.includes("$('cageHistoryList').addEventListener"));
  assert.ok(app.includes("$('farmWeightSearch').oninput=renderWeights"));
});
