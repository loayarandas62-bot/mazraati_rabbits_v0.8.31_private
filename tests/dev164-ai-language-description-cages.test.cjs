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

test('rabbit distribution supports all rabbits by number or type without inventing transfers', () => {
  const start = app.indexOf('function answerVoiceRabbitDistribution(transcript,active){');
  const end = app.indexOf('\nfunction answerVoiceQuestion(', start);
  assert.ok(start >= 0 && end > start);
  const fn = app.slice(start, end);
  assert.match(fn, /جميع الأرانب/);
  assert.match(fn, /حسب الرقم/);
  assert.match(fn, /حسب الأقفاص/);
  assert.match(api, /عند السؤال عن توزيع الأرانب، سواء جميعها أو حسب الرقم أو الجنس أو الفئة/);
});
