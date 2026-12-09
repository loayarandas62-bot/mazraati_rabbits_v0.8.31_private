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

test('monthly finance context is preserved before optional rabbit details', () => {
  for (const source of [api, worker]) {
    assert.match(source, /finance: context\.finance \|\| null/);
    assert.match(source, /safeContext = JSON\.stringify\(compactContext\)/);
    assert.doesNotMatch(source, /JSON\.stringify\(context\)\.slice\(0, 14000\)/);
  }
});

test('dev93 theme uses saturated dark non-white surfaces and readable controls', () => {
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  assert.match(css, /dev93: saturated non-white surfaces/);
  assert.match(css, /html,body\{background:#17102f!important/);
  assert.match(css, /input,select,textarea,.search,.ar-date-picker\{background:#171b42!important;color:#fff!important/);
  assert.match(css, /\.panel,.form-card,.rabbit-card,.dialog-form,dialog\{background:linear-gradient/);
});

test('local voice cage-count answer does not enumerate IDs unless requested', () => {
  const handler = app.slice(app.indexOf("if(/(?:الاقفاص|القفص|عدد الاقفاص)/.test(t))"));
  assert.match(handler, /wantsList=/);
  assert.match(handler, /عدد الأقفاص المستخدمة: \\?\$\\?\{cages\.length\}/);
});
