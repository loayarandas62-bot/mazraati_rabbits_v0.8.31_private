const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('independent birth form is separate from mating-linked birth form', () => {
  assert.match(html, /id="independentBirthForm"/);
  assert.match(html, /id="independentBirthMother"/);
  assert.match(html, /تسجيل ولادة مستقلة دون سجل تزاوج/);
  assert.match(app, /\$\('independentBirthForm'\)\.onsubmit=async e=>/);
});

test('independent birth does not create or complete a mating', () => {
  const start = app.indexOf("$('independentBirthForm').onsubmit=async e=>");
  const end = app.indexOf('function parseFinanceRabbitIds', start);
  assert.ok(start >= 0 && end > start);
  const handler = app.slice(start, end);
  assert.match(handler, /db\.litters\.push\(\{id:litterId,mother:mother\.id,father:fatherId,date,count\}\)/);
  assert.doesNotMatch(handler, /db\.matings|matingId|\.done=true|actualBirth/);
  assert.match(handler, /mother\.birthHistory/);
});

test('standalone litter dates can be edited without a mating', () => {
  assert.match(app, /if\(!m\)\{openDateEditor\(\{type:'birth',matingId:null,litterId:l\.id,date:l\.date\}\);return;\}/);
  assert.match(app, /if\(mating\)\{mating\.actualBirth=date;mating\.done=true;mating\.litterId=l\.id;mating\.outcome='تمت الولادة';\}/);
});
