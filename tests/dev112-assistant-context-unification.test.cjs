'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const worker = fs.readFileSync('cloudflare-worker.mjs', 'utf8');

test('assistant icon and microphone enter the same answer pipeline', () => {
  assert.match(app, /\$\('voiceBtn'\)\.addEventListener\('click',handleVoiceButton\)/);
  assert.match(app, /\$\('vetConsultBtn'\)\?\.addEventListener\('click',\(\)=>\{/);
  assert.match(app, /void handleVoiceButton\(\)/);
  assert.match(app, /function acceptVoiceTranscript\(transcript\)/);
  assert.match(app, /answerVoiceQuestion\(clean\)/);
  assert.match(html, /id="vetConsultBtn"/);
  assert.match(html, /id="voiceBtn"/);
});

test('veterinary mode no longer branches into a reduced context before farm intent handling', () => {
  const start = app.indexOf('function answerVoiceQuestion(transcript)');
  const end = app.indexOf('let activeVoiceRecognition', start);
  assert.ok(start >= 0 && end > start);
  const body = app.slice(start, end);
  assert.doesNotMatch(body, /if\(typeof veterinaryConsultationPending!=='undefined'&&veterinaryConsultationPending\)\s*\{[\s\S]*?void askMazraatiAI\(raw,vetContext\);return;\s*\}/);
  assert.match(body, /const financeMonthKeys=/);
  assert.match(body, /finance:\{\.\.\.financeTotals\(db\.sales,db\.expenses\),months:financeMonths\}/);
  assert.match(body, /weightFocus/);
  assert.match(body, /latestWeight/);
  assert.match(body, /userQuestion:String\(raw\|\|''\)/);
  assert.match(app, /function updateAssistantTranscript\(question,answer\)/);
  assert.match(app, /updateAssistantTranscript\(clean,''\)/);
  assert.match(app, /updateAssistantTranscript\(undefined,lastVoiceAnswer\)/);
  assert.match(html, /id="assistantTranscript"/);
  assert.match(html, /id="assistantQuestion"/);
  assert.match(html, /id="assistantAnswer"/);
  assert.match(body, /weights:\(rabbitContext\.rabbit\.weights\|\|\[\]\)\.slice\(-8\)/);
  assert.match(body, /void askMazraatiAI\(raw,\{\.\.\.aiContext,consultationMode:veterinaryMode\?'veterinary':'general'\}\)/);
});

test('backend keeps general conversation while applying veterinary guidance as an additive mode', () => {
  assert.match(worker, /تجيب عن أي موضوع عام/);
  assert.match(worker, /const veterinaryMode = context\.consultationMode === "veterinary"/);
  assert.match(worker, /veterinaryMode \? \[/);
  assert.match(worker, /finance\.months/);
});
