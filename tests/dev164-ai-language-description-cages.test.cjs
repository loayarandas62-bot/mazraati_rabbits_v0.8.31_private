'use strict';
const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const app = fs.readFileSync('app.js', 'utf8');
const api = fs.readFileSync('api/voice.js', 'utf8');

test('assistant defaults to complete Modern Standard Arabic without clipped colloquial wording', () => {
  assert.match(app, /استخدم العربية الفصحى الكاملة والواضحة افتراضياً/);
  assert.match(api, /استخدم العربية الفصحى الكاملة والواضحة افتراضياً/);
  assert.match(api, /بكلمات تامة غير مبتورة ومن دون اختصارات عامية/);
});

test('rabbit descriptions remain part of the AI farm context', () => {
  assert.match(app, /description:r\.description\|\|''/);
  assert.match(api, /وصف الأرنب محفوظ في الحقل description/);
  assert.match(api, /لا تخترع وصفاً غير موجود/);
});

test('female cage allocation does not invent a plan without cage capacity data', () => {
  const start = app.indexOf('function answerVoiceFemaleCageDistribution(active){');
  const end = app.indexOf('\nfunction answerVoiceQuestion(', start);
  assert.ok(start >= 0 && end > start);
  const fn = app.slice(start, end);
  assert.match(fn, /لا تتضمن سعة الأقفاص أو شروط ملاءمتها/);
  assert.doesNotMatch(fn, /females\.forEach\(\(rabbit,index\)/);
  assert.match(api, /لا تقترح توزيع الإناث على الأقفاص إلا إذا توفرت سعة كل قفص/);
});
