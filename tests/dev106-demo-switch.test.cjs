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

test('dev143 retires the demo switch and always selects the real farm registry', () => {
  assert.match(html, /id="dataModeToggleTop"/);
  assert.match(app, /const IS_DEMO_MODE=false/);
  assert.match(app, /const KEY=REAL_DATA_KEY/);
  assert.match(app, /dataModeToggleTop.*hidden=true/);
  assert.match(app, /dataModeToggleTop.*disabled=true/);
  assert.doesNotMatch(app, /dataModeToggleTop.*onclick=switchFarmDataMode/);
  assert.match(app, /const BACKUP_KEY='mazraati_rabbits_backups_v1'/);
});

test('Android web synchronization packages guarded real seed and isolated demo fixture', () => {
  assert.match(sync, /'test-data\/herd-50-demo\.json'/);
  assert.equal(sync.includes("'data/loay-real-herd-2026.json'"), false);
  assert.match(sw, /v194-dev143-data-safe-update/);
  assert.match(sw, /\.\/real-herd-seed\.js/);
  assert.match(sw, /\.\/test-data\/herd-50-demo\.json/);
  assert.doesNotMatch(sw, /loay-real-herd-2026/);
  assert.equal(fs.existsSync(path.join(root, 'www/data/loay-real-herd-2026.json')), false);
});
