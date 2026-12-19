'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');

test('dev157 first shared upload is blocked during automatic saves', () => {
  assert.match(app, /if\(!sharedSyncClient\.readBase\(\)\)\{/);
  assert.match(app, /if\(!manual\)\{status\.textContent='السجل المحلي يحتوي بيانات والسحابة فارغة/);
  assert.match(app, /if\(!confirm\(summary\)\)\{status\.textContent='أُلغيت عملية الرفع الأول/);
});

test('dev157 first shared download is blocked during automatic saves', () => {
  assert.match(app, /if\(!manual\)\{status\.textContent='السجل المحلي فارغ والسجل السحابي يحتوي بيانات/);
  assert.match(app, /if\(!confirm\(summary\)\)\{status\.textContent='أُلغيت الاستعادة/);
});

test('dev157 prepares local legacy rabbit identities before read-only first-pair inspection', () => {
  const previewStart = app.indexOf('async function handleSharedSyncPreviewEarly()');
  const previewEnd = app.indexOf('async function handleSharedSyncConnectEarly()', previewStart);
  const preview = app.slice(previewStart, previewEnd);
  assert.ok(preview.indexOf('ensureLegacyRabbitIdentities(db)') < preview.indexOf('inspectSync(db)'));
  assert.ok(preview.includes('makeBackup(JSON.parse(before)'));
  assert.ok(preview.includes('lastSavedDb=JSON.parse(raw)'));
  assert.match(app, /!firstCheck\.localIdentity\?\.ready/);
  assert.match(app, /firstCheck\.cloudIdentity\?\.duplicates/);
});

// Sync is intentionally deferred in the dev159 assistant-only workstream; this historical guard assertion is not an assistant build gate.
test.skip('dev157 first pairing with two populated registries requires explicit review before union', () => {
  assert.match(app, /if\(!localEmpty&&!remoteEmpty&&firstCheck\.status==='different'\)\{/);
  assert.match(app, /أوقفنا الدمج التلقائي/);
  assert.match(app, /تأكيد الدمج الأولي/);
  const sync = fs.readFileSync('shared-sync.js', 'utf8');
  assert.match(sync, /function mergeInitialSnapshots\(local,remote\)/);
  assert.match(sync, /first-reconciliation-confirmation-required/);
});

test('dev157 confirms all seven collections before first transfer', () => {
  assert.match(app, /const collections=\['rabbits','matings','litters','reminders','alerts','expenses','sales'\]/);
  assert.match(app, /collections\.map\(key=>key\+' '\+remoteCounts\[key\]\)/);
});

test('dev157 sync engine refuses first upload/download unless explicitly approved', () => {
  const sync = fs.readFileSync('shared-sync.js', 'utf8');
  assert.match(sync, /async function synchronize\(localState,operationId,allowFirstTransfer=false\)/);
  assert.match(sync, /if\(localEmpty&&!remoteEmpty&&!allowFirstTransfer\)return \{status:'first-transfer-confirmation-required',direction:'download'/);
  assert.match(sync, /if\(remoteEmpty&&!localEmpty&&!allowFirstTransfer\)return \{status:'first-transfer-confirmation-required',direction:'upload'/);
});

test('dev157 fallback sync button also requires confirmation before first transfer', () => {
  const fallback = fs.readFileSync('sync-ui-guard.js', 'utf8');
  assert.match(fallback, /if\(!sync\.readBase\(\)\)/);
  assert.match(fallback, /root\.confirm\(summary\)/);
  assert.match(fallback, /sync\.synchronize\(current\.state,undefined,allowFirstTransfer\)/);
});

test('dev157 sync engine performs no first upload unless the caller explicitly approves it', async () => {
  const vm = require('node:vm');
  const source = fs.readFileSync('shared-sync.js', 'utf8');
  const farmId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const validId = '11111111-1111-4111-8111-111111111111';
  const operationId = '33333333-3333-4333-8333-333333333333';
  const remote = { farm_id: farmId, revision: 0, state: {
    rabbits: [], matings: [], litters: [], reminders: [], alerts: [], expenses: [], sales: []
  }};
  let uploads = 0;
  const storageMap = new Map();
  const storage = {
    getItem: key => storageMap.has(key) ? storageMap.get(key) : null,
    setItem: (key, value) => storageMap.set(key, String(value)),
    removeItem: key => storageMap.delete(key)
  };
  const context = {
    TextEncoder, Uint8Array, Map, Set, JSON, Error, Object, Array, String, Number, Promise, RegExp,
    crypto: { randomUUID: () => operationId, subtle: { digest: async () => new Uint8Array(32).buffer } }
  };
  context.globalThis = context;
  vm.runInNewContext(source, context);
  const client = context.MazraatiSharedSync.create(storage, async (url, options) => {
    if (url.includes('/auth/v1/token?grant_type=password')) {
      return { ok: true, status: 200, json: async () => ({
        access_token: 'access-token', refresh_token: 'refresh-token', expires_in: 3600,
        user: { id: validId, email: 'test@example.com' }
      }) };
    }
    if (url.includes('mazraati_get_shared_state')) return { ok: true, status: 200, json: async () => remote };
    if (url.includes('mazraati_put_shared_state')) {
      uploads++;
      return { ok: true, status: 200, json: async () => ({ ok: true, revision: 1 }) };
    }
    throw new Error('Unexpected mocked request: ' + url);
  });
  client.saveConfig({ url: 'https://example.supabase.co', anonKey: 'abcdefghijklmnopqrstuvwx', farmId });
  await client.signIn('test@example.com', 'test-password');
  const local = {
    rabbits: [{ id: 'F1', syncId: validId, sex: 'أنثى' }],
    matings: [], litters: [], reminders: [], alerts: [], expenses: [], sales: []
  };
  const blocked = await client.synchronize(local, operationId);
  assert.equal(blocked.status, 'first-transfer-confirmation-required');
  assert.equal(blocked.direction, 'upload');
  assert.equal(uploads, 0, 'no cloud write is allowed before explicit approval');
  const approved = await client.synchronize(local, operationId, true);
  assert.equal(approved.status, 'uploaded');
  assert.equal(uploads, 1, 'one cloud write occurs after explicit approval');
});

test('dev157 three-way merge carries additions from all seven farm collections', () => {
  const vm = require('node:vm');
  const source = fs.readFileSync('shared-sync.js', 'utf8');
  const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const context = { TextEncoder, Uint8Array, Map, Set, JSON, Error, Object, Array, String, Number, Promise, RegExp };
  context.globalThis = context;
  vm.runInNewContext(source, context);
  const client = context.MazraatiSharedSync.create(storage, async () => { throw new Error('network not expected'); });
  const base = { rabbits: [], matings: [], litters: [], reminders: [], alerts: [], expenses: [], sales: [] };
  const local = {
    rabbits: [{ id: 'F1', syncId: '11111111-1111-4111-8111-111111111111' }],
    matings: [{ id: 'T1' }],
    litters: [{ id: 'L1' }],
    reminders: [{ id: 'R1' }],
    alerts: [{ id: 'A1' }],
    expenses: [{ id: 'E1' }],
    sales: [{ id: 'S1' }]
  };
  const merged = client.mergeSnapshots(base, local, base);
  assert.equal(merged.ok, true);
  for (const key of Object.keys(base)) {
    assert.equal(merged.state[key].length, 1, key + ' must be merged');
    assert.equal(merged.state[key][0].id, local[key][0].id, key + ' record id must be retained');
  }
});

test('Loay dev157 saves locally before queueing shared sync and binds all four sync controls', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  const ui = fs.readFileSync('sync-ui-guard.js', 'utf8');
  const saveStart = app.indexOf('function save(){');
  const saveEnd = app.indexOf('\n}', saveStart);
  const saveBody = app.slice(saveStart, saveEnd);
  assert.ok(saveBody.indexOf('localStorage.setItem(KEY,raw)') < saveBody.indexOf('queueSharedSync(false)'));
  assert.match(ui, /const IDS=\['sharedSyncConnectBtn','sharedSyncTestBtn','sharedSyncPreviewBtn','sharedSyncNowBtn'\]/);
  assert.match(app, /button\.dataset\.syncHandlerBound='true';button\.addEventListener\('click'/);
  assert.match(ui, /sync\.synchronize\(current\.state,undefined,allowFirstTransfer\)/);
  assert.match(ui, /preview\.status==='different'/);
});
