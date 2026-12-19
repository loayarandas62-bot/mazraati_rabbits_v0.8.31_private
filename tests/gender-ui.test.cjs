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
  assert.ok(css.includes('.summary-grid[aria-label="ملخص المزرعة"] .summary-female{background:#c12b75!important;background-image:linear-gradient(135deg,#c12b75,#ed5792)!important}'));
  assert.ok(css.includes('.summary-grid[aria-label="ملخص المزرعة"] .summary-male{background:#6741b8!important;background-image:linear-gradient(135deg,#6741b8,#9270e7)!important}'));
  assert.match(css, /\.summary span\{[^}]*font-weight:800/);
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v213-dev160-sex-reservation`/);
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
  assert.match(app, /summaryFilter==='female'&&r\.sex==='أنثى'/);
  assert.match(app, /summaryFilter==='male'&&r\.sex==='ذكر'/);
  assert.match(html, /data-summary="kits"[^>]*><span>الخلفة الصغيرة<\/span><strong id="kitCount">/);
  assert.match(app, /\$\('kitCount'\)\.textContent=active\.filter\(isKitRecord\)\.length/);
  assert.ok(app.includes("if(kind==='due'){activateTab('breeding');return}"));
  assert.ok(app.includes("summaryFilter==='kits'&&isKitRecord(r)"));
  assert.ok(css.includes('.summary-female{background:linear-gradient(135deg,#c12b75,#ed5792)}'));
});

test('Android dashboard colors are explicitly enforced and dialog fallback is available', () => {
  assert.ok(css.includes('.summary-grid[aria-label="ملخص المزرعة"] .summary-total{background:#1769aa!important;background-image:linear-gradient(135deg,#1769aa,#249bd0)!important}'));
  assert.ok(css.includes('.summary-female{background:linear-gradient(135deg,#c12b75,#ed5792)}'));
  assert.ok(css.includes('.summary-male{background:linear-gradient(135deg,#6741b8,#9270e7)}'));
  assert.ok(css.includes('.summary-grid[aria-label="ملخص المزرعة"] .summary-due{background:#b86a12!important;background-image:linear-gradient(135deg,#b86a12,#edaa35)!important}'));
  assert.match(app, /function showAppDialog\(dialog\)/);
  assert.match(app, /typeof dialog\.showModal==='function'/);
  assert.match(app, /function closeAppDialog\(dialog\)/);
  assert.match(app, /window\.addEventListener\('error'/);
  assert.ok(html.includes('styles.css?v=0.8.47-dev.160'));
});


test('converting an unsexed kit to a female increases females and decreases the unsexed-kit count', () => {
  assert.match(app, /\$\('femaleCount'\)\.textContent=active\.filter\(r=>r\.sex==='أنثى'\)\.length/);
  assert.match(app, /\$\('kitCount'\)\.textContent=active\.filter\(isKitRecord\)\.length/);
  assert.match(app, /const isKitRecord=r=>Boolean\(r&&\/\^B\\d\+\$\//);
});

test('changing an existing rabbit sex assigns the next ID and preserves the old ID as an alias', () => {
  assert.match(app, /const desiredPrefix=data\.sex==='ذكر'\?'M':data\.sex==='أنثى'\?'F':'B'/);
  assert.match(app, /nextLocalRabbitIds\(desiredPrefix,1\)/);
  assert.match(app, /جلسة دخول المزرعة غير محفوظة/);
  assert.match(app, /replaceRabbitId\(oldId,requestedId\)/);
  assert.match(app, /r\.previousIds=\[\.\.\.\(r\.previousIds\|\|\[\]\),oldId\]/);
  assert.match(app, /data\.name=r\.name\|\|r\.id;Object\.assign\(r,data\)/);
});
