'use strict';
const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

function extractFunction(name) {
  const marker = 'function ' + name + '(';
  const start = app.indexOf(marker);
  assert.notEqual(start, -1, 'missing function ' + name);
  const open = app.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < app.length; i++) {
    if (app[i] === '{') depth++;
    else if (app[i] === '}' && --depth === 0) return app.slice(start, i + 1);
  }
  throw new Error('unterminated function ' + name);
}

test('female production history preserves three distinct births and merges linked litter records once', () => {
  const source = extractFunction('femaleBirthHistory');
  const context = { validDate: value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) };
  vm.runInNewContext(source + ';this.history=femaleBirthHistory;', context);
  const female = { id: 'F13', birthHistory: [
    { date: '2026-01-10', count: 4, litterId: 'L1' },
    { date: '2026-03-12', count: 5, litterId: 'L2' },
    { date: '2026-05-14', count: 3, litterId: 'L3' }
  ] };
  const litters = [
    { id: 'L1', mother: 'F13', date: '2026-01-10', count: 4 },
    { id: 'L2', mother: 'F13', date: '2026-03-12', count: 5 },
    { id: 'L3', mother: 'F13', date: '2026-05-14', count: 3 }
  ];
  const result = context.history(female, litters);
  assert.equal(result.length, 3);
  assert.equal(result.reduce((sum, item) => sum + item.count, 0), 12);
  assert.equal(context.history(female, litters.filter(item => item.id !== 'L3')).length, 3);
});

test('weight rows show the rabbit current cage and cage search follows current cage after transfer', () => {
  const normalize = extractFunction('normalizeCageId');
  const matchWeight = extractFunction('matchesWeightCageSearch');
  const matchRabbit = extractFunction('rabbitMatchesCageSearch');
  const context = {};
  vm.runInNewContext(normalize + '\n' + matchWeight + '\n' + matchRabbit +
    ';this.weight=matchesWeightCageSearch;this.rabbit=rabbitMatchesCageSearch;this.normalize=normalizeCageId;', context);
  const rabbit = { cage: 'C11', weights: [{ date: '2026-12-10', cage: 'C8' }] };
  assert.equal(context.rabbit(rabbit, 'C11'), true);
  assert.equal(context.rabbit(rabbit, 'C8'), false);
  assert.equal(context.weight(rabbit, rabbit.weights[0], 'C11'), true);
  assert.equal(context.weight(rabbit, rabbit.weights[0], 'C8'), false);
  assert.match(app, /cage=normalizeCageId\(r\.cage\|\|getWeightCageAtDate\(r,w\)\|\|''\)/);
});

test('rabbit list and weight list use their separate requested category orders', () => {
  const compare = extractFunction('compareRabbitIdsByCategory');
  const context = {};
  vm.runInNewContext(compare + ';this.compare=compareRabbitIdsByCategory;', context);
  const ids = ['B10', 'F11', 'M8', 'F2', 'M3', 'B2', 'M1', 'F1', 'B1'];
  assert.deepEqual(Array.from(ids.slice().sort((a, b) => context.compare(a, b))),
    ['M1', 'M3', 'M8', 'F1', 'F2', 'F11', 'B1', 'B2', 'B10']);
  assert.deepEqual(Array.from(ids.slice().sort((a, b) => context.compare(a, b, ['B', 'F', 'M']))),
    ['B1', 'B2', 'B10', 'F1', 'F2', 'F11', 'M1', 'M3', 'M8']);
});

test('statistics text contrast and female production card colors are present', () => {
  assert.match(css, /#statsPanel\{color:#30244f!important\}/);
  assert.match(css, /\.female-production-card/);
  assert.match(html, /id="statsPanel"/);
});

test('weaning data remains visible after a B rabbit changes sex and identifier', () => {
  assert.match(app, /Preserve weaning date, weight and age when a B record becomes M\/F/);
  assert.match(app, /const weaningCard=\(isOffspringRecord\(r\)\|\|r\.weaningDate\|\|r\.weaningWeight!=null\|\|r\.weaningAge!=null\)/);
  assert.doesNotMatch(app, /delete r\.weaningDate/);
  assert.match(app, /r\.weaningWeight=weight/);
  assert.match(app, /r\.weaningAge=days/);
});

test('personal reminder calendar uses Arabic date input and separate time field', () => {
  assert.match(html, /id="reminderDate" type="date" lang="ar-EG"/);
  assert.match(html, /id="reminderTime" type="time" lang="ar-EG"/);
  assert.doesNotMatch(html, /id="reminderAt" type="datetime-local"/);
  assert.match(app, /date=normalizeDateInput\(\$\('reminderDate'\)\.value\),time=\$\('reminderTime'\)\.value/);
  assert.match(app, /date\+'T'\+time/);
});
