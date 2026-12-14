const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');
const fallback = fs.readFileSync(path.join(root, 'api/voice.js'), 'utf8');

test('approved Gemini endpoint stays fixed to the live-tested dev129 preview worker', () => {
  assert.match(app, /const MAZRAATI_APPROVED_AI_ENDPOINT='https:\/\/mazraati-gemini-ai-dev129-preview\.loayarandas62\.workers\.dev\/api\/voice'/);
  assert.match(app, /const endpoint=MAZRAATI_APPROVED_AI_ENDPOINT/);
  assert.match(app, /رابط المساعد المعتمد مثبت تلقائياً/);
});

test('microphone keeps native and browser Arabic speech recognition with bounded waits', () => {
  assert.match(html, /id="voiceBtn"/);
  assert.match(app, /window\.SpeechRecognition\|\|window\.webkitSpeechRecognition/);
  assert.match(app, /native\.start\(\{language:candidates\[candidateIndex\],maxResults:3,popup:false/);
  assert.match(app, /VOICE_RECOGNITION_TIMEOUT/);
  assert.match(app, /setTimeout\(\(\)=>reject\(new Error\('VOICE_RECOGNITION_TIMEOUT'\)\),30000\)/);
  assert.match(app, /function acceptVoiceTranscript\(transcript\)/);
});

test('voice replies retain Arabic speech output and a manual stop control', () => {
  assert.match(app, /const languages=\['ar-PS','ar-SY','ar-EG'\]/);
  assert.match(app, /nativeTts\.speak\(\{text:lastVoiceAnswer,lang:language,rate:1\.12/);
  assert.match(app, /button\.dataset\.voiceOutput='true'/);
  assert.match(app, /async function stopVoicePlaybackAndReset\(\)/);
});

test('spoken words are not rendered as a visible transcript in the app interface', () => {
  assert.doesNotMatch(html, /id=["'][^"']*transcript/i);
  assert.doesNotMatch(app, /\$\(['"][^'"]*transcript/i);
});

test('Gemini actions still require explicit user confirmation before local changes', () => {
  assert.match(app, /if\(payload\.actionProposal\)\{queueGeminiFarmAction\(payload\.actionProposal\);return;\}/);
  assert.match(app, /pendingVoiceConfirmation=\{type:'gemini',action:proposal\}/);
  assert.match(app, /if\(pending\?\.type==='gemini'\)\{void executeGeminiFarmAction\(pending\.action\);return;\}/);
  assert.match(app, /if\(save\(\)\)\{render\(\);speakVoiceAnswer\('تم تنفيذ العملية وحفظ السجل بعد موافقتك/);
});

test('Gemini instructions preserve broad questions, clear Arabic, and truthful action reporting', () => {
  assert.match(worker, /لا تحصر الحوار بموضوع المزرعة ولا تفرض موضوعاً واحداً/);
  assert.match(worker, /العربية الفصحى المعاصرة السليمة والواضحة/);
  assert.match(worker, /لا تدّع أن تعديلاً أو حفظاً أو بيعاً أو شراءً تم/);
  assert.match(fallback, /لا تدّع أن الحفظ أو التعديل تم قبل تأكيده/);
});
