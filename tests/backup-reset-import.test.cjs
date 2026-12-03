const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');

function extractResetHandler() {
  const start = app.indexOf("$('resetDataBtn').onclick=()=>{");
  assert.ok(start >= 0, 'reset handler exists');
  const end = app.indexOf("\n};", start);
  assert.ok(end > start, 'reset handler closes');
  return app.slice(start, end + 3);
}

test('reset cancellation leaves current records untouched', () => {
  let backedUp = false;
  let cleared = false;
  let saved = false;
  const alerts = [];
  const sandbox = {
    $: () => ({ onclick: null }),
    confirm: () => false,
    makeBackup: () => { backedUp = true; },
    db: { rabbits: [{ id: 'M001' }] },
    fresh: () => { cleared = true; return { rabbits: [] }; },
    save: () => { saved = true; return true; },
    alert: message => alerts.push(message)
  };
  vm.runInNewContext(extractResetHandler(), sandbox);
  sandbox.$('resetDataBtn').onclick();
  assert.equal(backedUp, false);
  assert.equal(cleared, false);
  assert.equal(saved, false);
  assert.equal(sandbox.db.rabbits.length, 1);
  assert.deepEqual(alerts, []);
});

test('reset creates a safety backup before clearing and saving', () => {
  const order = [];
  const sandbox = {
    $: () => ({ onclick: null }),
    confirm: () => true,
    makeBackup: () => order.push('backup'),
    db: { rabbits: [{ id: 'M001' }] },
    fresh: () => { order.push('fresh'); return { rabbits: [] }; },
    save: () => { order.push('save'); return true; },
    alert: message => order.push('alert')
  };
  vm.runInNewContext(extractResetHandler(), sandbox);
  sandbox.$('resetDataBtn').onclick();
  assert.deepEqual(order, ['backup', 'fresh', 'save', 'alert']);
  assert.deepEqual(sandbox.db.rabbits, []);
});

test('backup failure prevents reset and preserves the current in-memory records', () => {
  const original = { rabbits: [{ id: 'F004' }] };
  let saved = false;
  const sandbox = {
    $: () => ({ onclick: null }),
    confirm: () => true,
    makeBackup: () => { throw new Error('quota'); },
    db: original,
    fresh: () => ({ rabbits: [] }),
    save: () => { saved = true; return true; },
    alert: () => {}
  };
  vm.runInNewContext(extractResetHandler(), sandbox);
  sandbox.$('resetDataBtn').onclick();
  assert.equal(sandbox.db, original);
  assert.equal(sandbox.db.rabbits[0].id, 'F004');
  assert.equal(saved, false);
});

test('file import parses a separate in-memory object and never writes to the selected source file', () => {
  const start = app.indexOf("$('restoreInput').onchange=async e=>{");
  const end = app.indexOf("\n$('backupList').onclick", start);
  assert.ok(start >= 0 && end > start, 'import handler exists');
  const handler = app.slice(start, end);
  assert.match(handler, /JSON\\.parse\\(await readBackupFile\\(file\\)\\)/);
  assert.match(handler, /makeBackup\\(db,'نسخة أمان قبل الاستعادة'\\)/);
  assert.match(handler, /db=imported/);
  assert.doesNotMatch(handler, /file\\.(write|textContent|name)\\s*=/);
  assert.doesNotMatch(handler, /FileSystem\\.writeFile|writeAsText|createWriter/);
});
