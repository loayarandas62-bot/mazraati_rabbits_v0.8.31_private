const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

test('rabbit description remains editable and saved', () => {
  assert.match(html, /id="rabbitDescription"/);
  assert.ok(app.includes("$('rabbitDescription').value=r?.description||''"));
  assert.ok(app.includes("description:$('rabbitDescription').value.trim()"));
});

test('saved rabbit description appears in the main rabbit list', () => {
  assert.match(app, /الوصف: \\$\\{esc\\(r\\.description\\)\\}/);
});

test('weaning entry is available for offspring and retains age and weight fields', () => {
  assert.match(app, /id="weanForm"/);
  assert.match(app, /id="weanDate"/);
  assert.match(app, /id="weanWeight"/);
  assert.match(app, /id="weanAge"/);
  assert.match(app, /id="weanGrowthRate"/);
  assert.ok(app.includes('بيانات الفطام المسجلة'));
});

test('weaning save button has a direct click handler and persists calculated age', () => {
  assert.ok(app.includes('<button id="saveWeaningData" class="small-btn" type="button">حفظ بيانات الفطام</button>'));
  assert.match(app, /saveButton\\.addEventListener\\('click',[\\s\\S]{0,180}saveWeaning\\(\\)/);
  assert.match(app, /form\\.addEventListener\\('submit',[\\s\\S]{0,120}saveWeaning\\(\\)/);
  assert.ok(app.includes('r.weaningAge=Math.round'));
});

test('protected dev160 package version remains unchanged', () => {
  assert.equal(pkg.version, '0.8.47-dev.160');
  assert.match(html, /<span class="build-version">dev160<\\/span>/);
});
