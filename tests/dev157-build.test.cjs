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

test('dev160 keeps only the two requested weaning values inside the rabbit record', () => {
  for (const field of ['weanWeight', 'weanAge', 'saveWeaningData']) assert.ok(app.includes(field), field);
  assert.match(app, /weaningWeight/);
  assert.match(app, /r\.weaningAge=Number\(age\)/);
  assert.match(app, /r\.weaningWeight=Number\(weight\)/);
  assert.doesNotMatch(app, /renderWeaning\(/, 'no separate weaning dashboard renderer');
  assert.match(app, /<b>العمر عند الفطام:<\/b>/);
  assert.match(app, /<b>الوزن عند الفطام:<\/b>/);
});

test('dev160 weaning details are displayed at the top of the rabbit record and use English digits', () => {
  const detailStart = app.indexOf('function detail(r)');
  const detailHtml = app.slice(detailStart, app.indexOf('showAppDialog($(' + "'detailDialog'" + ')', detailStart));
  assert.ok(detailHtml.indexOf('تاريخ الميلاد') < detailHtml.indexOf('id="weanForm"'));
  assert.ok(detailHtml.indexOf('id="weanForm"') < detailHtml.indexOf('ملاحظات'));
  assert.match(detailHtml, /id="weanAge" type="text"[^>]*dir="ltr" lang="en"/);
  assert.match(detailHtml, /id="weanWeight" type="text"[^>]*dir="ltr" lang="en"/);
  assert.match(app, /input\.value=input\.value\.replace\(\/\[٠-٩۰-۹\]\/g/);
  assert.ok(html.includes('dir="ltr" lang="en"'));
});

test('dev160 refreshes the independent offline cache namespace', () => {
  assert.ok(sw.includes("const CACHE_NAME = `${CACHE_PREFIX}v210-dev160-gemini`;"));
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

test('weaning fields apply to B kits and converted B rabbits, not existing adult rabbits', () => {
  const vm = require('node:vm');
  const match = app.match(/function isWeaningRecord\(r\)\{[^}]+\}/);
  assert.ok(match, 'weaning eligibility rule exists');
  const eligible = vm.runInNewContext('(' + match[0].replace('function isWeaningRecord(r)', 'function(r)') + ')');
  assert.equal(eligible({id:'B24'}), true, 'current B kit is eligible from now on');
  assert.equal(eligible({id:'M24', previousIds:['B24']}), true, 'converted B kit keeps access to weaning data');
  assert.equal(eligible({id:'F25', previousIds:['B25'], weaningAge:35, weaningWeight:650}), true, 'saved weaning values remain eligible after conversion');
  assert.equal(eligible({id:'M1'}), false, 'existing adult rabbit is excluded');
  assert.equal(eligible({id:'F2', litterId:'old-litter'}), false, 'legacy adult without a B identifier is excluded');
});

test('dev160 exposes weaning age and weight in the upper kit edit fields and preserves them through sex conversion', () => {
  for (const id of ['rabbitWeaningFields', 'rabbitWeaningAge', 'rabbitWeaningWeight']) assert.ok(html.includes('id="' + id + '"'), id + ' exists in the rabbit edit dialog');
  assert.match(app, /rabbitWeaningFields.*isWeaningRecord\(r\)/);
  assert.match(app, /readWeaningFormValues\(existingForWeaning/);
  assert.match(app, /Object\.assign\(r,data\)/);
  const vm = require('node:vm');
  const eligibility = app.match(/function isWeaningRecord\(r\)\{[^}]+\}/);
  const reader = app.match(/function readWeaningFormValues\([^\n]+/);
  assert.ok(eligibility && reader, 'eligibility and form-save helpers exist');
  const context = {};
  vm.runInNewContext(eligibility[0] + ';' + reader[0], context);
  for (const rabbit of [{id:'B24'}, {id:'M24',previousIds:['B24']}, {id:'F25',previousIds:['B25']}]) {
    const saved = context.readWeaningFormValues(rabbit, '42', '780');
    assert.equal(saved.weaningAge, 42);
    assert.equal(saved.weaningWeight, 780);
    Object.assign(rabbit, saved);
    assert.equal(rabbit.weaningAge, 42);
    assert.equal(rabbit.weaningWeight, 780);
  }
  assert.deepEqual({...context.readWeaningFormValues({id:'M1'}, '42', '780')}, {});
});
