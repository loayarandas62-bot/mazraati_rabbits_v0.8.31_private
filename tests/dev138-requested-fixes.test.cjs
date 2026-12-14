const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('dev138 searches weight records by current cage or cage recorded with a measurement', () => {
  assert.match(html, /id="farmWeightCageSearch"/);
  assert.match(app, /normalizeCageId\(\$\('farmWeightCageSearch'\)\?\.value\|\|''\)/);
  assert.match(app, /normalizeCageId\(r\.cage\|\|'\'\)===cageQuery/);
  assert.match(app, /normalizeCageId\(w\.cage\|\|'\'\)===cageQuery/);
  assert.match(app, /\$\('farmWeightCageSearch'\)\.oninput=renderWeights/);
});

test('dev138 allows editing a rabbit ID and keeps linked records updated', () => {
  assert.match(html, /id="rabbitDisplayId" type="text" inputmode="text"/);
  assert.match(app, /\$\('rabbitDisplayId'\)\.readOnly=!r/);
  assert.match(app, /replaceRabbitId\(oldId,requestedId\)/);
  assert.match(app, /r\.previousIds=\[\.\.\.\(r\.previousIds\|\|\[\]\),oldId\]/);
  assert.match(app, /const duplicate=db\.rabbits\.some\(other=>other!==r/);
});

test('dev138 keeps finance amount adjacent to each transaction title', () => {
  assert.match(app, /<h3>\$\{esc\(x\.item\|\|x\.label\)\} <span class="finance-amount">/);
});
