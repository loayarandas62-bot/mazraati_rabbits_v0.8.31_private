import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

// Expose native Android speech input and output to the plain-script app.
window.MazraatiSpeechRecognition = SpeechRecognition;
window.MazraatiTextToSpeech = TextToSpeech;

// Native JSON backup writer and Android share sheet.
window.MazraatiBackup = { Filesystem, Directory, Encoding, Share };
