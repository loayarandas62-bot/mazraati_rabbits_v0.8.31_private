const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/loay-real-herd-2026.json'), 'utf8'));
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

test('real herd contains the exact current rabbits, matings, litters and measured weights', () => {
  assert.equal(data.rabbits.length, 28);
  assert.equal(data.matings.length, 7);
  assert.equal(data.litters.length, 5);
  assert.equal(data.rabbits.find(r => r.id === 'M1')?.birth, '2026-02-05');
  assert.equal(data.rabbits.find(r => r.id === 'M1')?.cage, 'C10');
  assert.match(data.rabbits.find(r => r.id === 'M1')?.notes || '', /4100/);
  assert.deepEqual(data.rabbits.find(r => r.id === 'F1')?.weights, [
    {date:'2026-11-27',value:3950},{date:'2026-12-04',value:4200},{date:'2026-12-11',value:4350}
  ]);
  assert.deepEqual(data.rabbits.find(r => r.id === 'B30')?.weights, [
    {date:'2026-12-04',value:135},{date:'2026-12-11',value:190}
  ]);
  assert.deepEqual(data.rabbits.map(r => r.id).sort(), [
    'B30','B31','B32','B33','B34','B35','B36','B37','F1','F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','F13','F14','F15','M1','M2','M3','M5','M6','M7'
  ].sort());
  assert.equal(data.matings.find(m => m.id === 'T003')?.date, '2026-11-15');
  assert.equal(data.matings.find(m => m.id === 'T005')?.date, '2026-11-24');
  assert.equal(data.matings.find(m => m.id === 'T007')?.actualBirth, '2026-11-22');
  assert.deepEqual(data.litters.map(l => l.count), [8,6,8,7,8]);
  assert.equal(data.rabbits.filter(r => r.litterId === 'L005').length, 8);
  assert.equal(data.rabbits.filter(r => r.parentIds?.father === 'M1').length, 24);
  assert.equal(data.sales.length, 0);
  assert.equal(data.expenses.length, 0);
});

test('real herd stays packaged independently from the trial registry', () => {
  assert.match(html, /id="seedDemoBtn"/);
  assert.match(app, /localStorage\.getItem\(REAL_DATA_KEY\)/);
  assert.match(sw, /data\/loay-real-herd-2026\.json/);
  assert.match(sw, /test-data\/herd-50-demo\.json/);
});
