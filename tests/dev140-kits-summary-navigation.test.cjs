const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('dashboard kits count opens the rabbits panel filtered to individual B kit records', () => {
  assert.match(html, /data-summary="kits"[^>]*aria-label="عرض الخلفة الصغيرة"/);
  assert.match(app, /summaryFilter==='kits'&&isKitRecord\(r\)/);
  assert.match(app, /if\(kind==='due'\)\{activateTab\('breeding'\);return\}/);
  assert.doesNotMatch(app, /kind==='due'\|\|kind==='kits'/);
});

test('breeding and birth records remain in their dedicated panel', () => {
  assert.match(html, /data-tab="breeding">التزاوج والولادات/);
  assert.match(html, /id="matingList"/);
  assert.match(html, /id="litterList"/);
  assert.match(html, /id="kitList"/);
});
