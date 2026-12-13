const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('switching back to an edited demo dataset validates its structure, not fixture counts', () => {
  const source = fs.readFileSync('app.js', 'utf8');
  const start = source.indexOf("const raw=localStorage.getItem(DEMO_DATA_KEY);");
  assert.notEqual(start, -1, 'demo dataset branch must exist');
  const end = source.indexOf("\n   }else{", start);
  assert.notEqual(end, -1, 'demo dataset validation branch must end before fixture initialization');
  const savedDatasetCheck = source.slice(start, end);
  assert.match(savedDatasetCheck, /Array\.isArray\(saved\.rabbits\)/);
  assert.match(savedDatasetCheck, /Array\.isArray\(saved\.sales\)/);
  assert.doesNotMatch(savedDatasetCheck, /saved\.(rabbits|matings|litters|expenses|sales)\.length\s*!==/);
});

test('first-time demo fixture still enforces the approved fixture counts', () => {
  const source = fs.readFileSync('app.js', 'utf8');
  const start = source.indexOf("const demo=normalizeImported(await response.json());");
  assert.notEqual(start, -1, 'first-time fixture loading must exist');
  const end = source.indexOf("const serialized=JSON.stringify(demo);", start);
  assert.notEqual(end, -1, 'fixture validation must precede storage');
  const fixtureCheck = source.slice(start, end);
  assert.match(fixtureCheck, /demo\.rabbits\.length!==50/);
  assert.match(fixtureCheck, /demo\.matings\.length!==11/);
  assert.match(fixtureCheck, /demo\.litters\.length!==6/);
});
