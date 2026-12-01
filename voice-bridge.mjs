import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

// Expose native Android speech input and output to the plain-script app.
window.MazraatiSpeechRecognition = SpeechRecognition;
window.MazraatiTextToSpeech = TextToSpeech;
