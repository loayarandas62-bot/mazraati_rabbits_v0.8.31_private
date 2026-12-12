'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('index.html','utf8');
const css = fs.readFileSync('styles.css','utf8');
const app = fs.readFileSync('app.js','utf8');

test('dev109 renders the dataset switch in a dedicated visible strip below assistant controls', () => {
  const assistantEnd = html.indexOf('</section>', html.indexOf('class="assistant-controls"'));
  const strip = html.indexOf('class="data-mode-strip"');
  const main = html.indexOf('<main>');
  assert.ok(assistantEnd >= 0 && strip > assistantEnd && strip < main, 'switch strip must sit between assistant controls and main content');
  assert.match(html, /<button id="dataModeToggleTop"[^>]*class="data-mode-toggle"/);
  assert.match(css, /\.data-mode-strip\{[^}]*display:flex!important/s);
  assert.match(css, /\.data-mode-strip \.data-mode-toggle\{[^}]*display:block!important/s);
  assert.match(app, /\$\('dataModeToggleTop'\)\.onclick=\(\)=>\$\('demoHerdBtn'\)\.click\(\)/);
});
