const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('dev160 keeps cage history reachable and has no standalone weaning tab', () => {
  assert.doesNotMatch(html, /data-tab="weaning"|id="weaningPanel"|id="weaningList"/);
  assert.ok(html.includes('data-tab="cages"'));
  assert.ok(html.includes('id="cageHistoryList"'));
});

test('weaning fields stay inside the original rabbit detail record', () => {
  assert.ok(app.includes('id="weanForm"'));
  assert.ok(app.includes('id="weanDate"'));
  assert.ok(app.includes('id="weanWeight"'));
  assert.ok(app.includes('id="weanAge"'));
  assert.ok(app.includes('r.weaningDate=date||null'));
  assert.ok(app.includes('r.weaningWeight=Number(weight)'));
  assert.ok(!app.includes('function renderWeaning(){'));
});

test('cage register shows historical movements without writing farm data', () => {
  const start = app.indexOf('function renderCages(){');
  const end = app.indexOf('function renderStats(){', start);
  assert.ok(start >= 0 && end > start);
  const section = app.slice(start, end);
  assert.ok(section.includes('cageHistory'));
  assert.ok(section.includes('cageHistoryList'));
  assert.ok(!/\bsave\s*\(/.test(section));
});

test('main render refreshes cage history and its rows open the original rabbit record', () => {
  assert.ok(app.includes('renderCages();renderStats();'));
  assert.ok(app.includes('data-cage-detail'));
  assert.ok(app.includes("$('cageHistoryList').addEventListener"));
});
