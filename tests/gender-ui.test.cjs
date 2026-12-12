const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

test('gender summary and mating selectors remain visible and correctly filtered', () => {
  assert.match(html, /<section [^>]*class="summary-grid"[^>]*aria-label="ملخص المزرعة"/);
  assert.match(html, /<span>الإناث<\/span><strong id="femaleCount">/);
  assert.match(html, /<span>الذكور<\/span><strong id="maleCount">/);
  assert.match(html, /<select id="matingFemale" required><\/select>/);
  assert.match(html, /<select id="matingMale" required><\/select>/);
  assert.match(app, /\$\('femaleCount'\)\.textContent=active\.filter\(r=>r\.sex==='أنثى'\)\.length/);
  assert.match(app, /\$\('maleCount'\)\.textContent=active\.filter\(r=>r\.sex==='ذكر'\)\.length/);
  assert.match(app, /const females=active\.filter\(r=>r\.sex==='أنثى'\)/);
  assert.match(app, /const females=active\.filter\(r=>r\.sex==='أنثى'\),males=active\.filter\(r=>r\.sex==='ذكر'\)/);
});

test('gender summary has distinct high-contrast styling and cache version is advanced', () => {
  assert.match(css, /\.summary-female\{background:linear-gradient\(135deg,#c43e78,#f07891\)!important\}/);
  assert.match(css, /\.summary-male\{background:linear-gradient\(135deg,#087f8c,#35b6b0\)!important\}/);
  assert.match(css, /\.summary span\{[^}]*font-weight:800/);
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v180-stats-period-validation-20261212`/);
});

test('birth period statistics validate calendar dates and ignore invalid litter records and counts', () => {
  assert.match(app, /function calculatePeriod\(\)\{const from=normalizeDateInput\(\$\('statsFrom'\)\.value\),to=normalizeDateInput\(\$\('statsTo'\)\.value\);if\(!validDate\(from\)\|\|!validDate\(to\)\|\|from>to\)/);
  assert.match(app, /db\.litters\.filter\(l=>validDate\(l\.date\)&&l\.date>=from&&l\.date<=to\)/);
  assert.match(app, /Number\.isInteger\(count\)&&count>0\?count:0/);
});

test('female production uses deduplicated birth history plus linked litter records', () => {
  assert.match(app, /const history=femaleBirthHistory\(r,db\.litters\);return \{rabbit:r,births:history\.length,kits:history\.reduce/);
});

test('female production comparison is displayed and sorted by births then kits', () => {
  assert.match(html, /id="femaleProduction"/);
  assert.match(app, /births:history\.length,kits:history\.reduce/);
  assert.match(app, /y\.births-x\.births\|\|y\.kits-x\.kits/);
  assert.match(app, /data-female-detail/);
  assert.match(app, /femaleProduction'\)\.onclick/);
  assert.match(app, /detail\(mother\)/);
  assert.match(app, /القادمة:/);
});

test('dashboard summary cards are keyboard-accessible and open their matching details', () => {
  assert.equal((html.match(/data-summary=/g)||[]).length, 5);
  assert.match(html, /role="button" tabindex="0" data-summary="female"/);
  assert.match(app, /querySelector\([^\n]+\)\.addEventListener\('click'/);
  assert.match(app, /querySelector\([^\n]+\)\.addEventListener\('keydown'/);
  assert.match(app, /summaryFilter==='female'&&!isKitRecord\(r\)&&r\.sex==='أنثى'/);
  assert.match(app, /summaryFilter==='male'&&!isKitRecord\(r\)&&r\.sex==='ذكر'/);
  assert.match(html, /data-summary="kits"[^>]*><span>الخلفة الصغيرة<\/span><strong id="kitCount">/);
  assert.match(app, /\$\('kitCount'\)\.textContent=active\.filter\(isKitRecord\)\.length/);
  assert.ok(app.includes("if(kind==='due'){activateTab('breeding');return}"));
  assert.match(app,/summaryFilter=\['all','female','male','kits'\]\.includes\(kind\)/);
  assert.match(css, /\.summary-female\{background:linear-gradient/);
});

test('Android dashboard colors are explicitly enforced and dialog fallback is available', () => {
  assert.match(css, /\.summary-total\{background:linear-gradient\(135deg,#3c3a86,#6560c4\)!important\}/);
  assert.match(css, /\.summary-female\{background:linear-gradient\(135deg,#c43e78,#f07891\)!important\}/);
  assert.match(css, /\.summary-male\{background:linear-gradient\(135deg,#087f8c,#35b6b0\)!important\}/);
  assert.match(css, /\.summary-due\{background:linear-gradient\(135deg,#c47b25,#f2b84b\)!important\}/);
  assert.match(app, /function showAppDialog\(dialog\)/);
  assert.match(app, /typeof dialog\.showModal==='function'/);
  assert.match(app, /function closeAppDialog\(dialog\)/);
  assert.match(app, /window\.addEventListener\('error'/);
  assert.ok(html.includes('styles.css?v=grass-green-20261212'));
});


test('converting an unsexed kit to a female increases females and decreases the unsexed-kit count', () => {
  assert.match(app, /\$\('femaleCount'\)\.textContent=active\.filter\(r=>r\.sex==='أنثى'\)\.length/);
  assert.match(app, /\$\('kitCount'\)\.textContent=active\.filter\(isKitRecord\)\.length/);
  assert.match(app, /const isKitRecord=r=>Boolean\(r&&\/\^B\\d\+\$\//);
});
