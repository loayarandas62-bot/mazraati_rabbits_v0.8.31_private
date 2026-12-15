'use strict';
const fs = require('node:fs');
const path = require('node:path');
const target = path.join(process.cwd(), 'node_modules/@capacitor-community/speech-recognition/android/src/main/java/com/getcapacitor/community/speechrecognition/SpeechRecognition.java');
if (!fs.existsSync(target)) { console.error('Speech recognition Android source was not found; refusing to build with an unpatched recognizer.'); process.exit(1); }
let source = fs.readFileSync(target, 'utf8');

const autoSwitchAnchor = '        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);';
const autoSwitchCode = [
'        // MAZRAATI_AUTO_LANGUAGE_SWITCH: allow Android 14+ recognizers to detect and switch languages.',
'        // This is best-effort: the recognition provider must support the API and have language models available.',
'        if (Build.VERSION.SDK_INT >= 34) {',
'            intent.putExtra(RecognizerIntent.EXTRA_ENABLE_LANGUAGE_SWITCH, RecognizerIntent.LANGUAGE_SWITCH_BALANCED);',
'            ArrayList<String> autoSwitchLanguages = new ArrayList<>();',
'            autoSwitchLanguages.add("ar-SA");',
'            autoSwitchLanguages.add("ar-EG");',
'            autoSwitchLanguages.add("ar-AE");',
'            autoSwitchLanguages.add("en-US");',
'            autoSwitchLanguages.add("en-GB");',
'            autoSwitchLanguages.add("es-ES");',
'            autoSwitchLanguages.add("es-US");',
'            autoSwitchLanguages.add("fr-FR");',
'            autoSwitchLanguages.add("de-DE");',
'            autoSwitchLanguages.add("it-IT");',
'            autoSwitchLanguages.add("pt-BR");',
'            autoSwitchLanguages.add("ru-RU");',
'            autoSwitchLanguages.add("tr-TR");',
'            autoSwitchLanguages.add("hi-IN");',
'            autoSwitchLanguages.add("ur-PK");',
'            autoSwitchLanguages.add("zh-CN");',
'            autoSwitchLanguages.add("ja-JP");',
'            autoSwitchLanguages.add("ko-KR");',
'            intent.putStringArrayListExtra(RecognizerIntent.EXTRA_LANGUAGE_SWITCH_ALLOWED_LANGUAGES, autoSwitchLanguages);',
'        }'
].join('\\n');
if (!source.includes('MAZRAATI_AUTO_LANGUAGE_SWITCH')) {
  if (!source.includes(autoSwitchAnchor)) { console.error('Expected RecognizerIntent language line was not found; refusing an unsafe auto-language patch.'); process.exit(1); }
  source = source.replace(autoSwitchAnchor, autoSwitchAnchor + '\\n' + autoSwitchCode);
}

const oldLifecycle = [
'                        if (speechRecognizer != null) {',
'                            speechRecognizer.cancel();',
'                            speechRecognizer.destroy();',
'                            speechRecognizer = null;',
'                        }',
'',
'                        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(bridge.getActivity());',
'                        SpeechRecognitionListener listener = new SpeechRecognitionListener();'
].join('\n');
const newLifecycle = [
'                        // MAZRAATI_REUSE_RECOGNIZER: retain the recognizer between normal utterances.',
'                        // Recreating it on every start can race Android recognition service.',
'                        if (speechRecognizer == null) {',
'                            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(bridge.getActivity());',
'                        }',
'                        previousPartialResults = new JSONArray();',
'                        SpeechRecognitionListener listener = new SpeechRecognitionListener();'
].join('\n');
// Idempotent: an already-patched source must remain patched on repeated installs.
const oldStop = [
'    public void stop(final PluginCall call) {',
'        try {',
'            stopListening();',
'        } catch (Exception ex) {',
'            call.reject(ex.getLocalizedMessage());',
'        }',
'    }'
].join('\n');
const newStop = [
'    public void stop(final PluginCall call) {',
'        try {',
'            stopListening();',
'            // MAZRAATI_STOP_CALL_RESOLVES: the upstream Android plugin omitted call.resolve().',
'            call.resolve();',
'        } catch (Exception ex) {',
'            call.reject(ex.getLocalizedMessage());',
'        }',
'    }'
].join('\n');
if (!source.includes('MAZRAATI_STOP_CALL_RESOLVES')) {
  if (!source.includes(oldStop)) { console.error('Expected upstream stop() block was not found; refusing an unsafe stop patch.'); process.exit(1); }
  source = source.replace(oldStop, newStop);
}
const oldError = [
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
const newError = [
'        @Override',
'        public void onError(int error) {',
'            String errorMssg = getErrorText(error);',
'            // MAZRAATI_RECOVER_RECOGNIZER_ON_ERROR: finish cleanup before rejecting start().',
'            // ERROR_NO_MATCH is a normal end of a healthy recognizer; keep it reusable.',
'            // ERROR_SERVER_DISCONNECTED requires a fresh native recognizer.',
'            SpeechRecognition.this.lock.lock();',
'            try {',
'                SpeechRecognition.this.listening(false);',
'                if (error == SpeechRecognizer.ERROR_SERVER_DISCONNECTED && speechRecognizer != null) {',
'                    try { speechRecognizer.cancel(); } catch (Exception ignored) {}',
'                    try { speechRecognizer.destroy(); } catch (Exception ignored) {}',
'                    speechRecognizer = null;',
'                }',
'                previousPartialResults = new JSONArray();',
'            } finally {',
'                SpeechRecognition.this.lock.unlock();',
'            }',
'            if (this.call != null) {',
'                call.reject(errorMssg);',
'            }',
'        }'
].join('\n');
if (!source.includes('MAZRAATI_RECOVER_RECOGNIZER_ON_ERROR')) { if (!source.includes(oldError)) { console.error('Expected upstream v7.0.1 onError block was not found; refusing an unsafe recovery patch.'); process.exit(1); } source = source.replace(oldError, newError); }
fs.writeFileSync(target, source);
console.log('Applied Mazraati speech-recognizer lifecycle and error-recovery patches.');