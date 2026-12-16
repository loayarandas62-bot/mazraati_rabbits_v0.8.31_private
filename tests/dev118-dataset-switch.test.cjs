const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('production does not load or switch to an edited demo dataset', () => {
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8');
 assert.match(app,/const IS_DEMO_MODE=false/);
 assert.doesNotMatch(app,/switchFarmDataMode|dataModeToggleTop/);
 assert.doesNotMatch(html,/dataModeToggleTop|dataModeStatus/);
});

test('production initialization is pinned to the real registry, not the demo fixture', () => {
 const app=fs.readFileSync('app.js','utf8');
 assert.match(app,/const KEY=REAL_DATA_KEY/);
 assert.match(app,/const IS_DEMO_MODE=false/);
 assert.doesNotMatch(app,/fetch\(['"]\.\/test-data\/herd-50-demo\.json['"]/);
});
