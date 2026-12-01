// Keep workflow assertions aligned with the actual packaged native voice bridge.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');
const pkg = require('../package.json');
const androidWorkflow = fs.readFileSync('.github/workflows/android-apk.yml', 'utf8');

test('mating workflow supports the three agreed statuses and closes unsuccessful attempts', () => {
  for (const status of ['بانتظار الفحص', 'حامل', 'لم يحدث حمل']) assert.ok(app.includes(status));
  assert.match(app, /item\.outcome==='لم يحدث حمل'\)\{item\.done=true/);
  assert.match(app, /m\.female===femaleId&&!m\.done&&\(m\.outcome\|\|'بانتظار الفحص'\)!=='لم يحدث حمل'/);
});

test('archive is restricted to sale or death and keeps prior status and cage for restoration', () => {
  assert.match(app, /!\['تم بيعه','نافق'\]\.includes\(value\)/);
  assert.match(app, /r\.statusBeforeArchive=r\.status/);
  assert.match(app, /item\.status=item\.statusBeforeArchive\|\|'سليم'/);
  assert.match(app, /item\.cageBeforeArchive=item\.cage\|\|'';item\.cage=''/);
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

test('patch release advances offline cache namespace', () => {
  assert.equal(pkg.version, '0.8.32-dev.17');
  assert.match(sw, /mazraati-rabbits-\$\{CACHE_PREFIX\}v59|CACHE_NAME = `\$\{CACHE_PREFIX\}v59`/);
});


test('test-data reset requires confirmation, backs up first, and clears only app records', () => {
  assert.match(app, /\$\('resetDataBtn'\)\.onclick/);
  assert.match(app, /نسخة أمان قبل إعادة ضبط بيانات التجربة/);
  assert.match(app, /if\(!confirm\(/);
  assert.match(app, /db=fresh\(\)/);
  assert.match(app, /if\(save\(\)\)alert\('تمت إعادة ضبط بيانات التجربة بنجاح/);
  assert.match(fs.readFileSync('index.html', 'utf8'), /id="resetDataBtn"/);
  assert.match(fs.readFileSync('index.html', 'utf8'), /النسخ الاحتياطية المحفوظة/);
});

test('corrupt local storage is preserved and blocks all writes instead of silently starting over', () => {
  assert.match(app, /const CORRUPT_KEY='mazraati_rabbits_corrupt_recovery_v1'/);
  assert.match(app, /storageLoadError=err/);
  assert.match(app, /localStorage\.setItem\(CORRUPT_KEY,raw\)/);
  assert.match(app, /if\(storageLoadError\)\{alert\(/);
  assert.match(app, /!storageLoadError&&localStorage\.getItem\(KEY\)/);
});


test('Android workflow accepts the current versioned ZIP archive for cloud APK builds', () => {
  assert.match(androidWorkflow, /-name 'mazraati-rabbits-0\.8\.32-dev\.17\*\.zip'/);
  assert.match(androidWorkflow, /Expected exactly one dev17 ZIP/);
  assert.match(androidWorkflow, /0\.8\.32-dev\.17/);
  assert.match(androidWorkflow, /Android packaged HTML does not contain the corrected top-bar microphone UI/);
  assert.match(androidWorkflow, /FINAL APK VERIFIED/);
  assert.match(androidWorkflow, /MazraatiSpeechRecognition/);
  assert.match(androidWorkflow, /MazraatiTextToSpeech/);
  assert.match(androidWorkflow, /npm run check/);
  assert.match(androidWorkflow, /assembleDebug/);
  assert.match(androidWorkflow, /upload-artifact@v4/);
});


test('microphone is in the top bar and cannot regress to a floating screen overlay', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /class=\"voice-btn\"/);
  assert.doesNotMatch(html, /class=\"voice-fab\"/);
});


test('50-rabbit demo button imports the packaged fixture only into an empty database', () => {
  assert.match(app, /fetch\('test-data\/herd-50-demo\.json'/);
  assert.match(app, /imported\.rabbits\.length!==50/);
  assert.match(app, /Object\.values\(db\)\.some/);
  assert.match(app, /makeBackup\(db,'نسخة أمان قبل تحميل بيانات 50 أرنباً التجريبية'\)/);
  assert.match(fs.readFileSync('scripts/sync-www.cjs', 'utf8'), /herd-50-demo\.json/);
  assert.match(fs.readFileSync('sw.js', 'utf8'), /test-data\/herd-50-demo\.json/);
});

test('one sale transaction can archive multiple distinct active rabbits atomically', () => {
  assert.match(app, /أدخل أرقام الأرانب المباعة، وافصل بينها بفاصلة أو مسافة/);
  assert.match(app, /new Set\(ids\)\.size!==ids\.length/);
  assert.match(app, /selected\.some\(r=>!r\)/);
  assert.match(app, /item\.rabbitIds=ids;db\.sales\.push\(item\);selected\.forEach/);
});

test('restoring a sold rabbit cancels the linked batch sale and restores the whole batch', () => {
  assert.match(app, /const sale=r\.archiveSaleId\?db\.sales\.find/);
  assert.match(app, /const ids=sale&&Array\.isArray\(sale\.rabbitIds\)/);
  assert.match(app, /if\(sale\)db\.sales=db\.sales\.filter/);
  assert.match(app, /targets\.forEach\(item=>\{item\.archived=false/);
  assert.match(app, /delete item\.archiveSaleId;delete item\.archiveDate/);
});
