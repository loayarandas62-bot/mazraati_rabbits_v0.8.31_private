const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const root = path.resolve(__dirname, '..');
const api = fs.readFileSync(path.join(root, 'api/voice.js'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

test('Gemini answers general questions and stays concise', () => {
  for (const source of [api, worker]) {
    assert.match(source, /أي سؤال عام|أي موضوع عام/);
    assert.match(source, /مختصرة|قصيرة/);
    assert.match(source, /لا تحصر نفسك في المزرعة|لا تحصر الحوار بموضوع المزرعة/);
  }
});

test('cage-count questions return the total and do not enumerate cage IDs unless requested', () => {
  assert.match(api, /totals\.cages/);
  assert.match(api, /لا تسرد أرقام C1 وC2 وC3/);
  assert.match(worker, /totals\.cages/);
  assert.match(worker, /لا تسرد أرقام C1 وC2 وC3/);
});

test('microphone allows a long pause and waits for the user to tap submit', () => {
  assert.match(app, /const idleLimit=60000/);
  assert.ok(app.includes("VOICE_RECOGNITION_TIMEOUT')),60000"));
  assert.match(app, /button\.dataset\.voiceStopRequested='true';try\{activeVoiceRecognition\.stop\(\)/);
  assert.match(app, /if\(button\.dataset\.voiceListening==='true'\)[\s\S]*?rec\.start\(\)/);
  assert.match(app, /button\.dataset\.voiceStopRequested==='true'[\s\S]*?acceptVoiceTranscript\(transcripts\.join\('، '\)\)/);
});
