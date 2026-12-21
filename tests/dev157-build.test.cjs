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

test('dev160 keeps only the two requested weaning values inside the rabbit record', () => {
  for (const field of ['weanWeight', 'weanAge', 'saveWeaningData']) assert.ok(app.includes(field), field);
  assert.match(app, /weaningWeight/);
  assert.match(app, /r\.weaningAge=Number\(age\)/);
  assert.match(app, /r\.weaningWeight=Number\(weight\)/);
  assert.doesNotMatch(app, /renderWeaning\(/, 'no separate weaning dashboard renderer');
  assert.match(app, /<b>العمر عند الفطام:<\/b>/);
  assert.match(app, /<b>الوزن عند الفطام:<\/b>/);
});

test('sync initialization failures do not prevent settings buttons from binding', () => {
  assert.match(app, /let sharedSyncInitError=null/);
  assert.match(app, /typeof createSyncClient!=='function'/);
  assert.match(app, /const safeFetch=/);
  assert.match(app, /if\(sharedSyncInitError\)throw Error/);
  for (const id of ['sharedSyncConnectBtn', 'sharedSyncTestBtn', 'sharedSyncPreviewBtn', 'sharedSyncNowBtn']) {
    assert.ok(html.includes('id="' + id + '"'), id + ' exists in settings UI');
    assert.ok(app.includes("['" + id + "',"), id + ' has an early click handler');
  }
});

test('shared-sync client initializes before its controls bind and before the rest of app startup', () => {
  const bindAt = app.indexOf("const $=id=>document.getElementById(id);");
  const syncClientInit = app.indexOf('let sharedSyncClient;');
  const firstEarlyListener = app.indexOf("button.addEventListener('click'");
  const lastUiInit = app.indexOf('installPanelCloseButtons();');
  assert.ok(bindAt >= 0 && syncClientInit > bindAt);
  assert.ok(syncClientInit < firstEarlyListener);
  assert.ok(firstEarlyListener < lastUiInit);
  for (const id of ['sharedSyncConnectBtn', 'sharedSyncTestBtn', 'sharedSyncPreviewBtn', 'sharedSyncNowBtn']) {
    assert.ok(app.includes("['" + id + "',"), id + ' early binding');
    assert.ok(!app.includes("$('" + id + "').onclick="), id + ' has no late-only binding');
  }
  assert.match(app, /لم تكتمل تهيئة التطبيق/);
});

test('dev157 refreshes the independent offline cache namespace', () => {
  assert.ok(sw.includes('v211-dev160-weaning-correction'));
});

test('dev157 shared-sync buttons execute their real click handlers in a DOM harness', async () => {
  const vm = require('node:vm');
  const source = fs.readFileSync('app.js', 'utf8');
  const start = source.indexOf('// Bind shared-sync controls immediately, before the rest of app startup.');
  const end = source.indexOf('// Android WebView compatibility:', start);
  assert.ok(start >= 0 && end > start, 'sync handler block is present');
  const ids = [
    'sharedSyncTestBtn', 'sharedSyncPreviewBtn', 'sharedSyncNowBtn',
    'sharedSyncConnectBtn', 'sharedSyncStatus', 'sharedSupabaseUrl',
    'sharedSupabaseAnonKey', 'sharedFarmId', 'sharedSyncEmail',
    'sharedSyncPassword'
  ];
  const elements = Object.fromEntries(ids.map(id => [id, {
    id, value: id === 'sharedSupabaseUrl' ? 'https://farm.supabase.co'
      : id === 'sharedSupabaseAnonKey' ? 'public-anon-key-123456789012345'
      : id === 'sharedFarmId' ? '123e4567-e89b-42d3-a456-426614174000'
      : id === 'sharedSyncEmail' ? 'loay@example.com'
      : id === 'sharedSyncPassword' ? 'test-password' : '',
    disabled: false, textContent: '', listeners: {},
    addEventListener(type, fn) { this.listeners[type] = fn; }
  }]));
  const calls = [];
  const client = {
    saveConfig(value) { calls.push(['saveConfig', value]); },
    async signIn(email, password) { calls.push(['signIn', email, password]); },
    async getState() { calls.push(['getState']); return {state:{rabbits:[{}],matings:[],litters:[]},revision:7}; },
    async inspectSync(state) { calls.push(['inspectSync', state]); return {status:'equal',revision:7,localCounts:{rabbits:1},cloudCounts:{rabbits:1},localIdentity:{missing:0},cloudIdentity:{missing:0}}; },
    async ensureLegacyRabbitIdentities(state) { calls.push(['ensureLegacyRabbitIdentities', state]); return {assigned:0,identity:{ready:true}}; }
  };
  let queued = 0;
  const context = {
    document: { getElementById: id => elements[id] || null },
    $: id => elements[id] || null,
    sharedSyncClient: client, db: {rabbits:[{}]},
    queueSharedSync(manual) { assert.equal(manual, true); queued++; },
    Promise, Error, Array, String
  };
  vm.runInNewContext(source.slice(start, end), context);
  for (const id of ['sharedSyncConnectBtn','sharedSyncTestBtn','sharedSyncPreviewBtn','sharedSyncNowBtn']) {
    assert.equal(typeof elements[id].listeners.click, 'function', id + ' click listener');
  }
  await elements.sharedSyncConnectBtn.listeners.click();
  assert.equal(calls.some(call => call[0] === 'saveConfig'), true);
  assert.equal(calls.some(call => call[0] === 'signIn'), true);
  assert.equal(elements.sharedSyncPassword.value, '');
  await elements.sharedSyncTestBtn.listeners.click();
  assert.match(elements.sharedSyncStatus.textContent, /نجح الاتصال/);
  await elements.sharedSyncPreviewBtn.listeners.click();
  assert.match(elements.sharedSyncStatus.textContent, /مطابق/);
  elements.sharedSyncNowBtn.listeners.click();
  assert.equal(queued, 1);
  for (const id of ['sharedSyncConnectBtn','sharedSyncTestBtn','sharedSyncPreviewBtn']) assert.equal(elements[id].disabled, false);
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
  assert.equal(eligible({id:'F2', litterId:'old-litter'}), true, 'a kit linked to a litter remains eligible even if its current ID changed');
});

test('dev160 keeps weaning values read-only in the rabbit details row and editable only in the lower weaning log', () => {
  const detailStart = app.indexOf('function detail(r)');
  const detailHtml = app.slice(detailStart, app.indexOf("showAppDialog($('detailDialog')", detailStart));
  assert.match(detailHtml, /<b>العمر عند الفطام:<\/b>/);
  assert.match(detailHtml, /<b>الوزن عند الفطام:<\/b>/);
  assert.ok(detailHtml.indexOf('تاريخ الميلاد') < detailHtml.indexOf('العمر عند الفطام'));
  assert.ok(detailHtml.indexOf('العمر عند الفطام') < detailHtml.indexOf('ملاحظات'));
  assert.ok(detailHtml.indexOf('ملاحظات') < detailHtml.indexOf('id="weanForm"'));
  assert.match(detailHtml, /id="weanAge" type="text"[^>]*dir="ltr" lang="en"/);
  assert.match(detailHtml, /id="weanWeight" type="text"[^>]*dir="ltr" lang="en"/);
  assert.match(detailHtml, /id="weanDate" type="date"[^>]*required/);
  assert.match(app, /r\.weaningDate=date/);
  assert.match(app, /function normalizeEnglishDigits\(root\)/);
  assert.match(app, /const toEnglishDigits=value=>/);
  assert.match(detailHtml, /id="saveWeaningData"/);
  assert.doesNotMatch(detailHtml, /id="rabbitWeaning(?:Fields|Age|Weight)"/, 'no upper editable weaning fields');
  assert.match(app, /if\(save\(\)\)\{detail\(db\.rabbits\.find\(item=>item\.id===r\.id\)\|\|r\);return true\}/);
  assert.match(app, /function isWeaningRecord\(r\)/);
});
