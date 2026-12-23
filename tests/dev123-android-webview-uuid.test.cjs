const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const source = fs.readFileSync(path.resolve(__dirname, '..', 'shared-sync.js'), 'utf8');
const helper = source.match(/function secureUuid\(\)\{[\s\S]*?\n  \}/)?.[0];

test('secure UUID generation falls back to cryptographic getRandomValues when randomUUID is absent', () => {
  assert.ok(helper, 'secureUuid helper exists');
  const uuid = vm.runInNewContext(`
    const root = { crypto: { getRandomValues(bytes) { for (let i=0;i<bytes.length;i++) bytes[i]=i; return bytes; } } };
    ${helper}
    secureUuid()
  `);
  assert.match(uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});

test('native randomUUID remains preferred when available', () => {
  const uuid = vm.runInNewContext(`
    const root = { crypto: { randomUUID() { return '11111111-2222-4333-8444-555555555555'; }, getRandomValues() { throw Error('fallback should not run'); } } };
    ${helper}
    secureUuid()
  `);
  assert.equal(uuid, '11111111-2222-4333-8444-555555555555');
});

test('rabbit sync identities use the same secure UUID compatibility helper', () => {
  assert.match(source, /function createRabbitSyncId\(\)\{return secureUuid\(\)\}/);
  assert.doesNotMatch(source, /function createRabbitSyncId\(\)\{[\s\S]*?randomUUID/);
});
