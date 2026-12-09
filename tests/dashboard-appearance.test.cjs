const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');

test('new farm dashboard keeps the requested Arabic RTL identity and assistant controls', () => {
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /<title>مزرعتي للأرانب<\/title>/);
  assert.match(html, /<h1>مزرعتي للأرانب<\/h1><p class="brand-subtitle">مزرعة لؤي<\/p>/);
  assert.match(html, /class="topbar"/);
  assert.match(html, /class="brand-rabbit"><img src="icons\/loay-palestine-rabbit\.svg" alt="أيقونة مزرعة لؤي"><\/div>/);
  assert.doesNotMatch(html, /مزرعة محمد|الشريك/);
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
  const bodyRule = css.match(/body\{[^}]+\}/)?.[0] || '';
  assert.match(rootRule, /background:#e8f4ed/);
  assert.match(bodyRule, /linear-gradient\(180deg,#e8f4ed/);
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
