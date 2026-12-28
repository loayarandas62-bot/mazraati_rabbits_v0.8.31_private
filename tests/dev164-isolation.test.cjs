'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const pkg = require('../package.json');
const cap = require('../capacitor.config.json');

test('dev164 has a distinct Android identity and release version', () => {
  assert.equal(pkg.version, '0.8.47-dev.164');
  assert.equal(cap.appId, 'com.mazraati.rabbits.dev164');
  assert.equal(cap.appName, 'مزرعة لؤي 164');
});

test('dev164 uses a separate local data and recovery namespace', () => {
  const mode = read('data-mode.js');
  const app = read('app.js');
  const seed = read('real-herd-seed.js');
  for (const key of ['mazraati_dev164_rabbits_v1','mazraati_dev164_rabbits_demo_v1','mazraati_dev164_rabbits_data_mode_v1']) {
    assert.ok(mode.includes(key), 'missing isolated data key: ' + key);
  }
  assert.ok(seed.includes('mazraati_dev164_rabbits_v1'));
  assert.ok(seed.includes('mazraati_dev164_rabbits_backups_v1'));
  assert.ok(app.includes('mazraati_dev164_rabbits_backups_v1'));
  assert.ok(app.includes('mazraati_dev164_rabbits_corrupt_recovery_v1'));
  assert.ok(app.includes('mazraati-rabbits-dev164-protected-backups-v1'));
  assert.ok(!app.includes('mazraati-rabbits-protected-backups-v1'));
  assert.ok(!app.includes('mazraati_rabbits_v1'));
  assert.ok(!app.includes('mazraati_shared_sync_'));
});

test('dev164 does not load or expose shared cloud synchronization', () => {
  const html = read('index.html');
  const app = read('app.js');
  assert.ok(!html.includes('shared-sync.js'));
  assert.ok(html.includes('sync-ui-guard.js'));
  assert.ok(read('sync-ui-guard.js').includes('MazraatiSyncGuardDisabled=true'));
  assert.ok(!html.includes('sharedSupabaseUrl'));
  assert.ok(!/supabase\.co/i.test(html));
  assert.ok(!app.includes('sharedSyncClient'));
  assert.ok(!app.includes('queueSharedSync'));
  assert.ok(!app.includes('MazraatiSharedSync'));
});

test('dev164 service worker has its own cache and does not precache sync modules', () => {
  const sw = read('sw.js');
  assert.ok(sw.includes("const CACHE_PREFIX = 'mazraati-rabbits-dev164-'"));
  assert.ok(sw.includes('v216-dev164-isolated'));
  assert.ok(!sw.includes("'./shared-sync.js'"));
  assert.ok(sw.includes("'./sync-ui-guard.js'"));
});

test('visible build label identifies dev164', () => {
  const html = read('index.html');
  assert.ok(html.includes('dev164 مستقل'));
  assert.ok(html.includes('0.8.47-dev.164'));
});

test('finance form commits the visible Arabic date before validating and saving a sale', () => {
  const app = read('app.js');
  const handler = app.slice(app.indexOf("$('financeForm').noValidate=true;"), app.indexOf("$('reminderForm').onsubmit"));
  assert.ok(handler.includes("financeDateInput.parentElement?.querySelector('.ar-date-display')"));
  assert.ok(handler.includes("commitArabicDateInput(financeDateDisplay,financeDateInput)"));
  assert.ok(handler.indexOf('commitArabicDateInput') < handler.indexOf('validFinanceDate(item.date)'));
  assert.ok(handler.includes("date:normalizeDateInput(financeDateInput.value)"));
});
