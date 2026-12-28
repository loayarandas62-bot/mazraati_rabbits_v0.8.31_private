'use strict';
const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const ai = fs.readFileSync('api/voice.js', 'utf8');

test('rabbit description is displayed and edited independently from weight entry', () => {
  assert.match(html, /id="rabbitDescription"/);
  assert.match(app, /r\.description\?/);
  assert.match(app, /description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.doesNotMatch(html, /id="farmWeightDescription"/);
  assert.doesNotMatch(app, /farmWeightDescription/);
  assert.match(app, /id="editRabbitDescription"/);
  assert.match(app, /\$\('editRabbitDescription'\)\.onclick/);
  assert.match(app, /r\.description=next\.trim\(\)/);
});

test('Gemini receives rabbit descriptions and is instructed to answer from them', () => {
  assert.match(app, /description:r\.description\|\|''/);
  assert.match(app, /description:mentionedRabbit\.description\|\|''/);
  assert.match(app, /description:rabbitContext\.rabbit\.description\|\|''/);
  assert.match(ai, /وصف الأرنب محفوظ في الحقل description/);
});

test('cage transfers update the dated cage history used by weight records', () => {
  const start = app.indexOf('function getWeightCageAtDate(');
  const end = app.indexOf('function matchesWeightCageSearch(', start);
  assert.ok(start >= 0 && end > start, 'cage helpers exist');
  const context = {
    normalizeCageId(value) {
      const match = /^C?0*(\d+)$/.exec(String(value || '').trim().toUpperCase());
      return match ? 'C' + Number(match[1]) : String(value || '').trim().toUpperCase();
    },
    normalizeDateInput(value) { return String(value); },
    validDate(value) { return /^\d{4}-\d{2}-\d{2}$/.test(value); },
    today() { return '2026-12-27'; }
  };
  vm.createContext(context);
  vm.runInContext(app.slice(start, end) + ';this.api={getWeightCageAtDate,applyRabbitCageTransfer};', context);
  const rabbit = { id: 'F15', cage: 'C4', cageHistory: [], weights: [{ date: '2026-12-19', cage: 'C4', value: 4000 }] };
  context.rabbit = rabbit;
  assert.equal(context.api.applyRabbitCageTransfer(rabbit, 'C1', '2026-12-20').changed, true);
  assert.equal(context.api.getWeightCageAtDate(rabbit, { date: '2026-12-19', cage: 'C4' }), 'C4');
  assert.equal(context.api.getWeightCageAtDate(rabbit, { date: '2026-12-20' }), 'C1');
  assert.equal(context.api.applyRabbitCageTransfer(rabbit, 'C2', '2026-12-20').changed, true);
  assert.equal(rabbit.cageHistory.filter(move => move.date === '2026-12-20').length, 1, 'same-day correction does not duplicate movement');
  assert.equal(context.api.getWeightCageAtDate(rabbit, { date: '2026-12-20' }), 'C2');
  assert.equal(context.api.applyRabbitCageTransfer(rabbit, 'C3', '2026-12-22').changed, true);
  assert.equal(rabbit.cage, 'C3');
  assert.equal(context.api.getWeightCageAtDate(rabbit, { date: '2026-12-22' }), 'C3');
});

test('classic weaning editor and top-level weaning entry form are both preserved', () => {
  assert.match(html, /id="weaningRecordForm"/);
  assert.match(html, /id="weaningRabbitSelect"/);
  assert.match(html, /id="weaningList"/);
  assert.match(html, /id="weaningEntryDate"/);
  assert.match(html, /id="weaningEntryWeight"/);
  assert.match(app, /function loadWeaningEntryFields\(\)/);
  assert.match(app, /function updateWeaningEntryMetrics\(\)/);
  assert.match(app, /weaningRecordForm/);
  assert.match(app, /id="weanForm"/);
  assert.match(app, /id="weanWeight"/);
  assert.match(app, /id="weanAge"/);
  assert.match(app, /id="weanGrowthRate"/);
  assert.match(app, /function renderWeaning\(\)/);
});

test('dev163 restores navy description and weaning styles', () => {
  const styles = fs.readFileSync('styles.css', 'utf8');
  assert.match(styles, /--navy:#1746a2/);
  assert.match(styles, /rabbit-id-description/);
  assert.match(styles, /#weaningPanel \.weaning-record-card/);
});
