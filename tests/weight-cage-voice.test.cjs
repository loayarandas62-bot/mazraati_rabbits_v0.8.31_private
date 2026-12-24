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
  assert.equal(sandbox.normalizeCageId('5'),'C5');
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
  assert.ok(app.includes("const cageNumber=x.rabbit.cage||x.weight.cage||'—'"));
  assert.ok(app.includes('القفص الحالي ${esc(cageNumber)}'));
  assert.ok(app.includes('القفص وقت القياس: ${esc(x.weight.cage)}'));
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

test('dev84 advances the dev160 offline cache namespace', () => {
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v216-dev160-local-offspring-ids`/);
});

test('weights section has a dedicated cage transfer form that saves cage history independently of weight entry', () => {
  assert.match(html, /id="farmWeightCageMoveForm"/);
  assert.match(html, /id="farmWeightMoveRabbit"/);
  assert.match(html, /id="farmWeightNewCage"/);
  assert.match(html, /id="farmWeightMoveDate"/);
  assert.match(html, /حفظ النقل/);
  assert.match(app, /farmWeightCageMoveForm/);
  assert.match(app, /r\.cageHistory\.push\(\{from:previous,to:next,date\}\)/);
});

test('weight search accepts C5, C7, C9 and plain cage numbers in the rabbit search field', () => {
  const vm=require('node:vm');
  const cageStart=app.indexOf('function normalizeCageId('),cageEnd=app.indexOf('function normalizeRabbitCageFields',cageStart);
  const lookupStart=app.indexOf('const normalizeRabbitLookup='),lookupEnd=app.indexOf('const findRabbitByInputId',lookupStart);
  assert.ok(cageStart>=0&&cageEnd>cageStart&&lookupStart>=0&&lookupEnd>lookupStart);
  const sandbox={};
  vm.runInNewContext(app.slice(cageStart,cageEnd)+'\n'+app.slice(lookupStart,lookupEnd)+'\nthis.parseWeightSearch=parseWeightSearch;',sandbox);
  const parse=sandbox.parseWeightSearch;
  assert.deepEqual(JSON.parse(JSON.stringify(parse('C5'))),{rabbitQuery:'',cageQuery:'C5'});
  assert.deepEqual(JSON.parse(JSON.stringify(parse('7'))),{rabbitQuery:'',cageQuery:'C7'});
  assert.deepEqual(JSON.parse(JSON.stringify(parse('C9'))),{rabbitQuery:'',cageQuery:'C9'});
  assert.deepEqual(JSON.parse(JSON.stringify(parse('M6'))),{rabbitQuery:'M6',cageQuery:''});
  assert.deepEqual(JSON.parse(JSON.stringify(parse('M6','C5'))),{rabbitQuery:'M6',cageQuery:'C5'});
  assert.deepEqual(JSON.parse(JSON.stringify(parse('C٥'))),{rabbitQuery:'',cageQuery:'C5'});
 });
 
test('rabbit detail displays weaning weight and calculated age as read-only summary fields', () => {
  assert.match(app, /الوزن عند الفطام/);
  assert.match(app, /العمر عند الفطام/);
  assert.match(app, /const weaningSummary=/);
  assert.match(app, /weaningAgeDays/);
  assert.match(app, /id="weanWeight"/);
  assert.match(app, /id="weanAge"/);
 });
 
test('numeric UI formatting uses English digits', () => {
  assert.doesNotMatch(app, /toLocaleString\('ar'\)/);
  assert.match(app, /toLocaleString\('en'\)/);
 });


test('weaning entry controls are shown only while the rabbit is still a B kit; summary data remains available after conversion', () => {
  assert.match(app, /\$\{r\.litterId&&isKitRecord\(r\)\?`<form id="weanForm"/);
  assert.match(app, /const weaningSummary=/);
  assert.match(app, /ageInput\.value=days===null\?'':String\(days\)/);
});
