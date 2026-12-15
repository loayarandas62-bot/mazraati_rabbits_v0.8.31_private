// Keep dev61 workflow assertions aligned with the packaged native voice bridge.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');
const pkg = require('../package.json');
const androidWorkflow = fs.readFileSync('.github/workflows/android-apk.yml', 'utf8');

test('mating records no longer expose unnecessary pregnancy-check status controls', () => {
  assert.doesNotMatch(app, /data-mating-status|تحديث الحالة/);
  assert.match(app, /findReplaceableMating\(female,db\.matings\)/);
  assert.match(app, /هل أنت متأكد من استبدال تاريخ التزاوج القديم/);
  assert.match(app, /existing\.history\.push/);
  assert.doesNotMatch(app, /data-mating-no-pregnancy|<button[^>]*>لم يحدث حمل/);
  assert.match(app, /data-edit-mating/);
  assert.match(app, /function openMatingDateEditor\(matingId\)/);
});

test('archive is restricted to sale or death and keeps prior status and cage for restoration', () => {
  assert.match(app, /!\['تم بيعه','نافق'\]\.includes\(value\)/);
  assert.match(app, /r\.statusBeforeArchive=r\.status/);
  assert.match(app, /item\.status=item\.statusBeforeArchive\|\|'سليم'/);
  assert.match(app, /r\.cageBeforeArchive=r\.cage;r\.cage=''/);
});

test('failed save rolls in-memory data back to the last successfully saved snapshot', () => {
  assert.match(app, /lastSavedDb=JSON\.parse\(JSON\.stringify\(db\)\)/);
  assert.match(app, /db=JSON\.parse\(JSON\.stringify\(lastSavedDb\)\)/);
});

test('migration and app scripts do not redeclare top-level lexical bindings', () => {
  const migration = fs.readFileSync('floot-migration.js', 'utf8');
  const main = fs.readFileSync('app.js', 'utf8');
  assert.doesNotThrow(() => new vm.Script(`${migration}\n;\n${main}`, { filename: 'browser-classic-scripts.js' }));
});

test('dev101 keeps the isolated-data package identity and refreshes the purple app cache', () => {
  assert.ok(['0.8.40-dev.128','0.8.41-dev.129','0.8.41-dev.132','0.8.41-dev.134','0.8.41-dev.136','0.8.42-dev.137','0.8.43-dev.138','0.8.43-dev.139','0.8.44-dev.140','0.8.45-dev.142','0.8.46-dev.145'].includes(pkg.version));
  assert.equal(pkg.dependencies['@capacitor/filesystem'], '^7.0.1');
  assert.equal(pkg.dependencies['@capacitor/share'], '^7.0.1');
  assert.match(sw, /CACHE_NAME.*v194-dev145-archive-recovery/);
});

test('dev61 uses a separate package id so dev5 remains installed and its JSON backup can be transferred', () => {
  const capacitor = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  assert.ok(['com.mazraati.rabbits.dev128','com.mazraati.rabbits.dev129','com.mazraati.rabbits.dev132','com.mazraati.rabbits.dev134','com.mazraati.rabbits.dev136','com.mazraati.rabbits.dev137','com.mazraati.rabbits.dev138','com.mazraati.rabbits.dev139','com.mazraati.rabbits.dev140','com.mazraati.rabbits.loay','com.mazraati.rabbits.mohammed'].includes(capacitor.appId));
  assert.ok(['مزرعة لؤي','مزرعة محمد'].includes(capacitor.appName));
  assert.ok(androidWorkflow.includes('com\\.mazraati\\.rabbits\\.v2'));
  assert.match(androidWorkflow, /applicationId/);
  assert.match(app, /async function exportBackup/);
  assert.match(app, /function normalizeImported/);
  assert.ok(app.includes('JSON.parse(await readBackupFile(file))'));
  assert.match(fs.readFileSync('index.html', 'utf8'), /id="importBackupBtn"/);
});


test('test-data reset requires confirmation, backs up first, and clears only app records', () => {
  assert.match(app, /\$\('resetDataBtn'\)\.onclick/);
  assert.match(app, /نسخة أمان قبل مسح السجل التجريبي/);
  assert.match(app, /if\(!confirm\(/);
  assert.match(app, /db=fresh\(\)/);
  assert.match(app, /if\(save\(\)\)alert\('تم مسح السجل التجريبي فقط؛ السجل الحقيقي لم يتغير\.'/);
  assert.match(fs.readFileSync('index.html', 'utf8'), /id="resetDataBtn"/);
  assert.match(fs.readFileSync('index.html', 'utf8'), /بيانات مزرعتك الحقيقية محفوظة في مساحة منفصلة/);
});

test('corrupt local storage is preserved and blocks all writes instead of silently starting over', () => {
  assert.match(app, /const CORRUPT_KEY=IS_DEMO_MODE\?'mazraati_rabbits_demo_corrupt_recovery_v1':'mazraati_rabbits_corrupt_recovery_v1'/);
  assert.match(app, /storageLoadError=err/);
  assert.match(app, /localStorage\.setItem\(CORRUPT_KEY,raw\)/);
  assert.match(app, /if\(storageLoadError\)\{alert\(/);
  assert.match(app, /!storageLoadError&&localStorage\.getItem\(KEY\)/);
});


test('Android workflow builds the stable-signed dev61 package and verifies its certificate', () => {
  assert.ok(androidWorkflow.includes('push:'));
  assert.ok(androidWorkflow.includes('signing/mazraati-debug.keystore'));
  assert.ok(androidWorkflow.includes('keytool -printcert -jarfile'));
  assert.ok(androidWorkflow.includes('C3:98:F9:13:C1:92:4B:21:92:56:57:1D:46:D8:59:AF:33:F5:E5:04:8D:B0:CA:62:40:98:6B:1E:02:02:9C:86'));
  assert.ok(androidWorkflow.includes('uses: actions/checkout@v4'));
  assert.ok(androidWorkflow.includes('0.8.32-dev.61'));
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /id="speakerBtn"/);
  const voiceBridge = fs.readFileSync('voice-bridge.js', 'utf8');
  assert.match(voiceBridge, /window\.MazraatiSpeechRecognition/);
  assert.match(voiceBridge, /window\.MazraatiTextToSpeech/);
  assert.match(androidWorkflow, /npm run check/);
  assert.match(androidWorkflow, /assembleDebug/);
  assert.match(androidWorkflow, /upload-artifact@v4/);
});

test('backup details preview metadata and totals without performing restoration', () => {
  assert.match(app, /function backupStats\(data\)/);
  assert.match(app, /function showBackupDetails\(id\)/);
  assert.match(app, /backupDetailTitle/);
  assert.match(app, /إجمالي سجلات الأرانب/);
  assert.match(app, /الأرانب النشطة/);
  assert.match(app, /الأرانب في الأرشيف/);
  assert.match(app, /إجمالي المبيعات/);
  assert.match(app, /إجمالي المصاريف/);
  assert.match(app, /الصافي/);
  assert.match(app, /data-backup-details=/);
  assert.match(app, /data-backup-restore=/);
  assert.match(app, /\$\('closeBackupDetail'\)\.onclick/);
  assert.match(fs.readFileSync('index.html', 'utf8'), /id="backupDetailDialog"/);
});

test('every section panel receives a fixed X return button to the home dashboard', () => {
  assert.match(app, /function installPanelCloseButtons\(\)/);
  assert.match(app, /panel\.querySelector\('\.section-head'\)/);
  assert.match(app, /button\.className='panel-close'/);
  assert.match(app, /button\.setAttribute\('aria-label','العودة للرئيسية'\)/);
  assert.match(app, /button\.addEventListener\('click',\(\)=>activateTab\('home'\)\)/);
  assert.match(fs.readFileSync('styles.css', 'utf8'), /\.panel-close\{position:fixed/);
  const html = fs.readFileSync('index.html', 'utf8');
  assert.equal((html.match(/class="panel(?: hidden)?"/g) || []).length >= 10, true);
});

test('microphone is in the top bar and cannot regress to a floating screen overlay', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /class=\"assistant-action voice-control-btn\"/);
  assert.doesNotMatch(html, /class=\"voice-fab\"/);
});


test('real registry has no bundled fixture and switching never imports over saved records', () => {
  const start = app.indexOf('async function switchFarmDataMode()');
  const end = app.indexOf("setDateFieldValue($('farmWeightDate'),today());", start);
  assert.ok(start >= 0 && end > start);
  const handler = app.slice(start, end);
  assert.match(handler, /localStorage\.getItem\(REAL_DATA_KEY\)/);
  assert.match(handler, /localStorage\.getItem\(DEMO_DATA_KEY\)/);
  assert.match(handler, /DATA_MODE\.switchMode\(localStorage,targetMode\)/);
  assert.doesNotMatch(handler, /migrateLegacyDemo|setItem\(REAL_DATA_KEY/);
  assert.equal(fs.readFileSync('scripts/sync-www.cjs', 'utf8').includes("'data/loay-real-herd-2026.json'"), false);
  assert.doesNotMatch(fs.readFileSync('sw.js', 'utf8'), /loay-real-herd-2026/);
});

test('one sale transaction can archive multiple distinct active rabbits atomically', () => {
  assert.match(fs.readFileSync('index.html', 'utf8'), /id="saleRabbitIds"/);
  assert.match(app, /const ids=parseIds\(\$\('saleRabbitIds'\)\.value\)/);
  assert.match(app, /if\(!ids\.length\|\|new Set\(ids\)\.size!==ids\.length\)/);
  assert.match(app, /selected\.some\(\(r,i\)=>!r\|\|r\.archived\|\|selected\.indexOf\(r\)!==i\)/);
  assert.match(app, /item\.rabbitIds=canonicalIds;db\.sales\.push\(item\)/);
  assert.doesNotMatch(app, /prompt\('أدخل أرقام الأرانب المباعة/);
});

test('restoring a sold rabbit cancels the linked batch sale and restores the whole batch', () => {
  assert.match(app, /const sale=r\.archiveSaleId\?db\.sales\.find/);
  assert.match(app, /const ids=sale&&Array\.isArray\(sale\.rabbitIds\)/);
  assert.match(app, /if\(sale\)db\.sales=db\.sales\.filter/);
  assert.match(app, /targets\.forEach\(item=>\{item\.archived=false/);
  assert.match(app, /delete item\.archiveSaleId;delete item\.archiveDate/);
});


test('backup import reads files with File.text and falls back to FileReader for Android WebView compatibility', async () => {
  const start = app.indexOf('async function readBackupFile(file)');
  const end = app.indexOf("$('restoreInput').onchange", start);
  assert.ok(start >= 0 && end > start, 'backup file reader helper exists before the import handler');
  assert.match(app.slice(end, end + 500), /JSON\.parse\(await readBackupFile\(file\)\)/);
  const sandbox = {
    FileReader: class {
      readAsText(file) { this.result = file.mockText; this.onload(); }
    }
  };
  vm.runInNewContext(app.slice(start, end) + '\nthis.readBackupFile = readBackupFile;', sandbox);
  assert.equal(await sandbox.readBackupFile({ text: async () => '{"rabbits":[]}' }), '{"rabbits":[]}');
  assert.equal(await sandbox.readBackupFile({ mockText: '{"matings":[]}' }), '{"matings":[]}');
});


test('main summary shows archived rabbits separately and the latest used identifier including archived records', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /id="archivedCount"/);
  assert.match(html, /id="lastUsedId"/);
  assert.match(app, /\$\('archivedCount'\)\.textContent=db\.rabbits\.filter\(r=>r\.archived\)\.length/);
  assert.match(app, /const latestAssignedRabbitId=rabbits=>/);
  assert.match(app, /\$\('lastUsedId'\)\.textContent=latestAssignedRabbitId\(db\.rabbits\)/);
});


test('editing linked sale and purchase records updates rabbit IDs and quantities without deleting rabbit records', () => {
  assert.match(app, /function parseFinanceRabbitIds/);
  assert.match(app, /function restoreSaleRabbit/);
  assert.match(app, /function editFinanceRecord/);
  assert.match(app, /oldIds\.filter\(id=>!nextSet\.has\(id\)\)/);
  assert.match(app, /nextIds\.forEach\(id=>\{const rabbit=db\.rabbits\.find\(r=>r\.id===id\)/);
  assert.match(app, /ستبقى السجلات التي أزلتها محفوظة في القطيع/);
  assert.match(app, /editFinanceRecord\(item,edit\.dataset\.financeKind\)/);
});


test('linked finance edits validate new identifiers, restore removed sale rabbits, and preserve removed purchase rabbits', () => {
  assert.match(app, /function editFinanceRecord/);
  assert.match(app, /nextIds\.some\(id=>!oldIds\.includes\(id\)&&idWasUsed\(id\)\)/);
  assert.match(app, /oldIds\.filter\(id=>!nextSet\.has\(id\)\)/);
  assert.match(app, /restoreSaleRabbit\(rabbit\)/);
  assert.match(app, /delete rabbit\.purchaseFinanceId;delete rabbit\.purchaseDate/);
  assert.match(app, /ستبقى السجلات التي أزلتها محفوظة في القطيع/);
});


test('dev100 Loay branch has Palestinian branding and a separate Android identity', () => {
  const capacitor = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const partnerWorkflow = fs.readFileSync('.github/workflows/dev100-loay-grass-green.yml', 'utf8');
  assert.ok(['com.mazraati.rabbits.dev128','com.mazraati.rabbits.dev129','com.mazraati.rabbits.dev132','com.mazraati.rabbits.dev134','com.mazraati.rabbits.dev136','com.mazraati.rabbits.dev137','com.mazraati.rabbits.dev138','com.mazraati.rabbits.dev139','com.mazraati.rabbits.dev140','com.mazraati.rabbits.loay','com.mazraati.rabbits.mohammed'].includes(capacitor.appId));
  assert.ok(['مزرعة لؤي','مزرعة محمد'].includes(capacitor.appName));
  assert.match(partnerWorkflow, /com\\.mazraati\\.rabbits\\.v2/);
  assert.match(partnerWorkflow, /0\.8\.32-dev\.100-grass-green/);
  assert.match(partnerWorkflow, /mazraati-rabbits-dev100-grass-green-loay-palestinian-apk/);
});

test('demo herd is isolated from real storage and reset remains demo-only', () => {
  assert.match(app, /const REAL_DATA_KEY=DATA_MODE\.REAL_DATA_KEY/);
  assert.match(app, /const DEMO_DATA_KEY=DATA_MODE\.DEMO_DATA_KEY/);
  assert.match(app, /const KEY=IS_DEMO_MODE\?DEMO_DATA_KEY:REAL_DATA_KEY/);
  assert.match(app, /DATA_MODE\.switchMode\(localStorage,targetMode\)/);
  assert.match(app, /if\(IS_DEMO_MODE\)\{db=fresh\(\);if\(save\(\)\)alert\('تم مسح السجل التجريبي فقط؛ السجل الحقيقي لم يتغير\.'\);return\}/);
  assert.match(app, /test-data\/herd-50-demo\.json/);
});

test('demo backups and corrupt recovery are isolated from real farm backups', () => {
  assert.match(app, /mazraati_rabbits_demo_backups_v1/);
  assert.match(app, /mazraati_rabbits_demo_corrupt_recovery_v1/);
  assert.match(app, /IS_DEMO_MODE\?['"]mazraati_rabbits_demo_backups_v1['"]:['"]mazraati_rabbits_backups_v1['"]/);
  assert.match(app, /IS_DEMO_MODE\?['"]mazraati_rabbits_demo_corrupt_recovery_v1['"]:['"]mazraati_rabbits_corrupt_recovery_v1['"]/);
});


test('dev122 keeps the established purple palette and refreshes offline assets', () => {
  const css = fs.readFileSync('styles.css', 'utf8');
  assert.match(css, /dev101: unified purple and lavender palette/);
  assert.match(css, /--purple:#7651bd/);
  assert.match(css, /#financePanel \.form-card,#statsPanel \.form-card/);
  assert.match(css, /#39246f!important/);
  assert.match(sw, /v193-dev142-multilingual-voice/);
});


test('dev122 preserves an existing quarantine snapshot and locks cloud sync without touching the real registry', () => {
  const start = app.indexOf('async function saveRealQuarantineSnapshot(raw)');
  const end = app.indexOf("if(storageLoadError)alert(", start);
  assert.ok(start >= 0 && end > start);
  const quarantine = app.slice(start, end);
  assert.match(quarantine, /if\(existing\)\{/);
  assert.match(quarantine, /localStorage\.getItem\(key\)===null/);
  assert.match(quarantine, /snapshotPresent:true/);
  assert.match(quarantine, /storage:'IndexedDB'/);
  assert.match(quarantine, /localStorage\.setItem\(key,marker\)/);
  assert.match(quarantine, /لم أغيّر السجل الحالي أو النسخة السابقة؛ أوقفت المزامنة السحابية للحماية/);
  assert.match(app, /if\(quarantinedReal&&!manual\)/);
  assert.doesNotMatch(quarantine, /setItem\(REAL_DATA_KEY/);
  assert.doesNotMatch(quarantine, /removeItem\(REAL_DATA_KEY/);
  assert.doesNotMatch(quarantine, /delete\(/);
});
