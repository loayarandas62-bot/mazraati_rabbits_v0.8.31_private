'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
function extract(name, nextMarker) {
  const start = app.indexOf(name);
  assert.notEqual(start, -1, name + ' exists');
  const end = app.indexOf(nextMarker, start);
  assert.notEqual(end, -1, nextMarker + ' exists');
  return app.slice(start, end).trim();
}
const allocation = extract('async function allocateRabbitIds', 'const isKitRecord');
const identity = extract('function createSafeRabbitSyncId', 'const esc=');

function harness(config, session) {
  const calls = [];
  const context = {
    sharedSyncClient: {
      config: () => config,
      session: () => session,
      allocateRabbitIds: async (prefix, count) => { calls.push(['shared-allocate', prefix, count]); if (config.failSharedAllocation) throw Error('network unavailable'); return ['B700']; },
      createRabbitSyncId: () => { calls.push(['shared-identity']); return 'shared-uuid'; }
    },
    nextLocalRabbitIds: (prefix, count) => { calls.push(['local-allocate', prefix, count]); return Array.from({ length: count }, (_, i) => prefix + (i + 1)); },
    createLocalRabbitSyncId: () => { calls.push(['local-identity']); return 'local-uuid'; }
  };
  return { api: vm.runInNewContext(allocation + String.fromCharCode(10) + identity + String.fromCharCode(10) + '({allocateRabbitIds,createSafeRabbitSyncId})', context), calls };
}

test('Mohammad can allocate local offspring IDs with empty, partial, or unauthenticated sync settings', async () => {
  for (const [config, session] of [
    [{}, null],
    [{ url: 'https://example.invalid' }, null],
    [{ url: 'https://example.invalid', anonKey: 'key', farmId: 'farm' }, null]
  ]) {
    const h = harness(config, session);
    assert.deepEqual(Array.from(await h.api.allocateRabbitIds('B', 1)), ['B1']);
    assert.deepEqual(h.calls, [['local-allocate', 'B', 1]]);
    assert.equal(h.api.createSafeRabbitSyncId(), 'local-uuid');
    assert.deepEqual(h.calls.at(-1), ['local-identity']);
  }
});

test('Mohammad uses shared reservation and identity when sync is fully authenticated', async () => {
  const h = harness({ url: 'https://example.invalid', anonKey: 'key', farmId: 'farm' }, { access_token: 'token' });
  assert.deepEqual(Array.from(await h.api.allocateRabbitIds('B', 1)), ['B700']);
  assert.equal(h.api.createSafeRabbitSyncId(), 'shared-uuid');
  assert.deepEqual(h.calls, [['shared-allocate', 'B', 1], ['shared-identity']]);
});

test('Mohammad falls back to local offspring IDs when a saved session exists but shared reservation is unreachable', async () => {
  const config = { url: 'https://example.invalid', anonKey: 'key', farmId: 'farm', failSharedAllocation: true };
  const h = harness(config, { access_token: 'stale-or-offline-token' });
  assert.deepEqual(Array.from(await h.api.allocateRabbitIds('B', 2)), ['B1', 'B2']);
  assert.deepEqual(h.calls, [['shared-allocate', 'B', 2], ['local-allocate', 'B', 2]]);
});

test('Mohammad creates local sync identity when sync configuration access itself fails', () => {
  const result = vm.runInNewContext(identity + String.fromCharCode(10) + 'createSafeRabbitSyncId()', {
    sharedSyncClient: { config: () => { throw Error('storage unavailable'); }, session: () => null },
    createLocalRabbitSyncId: () => 'local-uuid',
    console: { warn: () => {} }
  });
  assert.equal(result, 'local-uuid');
});

test('Mohammad birth form can be submitted directly without selecting a mating', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const formStart = html.indexOf('<form id="birthForm"');
  const formEnd = html.indexOf('</form>', formStart);
  assert.notEqual(formStart, -1);
  const form = html.slice(formStart, formEnd);
  assert.match(form, /id="birthMother"/);
  assert.match(form, /id="birthFather"/);
  assert.doesNotMatch(form, /id="birthMating" required/);
  const handlerStart = app.indexOf("$('birthForm').onsubmit=async e=>");
  const handlerEnd = app.indexOf("\n};", handlerStart);
  assert.notEqual(handlerStart, -1);
  const handler = app.slice(handlerStart, handlerEnd);
  assert.match(handler, /const mother=db\.rabbits\.find/);
  assert.match(handler, /allocateRabbitIds\('B',count\)/);
  assert.doesNotMatch(handler, /if\(!selectedMating\)/);
});


test('Mohammad accepts mating registration and direct birth/litter registration in the same screen', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const matingStart = app.indexOf("$('matingForm').onsubmit=");
  const matingEnd = app.indexOf("$('matingFemale').addEventListener", matingStart);
  assert.ok(matingStart >= 0 && matingEnd > matingStart, 'mating submit handler exists');
  const mating = app.slice(matingStart, matingEnd);
  assert.match(mating, /matingValidation\(female,male,date,db\.rabbits,db\.matings\)/);
  assert.match(mating, /db\.matings\.push\(/);
  assert.match(mating, /if\(save\(\)\)alert\(/);
  assert.match(html, /<form id="matingForm"/);
  assert.match(html, /id="matingFemale"/);
  assert.match(html, /id="matingMale"/);
  assert.match(html, /<form id="birthForm"/);
  assert.match(html, /id="birthSave"[^>]*disabled/);
  assert.match(app, /\$\('birthSave'\)\.disabled=!females\.length/);
  const birthStart = app.indexOf("$('birthForm').onsubmit=async e=>");
  const birthEnd = app.indexOf("\\n};", birthStart);
  const birth = app.slice(birthStart, birthEnd);
  assert.match(birth, /db\.litters\.push\(litter\)/);
  assert.match(birth, /db\.rabbits\.push\(/);
  assert.match(birth, /mother\.birthHistory\.push\(\{date,count,litterId\}\)/);
  assert.match(birth, /if\(!save\(\)\)return/);
  assert.doesNotMatch(birth, /selectedMating|birthMating/);
});
