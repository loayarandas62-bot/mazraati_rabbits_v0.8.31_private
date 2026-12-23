'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const worker = fs.readFileSync('cloudflare-worker.mjs', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

test('Gemini receives the latest weight for each rabbit and full targeted weight history', () => {
  assert.match(app, /latestWeight:latest\?\.value/);
  assert.match(app, /latestWeightDate:latest\?\.date/);
  assert.match(app, /weightFocus:weightRabbit/);
  assert.match(app, /rabbitFocus:mentionedRabbit/);
  assert.match(app, /weights:\(mentionedRabbit\.weights\|\|\[\]\)\.slice\(-12\)/);
});

test('Gemini receives mating, litter, and birth history for the rabbit named by the user', () => {
  assert.match(app, /matings:db\.matings\.filter/);
  assert.match(app, /litters:db\.litters\.filter/);
  assert.match(worker, /التزاوج والتلقيح/);
  assert.match(worker, /rabbitFocus\.matings/);
  assert.match(worker, /الحمل المؤكد/);
});

test('assistant displays both the recognized question and the generated answer', () => {
  assert.match(html, /id="assistantTranscript"/);
  assert.match(html, /id="assistantQuestion"/);
  assert.match(html, /id="assistantAnswer"/);
  assert.match(app, /function updateAssistantTranscript\(question,answer\)/);
  assert.match(app, /updateAssistantTranscript\(clean,''\)/);
  assert.match(app, /updateAssistantTranscript\(undefined,lastVoiceAnswer\)/);
  assert.match(css, /\.assistant-transcript/);
});

test('Gemini worker supports general knowledge, clear Arabic, and current weather without guessing', () => {
  assert.match(worker, /المعرفة العامة/);
  assert.match(worker, /العربية: عندما يطلب المستخدم العربية الفصحى/);
  assert.match(worker, /Open-Meteo/);
  assert.match(worker, /geocoding-api\.open-meteo\.com/);
  assert.match(worker, /api\.open-meteo\.com\/v1\/forecast/);
  assert.match(worker, /لم يحدد المستخدم مدينة للطقس/);
  assert.match(worker, /لا تقدّم توقعاً على أنه مباشر/);
  assert.match(worker, /maxOutputTokens: 640/);
});
