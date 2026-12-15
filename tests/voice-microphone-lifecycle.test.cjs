const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const start = app.indexOf('async function handleVoiceButton(event)');
const end = app.indexOf('let veterinaryConsultationPending', start);
assert.ok(start >= 0 && end > start, 'microphone handler is available');
const handlerSource = app.slice(start, end);

function createHarness(overrides = {}) {
  const button = {
    dataset: {},
    label: { textContent: '' },
    querySelector(selector) { return selector === '.assistant-label' ? this.label : null; },
    setAttribute() {}
  };
  const accepted = [];
  const alerts = [];
  const languages = [];
  const native = {
    async available() { return { available: true }; },
    async checkPermissions() { return { speechRecognition: 'granted' }; },
    async requestPermissions() { return { speechRecognition: 'granted' }; },
    async start(options) {
      languages.push(options.language);
      if (overrides.start) return overrides.start(options, button);
      button.dataset.voiceStopRequested = 'true';
      return { matches: ['مرحبا'] };
    },
    async stop() { button.dataset.voiceStopRequested = 'true'; }
  };
  Object.assign(native, overrides.native || {});
  const context = {
    $: () => button,
    window: { MazraatiSpeechRecognition: native, Capacitor: { isNativePlatform: () => true } },
    voiceResponsePending: false,
    voiceOutputActive: false,
    voiceConversationActive: false,
    voiceConversationRestartPending: false,
    activeVoiceRecognition: null,
    veterinaryConsultationPending: false,
    stopVoiceOutputBeforeListening: async () => {},
    voiceCallWithTimeout: async (fn) => fn(),
    preferredArabicSpeechLanguage: async () => overrides.locale || 'ar-PS',
    acceptVoiceTranscript: value => accepted.push(value),
    stopVoicePlaybackAndReset: async () => {},
    alert: message => alerts.push(String(message)),
    console: { error() {}, warn() {} },
    Date,
    Promise,
    setTimeout,
    clearTimeout
  };
  vm.createContext(context);
  vm.runInContext(handlerSource + '\nthis.runMicrophone = handleVoiceButton;', context);
  return { context, button, accepted, alerts, languages, native };
}

test('Android microphone captures a spoken segment and submits it without exposing a transcript field', async () => {
  const h = createHarness();
  await h.context.runMicrophone({ preventDefault() {} });
  assert.deepEqual(h.accepted, ['مرحبا']);
  assert.equal(h.button.dataset.voiceListening, 'false');
  assert.equal(h.button.dataset.voiceStarting, 'false');
  assert.equal(h.button.label.textContent, 'احكي معي');
  assert.equal(h.alerts.length, 0);
});

test('Android microphone requests permission and fails safely when permission is denied', async () => {
  const h = createHarness({ native: {
    async checkPermissions() { return { speechRecognition: 'denied' }; },
    async requestPermissions() { return { speechRecognition: 'denied' }; }
  }});
  await h.context.runMicrophone();
  assert.equal(h.accepted.length, 0);
  assert.ok(h.alerts.some(message => message.includes('إذن الميكروفون')));
  assert.equal(h.button.dataset.voiceListening, 'false');
  assert.equal(h.button.dataset.voiceStarting, 'false');
});

test('Android microphone retries with a language fallback after an unsupported locale', async () => {
  const h = createHarness({
    locale: 'en-GB',
    start: async (options, button) => {
      if (h.languages.length === 0) throw new Error('language unsupported');
      button.dataset.voiceStopRequested = 'true';
      return { matches: ['Hello there'] };
    }
  });
  await h.context.runMicrophone();
  assert.deepEqual(h.accepted, ['Hello there']);
  assert.deepEqual(h.languages, ['en-GB', 'en']);
});

test('Android microphone reports empty recognition and always releases its listening state', async () => {
  const h = createHarness({ start: async () => ({ matches: [] }) });
  await h.context.runMicrophone();
  assert.equal(h.accepted.length, 0);
  assert.ok(h.alerts.some(message => message.includes('لم ألتقط كلاماً واضحاً')));
  assert.equal(h.button.dataset.voiceListening, 'false');
  assert.equal(h.button.dataset.voiceStarting, 'false');
});
