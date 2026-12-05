const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');

test('weights are a standalone main section replacing the cages tab', () => {
  assert.match(html, /data-tab="weights">الأوزان/);
  assert.match(html, /id="weightsPanel"/);
  assert.doesNotMatch(html, /data-tab="cages">الأقفاص/);
  assert.match(html, /id="weightSectionForm"/);
  assert.match(html, /id="weightRabbit"/);
  assert.match(html, /id="weightSectionValue"/);
  assert.match(html, /id="weightSectionDate"/);
});

test('standalone weight saving validates positive grams and a non-future date', () => {
  assert.match(app, /\$\('weightSectionForm'\)\.onsubmit/);
  assert.match(app, /value<=0\|\|!validDate\(date\)\|\|date>today\(\)/);
  assert.match(app, /rabbit\.weights\.push\(\{value,date\}\)/);
  assert.match(app, /renderWeights\(\)/);
});

test('weights remain outside the mating and birth forms', () => {
  const weightsStart = html.indexOf('id="weightsPanel"');
  const weightsEnd = html.indexOf('</section>', weightsStart);
  const weightsPanel = html.slice(weightsStart, weightsEnd);
  assert.ok(weightsStart >= 0 && weightsEnd > weightsStart);
  assert.doesNotMatch(weightsPanel, /matingForm|birthForm|birthSave/);
  assert.match(html, /id="breedingPanel"/);
  assert.match(html, /id="matingForm"/);
  assert.match(html, /id="birthForm"/);
});
