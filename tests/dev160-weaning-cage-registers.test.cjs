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

test('weaning entry has exactly two inputs: weight and age',()=>{
  const start=app.indexOf("const weaningRows=active.filter(isWeaningListRecord)");
  const end=app.indexOf("const changeText=x.change?",start);
  assert.ok(start>=0&&end>start);
  const section=app.slice(start,end);
  assert.match(section,/data-weaning-weight/);
  assert.match(section,/data-weaning-age/);
  assert.doesNotMatch(section,/data-weaning-date|data-weaning-cage/);
  assert.match(app,/r\.weaningWeight=nextWeight;r\.weaningAge=nextAge/);
  assert.match(app,/r\.weaningDate/); // Older saved dates remain intact and readable.
});

test('cage register still displays dated movements without adding a weights-screen transfer action',()=>{
  const start=app.indexOf('function renderCages(){');
  const end=app.indexOf('function renderStats(){',start);
  assert.ok(start>=0&&end>start);
  const section=app.slice(start,end);
  assert.ok(section.includes('cageHistory'));
  assert.ok(section.includes('cageHistoryList'));
  assert.ok(!/\bsave\s*\(/.test(section));
  assert.doesNotMatch(html,/farmWeightTransfer(Form|Btn|Date)/);
});

test('main render refreshes weights and cage registers',()=>{
  assert.ok(app.includes('renderWeights();renderCages();renderStats();'));
  assert.ok(app.includes("$('cageHistoryList').addEventListener"));
  assert.ok(app.includes("$('farmWeightSearch').oninput=renderWeights"));
});
