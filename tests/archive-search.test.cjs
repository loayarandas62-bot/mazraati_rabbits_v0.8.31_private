const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const helper = app.match(/const normalizeRabbitLookup=value=>[^;]+;/)?.[0];
assert.ok(helper, 'rabbit lookup normalizer exists');
const context = {};
vm.createContext(context);
vm.runInContext(helper + '\nthis.normalizeRabbitLookup=normalizeRabbitLookup;', context);

test('Arabic and Persian digits normalize to Western digits for archive lookup', () => {
  assert.equal(context.normalizeRabbitLookup('٦'), '6');
  assert.equal(context.normalizeRabbitLookup('۶'), '6');
  assert.equal(context.normalizeRabbitLookup('F٠٠٦'), 'F6');
});

test('archive search uses normalized query and includes archive metadata', () => {
  assert.match(app, /function renderArchive\(\)\{const q=normalizeRabbitLookup/);
  assert.match(app, /r\.archiveDate,r\.archiveSaleId/);
  assert.match(app, /const sale=r\.archiveSaleId\?db\.sales\.find\(s=>s\.id===r\.archiveSaleId\):null/);
  assert.match(app, /مبلغ البيع المسجل:.*تاريخ البيع:/);
  assert.match(app, /normalizeRabbitLookup\(v\)\.includes\(q\)/);
});


test('archive return and backup restore buttons have distinct explicit labels', () => {
  assert.match(app, /data-restore="\$\{r\.id\}">إرجاع للقطيع<\/button>/);
  assert.match(app, /data-backup-restore="\$\{esc\(b\.id\)\}">استعادة النسخة<\/button>/);
  assert.match(app, /استعادة هذه النسخة/);
  assert.match(app, /استعادة \$\{targets\.length\} أرنباً/);
});
