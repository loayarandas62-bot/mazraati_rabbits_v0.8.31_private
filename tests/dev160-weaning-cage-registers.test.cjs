const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('dev162 keeps the original weaning editor and removes the added standalone screen', () => {
  assert.ok(!html.includes('data-tab="weaning"'));
  assert.ok(!html.includes('id="weaningPanel"'));
  assert.ok(!html.includes('id="weaningList"'));
  assert.ok(app.includes('id="weanForm"'));
  for (const id of ['weanDate','weanWeight','weanAge','weanGrowthRate']) assert.ok(app.includes('id="'+id+'"'));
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

test('main render refreshes cage register and its rows open the original rabbit record', () => {
  assert.ok(app.includes('renderCages();renderStats();'));
  assert.ok(app.includes('data-cage-detail'));
  assert.ok(app.includes("$('cageHistoryList').addEventListener"));
  assert.ok(!app.includes("$('weaningList').addEventListener"));
});
