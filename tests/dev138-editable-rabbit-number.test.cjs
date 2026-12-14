const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('www/index.html', 'utf8');
const app = fs.readFileSync('www/app.js', 'utf8');

test('rabbit number is editable only for existing records', () => {
  const field = html.match(/<input id="rabbitDisplayId"[^>]*>/)?.[0] || '';
  assert.match(field, /type="text"/);
  assert.doesNotMatch(field, /readonly/i);
  assert.match(app, /\$\('rabbitDisplayId'\)\.readOnly=!r/);
});

test('manual rabbit number changes validate format, sex prefix and duplicates', () => {
  assert.match(app, /\^\[MFB\]\[1-9\]\[0-9\]\*\$/);
  assert.match(app, /requestedId\[0\]!==desiredPrefix/);
  assert.match(app, /رقم الأرنب مستخدم حالياً أو محفوظ كرقم سابق/);
  assert.match(app, /replaceRabbitId\(oldId,requestedId\)/);
  assert.match(app, /r\.previousIds=\[/);
});
