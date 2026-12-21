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

test('dev160 sex conversion does not get blocked by incomplete shared-sync login', () => {
  const authLine = source.match(/^const hasAuthenticatedSharedSync=.*;$/m)?.[0];
  assert.ok(authLine, 'conversion auth-state helper exists');
  const context = {};
  require('node:vm').runInNewContext(`${authLine}\\nthis.check=hasAuthenticatedSharedSync`, context);
  assert.equal(context.check({url:'https://farm.supabase.co',anonKey:'key',farmId:'farm'}, null), false);
  assert.equal(context.check({url:'https://farm.supabase.co'}, {access_token:'token'}), false);
  assert.equal(context.check({url:'https://farm.supabase.co',anonKey:'key',farmId:'farm'}, {access_token:'token'}), true);
  assert.match(source, /nextId=await allocateRabbitIdForConversion\\(desiredPrefix\\)/);
});

test('weight cage search matches only measurements recorded in that cage', () => {
  const normalizeLine = source.match(/^function normalizeCageId\\(value\\).*$/m)?.[0];
  const matchLine = source.match(/^const weightMatchesCage=.*;$/m)?.[0];
  assert.ok(normalizeLine && matchLine, 'cage normalization and weight matcher exist');
  const context = {};
  require('node:vm').runInNewContext(`${normalizeLine}\\n${matchLine}\\nthis.match=weightMatchesCage`, context);
  assert.equal(context.match({cage:'C5'}, {cage:'C5'}, 'C5'), true);
  assert.equal(context.match({cage:'C5'}, {cage:'C7'}, 'C5'), false);
  assert.equal(context.match({cage:'C5'}, {}, 'C5'), true, 'legacy measurement falls back to current cage');
  assert.equal(context.match({cage:'C5'}, {cage:'C7'}, 'C7'), true);
  assert.match(source, /if\\(!weightMatchesCage\\(r,w,cageQuery\\)\\)return/);
});
