const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('../data-mode.js');
const mode = globalThis.MazraatiDataMode;
function storage(initial = {}) {
 const values = new Map(Object.entries(initial));
 return {getItem(key){return values.has(key)?values.get(key):null;},setItem(key,value){values.set(key,String(value));},values};
}
test('fresh install defaults to real without creating demo data',()=>{
 const s=storage();assert.equal(mode.readMode(s),'real');assert.equal(mode.dataKey('real'),mode.REAL_DATA_KEY);assert.equal(s.getItem(mode.DEMO_DATA_KEY),null);
});
test('mode helper switches between independent storage keys',()=>{
 const s=storage(),real={rabbits:[{id:'F1'}],matings:[],litters:[]},demo={rabbits:[{id:'B1'}],matings:[],litters:[]};
 s.setItem(mode.REAL_DATA_KEY,JSON.stringify(real));s.setItem(mode.DEMO_DATA_KEY,JSON.stringify(demo));
 mode.switchMode(s,'demo');assert.equal(mode.readMode(s),'demo');mode.switchMode(s,'real');assert.equal(mode.readMode(s),'real');
 assert.equal(JSON.parse(s.getItem(mode.REAL_DATA_KEY)).rabbits[0].id,'F1');assert.equal(JSON.parse(s.getItem(mode.DEMO_DATA_KEY)).rabbits[0].id,'B1');
});
test('cloud sync requires a valid local real dataset',()=>{
 const s=storage();assert.equal(mode.hasStoredDataset(s,'real'),false);
 s.setItem(mode.REAL_DATA_KEY,JSON.stringify({rabbits:[{id:'M1'}],matings:[],litters:[]}));assert.equal(mode.hasStoredDataset(s,'real'),true);
 assert.equal(mode.hasStoredDataset(s,'demo'),false);
});
test('Loay app exposes independent real/demo switching and offline fixture loading',()=>{
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8');
 assert.ok(app.includes("const IS_DEMO_MODE=DATA_MODE.readMode(localStorage)==='demo'"));
 assert.ok(app.includes('const KEY=IS_DEMO_MODE?DEMO_DATA_KEY:REAL_DATA_KEY'));
 assert.ok(app.includes('switchFarmDataMode'));assert.ok(app.includes('DATA_MODE.setMode(localStorage,targetMode)'));
 assert.ok(app.includes("localStorage.setItem(DEMO_DATA_KEY,serialized)"));
 assert.ok(app.includes("fetch('./test-data/herd-50-demo.json'"));
 assert.ok(html.includes('id="dataModeToggle"'));assert.ok(html.includes('id="dataModeStatus"'));
});
test('demo contamination protection remains enabled',()=>{
 const app=fs.readFileSync('app.js','utf8');assert.ok(app.includes('quarantineDemoContaminationOnly'));assert.ok(app.includes('saveRealQuarantineSnapshot'));
});
