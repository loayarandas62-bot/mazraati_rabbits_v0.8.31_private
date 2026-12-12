const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

test('mating form records weight and expected litter while weight tracking remains independent', () => {
  const matingForm = html.match(/<form id="matingForm"[\\s\\S]*?<\\/form>/)?.[0] || '';
  assert.ok(matingForm, 'mating form exists');
  assert.match(matingForm, /id="matingFemale"/);
  assert.match(matingForm, /id="matingMale"/);
  assert.match(matingForm, /id="matingDate"/);
  assert.match(matingForm, /id="matingWeight"/);
  assert.match(matingForm, /id="matingLitterCount"/);
  const matingHandler = app.split('\\n').find(line => line.includes("$('matingForm').onsubmit=")) || '';
  assert.match(matingHandler, /femaleWeight:weight/);
  assert.match(matingHandler, /expectedLitterCount/);
  assert.match(matingHandler, /femaleRabbit\\.weights/);
  assert.match(matingHandler, /source:'mating'/);
  const weightHandler = app.split('\\n').find(line => line.includes("$('farmWeightForm').onsubmit=")) || '';
  assert.match(weightHandler, /r\\.weights\\.push/);
  assert.doesNotMatch(weightHandler, /db\\.matings/);
});
test('weight tracking has its own navigation panel and stores measurements on the rabbit', () => {
  assert.match(html, /data-tab="weights"/);
  assert.match(html, /id="weightsPanel"/);
  assert.match(html, /id="farmWeightForm"/);
  const handler = app.split('\n').find(line => line.includes("$('farmWeightForm').onsubmit=")) || '';
  assert.match(handler, /r\.weights\.push\(\{value,date,cage\}\)/);
  assert.doesNotMatch(handler, /db\.matings/);
  assert.match(app, /function renderWeights\(\)/);
});

test('cage records and movement history remain available after the weights navigation change', () => {
  assert.match(html, /id="rabbitCage"/);
  assert.match(html, /id="cagesPanel"/);
  assert.match(html, /id="cageSummary"/);
  assert.match(html, /id="cageStats"/);
  assert.match(app, /function renderCages\(\)/);
  assert.match(app, /r\.cageHistory/);
  assert.match(app, /r\.cage=next/);
});

test('main screen background is deliberately non-white', () => {
  const bodyRule = css.match(/body\s*\{[^}]*\}/)?.[0] || '';
  assert.ok(bodyRule, 'body style exists');
  assert.match(bodyRule, /background:\s*(?!#fff(?:fff)?\b|white\b)[^;]+/i);
});
