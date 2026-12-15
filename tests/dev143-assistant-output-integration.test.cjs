'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('native and browser speech output use the selected language and wait for playback completion', () => {
  const start = app.indexOf('async function speakVoiceAnswer(message)');
  const end = app.indexOf('// Each microphone activation is one user turn', start);
  assert.ok(start >= 0 && end > start);
  const body = app.slice(start, end);
  assert.match(body, /const requestedLocale=requestedVoiceLocale\(\)/);
  assert.match(body, /nativeTts\.speak\(\{text:lastVoiceAnswer,lang:language/);
  assert.match(body, /await withTimeout\(nativeTts\.speak/);
  assert.match(body, /utterance\.lang=selectedVoice\?\.lang\|\|requestedLocale/);
  assert.match(body, /utterance\.onend=\(\)=>finish\(\)/);
  assert.match(body, /utterance\.onerror=event=>finish/);
});

test('speech playback releases output state and never automatically reopens the microphone', () => {
  const wrapperStart = app.indexOf('speakVoiceAnswer=async function(message)');
  const wrapperEnd = app.indexOf('function resumeVoiceConversation()', wrapperStart);
  assert.ok(wrapperStart >= 0 && wrapperEnd > wrapperStart);
  const wrapper = app.slice(wrapperStart, wrapperEnd);
  assert.match(wrapper, /finally\{/);
  assert.match(wrapper, /voiceResponsePending=false/);
  assert.match(wrapper, /button\.dataset\.voiceOutput='false'/);
  assert.match(wrapper, /resumeVoiceConversation\(\)/);
  const resumeStart = wrapperEnd;
  const resumeEnd = app.indexOf('function normalizeVoiceText', resumeStart);
  const resume = app.slice(resumeStart, resumeEnd);
  assert.match(resume, /voiceConversationActive=false/);
  assert.match(resume, /voiceConversationRestartPending=false/);
  assert.doesNotMatch(resume, /handleVoiceButton|startVoiceRecognition|native\.start/);
});

test('assistant keeps spoken answers available for replay and does not expose a live transcript panel', () => {
  assert.match(app, /storeLastVoiceAnswer\(message\)/);
  assert.match(app, /voiceConversationHistory\.push\(\{role:'assistant',text:lastVoiceAnswer\}\)/);
  assert.match(app, /const speakVoiceAnswerOnce=speakVoiceAnswer/);
  assert.match(app, /\$\('speakerBtn'\)\?\.addEventListener\('click'/);\n  assert.match(app, /void speakVoiceAnswer\(lastVoiceAnswer\)/);
  assert.doesNotMatch(html, /id=["']voiceTranscript["']/);
  assert.doesNotMatch(html, /id=["']voiceTranscriptPanel["']/);
});

test('assistant voice UI remains in the top bar with separate listening and output labels', () => {
  assert.match(html, /id="voiceBtn"/);
  assert.match(html, /class="assistant-label"/);
  assert.match(app, /label\.textContent='إيقاف الرد الصوتي'/);
  assert.match(app, /label\.textContent='احكي معي'/);
  assert.match(app, /button\.dataset\.voiceListening='false'/);
});
