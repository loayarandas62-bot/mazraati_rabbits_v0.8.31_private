const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('speaker starts playback synchronously from the tap when microphone is idle', () => {
  const start = app.indexOf("$('speakerBtn')?.addEventListener");
  const end = app.indexOf('if(cageMigrationBackup', start);
  assert.notEqual(start, -1);
  const handler = app.slice(start, end);
  assert.match(handler, /if\(mic\?\.dataset\.voiceListening==='true'\)/);
  assert.match(handler, /else\{\s*void speakVoiceAnswer\(lastVoiceAnswer\);\s*\}/);
  assert.doesNotMatch(handler, /stopVoiceInputBeforePlayback\(\)\.then\(\(\)=>speakVoiceAnswer\(lastVoiceAnswer\)\);\s*\}\);/);
});

test('page and panels use clearly tinted backgrounds instead of white', () => {
  assert.match(css, /html\{background:#d5c8e9!important\}/);
  assert.match(css, /body\{background:linear-gradient\(135deg,#d5c8e9 0%,#c9dce9 52%,#eed4df 100%\)!important\}/);
  assert.match(css, /main\{background:linear-gradient\(145deg,#ded5ef 0%,#d3e4ed 100%)!important/);
  assert.match(css, /\.panel\{background:linear-gradient\(145deg,#ddd3ef 0%,#d2e2ed 100%)!important/);
});

test('real and demo records remain isolated and service worker refreshes changed assets', () => {
  assert.match(app, /REAL_DATA_KEY='mazraati_rabbits_v1'/);
  assert.match(app, /DEMO_DATA_KEY='mazraati_rabbits_demo_v1'/);
  assert.match(app, /KEY=IS_DEMO_MODE\?DEMO_DATA_KEY:REAL_DATA_KEY/);
  assert.match(sw, /v150-dev102-speaker-gesture-visible-background/);
  assert.match(html, /0\.8\.32-dev\.102-bg-speaker-fix/);
});
