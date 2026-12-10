const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');

test('old padded cage IDs normalize to C1, C2 and update transfer history without losing links', () => {
  const vm=require('node:vm');
  const start=app.indexOf('function normalizeCageId('),end=app.indexOf('function load()',start);
  assert.ok(start>=0&&end>start);
  const sandbox={};
  vm.runInNewContext(app.slice(start,end)+';this.normalizeCageId=normalizeCageId;this.normalizeRabbitCageFields=normalizeRabbitCageFields;',sandbox);
  const rabbit={cage:'C001',cageBeforeArchive:'C002',cageHistory:[{from:'C001',to:'C003',date:'2026-12-01'}]};
  assert.equal(sandbox.normalizeRabbitCageFields(rabbit),true);
  assert.equal(rabbit.cage,'C1');assert.equal(rabbit.cageBeforeArchive,'C2');
  assert.deepEqual(JSON.parse(JSON.stringify(rabbit.cageHistory)),[{from:'C1',to:'C3',date:'2026-12-01'}]);
  assert.equal(sandbox.normalizeCageId('c0004'),'C4');
});

test('weighing form shows cage number as a dropdown beside rabbit selector', () => {
  assert.ok(html.includes('class="two-cols weight-rabbit-row"'));
  assert.ok(html.includes('id="farmWeightRabbit"'));
  assert.ok(html.includes('<label>رقم القفص<select id="farmWeightCage" required>'));
  assert.ok(!html.includes('id="farmWeightCage" type="text"'));
  assert.ok(html.includes('<label>الوزن<input id="farmWeightValue" type="number" min="1" step="1" inputmode="numeric" placeholder="أدخل الوزن فقط" required></label>'));
  assert.match(css, /\.weight-rabbit-row\{grid-template-columns:minmax\(0,\.85fr\) minmax\(0,1\.15fr\)/);
});

test('cage dropdown contains normalized current and historical cage IDs', () => {
  const vm=require('node:vm');
  const start=app.indexOf('function normalizeCageId('),end=app.indexOf('let cageMigrationBackup=',start);
  const sandbox={};
  vm.runInNewContext(app.slice(start,end)+';this.knownCageIds=knownCageIds;',sandbox);
  const ids=sandbox.knownCageIds([
    {cage:'C001',cageHistory:[{from:'C002',to:'C003'}]},
    {cage:'C2',cageBeforeArchive:'C004'},
    {cage:'C1'}
  ]);
  assert.deepEqual(Array.from(ids),['C1','C2','C3','C4']);
  assert.ok(app.includes('const cages=knownCageIds(db.rabbits)'));
  assert.ok(app.includes('اختر رقم القفص'));
});

test('selecting a rabbit loads its current cage and saving a cage move records history with the weight', () => {
  assert.match(app, /\$\('farmWeightRabbit'\)\.onchange=\(\)=>\{const r=db\.rabbits\.find\(x=>x\.id===\$\('farmWeightRabbit'\)\.value&&!x\.archived\);\$\('farmWeightCage'\)\.value=r\?String\(r\.cage\|\|''\):'';\}/);
  assert.match(app, /r\.cageHistory\.push\(\{from:oldCage,to:cage,date\}\);r\.cage=cage/);
  assert.match(app, /r\.weights\.push\(\{value,date\}\)/);
  assert.doesNotMatch(app, /r\.weights\.push\(\{value,date,cage/);
});

test('weight form preserves selected rabbit and cage after rerendering', () => {
  assert.match(app, /const selectedRabbit=\$\('farmWeightRabbit'\)\.value/);
  assert.match(app, /if\(active\.some\(r=>r\.id===selectedRabbit\)\)\$\('farmWeightRabbit'\)\.value=selectedRabbit/);
  assert.match(app, /const selectedCage=\$\('farmWeightCage'\)\.value/);
  assert.match(app, /if\(cages\.includes\(selectedCage\)\)\$\('farmWeightCage'\)\.value=selectedCage/);
});

test('microphone cannot start a new recognition session while the answer is pending or speaking', () => {
  assert.match(app, /let voiceResponsePending=false/);
  assert.match(app, /voiceResponsePending=true;try\{answerVoiceQuestion\(clean\)\}/);
  assert.match(app, /if\(\(typeof voiceResponsePending!=='undefined'&&voiceResponsePending\)\|\|\(typeof voiceOutputActive!=='undefined'&&voiceOutputActive\)\|\|button\.dataset\.voiceOutput==='true'\)\{/);
  assert.match(app, /voiceResponsePending=false/);
  assert.match(app, /ما التقطت السؤال بوضوح بعد محاولتين/);
  assert.match(app, /انقطع اتصال خدمة التعرّف على الصوت/);
});

test('voice conversation waits for a new tap after each spoken answer', () => {
  assert.match(app, /function resumeVoiceConversation\(\)\{voiceConversationActive=false;voiceConversationRestartPending=false;\}/);
  assert.match(app, /const arabicVoice=\['ar-SY','ar-EG'\]/);
  assert.match(app, /const languages=\['ar-SY','ar-EG'\]/);
});

test('voice replies use Syrian Arabic guidance and grounded parentage counts', () => {
  assert.match(worker, /اللهجة الصوتية المطلوبة أولاً سورية شامية طبيعية/);
  assert.match(worker, /اعتمد حصراً على سجلات وحقول السياق/);
  assert.match(worker, /لا تخترع أعداداً أو أرقام أرانب/);
});

test('dev84 advances the offline cache', () => {
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v142-dev97-mohammed`/);
});
