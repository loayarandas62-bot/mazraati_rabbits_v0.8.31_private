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

test('cage search normalizes bare, padded, lowercase and Arabic-digit cage numbers', () => {
  const vm=require('node:vm');
  const start=app.indexOf('function normalizeCageId('),end=app.indexOf('function normalizeRabbitCageFields',start);
  assert.ok(start>=0&&end>start);
  const sandbox={};
  vm.runInNewContext(app.slice(start,end)+';this.normalizeCageId=normalizeCageId;',sandbox);
  for(const [input,expected] of [['5','C5'],['C5','C5'],['c05','C5'],['C 7','C7'],['٩','C9'],['C٧','C7']])assert.equal(sandbox.normalizeCageId(input),expected);
});

test('weight cage search follows the current cage after cage transfers', () => {
  const vm=require('node:vm');
  const normStart=app.indexOf('function normalizeCageId('),normEnd=app.indexOf('\n',normStart);
  const helperStart=app.indexOf('function getWeightCageAtDate('),helperEnd=app.indexOf('function renderWeights(',helperStart);
  assert.ok(normStart>=0&&normEnd>normStart&&helperStart>normEnd&&helperEnd>helperStart);
  const sandbox={};
  vm.runInNewContext(app.slice(normStart,normEnd)+'\n'+app.slice(helperStart,helperEnd)+';this.getWeightCageAtDate=getWeightCageAtDate;this.matchesWeightCageSearch=matchesWeightCageSearch;',sandbox);
  const rabbit={cage:'C9',cageHistory:[{from:'C5',to:'C7',date:'2026-12-10'},{from:'C7',to:'C9',date:'2026-12-15'}]};
  assert.equal(sandbox.getWeightCageAtDate(rabbit,{date:'2026-12-01'}),'C9');
  assert.equal(sandbox.getWeightCageAtDate(rabbit,{date:'2026-12-12'}),'C9');
  assert.equal(sandbox.getWeightCageAtDate(rabbit,{date:'2026-12-16'}),'C9');
  assert.equal(sandbox.getWeightCageAtDate(rabbit,{date:'2026-12-16',cage:'c05'}),'C9');
  assert.equal(sandbox.matchesWeightCageSearch(rabbit,{date:'2026-12-12'},'C 9'),true);
  assert.equal(sandbox.matchesWeightCageSearch(rabbit,{date:'2026-12-12'},'C7'),false);
  assert.equal(sandbox.matchesWeightCageSearch(rabbit,{date:'2026-12-12'},''),true);
});

test('weighing form places cage number directly below weight and keeps rabbit selector separate', () => {
  assert.match(html, /id="farmWeightRabbit"/);
  assert.match(html, /class="weight-field-stack"[\s\S]*id="farmWeightValue"[\s\S]*id="farmWeightCage"/);
  assert.match(html, /id="farmWeightCage"[^>]*required/);
});

test('selecting a rabbit loads its current cage and saving a new cage records a move with the weight', () => {
  assert.match(app, /\$\('farmWeightRabbit'\)\.onchange=\(\)=>\{const r=db\.rabbits\.find\(x=>x\.id===\$\('farmWeightRabbit'\)\.value&&!x\.archived\);\$\('farmWeightCage'\)\.value=r\?String\(r\.cage\|\|''\):'';\}/);
  assert.match(app, /r\.cageHistory\.push\(\{from:oldCage,to:cage,date\}\);r\.cage=cage/);
  assert.match(app, /r\.weights\.push\(\{value,date,cage\}\)/);
  assert.match(app, /const cageNumber=x\.cage\|\|'—'/);
  assert.match(app, /· القفص \$\{esc\(cageNumber\)\}/);
});

test('weight form preserves the selected rabbit after rerendering', () => {
  assert.match(app, /const selectedRabbit=\$\('farmWeightRabbit'\)\.value/);
  assert.match(app, /if\(active\.some\(r=>r\.id===selectedRabbit\)\)\$\('farmWeightRabbit'\)\.value=selectedRabbit/);
});

test('microphone cannot start a new recognition session while the answer is pending or speaking', () => {
  assert.match(app, /let voiceResponsePending=false/);
  assert.match(app, /voiceResponsePending=true;try\{answerVoiceQuestion\(clean\)\}/);
  assert.match(app, /if\(\(typeof voiceResponsePending!=='undefined'&&voiceResponsePending\)\|\|\(typeof voiceOutputActive!=='undefined'&&voiceOutputActive\)\|\|button\.dataset\.voiceOutput==='true'\)\{/);
  assert.match(app, /voiceResponsePending=false/);
  assert.match(app, /ما التقطت السؤال بوضوح بعد محاولتين/);
  assert.match(app, /انقطع اتصال خدمة التعرّف على الصوت/);
});

test('voice conversation waits for a new tap and uses the selected language', () => {
  assert.match(app, /function resumeVoiceConversation\(\)\{voiceConversationActive=false;voiceConversationRestartPending=false;\}/);
  assert.match(app, /const selectedVoice=voices\.find/);
  assert.match(app, /const languages=\[\.\.\.new Set\(\[requestedLocale,requestedLocale\.split\('-'\)\[0\]\]\)\]/);
});

test('voice replies follow the requested language while preserving grounded parentage counts', () => {
  assert.match(worker, /مساعد صوتي متعدد اللغات واللهجات/);
  assert.doesNotMatch(worker, /قريبة من لهجة المستخدم الفلسطينية الغزّية/);
  assert.match(worker, /تجيب عن أي موضوع عام وتساعد أيضاً في إدارة مزرعة الأرانب/);
  assert.match(worker, /مساعد صوتي متعدد اللغات واللهجات/);
  assert.match(worker, /هذا الوضع لا يقيّد الحوار بالطب البيطري/);
  assert.match(worker, /اعتمد حصراً على سجلات وحقول السياق/);
  assert.match(worker, /لا تخترع أعداداً أو أرقام أرانب/);
});

test('dev84 advances the offline cache', () => {
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v210-dev160-gemini`/);
});

test('weight screen supports an independent cage transfer without adding a weight', () => {
  assert.match(html, /id="farmCageMoveForm"/);
  assert.match(html, /id="farmCageMoveRabbit"/);
  assert.match(app, /\$\('farmCageMoveForm'\)\.onsubmit=/);
  assert.match(app, /r\.cageHistory\.push\(\{from:old,to:next,date\}\);r\.cage=next/);
  assert.match(app, /setDateFieldValue\(\$\('farmCageMoveDate'\),today\(\)\)/);
});
