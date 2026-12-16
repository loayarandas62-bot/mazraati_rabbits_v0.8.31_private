'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
function normalize(text) {
  const start = app.indexOf('function normalizeVoiceText(');
  const end = app.indexOf('function parseVoiceRabbitCommand(', start);
  assert.ok(start >= 0 && end > start);
  const context = {};
  vm.createContext(context);
  vm.runInContext(app.slice(start, end) + ';this.normalizeVoiceText=normalizeVoiceText;', context);
  return context.normalizeVoiceText(text);
}
function routeRegex(fragment) {
  const line = app.split('\\n').find(value => value.includes(fragment));
  assert.ok(line, 'expected assistant routing condition exists');
  const start = line.indexOf('if(') + 3;
  const end = line.indexOf('.test(t)', start);
  assert.ok(start >= 3 && end > start);
  return vm.runInNewContext(line.slice(start, end));
}
function routeCondition(fragment) {
  const line = app.split('\\n').find(value => value.includes(fragment));
  assert.ok(line, 'expected assistant routing condition exists');
  const start = line.indexOf('if(') + 3;
  const end = line.indexOf('){', start);
  assert.ok(start >= 3 && end > start);
  return vm.runInNewContext('(t) => ' + line.slice(start, end));
}

test('common Arabic herd-total questions are answered from the active local herd', () => {
  const regex = routeRegex('كم\\s*(?:عدد\\s*)?');
  for (const phrase of [
    'كم عدد الأرانب في المزرعة؟',
    'كم عدد الارانب؟',
    'عدد الأرانب',
    'إجمالي الأرانب',
    'كمية الأرانب النشطة',
    'كم أرنب عندي؟'
  ]) assert.equal(regex.test(normalize(phrase)), true, phrase);
  assert.ok(app.includes("speakVoiceAnswer(`عدد الأرانب: ${active.length}`)"));
});

test('common spoken finance-total phrases reach the exact local finance ledger', () => {
  const regex = routeRegex('صرفنا|الصرف|بعنا');
  for (const phrase of [
    'كم صرفنا؟',
    'قديش صرفنا؟',
    'كم المصاريف؟',
    'كم المصروفات؟',
    'قديش بعنا؟',
    'إجمالي المبيعات'
  ]) assert.equal(regex.test(normalize(phrase)), true, phrase);
  assert.ok(app.includes('financeTotals(db.sales,db.expenses)'));
  assert.ok(app.includes('buildVoiceFinanceAnswer(t,totals)'));
  const condition = routeCondition('صرفنا|الصرف|بعنا');
  assert.equal(condition(normalize('كم صرفنا؟')), true);
  assert.equal(condition(normalize('المصاريف من 2026')), false, 'date-scoped questions must not be answered with all-time totals');
});

test('speech locale follows the language used in the latest user message', () => {
  const start = app.indexOf('function requestedVoiceLocale(){');
  const end = app.indexOf('// Kept under its established name', start);
  assert.ok(start >= 0 && end > start);
  function localeFor(message) {
    const context = {
      voiceConversationHistory: [{ role: 'user', text: message }],
      localStorage: { getItem: () => null, setItem: () => {} },
      lastVoiceAnswer: ''
    };
    vm.createContext(context);
    vm.runInContext(app.slice(start, end) + ';this.requestedVoiceLocale=requestedVoiceLocale;', context);
    return context.requestedVoiceLocale();
  }
  assert.equal(localeFor('Hello, how are you?'), 'en-US');
  assert.equal(localeFor('Hola, como estas?'), 'es-ES');
  assert.equal(localeFor('Bonjour, merci'), 'fr-FR');
  assert.equal(localeFor('كم عدد الأرانب؟'), 'ar');
  assert.equal(localeFor('こんにちは'), 'ja-JP');
});

test('Gemini response budget expands for detailed questions', () => {
  const worker = fs.readFileSync('cloudflare-worker.mjs', 'utf8');
  assert.match(worker, /maxOutputTokens:\s*\/(?:\\\(\?:اشرح/);
  assert.match(worker, /\? 900 : 520/);
});
