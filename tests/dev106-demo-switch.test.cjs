'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const demo = JSON.parse(fs.readFileSync(path.join(root, 'test-data/herd-50-demo.json'), 'utf8'));
const real = JSON.parse(fs.readFileSync(path.join(root, 'data/loay-real-herd-2026.json'), 'utf8'));
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const sync = fs.readFileSync(path.join(root, 'scripts/sync-www.cjs'), 'utf8');

test('both independent datasets are packaged as complete fixtures', () => {
  assert.equal(demo.rabbits.length, 50);
  assert.equal(new Set(demo.rabbits.map(r => r.id)).size, 50);
  assert.equal(demo.matings.length, 11);
  assert.equal(demo.litters.length, 6);
  assert.equal(demo.expenses.length, 8);
  assert.equal(demo.sales.length, 9);
  assert.equal(real.rabbits.length, 28);
  assert.equal(real.matings.length, 9);
  assert.equal(real.litters.length, 7);
});

test('real-record loader is restored without removing the independent two-way switch', () => {
  assert.match(html, /id="dataModeToggleTop"/);
  assert.match(html, /id="demoHerdBtn"/);
  assert.match(html, /id="seedDemoBtn"/);
  assert.match(html, /تحميل سجل مزرعتي الحقيقي/);
  assert.match(app, /new URL\('\.\/test-data\/herd-50-demo\.json',document\.baseURI\)/);
  assert.match(app, /seedDemoBtn/);
  assert.ok(app.includes('data/loay-real-herd-2026.json'));
  assert.match(app, /legacyTrial/);
  assert.match(app, /localStorage\.setItem\(DEMO_DATA_KEY,JSON\.stringify\(imported\)\)/);
  assert.match(app, /DATA_MODE\.setMode\(localStorage,'demo'\)/);
  assert.match(app, /DATA_MODE\.setMode\(localStorage,'real'\)/);
});

test('Android web synchronization copies both fixtures and offline cache includes them', () => {
  assert.match(sync, /'test-data\/herd-50-demo\.json'/);
  assert.match(sync, /'data\/loay-real-herd-2026\.json'/);
  assert.match(sw, /v165-dev108-restore-real-demo-switch/);
  assert.match(sw, /\.\/test-data\/herd-50-demo\.json/);
  assert.match(sw, /\.\/data\/loay-real-herd-2026\.json/);
});
