const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync('app.js', 'utf8');

test('weaning save button is an explicit button with a direct click handler', () => {
  assert.ok(source.includes('<button id="saveWeaningData" class="small-btn" type="button">حفظ بيانات الفطام</button>'));
  assert.match(source, /saveButton\.addEventListener\('click',[\s\S]{0,180}saveWeaning\(\)/);
  assert.match(source, /form\.addEventListener\('submit',[\s\S]{0,120}saveWeaning\(\)/);
  assert.match(source, /if\(save\(\)\)\{detail\(db\.rabbits\.find\(item=>item\.id===r\.id\)\|\|r\);return true\}/);
});
