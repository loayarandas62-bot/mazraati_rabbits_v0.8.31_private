'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');

test('dev133 exposes the young-rabbits register as its own direct tab', () => {
  assert.match(html, /data-tab="kits">سجل الصغار/);
  assert.match(html, /<section id="kitsPanel" class="panel hidden">/);
  const breedingStart = html.indexOf('<section id="breedingPanel"');
  const kitsStart = html.indexOf('<section id="kitsPanel"');
  const breeding = html.slice(breedingStart, kitsStart);
  assert.doesNotMatch(breeding, /id="kitList"|kits-details/);
  assert.match(app, /function renderKits\(\)/);
  assert.match(app, /renderBirths\(\);renderKits\(\);/);
});

test('dev133 adds a separate cage-number search without changing cage identifiers', () => {
  assert.match(html, /id="cageSearchInput"[^>]*placeholder="بحث مستقل برقم القفص/);
  assert.match(app, /normalizeCageId\(\$\('cageSearchInput'\)\.value\.trim\(\)\)/);
  assert.match(app, /\$\('cageSearchInput'\)\.oninput=render/);
});

test('dev133 displays each finance movement amount beside its title', () => {
  assert.match(app, /<h3>\$\{esc\(x\.item\|\|x\.label\)\} <span class="finance-amount">/);
  assert.doesNotMatch(app, /<div class="rabbit-actions"><strong>\$\{x\.kind==='sale'/);
});

test('dev133 renders weight numbers with English digits', () => {
  assert.equal((app.match(/toLocaleString\('en-US'\)/g) || []).length, 4);
  assert.doesNotMatch(app, /toLocaleString\('ar'\)/);
});

test('birth submission retains the existing duplicate-birth guard', () => {
  assert.match(app, /db\.litters\.some\(l=>l\.matingId===mating\.id\|\|l\.id===mating\.litterId\)/);
});
