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

test('dev157 package metadata and twin identity are consistent', () => {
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

test('dev157 weaning details include weight, calculated age, and growth rate', () => {
  for (const field of ['weanWeight', 'weanAge', 'weanGrowthRate']) assert.ok(app.includes(field), field);
  assert.match(app, /weaningDate/);
  assert.match(app, /weaningWeight/);
  assert.match(app, /toFixed\(2\)/);
  assert.match(app, /86400000/);
});

test('dev160 disables cloud sync and removes shared controls', () => {
  assert.match(app, /const SYNC_DISABLED=true/);
  assert.ok(app.includes('if(SYNC_DISABLED)'));
  assert.doesNotMatch(html, /sharedSyncConnectBtn|sharedSyncTestBtn|sharedSyncPreviewBtn|sharedSyncNowBtn|sharedSupabaseUrl/);
  assert.match(html, /المزامنة السحابية متوقفة نهائياً/);
});

test('dev157 refreshes the independent offline cache namespace', () => {
  assert.ok(sw.includes('v215-dev160-weaning-cache-refresh'));
});

test('dev160 shared-sync buttons are absent because cloud sync is disabled', () => {
  assert.match(app, /const SYNC_DISABLED=true/);
  assert.doesNotMatch(html, /sharedSyncConnectBtn|sharedSyncTestBtn|sharedSyncPreviewBtn|sharedSyncNowBtn/);
});

