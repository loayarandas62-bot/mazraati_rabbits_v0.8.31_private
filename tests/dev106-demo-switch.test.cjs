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

test('demo and real datasets are packaged separately with empty real registry', () => {
  assert.equal(demo.rabbits.length, 50);
  assert.equal(new Set(demo.rabbits.map(r => r.id)).size, 50);
  assert.equal(demo.matings.length, 11);
  assert.equal(demo.litters.length, 6);
  assert.equal(demo.expenses.length, 8);
  assert.equal(demo.sales.length, 9);
  assert.equal(fs.existsSync(realFixturePath), false);
  assert.equal(fs.existsSync(path.join(root, 'real-herd-seed.js')), false);
  assert.doesNotMatch(html, /real-herd-seed/);
  assert.doesNotMatch(sync.match(/const files = \[[^\]]*\]/s)?.[0] || '', /real-herd-seed/);
  assert.doesNotMatch(app, /loay-real-herd-2026/);
});

test('both visible switches use the same safe real/demo toggle', () => {
  assert.match(html, /id="dataModeToggleTop"/);
  assert.match(app, /new URL\('\.\/test-data\/herd-50-demo\.json',document\.baseURI\)/);
  assert.match(app, /localStorage\.setItem\(DEMO_DATA_KEY,serialized\)/);
  assert.match(app, /DATA_MODE\.setMode\(localStorage,targetMode\)/);
  assert.match(app, /\$\('demoHerdBtn'\)\.onclick=switchFarmDataMode/);
  assert.match(app, /\$\('seedDemoBtn'\)\.onclick=switchFarmDataMode/);
});

test('Android web synchronization packages no real seed and isolated demo fixture', () => {
  assert.match(sync, /'test-data\/herd-50-demo\.json'/);
  assert.doesNotMatch(sync.match(/const files = \[[^\]]*\]/s)?.[0] || '', /loay-real-herd-2026/);
  assert.match(sw, /v187-dev129-empty-real-registry/);
  assert.doesNotMatch(sw, /real-herd-seed/);
  assert.match(sw, /\.\/test-data\/herd-50-demo\.json/);
  assert.doesNotMatch(sw, /loay-real-herd-2026/);
  assert.equal(fs.existsSync(path.join(root, 'www/data/loay-real-herd-2026.json')), false);
});
