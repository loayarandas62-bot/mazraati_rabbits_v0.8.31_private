const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');

test('new farm dashboard keeps the requested Arabic RTL identity and assistant controls', () => {
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.ok(html.includes('<title>مزرعتي للأرانب</title>'));
  assert.match(html, /class="topbar"/);
  assert.match(html, /class="brand-rabbit"/);
  assert.match(html, /مزرعة لؤي/);
  assert.ok(html.includes('icons/loay-palestine-rabbit.svg'));
  assert.match(html, /id="vetConsultBtn"/);
  assert.match(html, /id="voiceBtn"/);
  assert.match(html, /id="speakerBtn"/);
});

test('dashboard has seven summary cards and all main navigation sections', () => {
  const summary = html.match(/<section id="homePanel"[\s\S]*?<\/section>/)?.[0] || '';
  assert.equal((summary.match(/class="summary summary-card/g) || []).length, 7);
  for (const tab of ['home','rabbits','breeding','alerts','archive','finance','weights','stats','backups','settings']) {
    assert.match(html, new RegExp('data-tab="' + tab + '"'));
  }
});

test('main screen background is deliberately non-white and uses responsive dashboard styling', () => {
  const rootRule = css.match(/:root\{[^}]+\}/)?.[0] || '';
  const bodyRules = css.match(/body\{[^}]+\}/g) || [];
  const bodyRule = bodyRules.at(-1) || '';
  assert.match(rootRule, /background:#e9e9fb/);
  assert.match(bodyRule, /radial-gradient/);
  assert.match(bodyRule, /linear-gradient\(160deg,#e9e9fb/);
  assert.match(css, /\.summary-grid\{display:grid/);
  assert.match(css, /@media\(min-width:600px\)/);
  assert.doesNotMatch(bodyRule, /background:\s*(?:#fff|white)(?:;|$)/i);
});

test('dashboard summary cards expose accessible labels and keyboard focus', () => {
  const summary = html.match(/<section id="homePanel"[\s\S]*?<\/section>/)?.[0] || '';
  assert.equal((summary.match(/role="button" tabindex="0"/g) || []).length, 5);
  for (const label of ['إجمالي الأرانب','الإناث','الذكور','الخلفة الصغيرة','مواعيد ولادة قريبة']) {
    assert.ok(summary.includes(label), 'accessible summary exists: ' + label);
  }
});

test('dev93 replaces the forest palette with the new indigo lagoon coral identity', () => {
  assert.match(css, /--navy:#29265f/);
  assert.match(css, /--teal:#087f8c/);
  assert.match(css, /linear-gradient\(125deg,#29265f 0%,#45418c 48%,#087f8c 100%\)/);
  assert.match(css, /\.summary-female\{background:linear-gradient\(135deg,#c43e78,#f07891\)!important\}/);
  assert.match(css, /\.speaker-control-btn\{background:linear-gradient\(145deg,#ffe2bd,#ffc36c\)/);
});


test('dev94 visible page and content panels are tinted rather than white', () => {
  const bodyRules = css.match(/body\\{[^}]+\\}/g) || [];
  const finalBody = bodyRules.at(-1) || '';
  const panelRules = css.match(/\\.panel\\{[^}]+\\}/g) || [];
  const finalPanel = panelRules.at(-1) || '';
  assert.match(finalBody, /background:linear-gradient\\(135deg,#dcdaf2 0%,#d3e9eb 54%,#f3dfdc 100%\\)!important/);
  assert.match(finalPanel, /background:linear-gradient\\(135deg,#e3e0f7 0%,#dcecf0 100%\\)!important/);
  assert.doesNotMatch(finalPanel, /background:\\s*(?:#fff|white)(?:;|$)/i);
});
