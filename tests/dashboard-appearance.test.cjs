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

test('dev101 applies the purple page background and the unified interface palette', () => {
  const finalBodyRule = [...css.matchAll(/body\{[^}]*\}/g)].at(-1)?.[0] || '';
  assert.ok(finalBodyRule.includes('linear-gradient(135deg,#8bc34a 0%,#7cb342 54%,#8bc34a 100%)!important'));
  assert.match(css, /--navy:#29265f/);
  assert.match(css, /\.summary-grid\{display:grid/);
  assert.match(css, /@media\(min-width:600px\)/);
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
  assert.ok(css.includes('body{background:linear-gradient(135deg,#8bc34a 0%,#7cb342 54%,#8bc34a 100%)!important}'));
  assert.ok(css.includes('.panel{background:linear-gradient(135deg,#e3e0f7 0%,#dcecf0 100%)!important;border-color:#bfc4e4!important}'));
});

test('statistics count cards expose accessible filtered record navigation',()=>{
  const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
  const renderer=app.slice(app.indexOf("const values=[['الإجمالي'"),app.indexOf("if(!$('statsFrom').value)",app.indexOf("const values=[['الإجمالي'")));
  assert.match(renderer,/\['الإجمالي',a\.length,'all'\]/);
  assert.match(renderer,/\['الإناث',[\s\S]*?'female'\]/);
  assert.match(renderer,/\['الذكور',[\s\S]*?'male'\]/);
  assert.match(renderer,/\['الصغار',[\s\S]*?'kits'\]/);
  assert.match(renderer,/role="button"/);
  assert.match(renderer,/tabindex="0"/);
  assert.ok(app.includes("$('statsSummary').addEventListener('click',e=>{const card=e.target.closest('[data-summary]');if(card)activateSummary(card)});"));
  assert.ok(app.includes("$('statsSummary').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-summary]')){e.preventDefault();activateSummary(e.target)}});"));
});

test('latest page background uses the requested grass green without recoloring other UI',()=>{
  const rules=css.split('body{').slice(1).map(part=>'body{'+part.split('}')[0]+'}');
  const active=rules.at(-1)||'';
  assert.ok(active.includes('linear-gradient(135deg,#8bc34a 0%,#7cb342 54%,#8bc34a 100%)!important'));
  assert.doesNotMatch(active,/color:/);
  assert.match(css,/\\.summary\\[role="button"\\]\\{cursor:pointer\\}/);
});
