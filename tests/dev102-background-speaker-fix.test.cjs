const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const dataMode = fs.readFileSync('data-mode.js', 'utf8');

test('speaker starts playback directly from the tap when microphone is idle', () => {
  const start = app.indexOf("$('speakerBtn')?.addEventListener");
  const end = app.indexOf('if(cageMigrationBackup', start);
  assert.notEqual(start, -1);
  const handler = app.slice(start, end);
  assert.ok(handler.includes("if(mic?.dataset.voiceListening==='true')"));
  assert.ok(handler.includes('else{'));
  assert.ok(handler.includes('void speakVoiceAnswer(lastVoiceAnswer);'));
});

test('page and visible panels use clearly tinted backgrounds instead of white', () => {
  assert.ok(css.includes('html{background:#d5c8e9!important}'));
  const lastBodyStart=css.lastIndexOf('body{');
  const activeBodyRule=lastBodyStart>=0?'body{'+css.slice(lastBodyStart+5).split('}')[0]+'}':'';
  assert.ok(activeBodyRule.includes('linear-gradient(135deg,#8bc34a 0%,#7cb342 54%,#8bc34a 100%)!important'));
  assert.ok(css.includes('main{background:linear-gradient(145deg,#ded5ef 0%,#d3e4ed 100%)!important'));
  assert.ok(css.includes('.panel{background:linear-gradient(145deg,#ddd3ef 0%,#d2e2ed 100%)!important'));
  assert.ok(css.includes('.form-card{background:linear-gradient(145deg,#eee8f7 0%,#e1edf2 100%)!important'));
});

test('real and demo records remain isolated and service worker refreshes changed assets', () => {
  assert.ok(dataMode.includes("REAL_DATA_KEY='mazraati_rabbits_v1'"));
  assert.ok(dataMode.includes("DEMO_DATA_KEY='mazraati_rabbits_demo_v1'"));
  assert.ok(app.includes('DATA_MODE.setMode(localStorage,\'demo\')'));
  assert.ok(app.includes('DATA_MODE.setMode(localStorage,\'real\')'));
  assert.ok(html.includes('id="dataModeStatus"'));
  assert.ok(html.includes('data-mode.js'));
  assert.ok(app.includes('KEY=IS_DEMO_MODE?DEMO_DATA_KEY:REAL_DATA_KEY'));
  assert.ok(sw.includes('v178-voice-expense-date-normalize-20261212'));
  assert.ok(html.includes('0.8.32-dev.106-rabbit-identity'));
});
