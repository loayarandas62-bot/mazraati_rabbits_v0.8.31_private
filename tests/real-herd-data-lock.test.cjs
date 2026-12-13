'use strict';

// Permanent guard for Loay's approved real-herd baseline.
// Do not edit/replace this fixture as part of app development.
// Future real-life changes belong in the user's live real registry and backups,
// not in this checked-in baseline file.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const fixturePath = path.join(__dirname, '..', 'data', 'loay-real-herd-2026.json');
const raw = fs.readFileSync(fixturePath);
const herd = JSON.parse(raw.toString('utf8'));
const ids = herd.rabbits.map(r => r.id);

test('approved real-herd baseline stays byte-for-byte unchanged', () => {
  const gitBlobSha = crypto.createHash('sha1')
    .update(Buffer.from('blob ' + raw.length + '\0'))
    .update(raw)
    .digest('hex');
  assert.equal(gitBlobSha, 'd199a9a68de8bf705215cdc2de5de5494997c794',
    'Real-herd baseline was modified. Stop and obtain Loay\'s explicit approval before changing it.');
});

test('real-herd census remains 28 active rabbits: 6 males, 14 females, 8 kits', () => {
  assert.equal(herd.rabbits.length, 28);
  assert.equal(new Set(ids).size, 28, 'Rabbit IDs must remain unique');
  assert.equal(herd.rabbits.filter(r => r.sex === 'ذكر').length, 6);
  assert.equal(herd.rabbits.filter(r => r.sex === 'أنثى').length, 14);
  assert.equal(herd.rabbits.filter(r => r.sex === 'غير محدد').length, 8);
  assert.deepEqual([...ids].sort(), [
    'B30','B31','B32','B33','B34','B35','B36','B37',
    'F1','F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','F13','F14','F15',
    'M1','M2','M3','M5','M6','M7'
  ].sort());
  assert.ok(herd.rabbits.every(r => !r.archived), 'Baseline contains only the 28 currently present rabbits');
});

test('real-herd lineage and reproduction records remain linked', () => {
  assert.equal(herd.matings.length, 7);
  assert.equal(herd.litters.length, 5);
  assert.equal(herd.litters.reduce((sum, litter) => sum + litter.count, 0), 37);
  const expectedByMother = { F1: 9, F2: 4, F3: 11 };
  for (const [mother, count] of Object.entries(expectedByMother)) {
    const children = herd.rabbits.filter(r => r.parentIds?.mother === mother);
    assert.equal(children.length, count, 'Unexpected offspring count for ' + mother);
    assert.ok(children.every(r => r.parentIds?.father === 'M1'),
      'Every recorded offspring of ' + mother + ' must retain father M1');
  }
  assert.equal(herd.rabbits.find(r => r.id === 'M1')?.birth, '2026-02-05');
  assert.equal(herd.rabbits.find(r => r.id === 'M1')?.cage, 'C10');
});
