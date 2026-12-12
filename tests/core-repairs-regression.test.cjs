'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('canceled expected births are removed from active due dates and remain restorable in history', () => {
  const helper = source.match(/^function cancelPendingMatingsForRabbit\([^\n]+$/m)?.[0];
  assert.ok(helper);
  const sandbox = { today: () => '2026-12-12' };
  vm.createContext(sandbox);
  vm.runInContext(helper + '\nthis.cancel = cancelPendingMatingsForRabbit;', sandbox);
  const mating = { id: 'pair-1', female: 'F1', date: '2026-12-11', due: '2027-01-10', done: false };
  const completed = { id: 'pair-2', female: 'F1', date: '2026-10-01', due: '2026-10-31', done: true, actualBirth: '2026-10-30' };
  assert.equal(sandbox.cancel({ id: 'F1' }, 'تم بيعه', '2026-12-12', [mating, completed]), 1);
  assert.equal(mating.due, null);
  assert.equal(mating.cancelledDue, '2027-01-10');
  assert.equal(mating.cancelledAt, '2026-12-12');
  assert.equal(mating.outcome, 'أُلغي بسبب بيع الأنثى');
  assert.equal(completed.actualBirth, '2026-10-30');
  const deathMating = { id: 'pair-death', female: 'F2', due: '2027-02-01', done: false };
  assert.equal(sandbox.cancel({ id: 'F2' }, 'نافق', '2026-12-12', [deathMating]), 1);
  assert.equal(deathMating.due, null);
  assert.equal(deathMating.cancelledDue, '2027-02-01');
  assert.equal(deathMating.outcome, 'أُلغي بسبب نفوق الأنثى');
});

test('backup import validation accepts canceled mating records with preserved dates', () => {
  assert.match(source, /const validCancellation=cancelled&&validDate\(m\.cancelledAt\)&&validDate\(m\.cancelledDue\)/);
  assert.match(source, /m\.due===null\|\|m\.due===m\.cancelledDue/);
  assert.match(source, /'أُلغي بسبب بيع الأنثى','أُلغي بسبب نفوق الأنثى'/);
  assert.match(source, /r\.archived=true;cancelPendingMatingsForRabbit\(r,value,today\(\)\);r\.archiveReason=value/);
  assert.match(source, /selected\.forEach\(r=>\{r\.archived=true;cancelPendingMatingsForRabbit\(r,'تم بيعه',item\.date\)/);
});

test('local M, F and B number sequences advance independently', () => {
  const allocatorStart = source.indexOf('const allRabbitIdentifiers=');
  const allocatorEnd = source.indexOf('const isKitRecord=', allocatorStart);
  const allocatorBlock = source.slice(allocatorStart, allocatorEnd);
  assert.ok(allocatorStart >= 0 && allocatorEnd > allocatorStart && allocatorBlock.includes('function rememberRabbitIdHighWater'));
  const rabbits = [
    { id: 'M6', previousIds: ['M4'] },
    { id: 'F2', previousIds: ['F9'] },
    { id: 'B4', previousIds: [] }
  ];
  const sandbox = { db: { rabbits, rabbitIdCounters: {} } };
  vm.createContext(sandbox);
  vm.runInContext(allocatorBlock + '\nthis.api={latestUsedSerial,nextLocalRabbitIds};', sandbox);
  assert.equal(sandbox.api.latestUsedSerial('M'), 6);
  assert.equal(sandbox.api.latestUsedSerial('F'), 9);
  assert.equal(sandbox.api.latestUsedSerial('B'), 4);
  assert.deepEqual(Array.from(sandbox.api.nextLocalRabbitIds('M', 1)), ['M7']);
  assert.deepEqual(Array.from(sandbox.api.nextLocalRabbitIds('F', 1)), ['F10']);
  assert.deepEqual(Array.from(sandbox.api.nextLocalRabbitIds('B', 1)), ['B5']);
});

test('last assigned ID displays the actual latest record, not the largest number across sexes', () => {
  const helper = source.match(/^const latestAssignedRabbitId=rabbits=>\{[\s\S]*?^\};/m)?.[0];
  assert.ok(helper);
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(helper + '\nthis.latest=latestAssignedRabbitId;', sandbox);
  const rabbits = [
    { id: 'M99', idAssignedAt: '2026-12-10T10:00:00Z' },
    { id: 'F2', idAssignedAt: '2026-12-12T10:00:00Z' },
    { id: 'B45', idAssignedAt: '2026-12-11T10:00:00Z' }
  ];
  assert.equal(sandbox.latest(rabbits), 'F2');
});

test('overdue pending births remain counted until birth or cancellation', () => {
  assert.match(source, /\$\('dueCount'\)\.textContent=pending\.filter\(m=>m\.outcome!=='لم يحدث حمل'\)\.length/);
  assert.match(source, /\['الولادات المتوقعة',pending\.filter\(m=>m\.outcome!=='لم يحدث حمل'\)\.length,null\]/);
  assert.doesNotMatch(source, /pending\.filter\(m=>m\.outcome!=='لم يحدث حمل'&&m\.due>=today\(\)\)/);
});

test('sex-identified offspring leave the active B-kit list and count while keeping lineage', () => {
  assert.match(source, /const isKitRecord=r=>Boolean\(r&&\/\^B\\d\+\$\//);
  assert.match(source, /const young=db\.rabbits\.filter\(r=>isKitRecord\(r\)&&!r\.archived\)/);
  assert.match(source, /\['الصغار',a\.filter\(isKitRecord\)\.length,'kits'\]/);
  assert.match(source, /replaceRabbitId\(r\.id,nextId\);r\.id=nextId/);
  assert.match(source, /r\.previousIds=\[\.\.\.\(r\.previousIds\|\|\[\]\),r\.id\]/);
  assert.match(source, /parentIds\?\.mother===oldId/);
});

test('startup migration converts known-sex active B kits and preserves family links', async () => {
  const helper = source.match(/^async function migrateSexIdentifiedKitIds\(\)\{[\s\S]*?^\}/m)?.[0];
  assert.ok(helper);
  const db = { rabbits: [
    { id: 'B50', name: 'B50', sex: 'ذكر', parentIds: { mother: 'F1', father: 'M1' } },
    { id: 'B51', name: 'B51', sex: 'أنثى', parentIds: { mother: 'F1', father: 'M1' } },
    { id: 'B52', name: 'B52', sex: 'غير محدد' },
    { id: 'B53', name: 'B53', sex: 'ذكر', archived: true }
  ], matings: [], litters: [], sales: [], expenses: [] };
  const counters = { M: 8, F: 4 };
  const sandbox = {
    db,
    allocateRabbitIds: async prefix => [prefix + (++counters[prefix])],
    idWasUsed: id => db.rabbits.some(r => r.id === id || (r.previousIds || []).includes(id)),
    replaceRabbitId: (oldId, newId) => db.rabbits.forEach(r => {
      if (r.parentIds?.mother === oldId) r.parentIds.mother = newId;
      if (r.parentIds?.father === oldId) r.parentIds.father = newId;
    }),
    save: () => { sandbox.saved = true; return true; },
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(helper + '\nthis.run=migrateSexIdentifiedKitIds;', sandbox);
  assert.equal(await sandbox.run(), true);
  assert.equal(db.rabbits[0].id, 'M9');
  assert.equal(db.rabbits[1].id, 'F5');
  assert.equal(db.rabbits[2].id, 'B52', 'unknown sex remains a B kit');
  assert.equal(db.rabbits[3].id, 'B53', 'archived records are not renumbered');
  assert.equal(db.rabbits[0].previousIds[0], 'B50');
  assert.equal(db.rabbits[0].parentIds.mother, 'F1');
  assert.equal(sandbox.saved, true);
});

test('active pregnancy totals exclude B-prefixed kits even if legacy sex is female', () => {
  assert.match(source, /rabbits\.filter\(r=>!r\.archived&&!isKitRecord\(r\)&&r\.sex==='أنثى'\)/);
});

test('adult female and male statistics exclude B-prefixed kits until sex conversion', () => {
  assert.match(source, /a\.filter\(r=>!isKitRecord\(r\)&&r\.sex==='أنثى'\)/);
  assert.match(source, /\['الإناث',a\.filter\(r=>!isKitRecord\(r\)&&r\.sex==='أنثى'\)\.length,'female'\]/);
  assert.match(source, /\['الذكور',a\.filter\(r=>!isKitRecord\(r\)&&r\.sex==='ذكر'\)\.length,'male'\]/);
  assert.match(source, /summaryFilter==='female'&&!isKitRecord\(r\)&&r\.sex==='أنثى'/);
  assert.match(source, /summaryFilter==='male'&&!isKitRecord\(r\)&&r\.sex==='ذكر'/);
});

test('dashboard kit card opens the active B records list', () => {
  assert.match(source, /summaryFilter==='kits'&&isKitRecord\(r\)/);
  assert.match(source, /function activateSummary\(card\)[\s\S]*?\['all','female','male','kits'\]\.includes\(kind\)/);
});

test('farm page uses grass green while weight and cage fields retain their labels', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(css, /body\{[^}]*background:linear-gradient\(180deg,#8bc34a 0,#7cb342 240px,#8bc34a 100%\)/);
  assert.match(html, /id="farmWeightValue"[^>]*required><\/label><label class="weight-field-label">رقم القفص<input id="farmWeightCage"[^>]*>/);
  assert.match(html, /id="rabbitCage"[^>]*placeholder="اختياري"/);
  assert.match(html, /id="purchaseRabbitBirth" type="date"/);
  assert.match(html, /id="purchaseRabbitAge" type="text" readonly/);
});

test('repaired app assets and service worker use a fresh cache namespace', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.match(html, /styles\.css\?v=grass-green-20261212/);
  assert.match(html, /app\.js\?v=stats-period-validation-20261212/);
  assert.match(sw, /v180-stats-period-validation-20261212/);
});
