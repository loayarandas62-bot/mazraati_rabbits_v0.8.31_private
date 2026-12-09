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

test('weighing form keeps rabbit selector compact beside the cage field', () => {
  assert.match(html, /class="two-cols weight-rabbit-row"[^>]*>[\s\S]*id="farmWeightRabbit"[\s\S]*id="farmWeightCage"/);
  assert.match(css, /\.weight-rabbit-row\{grid-template-columns:minmax\(0,\.85fr\) minmax\(0,1\.15fr\)/);
  assert.match(html, /id="farmWeightCage"[^>]*required/);
});

test('selecting a rabbit loads its current cage and saving a new cage records a move with the weight', () => {
  assert.match(app, /\$\('farmWeightRabbit'\)\.onchange=\(\)=>\{const r=db\.rabbits\.find\(x=>x\.id===\$\('farmWeightRabbit'\)\.value&&!x\.archived\);\$\('farmWeightCage'\)\.value=r\?String\(r\.cage\|\|''\):'';\}/);
  assert.match(app, /r\.cageHistory\.push\(\{from:oldCage,to:cage,date\}\);r\.cage=cage/);
  assert.match(app, /r\.weights\.push\(\{value,date\}\)/);
  assert.doesNotMatch(app, /r\.weights\.push\(\{value,date,cage/);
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

test('voice conversation resumes listening after the answer and a second tap can stop it', () => {
  assert.match(app, /function resumeVoiceConversation\(\)/);
  assert.match(app, /if\(typeof voiceConversationActive==='undefined'\|\|!voiceConversationActive\|\|typeof voiceConversationRestartPending!=='undefined'&&voiceConversationRestartPending\)return/);
  assert.match(app, /if\(voiceConversationActive&&button&&button\.dataset\.voiceListening!=='true'&&button\.dataset\.voiceStarting!=='true'\)\{voiceConversationRestartPending=false;void handleVoiceButton\(\);\}/);
  assert.match(app, /voiceConversationActive=false;voiceConversationRestartPending=false/);
});

test('voice replies use Syrian Arabic guidance and grounded parentage counts', () => {
  assert.match(worker, /اللهجة الصوتية المطلوبة أولاً سورية شامية طبيعية/);
  assert.match(worker, /اعتمد حصراً على سجلات وحقول السياق/);
  assert.match(worker, /لا تخترع أعداداً أو أرقام أرانب/);
});

test('dev84 advances the offline cache', () => {
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v133-dev87`/);
});
