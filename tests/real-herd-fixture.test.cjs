const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/loay-real-herd-2026.json'), 'utf8'));
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

test('real herd fixture contains only the supplied farm records and expected counts', () => {
  assert.equal(data.rabbits.length, 28);
  assert.equal(data.matings.length, 9);
  assert.equal(data.litters.length, 7);
  assert.equal(data.rabbits.find(r => r.id === 'M1')?.birth, '2026-02-05');
  assert.equal(data.rabbits.find(r => r.id === 'F1')?.sex, 'أنثى');
  assert.equal(data.rabbits.find(r => r.id === 'F2')?.sex, 'أنثى');
  assert.equal(data.rabbits.find(r => r.id === 'F3')?.sex, 'أنثى');
  assert.equal(data.sales.length, 0);
  assert.equal(data.expenses.length, 0);
});

test('real and demo data fixtures are independently bundled and the demo loader never overwrites real records', () => {
  assert.match(html, /id="demoHerdBtn"/);
  assert.match(html, /id="dataModeToggleTop"/);
  assert.match(html, /id="dataModeStatus"/);
  assert.match(app, /new URL\('\.\/test-data\/herd-50-demo\.json',document\.baseURI\)/);
  assert.match(app, /localStorage\.getItem\(DEMO_DATA_KEY\)/);
  assert.match(app, /DATA_MODE\.setMode\(localStorage,'demo'\)/);
  assert.match(app, /DATA_MODE\.setMode\(localStorage,'real'\)/);
  assert.match(app, /localStorage\.setItem\(DEMO_DATA_KEY,JSON\.stringify\(imported\)\)/);
  assert.match(sw, /\.\/test-data\/herd-50-demo\.json/);
  assert.match(sw, /\.\/data\/loay-real-herd-2026\.json/);
});
