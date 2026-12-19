const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');

test('assistant forwards the user language without forcing Modern Standard Arabic', () => {
  const start = app.indexOf('async function askMazraatiAI(');
  const end = app.indexOf('function handleVoiceCageCommand(', start);
  assert.ok(start >= 0 && end > start);
  const request = app.slice(start, end);
  assert.match(request, /اتبع اللغة واللهجة اللتين يطلبهما المستخدم/);
  assert.match(request, /سؤال المستخدم/);
  assert.doesNotMatch(request, /تحدث بالعربية الفصحى/);
});

test('farm context includes recent weights and mating records for general questions', () => {
  assert.match(app, /latestWeights:getVoiceRecentWeightRecords\(active\)\.slice\(0,18\)/);
  assert.match(app, /latestMatings:db\.matings\.slice\(\)/);
  assert.match(app, /selectedRabbitWeights:selectedRabbit\?getVoiceRecentWeightRecords\(\[selectedRabbit\]\):\[\]/);
});

test('latest weight answers are grounded in actual dated measurements', () => {
  const start = app.indexOf('function getVoiceRecentWeightRecords(');
  const end = app.indexOf('function buildVoiceMaleCageAnswer(', start);
  assert.ok(start >= 0 && end > start);
  const ctx = {
    normalizeVoiceText: value => String(value).normalize('NFKC').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').toLowerCase(),
    validDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value),
    formatDate: value => value,
    db: { rabbits: [], matings: [] }
  };
  vm.createContext(ctx);
  vm.runInContext(app.slice(start, end) + ';this.getVoiceRecentWeightRecords=getVoiceRecentWeightRecords;this.buildVoiceWeightAnswer=buildVoiceWeightAnswer;this.buildVoiceLatestMatingAnswer=buildVoiceLatestMatingAnswer;', ctx);
  const herd = [
    { id: 'F1', cage: 'C3', weights: [{ value: 4200, date: '2026-12-06' }, { value: 4350, date: '2026-12-11' }] },
    { id: 'M2', cage: 'C8', weights: [{ value: 2120, date: '2026-12-10' }] }
  ];
  assert.equal(ctx.getVoiceRecentWeightRecords(herd)[0].rabbit, 'F1');
  assert.match(ctx.buildVoiceWeightAnswer('آخر الأوزان', herd), /F1 ٤٬٣٥٠ غ|F1 4,350 غ|F1 4350 غ/);
  assert.match(ctx.buildVoiceWeightAnswer('عندك أوزان؟', herd), /3 قياس وزن/);
});

test('latest mating answer identifies the actual latest female and male record', () => {
  const start = app.indexOf('function getVoiceRecentWeightRecords(');
  const end = app.indexOf('function buildVoiceMaleCageAnswer(', start);
  const ctx = {
    normalizeVoiceText: value => String(value),
    validDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value),
    formatDate: value => value,
    db: {
      rabbits: [{ id: 'F1' }, { id: 'M1' }],
      matings: [{ female: 'F1', male: 'M1', date: '2026-11-15', due: '2026-12-15', done: false, outcome: 'بانتظار الفحص' }]
    }
  };
  vm.createContext(ctx);
  vm.runInContext(app.slice(start, end) + ';this.buildVoiceLatestMatingAnswer=buildVoiceLatestMatingAnswer;', ctx);
  assert.match(ctx.buildVoiceLatestMatingAnswer(), /F1 مع الذكر M1 بتاريخ 2026-11-15/);
});

test('Gemini can use Google Search for current weather while farm records remain context-grounded', () => {
  assert.match(worker, /tools:\s*\[\s*\{\s*google_search:\s*\{\}\s*\}\s*\]/);
  assert.match(worker, /لا تستخدم البحث الخارجي لاستخراج سجلات المزرعة/);
  assert.match(worker, /إذا لم يحدد المستخدم موقع الطقس فاسأله عن المدينة/);
});
