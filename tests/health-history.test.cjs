const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('rabbit record UI no longer exposes illness status or health-history forms', () => {
  assert.doesNotMatch(html, /id="rabbitStatus"/);
  assert.doesNotMatch(app, /id="healthForm"|id="recoverForm"|id="healthDate"|id="recoveryDate"/);
  assert.doesNotMatch(app, /\$\('healthForm'\)\.onsubmit|\$\('recoverForm'\)\.onsubmit/);
  assert.doesNotMatch(app, /<h3>السجل الصحي<\/h3>/);
});

test('legacy health fields remain tolerated in stored records without being shown in the UI', () => {
  assert.match(app, /r\.healthHistory \|\|= \[\]/);
  assert.match(app, /r\.statusHistory \|\|= \[\]/);
  assert.match(app, /healthHistory/);
  assert.match(app, /statusHistory/);
});
