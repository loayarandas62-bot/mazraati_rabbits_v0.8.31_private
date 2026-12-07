const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const api = fs.readFileSync('api/voice.js', 'utf8');
const worker = fs.readFileSync('cloudflare-worker.mjs', 'utf8');
const demo = JSON.parse(fs.readFileSync('test-data/herd-50-demo.json', 'utf8'));

test('last sequential number is answered deterministically from stored rabbit IDs', () => {
  const answer = app.indexOf('speakVoiceAnswer(String(latestUsedSerial()))');
  const aiFallback = app.indexOf('void askMazraatiAI(raw,aiContext)');
  assert.ok(answer >= 0, 'serial question has a deterministic answer');
  assert.ok(aiFallback > answer, 'serial answer is handled before AI fallback');
  assert.match(app, /serial:latestUsedSerial\(\)/);
});

test('native microphone retries one empty or unrecognized first attempt automatically', () => {
  assert.match(app, /for\(let attempt=0;attempt<2;attempt\+\+\)/);
  assert.match(app, /understand\|no\.\?speech\|speech/i);
  assert.match(app, /ما التقطت السؤال\. احكيلي مرة ثانية\./);
});

test('Palestinian Arabic is preferred for speech recognition', () => {
  assert.match(app, /const preferred=\['ar-PS','ar-JO','ar-EG','ar-SA'\]/);
  assert.match(app, /return 'ar-PS';/);
});

test('rabbit page shows the active count and an actionable search button', () => {
  assert.match(html, /id="rabbitPanelCount"/);
  assert.match(html, /id="searchRabbitBtn"[^>]*type="button"/);
  assert.match(app, /\$\('searchRabbitBtn'\)\.onclick=\(\)=>\{render\(\)/);
  assert.match(app, /summaryFilter='all';\$\('searchInput'\)\.value='';render\(\)/);
  assert.match(app, /\$\('rabbitPanelCount'\)\.textContent=active\.length/);
});

test('rabbit list renderer includes every active record without a six-item limit', () => {
  const renderStart = app.indexOf('function render(){');
  const renderEnd = app.indexOf('\nfunction ', renderStart + 1);
  const renderBlock = app.slice(renderStart, renderEnd);
  assert.ok(renderStart >= 0 && renderEnd > renderStart);
  assert.match(renderBlock, /const list=active\.filter\(/);
  assert.match(renderBlock, /\$\('rabbitList'\)\.innerHTML=list\.length\?list\.map\(/);
  assert.doesNotMatch(renderBlock, /list\.slice\(0,6\)|active\.slice\(0,6\)/);
});

test('the demo fixture contains 50 records, 41 active rabbits, 9 archived and 30 kits', () => {
  const active = demo.rabbits.filter(r => !r.archived);
  assert.equal(demo.rabbits.length, 50);
  assert.equal(active.length, 41);
  assert.equal(demo.rabbits.filter(r => r.archived).length, 9);
  assert.equal(active.filter(r => r.litterId || /^B\d+$/.test(r.id)).length, 30);
});

test('AI voice instructions require concise Palestinian answers and forbid code output', () => {
  assert.match(api, /اللهجة الفلسطينية الطبيعية القريبة من لهجة نابلس/);
  assert.match(api, /بحد أقصى 20 كلمة/);
  assert.match(api, /ممنوع إظهار أي كود أو صيغة برمجية أو JSON/);
});

test('the actual Cloudflare voice worker uses concise Palestinian replies and never exposes code', () => {
  assert.match(worker, /العربية الفلسطينية الطبيعية وبلهجة نابلس/);
  assert.match(worker, /بحد أقصى 20 كلمة/);
  assert.match(worker, /ممنوع إظهار الأكواد أو JSON/);
  assert.match(worker, /maxOutputTokens: 160/);
});

test('client-side AI reply sanitizer strips code and limits replies to two short sentences', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function compactVoiceReply(value)');
  const end = app.indexOf('async function askMazraatiAI', start);
  assert.ok(start >= 0 && end > start);
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(app.slice(start, end) + ';this.compact=compactVoiceReply', sandbox);
  assert.match(sandbox.compact('const x = {a: 1}; return x;'), /بصيغة غير واضحة/);
  const short = sandbox.compact(Array.from({length: 35}, (_, i) => 'كلمة' + i).join(' '));
  assert.equal(short.split(/\\s+/).length, 25);
  assert.ok(short.endsWith('…'));
});
