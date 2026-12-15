const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');

test('quick search provides a live result area and explicit rabbit/cage examples', () => {
  assert.match(html, /id="searchSummary"[^>]*aria-live="polite"/);
  assert.match(html, /placeholder="ابحث برقم الأرنب أو الاسم"/);
  assert.match(html, /id="cageSearchInput"[^>]*placeholder="بحث مستقل برقم القفص مثل C5"/);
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

test('rabbit number search matches full IDs, numeric-only IDs, and Arabic/Persian digits', () => {
  const normalizeLine = app.match(/^const normalizeRabbitLookup=.*;$/m)?.[0];
  const matchLine = app.match(/^const rabbitIdMatchesQuery=.*;$/m)?.[0];
  assert.ok(normalizeLine, 'rabbit ID normalizer must exist');
  assert.ok(matchLine, 'rabbit ID matcher must exist');
  const helpers = vm.runInNewContext(`${normalizeLine}\n${matchLine}\n({ normalizeRabbitLookup, rabbitIdMatchesQuery })`);
  const matches = helpers.rabbitIdMatchesQuery;
  assert.equal(matches('M015', 'M015'), true);
  assert.equal(matches('M015', '15'), true);
  assert.equal(matches('F001', '1'), true);
  assert.equal(matches('B003', '٣'), true);
  assert.equal(matches('M015', '٠١٥'), true);
  assert.equal(matches('M015', 'm 15'), true);
  assert.equal(matches('M150', '15'), false);
  assert.equal(matches('F001', 'M001'), false);
});

test('main rabbit search filters and summarizes matches by current or previous rabbit ID', () => {
  assert.match(app, /rabbitIdMatchesQuery\(r\.id,q\)/);
  assert.match(app, /\(r\.previousIds\|\|\[\]\)\.some\(id=>rabbitIdMatchesQuery\(id,q\)\)/);
  assert.match(app, /rabbitMatches=q\?active\.filter\(r=>rabbitIdMatchesQuery\(r\.id,q\)/);
  assert.match(html, /placeholder="ابحث برقم الأرنب/);
  assert.match(html, /id="cageSearchInput"/);
});

test('rabbit list shows cage number beside weight for quick identification', () => {
  assert.match(app, /rabbit-meta-cage/);
  assert.match(app, /القفص:.*غير محدد/);
  assert.match(app, /rabbit-meta-weight[\s\S]*?rabbit-meta-cage/);
});
