const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');

const app = fs.readFileSync('app.js', 'utf8');
const worker = fs.readFileSync('cloudflare-worker.mjs', 'utf8');
const patch = fs.readFileSync('scripts/patch-speech-recognition.cjs', 'utf8');

test('Gemini follows the language and dialect used or requested by the user', () => {
  assert.match(app, /استخدم لغة المستخدم واللهجة/);
  assert.match(worker, /استخدم لغة المستخدم واللهجة/);
  assert.match(worker, /لا تفرض لهجة من عندك/);
});

test('Android 14+ speech recognizer enables best-effort automatic language detection and switching', () => {
  assert.match(patch, /Build\.VERSION\.SDK_INT >= 34/);
  assert.match(patch, /EXTRA_ENABLE_LANGUAGE_SWITCH/);
  assert.match(patch, /EXTRA_LANGUAGE_SWITCH_ALLOWED_LANGUAGES/);
  for (const locale of ['ar-SA', 'en-US', 'es-ES', 'fr-FR', 'de-DE', 'ru-RU', 'zh-CN', 'ja-JP']) {
    assert.ok(patch.includes(locale), `automatic language list includes ${locale}`);
  }
});

test('speech output selects a voice based on the language of the generated answer', () => {
  assert.match(app, /languageDefaults=\{ar:/);
  assert.match(app, /preferredVoice=voices\.find/);
});
