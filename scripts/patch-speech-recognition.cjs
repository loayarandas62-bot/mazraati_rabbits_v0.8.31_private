'use strict';
const fs = require('node:fs');
const path = require('node:path');

const target = path.join(
  process.cwd(),
  'node_modules/@capacitor-community/speech-recognition/android/src/main/java/com/getcapacitor/community/speechrecognition/SpeechRecognition.java'
);
if (!fs.existsSync(target)) {
  console.error('Speech recognition Android source was not found; refusing to build with an unpatched recognizer.');
  process.exit(1);
}
let source = fs.readFileSync(target, 'utf8');
if (source.includes('MAZRAATI_REUSE_RECOGNIZER')) {
  console.log('Mazraati native speech-recognizer lifecycle patch already applied.');
  process.exit(0);
}
const oldBlock = `                        if (speechRecognizer != null) {
                            speechRecognizer.cancel();
                            speechRecognizer.destroy();
                            speechRecognizer = null;
                        }

                        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(bridge.getActivity());
                        SpeechRecognitionListener listener = new SpeechRecognitionListener();`;
const newBlock = `                        // MAZRAATI_REUSE_RECOGNIZER: keep the Android recognizer bound between utterances.
                        // Recreating it on every start can race the Google recognition service and
                        // cause ERROR_SERVER_DISCONNECTED / every-other-tap failures on Android 13+.
                        if (speechRecognizer == null) {
                            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(bridge.getActivity());
                        }
                        previousPartialResults = new JSONArray();
                        SpeechRecognitionListener listener = new SpeechRecognitionListener();`;
if (!source.includes(oldBlock)) {
  console.error('Expected upstream v7.0.1 recognizer lifecycle block was not found; refusing an unsafe patch.');
  process.exit(1);
}
source = source.replace(oldBlock, newBlock);
fs.writeFileSync(target, source);
console.log('Applied Mazraati Android speech-recognizer reuse patch.');
