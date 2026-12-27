const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

test('finance movement is verified in the last successfully persisted database before clearing the form', () => {
  assert.match(app, /const persistedList=type==='sale'\?lastSavedDb\.sales:lastSavedDb\.expenses/);
  assert.match(app, /persistedList\.some\(x=>x&&x\.id===item\.id\)/);
  assert.match(app, /لم يتم تأكيد حفظ الحركة في سجل الجهاز/);
  assert.match(app, /function syncFinanceFormFields\(\)/);
  assert.match(app, /syncFinanceFormFields\(\);/);
});

test('dedicated slaughter register only lists rabbits archived for slaughter', () => {
  assert.match(html, /data-tab="slaughter">سجل الذبح/);
  assert.match(html, /id="slaughterPanel"/);
  assert.match(html, /id="slaughterSearch"/);
  assert.match(html, /id="slaughterList"/);
  assert.match(app, /function renderSlaughter\(\)/);
  assert.match(app, /r\.archived&&r\.archiveReason==='تم ذبحه'/);
  assert.match(app, /renderAlerts\(\);renderArchive\(\);renderSlaughter\(\);/);
  assert.match(app, /archiveRabbitWithReason\(r,value,today\(\)\)/);
  assert.match(css, /#slaughterPanel \.slaughter-summary/);
  assert.match(css, /#17324b/);
  assert.match(css, /#f5f0e6/);
});
