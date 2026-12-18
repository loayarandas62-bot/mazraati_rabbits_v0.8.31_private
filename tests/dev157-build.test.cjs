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

// Accept the dedicated sync-hotfix cache namespace used by this diagnostic branch.
test('shared-sync controls receive click listeners before application initialization', () => {
  const bindAt = app.indexOf("const $=id=>document.getElementById(id);");
  const firstEarlyListener = app.indexOf("button.addEventListener('click'");
  const syncClientInit = app.search(/(?:let|const|var) sharedSyncClient/);
  const lastUiInit = app.indexOf('installPanelCloseButtons();');
  assert.ok(bindAt >= 0 && firstEarlyListener > bindAt);
  assert.ok(firstEarlyListener < syncClientInit);
  assert.ok(firstEarlyListener < lastUiInit);
  for (const id of ['sharedSyncConnectBtn', 'sharedSyncTestBtn', 'sharedSyncPreviewBtn', 'sharedSyncNowBtn']) {
    assert.ok(app.includes("['" + id + "',"), id + ' early binding');
    assert.ok(!app.includes("$('" + id + "').onclick="), id + ' has no late-only binding');
  }
  assert.match(app, /لم تكتمل تهيئة التطبيق/);
});

test('dev157 keeps sync initialization failures from aborting app startup', () => {
  assert.match(app, /let sharedSyncInitError=null/);
  assert.match(app, /typeof createSyncClient!=='function'/);
  assert.match(app, /const safeFetch=\(\.\.\.args\)=>/);
  assert.match(app, /if\(sharedSyncInitError\)throw Error/);
  assert.match(app, /sharedSyncClient=\{/);
});

test('dev157 refreshes the independent offline cache namespace', () => {
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v19[67]-dev157-(?:loay-final|mohammad-final|sync-hotfix)`/);
});


test('dev157 shared-sync buttons execute their real click handlers in a DOM harness', async () => {
  const vm = require('node:vm');
  const source = fs.readFileSync('app.js', 'utf8');
  const start = source.indexOf('// Bind shared-sync controls before the rest of app startup.');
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
    async inspectSync(state) { calls.push(['inspectSync', state]); return {status:'equal',revision:7,localCounts:{rabbits:1},cloudCounts:{rabbits:1},localIdentity:{missing:0},cloudIdentity:{missing:0}}; }
  };
  let queued = 0;
  const context = {
    document: { getElementById: id => elements[id] || null },
    $: id => elements[id] || null,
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


test('dev157 sync buttons work with the real sync client and mocked Supabase HTTP', async () => {
  const vm = require('node:vm');
  const crypto = require('node:crypto').webcrypto;
  const syncSource = fs.readFileSync('shared-sync.js', 'utf8');
  const appSource = fs.readFileSync('app.js', 'utf8');
  const syncStart = appSource.indexOf('// Bind shared-sync controls before the rest of app startup.');
  const syncEnd = appSource.indexOf('// Android WebView compatibility:', syncStart);
  assert.ok(syncStart >= 0 && syncEnd > syncStart);

  class MemoryStorage {
    constructor() { this.values = new Map(); }
    getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
    setItem(key, value) { this.values.set(key, String(value)); }
    removeItem(key) { this.values.delete(key); }
  }
  const storage = new MemoryStorage();
  const farmId = '123e4567-e89b-42d3-a456-426614174000';
  const emptyState = { rabbits: [], matings: [], litters: [], reminders: [], alerts: [], expenses: [], sales: [] };
  const requests = [];
  const fetcher = async (url, options = {}) => {
    requests.push({ url, options });
    const body = String(url).includes('/auth/v1/token')
      ? { access_token: 'access-token', refresh_token: 'refresh-token', user: { id: 'user-1', email: 'loay@example.com' }, expires_in: 3600 }
      : { farm_id: farmId, revision: 0, state: emptyState };
    return { ok: true, status: 200, json: async () => body };
  };
  const ids = [
    'sharedSyncTestBtn', 'sharedSyncPreviewBtn', 'sharedSyncNowBtn',
    'sharedSyncConnectBtn', 'sharedSyncStatus', 'sharedSupabaseUrl',
    'sharedSupabaseAnonKey', 'sharedFarmId', 'sharedSyncEmail',
    'sharedSyncPassword'
  ];
  const elements = Object.fromEntries(ids.map(id => [id, {
    id, value: id === 'sharedSupabaseUrl' ? 'https://farm.supabase.co'
      : id === 'sharedSupabaseAnonKey' ? 'public-anon-key-123456789012345'
      : id === 'sharedFarmId' ? farmId
      : id === 'sharedSyncEmail' ? 'loay@example.com'
      : id === 'sharedSyncPassword' ? 'test-password' : '',
    disabled: false, textContent: '', listeners: {},
    addEventListener(type, fn) { this.listeners[type] = fn; }
  }]));
  let queued = 0;
  const context = {
    globalThis: null, crypto, TextEncoder, Uint8Array, Date, Math, JSON, Promise,
    document: { getElementById: id => elements[id] || null },
    $: id => elements[id] || null,
    localStorage: storage, fetch: fetcher,
    db: emptyState,
    queueSharedSync(manual) { assert.equal(manual, true); queued++; return Promise.resolve(); }
  };
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(syncSource, context);
  context.sharedSyncClient = context.MazraatiSharedSync.create(storage, fetcher);
  vm.runInContext(appSource.slice(syncStart, syncEnd), context);

  await elements.sharedSyncConnectBtn.listeners.click();
  assert.match(elements.sharedSyncStatus.textContent, /نجح تسجيل الدخول/);
  assert.equal(elements.sharedSyncPassword.value, '');
  await elements.sharedSyncTestBtn.listeners.click();
  assert.match(elements.sharedSyncStatus.textContent, /نجح الاتصال وقراءة السجل المشترك/);
  await elements.sharedSyncPreviewBtn.listeners.click();
  assert.match(elements.sharedSyncStatus.textContent, /مطابق/);
  await elements.sharedSyncNowBtn.listeners.click();
  assert.equal(queued, 1);
  assert.equal(requests.filter(x => x.url.includes('/auth/v1/token')).length, 1);
  assert.equal(requests.filter(x => x.url.includes('/rpc/mazraati_get_shared_state')).length, 2);
  assert.equal(requests.some(x => x.url.includes('/rpc/mazraati_put_shared_state')), false);
  for (const id of ['sharedSyncConnectBtn', 'sharedSyncTestBtn', 'sharedSyncPreviewBtn']) {
    assert.equal(elements[id].disabled, false);
  }
});
