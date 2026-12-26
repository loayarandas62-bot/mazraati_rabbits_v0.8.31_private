const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

test('rabbit description remains editable and saved', () => {
  assert.ok(html.includes('id="rabbitDescription"'));
  assert.ok(app.includes("$('rabbitDescription').value=r?.description||''"));
  assert.ok(app.includes("description:$('rabbitDescription').value.trim()"));
});

test('saved rabbit description appears in the main rabbit list', () => {
  assert.ok(app.includes('الوصف: ${esc(r.description)}'));
});

test('weaning entry is available for offspring and retains age and weight fields', () => {
  assert.ok(app.includes('id="weanForm"'));
  assert.ok(app.includes('id="weanDate"'));
  assert.ok(app.includes('id="weanWeight"'));
  assert.ok(app.includes('id="weanAge"'));
  assert.ok(app.includes('id="weanGrowthRate"'));
  assert.ok(app.includes('بيانات الفطام المسجلة'));
});

test('weaning save button has a direct click handler and persists calculated age', () => {
  assert.ok(app.includes('<button id="saveWeaningData" class="small-btn" type="button">حفظ بيانات الفطام</button>'));
  assert.ok(app.includes("saveButton.addEventListener('click'"));
  assert.ok(app.includes("form.addEventListener('submit'"));
  assert.ok(app.includes('r.weaningAge=Math.round'));
});

test('protected dev160 package version remains unchanged', () => {
  assert.ok(pkg.version.endsWith('-dev.160'));
  assert.ok(html.includes('<span class="build-version">dev160</span>'));
});
