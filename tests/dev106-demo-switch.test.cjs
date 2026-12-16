'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const demo = JSON.parse(fs.readFileSync(path.join(root, 'test-data/herd-50-demo.json'), 'utf8'));
const realFixturePath = path.join(root, 'data/loay-real-herd-2026.json');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const sync = fs.readFileSync(path.join(root, 'scripts/sync-www.cjs'), 'utf8');

test('demo and real datasets are packaged separately with guarded real initialization', () => {
  assert.equal(demo.rabbits.length, 50);
  assert.equal(new Set(demo.rabbits.map(r => r.id)).size, 50);
  assert.equal(demo.matings.length, 11);
  assert.equal(demo.litters.length, 6);
  assert.equal(demo.expenses.length, 8);
  assert.equal(demo.sales.length, 9);
  assert.equal(fs.existsSync(realFixturePath), true);
  assert.equal(fs.existsSync(path.join(root, 'real-herd-seed.js')), true);
  assert.match(html, /real-herd-seed\.js/);
  assert.match(sync, /'real-herd-seed\.js'/);
  assert.doesNotMatch(app, /loay-real-herd-2026/);
});

test('production header contains no real/demo switch', () => {
 const html=fs.readFileSync('index.html','utf8'),app=fs.readFileSync('app.js','utf8');
 assert.doesNotMatch(html,/dataModeToggleTop|dataModeStatus/);
 assert.doesNotMatch(app,/switchFarmDataMode|dataModeToggleTop/);
 assert.match(app,/const IS_DEMO_MODE=false/);
});

test('Android web synchronization packages the guarded real seed without a demo switch', () => {
 const script=fs.readFileSync('scripts/sync-www.cjs','utf8'),app=fs.readFileSync('app.js','utf8');
 assert.match(script,/real-herd-seed\.js/);
 assert.match(app,/const KEY=REAL_DATA_KEY/);
 assert.doesNotMatch(app,/switchFarmDataMode|dataModeToggleTop/);
});
