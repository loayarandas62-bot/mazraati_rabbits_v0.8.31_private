'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sync = fs.readFileSync(path.join(root, 'scripts/sync-www.cjs'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

test('Mohammad build does not bundle or auto-load a farm dataset', () => {
  assert.equal(fs.existsSync(path.join(root, 'real-herd-seed.js')), false);
  assert.equal(fs.existsSync(path.join(root, 'data', 'loay-real-herd-2026.json')), false);
  assert.doesNotMatch(html, /real-herd-seed\.js|loay-real-herd-2026\.json/);
  assert.doesNotMatch(sync, /real-herd-seed\.js|loay-real-herd-2026\.json/);
  assert.doesNotMatch(sw, /real-herd-seed\.js|loay-real-herd-2026\.json/);
});

test('a new installation starts with an empty registry and existing records are loaded as stored', () => {
  assert.match(app, /if\(raw===null\)return fresh\(\)/);
  assert.match(app, /raw=localStorage\.getItem\(KEY\)/);
  assert.match(app, /return d;/);
  assert.match(app, /const KEY=REAL_DATA_KEY/);
});
