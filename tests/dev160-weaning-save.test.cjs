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

test('dev160 sex conversion falls back locally when shared-sync authentication is unavailable', () => {
  assert.match(source, /const hasAuthenticatedSharedSync=\(cfg,session\)=>Boolean\(cfg\?\.url&&cfg\?\.anonKey&&cfg\?\.farmId&&session\?\.access_token\)/);
  assert.match(source, /if\(!hasAuthenticatedSharedSync\(cfg,session\)\)return nextLocalRabbitIds\(prefix,1\)\[0\]/);
  assert.match(source, /nextId=await allocateRabbitIdForConversion\(desiredPrefix\)/);
  assert.match(source, /return \(await sharedSyncClient\.allocateRabbitIds\(prefix,1\)\)\[0\]/);
});

test('weight cage search filters individual measurements by their recorded cage', () => {
  assert.match(source, /function normalizeCageId\(value\)/);
  assert.match(source, /const weightMatchesCage=/);
  assert.match(source, /\(r\.weights\|\|\[\]\)\.some\(w=>weightMatchesCage\(r,w,cageQuery\)\)/);
  assert.match(source, /if\(!weightMatchesCage\(r,w,cageQuery\)\)return/);
});

test('cage lookup accepts bare numeric cage numbers as C-number identifiers', () => {
  assert.match(source, /function normalizeCageId\(value\)\{const raw=String\(value\?\?'\'\)\.trim\(\)\.toUpperCase\(\),match=\/\^\(\?:C\)\?0\*\(\\d\+\)\$\/\.exec\(raw\)/);
});

test('returning a converted rabbit to unspecified sex changes its ID back to B and offspring classification follows the current ID', () => {
  assert.match(source, /if\(currentPrefix!==desiredPrefix\)\{/);
  assert.match(source, /const isOffspringRecord=r=>Boolean\(r&&\(r\.litterId\|\|isKitRecord\(r\)\)\)/);
  assert.match(source, /function isWeaningRecord\(r\)[\s\S]{0,220}previousIds/);
});
