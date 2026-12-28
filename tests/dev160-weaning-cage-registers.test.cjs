const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('standalone weaning register is removed while cage history and weight-form fields remain', () => {
  assert.ok(!html.includes('data-tab="weaning"'));
  assert.ok(!html.includes('id="weaningPanel"'));
  assert.ok(!html.includes('id="weaningList"'));
  assert.ok(html.includes('data-tab="cages"'));
  assert.ok(html.includes('id="cagesPanel"'));
  assert.ok(html.includes('id="cageHistoryList"'));
  assert.ok(html.includes('id="farmWeightWeaningWeight"'));
  assert.ok(html.includes('id="farmWeightWeaningAge"'));
});

test('weight entry stores weaning weight and age without a separate register', () => {
  assert.ok(!app.includes('function renderWeaning(){'));
  assert.ok(!app.includes('weaningRecordForm'));
  assert.ok(app.includes('r.weaningWeight=weaningWeight'));
  assert.ok(app.includes('r.weaningAge=weaningAge'));
  assert.ok(app.includes('farmWeightWeaningWeight'));
  assert.ok(app.includes('farmWeightWeaningAge'));
});

test('cage register shows historical movements without writing farm data', () => {
  const start = app.indexOf('function renderCages(){');
  const end = app.indexOf('function renderStats(){', start);
  assert.ok(start >= 0 && end > start);
  const section = app.slice(start, end);
  assert.ok(section.includes('cageHistory'));
  assert.ok(section.includes('cageHistoryList'));
  assert.ok(!section.includes('save('));
});

test('main render refreshes both registers and their rows open the original rabbit record', () => {
  assert.ok(app.includes('renderCages();renderStats();'));
  assert.ok(!app.includes('data-weaning-detail'));
  assert.ok(app.includes('data-cage-detail'));

  assert.ok(app.includes("$('cageHistoryList').addEventListener"));
});
