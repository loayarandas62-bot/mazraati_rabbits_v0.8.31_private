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

function extractImportCode() {
  const readerStart = app.indexOf('async function readBackupFile(file){');
  const handlerStart = app.indexOf("$('restoreInput').onchange=async e=>{", readerStart);
  const handlerEnd = app.indexOf("\n$('backupList').onclick", handlerStart);
  assert.ok(readerStart >= 0 && handlerStart > readerStart && handlerEnd > handlerStart,
    'file reader and import handler exist');
  return app.slice(readerStart, handlerEnd);
}

function importHarness({confirmResult = true, backupError = null, saveResult = true} = {}) {
  const order = [];
  const alerts = [];
  const original = { rabbits: [{ id: 'M001' }], matings: [] };
  const imported = { rabbits: [{ id: 'F002' }], matings: [] };
  const input = { files: [], value: 'selected.json' };
  const sandbox = {
    $: id => id === 'restoreInput' ? input : {},
    window: {},
    JSON,
    FileReader: undefined,
    confirm: () => { order.push('confirm'); return confirmResult; },
    alert: message => alerts.push(message),
    console: { error: () => {} },
    normalizeImported: value => {
      order.push('validate');
      assert.equal(value.rabbits[0].id, imported.rabbits[0].id);
      return value;
    },
    makeBackup: value => {
      order.push('backup');
      assert.equal(value, original);
      if (backupError) throw backupError;
    },
    save: () => { order.push('save'); return saveResult; },
    storageLoadError: null,
    db: original
  };
  vm.runInNewContext(extractImportCode(), sandbox);
  return { sandbox, input, order, alerts, original, imported };
}

test('reset cancellation leaves current records untouched', () => {
  let backedUp = false, cleared = false, saved = false;
  const button = {};
  const sandbox = {
    $: () => button, confirm: () => false,
    makeBackup: () => { backedUp = true; },
    db: { rabbits: [{ id: 'M001' }] },
    fresh: () => { cleared = true; return { rabbits: [] }; },
    save: () => { saved = true; return true; }, alert: () => {}
  };
  vm.runInNewContext(extractResetHandler(), sandbox);
  button.onclick();
  assert.equal(backedUp, false);
  assert.equal(cleared, false);
  assert.equal(saved, false);
  assert.equal(sandbox.db.rabbits.length, 1);
});

test('reset backs up before clearing and saving', () => {
  const order = [], button = {};
  const sandbox = {
    $: () => button, confirm: () => true,
    makeBackup: () => order.push('backup'),
    db: { rabbits: [{ id: 'M001' }] },
    fresh: () => { order.push('fresh'); return { rabbits: [] }; },
    save: () => { order.push('save'); return true; },
    alert: () => order.push('alert')
  };
  vm.runInNewContext(extractResetHandler(), sandbox);
  button.onclick();
  assert.deepEqual(order, ['backup', 'fresh', 'save', 'alert']);
  assert.equal(sandbox.db.rabbits.length, 0);
});

test('backup failure prevents reset and preserves current records', () => {
  const original = { rabbits: [{ id: 'F004' }] }, button = {};
  let saved = false;
  const sandbox = {
    $: () => button, confirm: () => true,
    makeBackup: () => { throw Error('quota'); },
    db: original, fresh: () => ({ rabbits: [] }),
    save: () => { saved = true; return true; }, alert: () => {}
  };
  vm.runInNewContext(extractResetHandler(), sandbox);
  button.onclick();
  assert.equal(sandbox.db, original);
  assert.equal(sandbox.db.rabbits[0].id, 'F004');
  assert.equal(saved, false);
});

test('import cancellation does not back up or replace current data', async () => {
  const h = importHarness({confirmResult: false});
  const source = JSON.stringify(h.imported);
  const file = { text: async () => source };
  h.input.files = [file];
  await h.input.onchange({target: h.input});
  assert.deepEqual(h.order, ['validate', 'confirm']);
  assert.equal(h.sandbox.db, h.original);
  assert.equal(source, JSON.stringify(h.imported));
  assert.equal(h.alerts.length, 0);
});

test('import creates safety backup before saving imported records without modifying source file', async () => {
  const h = importHarness();
  const source = JSON.stringify(h.imported);
  const file = { text: async () => source };
  h.input.files = [file];
  await h.input.onchange({target: h.input});
  assert.deepEqual(h.order, ['validate', 'confirm', 'backup', 'save']);
  assert.equal(h.sandbox.db.rabbits[0].id, 'F002');
  assert.equal(source, JSON.stringify(h.imported));
  assert.equal(h.alerts.length, 1);
  assert.match(h.alerts[0], /تمت الاستعادة بنجاح/);
});

test('import backup failure blocks replacement and save', async () => {
  const h = importHarness({backupError: Error('quota')});
  h.input.files = [{text: async () => JSON.stringify(h.imported)}];
  await h.input.onchange({target: h.input});
  assert.deepEqual(h.order, ['validate', 'confirm', 'backup']);
  assert.equal(h.sandbox.db, h.original);
  assert.equal(h.alerts.length, 1);
  assert.match(h.alerts[0], /فشل الاستيراد/);
});
