'use strict';
const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const app = fs.readFileSync('app.js', 'utf8');
const api = fs.readFileSync('api/voice.js', 'utf8');
const worker = fs.readFileSync('cloudflare-worker.mjs', 'utf8');
const liveClient = fs.readFileSync('live-voice.js', 'utf8');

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

test('general assistant scope is not confused with distributing rabbits among cages', () => {
  assert.doesNotMatch(app, /function answerVoiceRabbitDistribution\(/);
  assert.doesNotMatch(api, /عند السؤال عن توزيع الأرانب، سواء جميعها/);
  assert.match(worker, /المعرفة العامة: أجب عن أسئلة العلوم والتاريخ والجغرافيا والثقافة والسياسة/);
});

test('Gemini Live session endpoint mints a short-lived interaction token server-side', () => {
  assert.match(worker, /url\.pathname === "\/api\/live-session"/);
  assert.match(worker, /generativelanguage\.googleapis\.com\/v1beta\/interactions/);
  assert.match(worker, /\/auth_tokens/);
  assert.match(worker, /store: false/);
  assert.doesNotMatch(worker, /return reply\(200, \{[^}]*GEMINI_API_KEY/);
});

test('live voice client uses WebRTC with microphone echo and noise controls', () => {
  assert.match(liveClient, /InteractionWebRTCTransport/);
  assert.match(liveClient, /liveVoiceBtn/);
  assert.match(liveClient, /getElementById\("liveVoiceBtn"\)/);
  assert.match(liveClient, /echoCancellation: true/);
  assert.match(liveClient, /noiseSuppression: true/);
  assert.match(liveClient, /stopLiveConversation/);
  assert.match(liveClient, /session\?\.cancel/);
  assert.match(app, /window\.MazraatiLiveContext/);
  assert.match(liveClient, /live-session/);
});
