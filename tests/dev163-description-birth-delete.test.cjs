'use strict';
const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const ai = fs.readFileSync('api/voice.js', 'utf8');

test('rabbit description is displayed, editable from rabbit and weight forms, and saved', () => {
  assert.match(html, /id="rabbitDescription"/);
  assert.match(app, /r\.description\?/);
  assert.match(app, /description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.match(html, /id="farmWeightDescription"/);
  assert.match(app, /\$\('farmWeightDescription'\)\.value=r\?String\(r\.description\|\|''\):''/);
  assert.match(app, /r\.description=description;r\.weights\|\|=\[\]/);
});

test('Gemini receives rabbit descriptions and is instructed to answer from them', () => {
  assert.match(app, /description:r\.description\|\|''/);
  assert.match(app, /description:mentionedRabbit\.description\|\|''/);
  assert.match(app, /description:rabbitContext\.rabbit\.description\|\|''/);
  assert.match(ai, /وصف الأرنب محفوظ في الحقل description/);
});

test('mating records can be deleted from the mating list, including completed records', () => {
  assert.match(app, /data-delete-mating=/);
  assert.match(app, /db\.matings=db\.matings\.filter\(x=>x\.id!==del\.dataset\.deleteMating\)/);
});

test('recording a real birth completes the closest pending mating for that mother', () => {
  const start = app.indexOf('function completeExpectedBirthForMother(');
  const end = app.indexOf('\nfunction cancelPendingMatingsForRabbit', start);
  assert.ok(start >= 0 && end > start, 'birth completion helper exists');
  const completeExpectedBirthForMother = vm.runInNewContext(app.slice(start, end) + '; completeExpectedBirthForMother');
  const matings = [
    { id: 'T1', female: 'F1', date: '2026-11-01', due: '2026-12-01', done: false },
    { id: 'T2', female: 'F2', date: '2026-11-02', due: '2026-12-02', done: false }
  ];
  const completed = completeExpectedBirthForMother('F1', '2026-12-03', matings);
  assert.equal(completed.id, 'T1');
  assert.equal(matings[0].done, true);
  assert.equal(matings[0].outcome, 'تمت الولادة');
  assert.equal(matings[1].done, false, 'another mother’s mating remains unchanged');
  assert.match(app, /completeExpectedBirthForMother\(motherId,date\)/);
  assert.match(app, /completeExpectedBirthForMother\(mother\.id,date\)/, 'voice birth registration also closes the expected birth');
});

test('upcoming birth count excludes completed and cancelled matings', () => {
  const start = app.indexOf('function countUpcomingBirths(');
  const end = app.indexOf('\nfunction completeExpectedBirthForMother', start);
  const countUpcomingBirths = vm.runInNewContext(app.slice(start, end) + '; countUpcomingBirths');
  const matings = [
    { due: '2026-12-01', done: false },
    { due: '2026-12-02', done: true },
    { due: '2026-12-03', done: false, cancelledAt: '2026-11-30' }
  ];
  assert.equal(countUpcomingBirths(matings), 1);
});
