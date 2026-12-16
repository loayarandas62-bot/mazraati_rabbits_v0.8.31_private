const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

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
  assert.ok(css.includes('linear-gradient(155deg,#e3d9f3 0%,#e7e8f8 52%,#f6e4e8 100%)!important'));
  assert.ok(css.includes('main{background:linear-gradient(145deg,#ded5ef 0%,#d3e4ed 100%)!important'));
  assert.ok(css.includes('.panel{background:linear-gradient(145deg,#ddd3ef 0%,#d2e2ed 100%)!important'));
  assert.ok(css.includes('.form-card{background:linear-gradient(145deg,#eee8f7 0%,#e1edf2 100%)!important'));
});

test('real-only app removes demo resources and refreshes changed assets', () => {
  assert.equal(fs.existsSync('data-mode.js'), false);
  assert.equal(fs.existsSync('test-data/herd-50-demo.json'), false);
  assert.equal(html.includes('data-mode.js'), false);
  assert.equal(html.includes('dataModeStatus'), false);
  assert.equal(app.includes('DEMO_DATA_KEY'), false);
  assert.equal(app.includes('switchFarmDataMode'), false);
  assert.ok(sw.includes('v195-dev150-mohammad-real-only'));
});
