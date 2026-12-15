const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
const icon = cfg.appName === 'مزرعة لؤي' ? 'icons/loay-palestine-rabbit.svg' : 'icons/mohammed-rabbit.svg';

test('twin dashboard keeps Arabic RTL identity and assistant controls', () => {
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.ok(html.includes('<title>مزرعتي للأرانب</title>'));
  assert.match(html, /class="topbar"/);
  assert.match(html, /class="brand-rabbit"/);
  assert.match(html, new RegExp(cfg.appName));
  assert.ok(html.includes(icon));
  assert.match(html, /id="vetConsultBtn"/);
  assert.match(html, /id="voiceBtn"/);
  assert.match(html, /id="speakerBtn"/);
});

test('dashboard has seven summary cards and all main navigation sections', () => {
  const summary = html.match(/<section id="homePanel"[\\s\\S]*?<\\/section>/)?.[0] || '';
  assert.equal((summary.match(/class="summary summary-card/g) || []).length, 7);
  for (const tab of ['home','rabbits','breeding','alerts','archive','finance','weights','stats','backups','settings']) assert.match(html, new RegExp('data-tab="' + tab + '"'));
});

test('dev101 applies the purple page background and the unified interface palette', () => {
  const finalBodyRule = [...css.matchAll(/body\\{[^}]*\\}/g)].at(-1)?.[0] || '';
  assert.ok(finalBodyRule.includes('linear-gradient(155deg,#e3d9f3 0%,#e7e8f8 52%,#f6e4e8 100%)!important'));
  assert.match(css, /--navy:#29265f/);
  assert.match(css, /\\.summary-grid\\{display:grid/);
  assert.match(css, /@media\\(min-width:600px\\)/);
});

test('dashboard summary cards expose accessible labels and keyboard focus', () => {
  const summary = html.match(/<section id="homePanel"[\\s\\S]*?<\\/section>/)?.[0] || '';
  assert.equal((summary.match(/role="button" tabindex="0"/g) || []).length, 5);
  for (const label of ['إجمالي الأرانب','الإناث','الذكور','الخلفة الصغيرة','مواعيد ولادة قريبة']) assert.ok(summary.includes(label));
});

test('dev93 and dev94 dashboard palette remains unchanged', () => {
  assert.match(css, /--navy:#29265f/);
  assert.match(css, /--teal:#087f8c/);
  assert.ok(css.includes('body{background:linear-gradient(135deg,#dcdaf2 0%,#d3e9eb 54%,#f3dfdc 100%)!important}'));
  assert.ok(css.includes('.panel{background:linear-gradient(135deg,#e3e0f7 0%,#dcecf0 100%)!important;border-color:#bfc4e4!important}'));
});
