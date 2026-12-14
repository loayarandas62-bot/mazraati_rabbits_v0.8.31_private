const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('www/index.html', 'utf8');
const app = fs.readFileSync('www/app.js', 'utf8');

test('rabbit number is editable only for existing records', () => {
  const field = html.match(/<input id="rabbitDisplayId"[^>]*>/)?.[0] || '';
  assert.match(field, /type="text"/);
  assert.doesNotMatch(field, /readonly/i);
  assert.ok(app.includes("$('rabbitDisplayId').readOnly=!r"));
});

test('manual rabbit number changes validate format, sex prefix and duplicates', () => {
  assert.ok(app.includes("if(!/^[MFB][1-9][0-9]*$/.test(requestedId))"));
  assert.ok(app.includes("requestedId[0]!==desiredPrefix"));
  assert.ok(app.includes('رقم الأرنب مستخدم حالياً أو محفوظ كرقم سابق'));
  assert.ok(app.includes('remote.state.rabbits.some'));
  assert.ok(app.includes('replaceRabbitId(oldId,requestedId)'));
  assert.ok(app.includes('r.previousIds=['));
});
