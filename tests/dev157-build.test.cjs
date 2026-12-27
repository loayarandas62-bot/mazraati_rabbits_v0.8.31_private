'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const pkg = require('../package.json');
const lock = require('../package-lock.json');
const cfg = require('../capacitor.config.json');
const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const guard = fs.readFileSync('sync-ui-guard.js', 'utf8');
const syncBuild = fs.readFileSync('scripts/sync-www.cjs', 'utf8');

test('dev160 package metadata and twin identity are consistent', () => {
  assert.match(pkg.version, /dev\.160$/);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  const expected = cfg.appName === 'مزرعة لؤي'
    ? 'com.mazraati.rabbits.loay'
    : 'com.mazraati.rabbits.mohammad';
  assert.equal(cfg.appId, expected);
  assert.match(html, /dev160/);
  assert.match(css, /\.build-version/);
});

test('dev160 weaning details include weight, calculated age, and growth rate', () => {
  for (const field of ['weanWeight', 'weanAge', 'weanGrowthRate']) assert.ok(app.includes(field), field);
  assert.match(app, /weaningDate/);
  assert.match(app, /weaningWeight/);
  assert.match(app, /toFixed\(2\)/);
  assert.match(app, /86400000/);
});

test('dev160 refreshes the independent offline cache namespace', () => {
  assert.ok(sw.includes("const CACHE_NAME = `${CACHE_PREFIX}v215-dev160-weaning-cache-refresh`;"));
});

test('dev160 disables all cloud synchronization and keeps each farm local', () => {
  assert.match(app, /const SYNC_DISABLED=true/);
  assert.match(app, /if\\(SYNC_DISABLED\\)/);
  assert.doesNotMatch(html, /sharedSupabaseUrl|sharedSyncNowBtn/);
  assert.match(html, /المزامنة السحابية متوقفة نهائياً/);
});


test('dev160 Android package presents local-only farm settings', () => {
  assert.match(html, /app\\.js\\?v=0\\.8\\.47-dev\\.160/);
  assert.doesNotMatch(html, /sharedSyncConnectBtn|sharedSyncTestBtn|sharedSyncPreviewBtn|sharedSyncNowBtn/);
  assert.match(html, /بيانات هذه النسخة محلية/);
});
