const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

test('weaning entry is attached to an individual B record and has date, weight, cage, and save', () => {
  assert.match(html, /id="weaningRabbitSelect"/);
  assert.match(html, /id="weaningEntryDate"/);
  assert.match(html, /id="weaningEntryWeight"/);
  assert.match(html, /id="weaningEntryCage"/);
  assert.match(html, /id="weaningRecordForm"/);
});

test('saving weaning stores age from the chosen date, weight, and cage on the rabbit record', () => {
  assert.match(app, /r\.weaningDate=date/);
  assert.match(app, /r\.weaningWeight=weight/);
  assert.match(app, /r\.weaningAge=Math\.round\(\(Date\.parse\(date\+'T00:00:00Z'\)-Date\.parse\(r\.birth\+'T00:00:00Z'\)\)\/86400000\)/);
  assert.match(app, /r\.cage=cage/);
});

test('weaning age and weight remain visible on the rabbit record without a duplicate detail form', () => {
  assert.doesNotMatch(app, /id="weanForm"/);
  assert.match(app, /بيانات الفطام/);
  assert.match(app, /r\.weaningAge/);
  assert.match(app, /r\.weaningWeight/);
});

test('sex conversion updates the same rabbit object rather than replacing its saved weaning properties', () => {
  assert.match(app, /Object\.assign\(r,data\)/);
});
