const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const pkg = require('../package.json');

test('dev95 keeps total rabbits unique and counts only unsexed offspring in the litter card', () => {
  assert.equal(pkg.version, '0.8.32-dev.95');
  assert.match(app, /\$\('totalCount'\)\.textContent=active\.length/);
  assert.match(app, /\$\('kitCount'\)\.textContent=active\.filter\(isUnsexedOffspringRecord\)\.length/);
  assert.match(app, /const isUnsexedOffspringRecord=r=>Boolean\(isOffspringRecord\(r\)&&r\.sex==='غير محدد'\)/);
  assert.match(app, /const young=db\.rabbits\.filter\(r=>isUnsexedOffspringRecord\(r\)&&!r\.archived\)/);
});

test('selling or archiving a doe removes her open mating from upcoming counts and alerts without deleting history', () => {
  assert.match(app, /const isActiveFemaleMating=m=>\{const female=db\.rabbits\.find\(r=>r\.id===m\?\.female\);return Boolean\(female&&!female\.archived&&female\.sex==='أنثى'\)\}/);
  assert.match(app, /dueCount'\)\.textContent=db\.matings\.filter\(m=>isActiveFemaleMating\(m\)&&!m\.done/);
  assert.match(app, /db\.matings\.filter\(m=>isActiveFemaleMating\(m\)&&!m\.done&&!m\.seen\)/);
  assert.match(app, /db\.matings\.filter\(m=>isActiveFemaleMating\(m\)&&!m\.done&&!m\.seen&&validDate\(m\.due\)/);
  assert.match(app, /r\.archived=true;r\.archiveReason='تم بيعه'/);
  assert.match(app, /matingHistory=db\.matings\.filter\(m=>m\.female===r\.id\|\|m\.male===r\.id\)/);
});

test('date controls in finance and production are widened without changing non-date controls', () => {
  assert.match(html, /id="purchaseRabbitBirth" type="date"/);
  assert.match(css, /#financePanel #purchaseRabbitBirth/);
  assert.match(css, /#financePanel #purchaseFields \.two-cols:has\(#purchaseRabbitBirth\)/);
  assert.match(css, /#financeEditDialog #financeEditDate/);
  assert.match(css, /#statsPanel input\[type="date"\]/);
  assert.match(css, /#statsPanel \.two-cols:has\(input\[type="date"\]\)/);
});

test('dev95 cache is advanced and sync remains unimplemented', () => {
  assert.match(sw, /v140-dev95-mohammed/);
  assert.doesNotMatch(app, /supabase\.from\(|sharedFarmSync/);
});
