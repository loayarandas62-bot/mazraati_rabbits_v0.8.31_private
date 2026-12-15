'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

test('production app is pinned to the existing real registry and backup keys',()=>{
 const app=fs.readFileSync('app.js','utf8');
 assert.ok(app.includes("const REAL_DATA_KEY=DATA_MODE.REAL_DATA_KEY"));
 assert.ok(app.includes('const KEY=REAL_DATA_KEY'));
 assert.ok(app.includes("const BACKUP_KEY='mazraati_rabbits_backups_v1'"));
 assert.ok(app.includes("const CORRUPT_KEY='mazraati_rabbits_corrupt_recovery_v1'"));
 assert.ok(app.includes('const IS_DEMO_MODE=false'));
});

test('production app has no demo selector, switch handler, or demo storage key',()=>{
 const app=fs.readFileSync('app.js','utf8');
 const html=fs.readFileSync('index.html','utf8');
 for(const term of ['DEMO_DATA_KEY','DATA_MODE.switchMode','switchFarmDataMode','dataModeToggleTop']) assert.equal(app.includes(term),false);
 assert.equal(html.includes('dataModeToggleTop'),false);
 assert.equal(html.includes('فتح السجل التجريبي'),false);
});

test('real seed preserves every existing non-empty real registry',()=>{
 const seed=fs.readFileSync('real-herd-seed.js','utf8');
 assert.ok(seed.includes("if(arrays.some(name=>current[name].length>0))return {status:'preserved'"));
});
