const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');

test('quick search provides a live result area and explicit rabbit/cage examples', () => {
  assert.match(html, /id="searchSummary"[^>]*aria-live="polite"/);
  assert.match(html, /M015.*C005/);
});

test('exact cage lookup summarizes the current residents and count', () => {
  assert.match(app, /exactCage=q\?active\.filter\(r=>String\(r\.cage\|\|''\)\.trim\(\)\.toLocaleLowerCase\(\)===q\.toLocaleLowerCase\(\)\):\[\]/);
  assert.match(app, /عدد الأرانب الموجودة حالياً/);
  assert.match(app, /exactCage\.map\(r=>esc\(r\.id\)\)/);
});

test('rabbit lookup summarizes lineage, current health, latest mating, and opens the full record', () => {
  assert.match(app, /const mother=db\.rabbits\.find\(x=>x\.id===r\.parentIds\?\.mother\)/);
  assert.match(app, /الصحة: /);
  assert.match(app, /آخر تزاوج/);
  assert.match(app, /data-search-detail=/);
  assert.match(app, /\$\('searchSummary'\)\.onclick/);
});

test('quick-search summary styles are present and accessible result area stays hidden when empty', () => {
  assert.match(css, /\.search-summary:empty\{display:none\}/);
  assert.match(css, /\.search-result-summary/);
});
