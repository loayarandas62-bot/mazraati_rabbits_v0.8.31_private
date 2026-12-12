const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/loay-real-herd-2026.json'), 'utf8'));
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const sync = fs.readFileSync(path.join(root, 'scripts/sync-www.cjs'), 'utf8');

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

test('real herd fixture stays packaged separately and is never imported by the switch', () => {
  assert.match(html, /id="seedDemoBtn"/);
  assert.match(app, /\$\('seedDemoBtn'\)\.onclick=switchFarmDataMode/);
  assert.match(app, /localStorage\.getItem\(REAL_DATA_KEY\)/);
  assert.doesNotMatch(app, /migrateLegacyDemo\(localStorage,current,imported\)/);
  assert.match(fs.readFileSync(path.join(root, 'scripts/sync-www.cjs'), 'utf8'), /loay-real-herd-2026\.json/);
  assert.match(sw, /data\/loay-real-herd-2026\.json/);
});

test('real herd data is included in the offline app shell cache', () => {
  assert.match(sw, /v172-dev115-real-demo-switch-and-serials/);
  assert.match(sw, /\.\/data\/loay-real-herd-2026\.json/);
});
