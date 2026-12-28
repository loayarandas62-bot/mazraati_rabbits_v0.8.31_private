const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

test('mating form records only mating dates while weight tracking remains independent', () => {
  const matingStart = html.indexOf('<form id="matingForm"');
  const matingEnd = html.indexOf('</form>', matingStart);
  const matingForm = html.slice(matingStart, matingEnd + 7);
  assert.ok(matingForm.includes('id="matingFemale"'));
  assert.ok(matingForm.includes('id="matingMale"'));
  assert.ok(matingForm.includes('id="matingDate"'));
  assert.ok(!matingForm.includes('matingWeight'));
  assert.ok(!matingForm.includes('matingLitterCount'));
  const matingStartCode = app.indexOf("$('matingForm').onsubmit=");
  const matingEndCode = app.indexOf("$('matingFemale').addEventListener", matingStartCode);
  const matingHandler = app.slice(matingStartCode, matingEndCode);
  assert.doesNotMatch(matingHandler, /femaleWeight|expectedLitterCount|recordMatingWeight/);
  const weightStart = app.indexOf("$('farmWeightForm').onsubmit=");
  const weightEnd = app.indexOf("$('farmWeightList').onclick", weightStart);
  const weightHandler = app.slice(weightStart, weightEnd);
  assert.ok(weightHandler.includes('r.weights.push'));
  assert.ok(!weightHandler.includes('db.matings'));
});
test('weight tracking has its own navigation panel and stores measurements on the rabbit', () => {
  assert.match(html, /data-tab="weights"/);
  assert.match(html, /id="weightsPanel"/);
  assert.match(html, /id="farmWeightForm"/);
  const start = app.indexOf("$('farmWeightForm').onsubmit=");
  const end = app.indexOf("$('farmWeightList').onclick", start);
  const handler = app.slice(start, end);
  assert.match(handler, /r\.weights\.push\(\{value,date,cage\}\)/);
  assert.match(handler, /r\.weaningWeight=weaningWeight/);
  assert.match(handler, /r\.weaningAge=weaningAge/);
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
  assert.ok(app.includes('function applyRabbitCageTransfer(rabbit,cageValue,dateValue)'));
});

test('main screen background is deliberately non-white', () => {
  const bodyRule = css.match(/body\s*\{[^}]*\}/)?.[0] || '';
  assert.ok(bodyRule, 'body style exists');
  assert.match(bodyRule, /background:\s*(?!#fff(?:fff)?\b|white\b)[^;]+/i);
});
