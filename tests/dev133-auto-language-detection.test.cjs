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
  assert.doesNotMatch(patch, /EXTRA_LANGUAGE_SWITCH_ALLOWED_LANGUAGES/);
  assert.match(patch, /Do not pass an allow-list/);
});

test('speech output selects a voice based on the language of the generated answer', () => {
  assert.match(app, /languageDefaults=\{ar:/);
  assert.match(app, /preferredVoice=voices\.find/);
});


test('postinstall speech patch writes real Java lines and is idempotent', () => {
  const os = require('node:os');
  const path = require('node:path');
  const { execFileSync } = require('node:child_process');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mazraati-speech-patch-'));
  const javaPath = path.join(root, 'node_modules/@capacitor-community/speech-recognition/android/src/main/java/com/getcapacitor/community/speechrecognition/SpeechRecognition.java');
  fs.mkdirSync(path.dirname(javaPath), { recursive: true });
  const fixture = [
    '        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);',
    '                        if (speechRecognizer != null) {',
    '                            speechRecognizer.cancel();',
    '                            speechRecognizer.destroy();',
    '                            speechRecognizer = null;',
    '                        }',
    '',
    '                        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(bridge.getActivity());',
    '                        SpeechRecognitionListener listener = new SpeechRecognitionListener();',
    '    public void stop(final PluginCall call) {',
    '        try {',
    '            stopListening();',
    '        } catch (Exception ex) {',
    '            call.reject(ex.getLocalizedMessage());',
    '        }',
    '    }',
    '        @Override',
    '        public void onError(int error) {',
    '            SpeechRecognition.this.stopListening();',
    '            String errorMssg = getErrorText(error);',
    '',
    '            if (this.call != null) {',
    '                call.reject(errorMssg);',
    '            }',
    '        }'
  ].join('\n');
  fs.writeFileSync(javaPath, fixture);
  const patchPath = path.resolve('scripts/patch-speech-recognition.cjs');
  execFileSync(process.execPath, [patchPath], { cwd: root, stdio: 'pipe' });
  const patched = fs.readFileSync(javaPath, 'utf8');
  assert.match(patched, /EXTRA_LANGUAGE, language\\);\\n        \\/\\/ MAZRAATI_AUTO_LANGUAGE_SWITCH/);
  assert.match(patched, /EXTRA_ENABLE_LANGUAGE_SWITCH/);
  assert.doesNotMatch(patched, /MAZRAATI_AUTO_LANGUAGE_SWITCH:[^\\n]*\\\\\\\\n/);
  execFileSync(process.execPath, [patchPath], { cwd: root, stdio: 'pipe' });
  const twice = fs.readFileSync(javaPath, 'utf8');
  assert.equal((twice.match(/MAZRAATI_AUTO_LANGUAGE_SWITCH/g) || []).length, 1);
  fs.rmSync(root, { recursive: true, force: true });
});
