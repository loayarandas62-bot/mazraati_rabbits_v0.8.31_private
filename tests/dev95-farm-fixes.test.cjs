const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const pkg = require('../package.json');

test('dev96 counts unique active rabbits and only unsexed offspring in the kit list', () => {
  assert.equal(pkg.version, '0.8.32-dev.96');
  assert.match(app, /\$\('totalCount'\)\.textContent=active\.length/);
  assert.match(app, /\$\('kitCount'\)\.textContent=active\.filter\(isUnsexedOffspringRecord\)\.length/);
  assert.match(app, /const isUnsexedOffspringRecord=r=>Boolean\(isOffspringRecord\(r\)&&r\.sex==='غير محدد'\)/);
});

test('sold or archived does disappear from due births while active does remain', () => {
  const start = app.indexOf('const isArchivedRabbitRecord=');
  const end = app.indexOf('const latestAssignedRabbitId=', start);
  const context = { db: { rabbits: [
    { id: 'F1', sex: 'أنثى', archived: true, archiveReason: 'تم بيعه' },
    { id: 'F2', sex: 'أنثى', archived: false },
    { id: 'F3', sex: 'أنثى', status: 'تم بيعه' }
  ] } };
  vm.runInNewContext(app.slice(start, end) + ';this.isActiveFemaleMating=isActiveFemaleMating;', context);
  assert.deepEqual([{ female: 'F1' }, { female: 'F2' }, { female: 'F3' }].filter(context.isActiveFemaleMating).map(x => x.female), ['F2']);
});

test('upcoming births count each active doe once and preserve mating history', () => {
  assert.match(app, /const activeFemaleMatings=\(\)=>/);
  assert.match(app, /const upcomingFemaleMatings=\(\)=>activeFemaleMatings\(\)\.filter/);
  assert.match(app, /\$\('dueCount'\)\.textContent=upcomingFemaleMatings\(\)\.length/);
  assert.match(app, /db\.matings\.filter\(m=>m\.female===r\.id\|\|m\.male===r\.id\)/);
});

test('B offspring changes to a unique M or F identifier while retaining its old ID and parentage links', () => {
  assert.match(app, /const desiredPrefix=data\.sex==='ذكر'\?'M':data\.sex==='أنثى'\?'F':'B'/);
  assert.match(app, /r\.previousIds=\[\.\.\.\(r\.previousIds\|\|\[\]\),r\.id\]/);
  assert.match(app, /replaceRabbitId\(r\.id,nextId\);r\.id=nextId/);
  assert.match(app, /function replaceRabbitId\(oldId,newId\)/);
  assert.match(app, /const young=db\.rabbits\.filter\(r=>isUnsexedOffspringRecord\(r\)&&!r\.archived\)/);
});

test('only maternal birth-history date filters are widened; weight fields are not touched', () => {
  assert.match(html, /id="femaleBirthFrom" type="date"/);
  assert.match(html, /id="femaleBirthTo" type="date"/);
  assert.match(css, /#statsPanel #femaleBirthFrom/);
  assert.match(css, /#statsPanel #femaleBirthTo/);
  const dev96Marker = css.indexOf('/* dev96: widen only the maternal birth-history date range');
  assert.notEqual(dev96Marker, -1, 'dev96 CSS section marker must exist');
  const dev96Block = css.slice(dev96Marker);
  assert.doesNotMatch(dev96Block, /weightsPanel|farmWeight/);
  assert.doesNotMatch(css, /#statsPanel input\[type="date"\]/);
});

test('finance date and purchased-rabbit birth date fields remain widened in finance section', () => {
  assert.match(css, /#financePanel #financeDate/);
  assert.match(css, /#financePanel #purchaseRabbitBirth/);
  assert.match(css, /#financeEditDialog #financeEditDate/);
  assert.match(html, /id="purchaseRabbitBirth" type="date"/);
});

test('one sale transaction accepts multiple unique active rabbits and archives every selected rabbit', () => {
  assert.match(html, /id="saleRabbitIds"[^>]*placeholder="M1، F2، B12"/);
  assert.ok(app.includes('split(/[,،;؛\\s]+/)'), 'sale input accepts Arabic and Western separators');
  assert.match(app, /if\(!ids\.length\|\|new Set\(ids\)\.size!==ids\.length\)/);
  assert.match(app, /const selected=ids\.map\(findRabbitByInputId\)/);
  assert.match(app, /selected\.some\(\(r,i\)=>!r\|\|r\.archived\|\|selected\.indexOf\(r\)!==i\)/);
  assert.match(app, /item\.rabbitIds=canonicalIds;db\.sales\.push\(item\)/);
  assert.match(app, /selected\.forEach\(r=>\{r\.archived=true;[\s\S]*?r\.archiveSaleId=item\.id/);
});

test('maternal birth-history search is independent from the farm-wide period search', () => {
  const period = app.slice(app.indexOf('function calculatePeriod()'), app.indexOf('function femaleBirthHistory('));
  const maternal = app.slice(app.indexOf('function searchFemaleBirthHistory()'), app.indexOf('function calculateFinancePeriod()'));
  assert.match(period, /statsFrom/);
  assert.match(period, /db\.litters\.filter/);
  assert.doesNotMatch(period, /femaleBirthSearchId|femaleBirthFrom|femaleBirthTo/);
  assert.match(maternal, /femaleBirthSearchId/);
  assert.match(maternal, /femaleBirthFrom/);
  assert.match(maternal, /femaleBirthTo/);
  assert.match(maternal, /femaleBirthSearchResult/);
  assert.doesNotMatch(maternal, /statsFrom|statsTo|periodStats/);
});

test('rabbit birth-date and computed-age fields are present in production and purchase entry without changing weight fields', () => {
  assert.match(html, /id="rabbitBirth" type="date"/);
  assert.match(html, /id="purchaseRabbitBirth" type="date"/);
  assert.match(app, /العمر \$\{age\(r\.birth\)\}/);
  assert.match(app, /العمر:<\/b> \$\{age\(r\.birth\)\}/);
  assert.match(css, /#financePanel #purchaseRabbitBirth/);
  assert.doesNotMatch(css.slice(css.indexOf('/* dev96: widen only the maternal birth-history date range')), /farmWeightDate|farmWeightValue/);
});

test('finance ledger computes net correctly, handles legacy sales, cents, periods and duplicates', () => {
  const start = app.indexOf('function financeLedger(');
  const end = app.indexOf('const formatDate=', start);
  const context = {
    today: () => '2026-12-10',
    validDate: x => /^\d{4}-\d{2}-\d{2}$/.test(String(x)) && String(x) <= '2026-12-10',
    normalizeDateInput: x => String(x || '')
  };
  vm.runInNewContext(app.slice(start, end) + ';this.financeTotals=financeTotals;', context);
  const sales = [{ id: 'S1', amount: 400.10, date: '2026-12-01' }];
  const expenses = [
    { id: 'E1', amount: 100.05, date: '2026-12-02', kind: 'expense' },
    { id: 'P1', amount: 50, date: '2026-12-05', kind: 'purchase', rabbitId: 'M9' },
    { id: 'S2', amount: 50, date: '2026-12-03', kind: 'sale' },
    { id: 'S1', amount: 400.10, date: '2026-12-04', kind: 'expense' },
    { id: 'F1', amount: 900, date: '2026-12-11', kind: 'expense' }
  ];
  const all = context.financeTotals(sales, expenses);
  assert.equal(all.sales, 450.10);
  assert.equal(all.expenses, 150.05, 'rabbit purchases are included in expenses');
  assert.equal(all.net, 300.05);
  assert.equal(all.duplicateCount, 1);
  const period = context.financeTotals(sales, expenses, '2026-12-02', '2026-12-05');
  assert.equal(period.sales, 50);
  assert.equal(period.expenses, 150.05);
  assert.equal(period.net, -100.05);
});

test('production comparison merges litter records with legacy birth history without double counting', () => {
  assert.match(app, /const history=femaleBirthHistory\(r,db\.litters\)/);
  assert.match(app, /function femaleBirthHistory\(female,litters=\[\]\)/);
});

test('finance audit counts only movements actually included after duplicate suppression', () => {
  const start = app.indexOf('function financeLedger(');
  const end = app.indexOf('const formatDate=', start);
  const context = {
    today: () => '2026-12-10',
    validDate: x => /^\d{4}-\d{2}-\d{2}$/.test(String(x)) && String(x) <= '2026-12-10',
    normalizeDateInput: x => String(x || '')
  };
  vm.runInNewContext(app.slice(start, end) + ';this.financeAudit=financeAudit;', context);
  const audit = context.financeAudit(
    [{ id: 'S1', amount: 100, date: '2026-12-01' }],
    [{ id: 'S1', amount: 100, date: '2026-12-02' }, { id: 'E1', amount: 20, date: '2026-12-03' }]
  );
  assert.equal(audit.sales.included, 1);
  assert.equal(audit.expenses.included, 1);
  assert.equal(audit.duplicateCount, 1);
});
