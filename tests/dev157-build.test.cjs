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

test('dev157 package metadata and twin identity are consistent', () => {
  assert.match(pkg.version, /dev\.157$/);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  const expected = cfg.appName === 'مزرعة لؤي'
    ? 'com.mazraati.rabbits.loay'
    : 'com.mazraati.rabbits.mohammad';
  assert.equal(cfg.appId, expected);
  assert.match(html, /dev157/);
  assert.match(css, /\.build-version/);
});

test('dev157 weaning details include weight, calculated age, and growth rate', () => {
  for (const field of ['weanWeight', 'weanAge', 'weanGrowthRate']) assert.ok(app.includes(field), field);
  assert.match(app, /weaningDate/);
  assert.match(app, /weaningWeight/);
  assert.match(app, /toFixed\(2\)/);
  assert.match(app, /86400000/);
});

test('dev157 refreshes the independent offline cache namespace', () => {
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v20[56]-dev157-(loay|mohammad)-guard-included`/);
});

test('dev157 restores safe automatic shared sync on app open and foreground', () => {
  assert.match(app, /else if\(sharedSyncClient\.session\(\)\?\.access_token\)queueSharedSync\(false\)/);
  assert.match(app, /addEventListener\('visibilitychange',[\s\S]*?queueSharedSync\(false\)/);
  assert.match(app, /setInterval\(\(\)=>\{if\(!document\.hidden&&!IS_DEMO_MODE&&sharedSyncClient\.session\(\)\?\.access_token\)queueSharedSync\(false\)\},30000\)/);
  assert.match(app, /نجح تسجيل الدخول؛ جارٍ بدء المزامنة الآمنة\.';queueSharedSync\(true\)/);
});

test('Mohammad dev157 requires confirmation before restoring an empty local registry', () => {
  assert.match(app, /if\(!DATA_MODE\.hasStoredDataset\(localStorage,'real'\)\)\{[\s\S]*?if\(!manual\)/);
  assert.match(app, /هل تريد استعادة هذا السجل إلى هذا الجهاز\؟/);
  assert.match(app, /DATA_MODE\.hasDemoMarkers\(remoteState\)/);
});


test('dev157 Android package loads and caches the real sync button handlers', () => {
  assert.ok(html.includes('<script src="sync-ui-guard.js?v=dev157-sync-ui-guard-3"></script>'));
  assert.ok(sw.includes("'./sync-ui-guard.js'"));
  assert.ok(syncBuild.includes("'sync-ui-guard.js'"));
  for (const id of ['sharedSyncConnectBtn', 'sharedSyncTestBtn', 'sharedSyncPreviewBtn', 'sharedSyncNowBtn']) {
    assert.ok(guard.includes(id), id);
  }
  assert.ok(guard.includes("IDS.forEach(id=>{const button=required(id);if(typeof button.onclick!=='function')button.onclick=handlers[id];}"));
});
