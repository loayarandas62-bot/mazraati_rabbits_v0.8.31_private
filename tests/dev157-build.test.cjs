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

test('dev160 weaning register is embedded below weights with exactly two manual fields and calculated growth rate', () => {
  assert.match(html, /id="farmWeightList"/);
  assert.match(html, /id="farmWeaningList"/);
  assert.doesNotMatch(html, /data-tab="weaning"|id="weaningPanel"|id="weaningRecordForm"/);
  assert.match(app, /active\.filter\(isWeaningListRecord\)/);
  assert.match(app, /data-weaning-weight/);
  assert.match(app, /data-weaning-age/);
  assert.doesNotMatch(app, /data-weaning-date|data-weaning-cage/);
  assert.match(app, /r\.weaningWeight=nextWeight;r\.weaningAge=nextAge/);
  assert.match(app, /86400000/);
  assert.match(app, /toFixed\(2\)/);
  assert.doesNotMatch(app, /id="weanForm"/);
});

test('dev160 refreshes the independent offline cache namespace', () => {
  assert.ok(sw.includes("const CACHE_NAME = `${CACHE_PREFIX}v215-dev160-weaning-cache-refresh`;"));
});

test('dev160 restores safe automatic shared sync on app open and foreground', () => {
  assert.match(app, /else if\(sharedSyncClient\.session\(\)\?\.access_token\)queueSharedSync\(false\)/);
  assert.match(app, /addEventListener\('visibilitychange',[\s\S]*?queueSharedSync\(false\)/);
  assert.match(app, /setInterval\(\(\)=>\{if\(!document\.hidden&&!IS_DEMO_MODE&&sharedSyncClient\.session\(\)\?\.access_token\)queueSharedSync\(false\)\},30000\)/);
  assert.match(app, /نجح تسجيل الدخول. افحص توافق السجلين أولاً؛ لم تبدأ أي مزامنة/);
  assert.match(app, /else if\(sharedSyncClient\.session\(\)\?\.access_token\)queueSharedSync\(false\)/);
});


test('dev160 Android package loads and caches the real sync button handlers', () => {
  assert.match(html, /app\.js\?v=0\.8\.47-dev\.160/);
  assert.ok(sw.includes("'./sync-ui-guard.js'"));
  assert.ok(syncBuild.includes("'sync-ui-guard.js'"));
  for (const id of ['sharedSyncConnectBtn', 'sharedSyncTestBtn', 'sharedSyncPreviewBtn', 'sharedSyncNowBtn']) {
    assert.ok(guard.includes(id), id);
  }
  assert.match(app, /button\.dataset\.syncHandlerBound='true';button\.addEventListener\('click'/);
});
