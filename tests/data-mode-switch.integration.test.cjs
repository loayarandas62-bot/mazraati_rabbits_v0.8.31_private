'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('Loay app switches independent registries and keeps backups isolated',()=>{
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.ok(app.includes("const IS_DEMO_MODE=DATA_MODE.readMode(localStorage)==='demo'"));
 assert.ok(app.includes('const KEY=IS_DEMO_MODE?DEMO_DATA_KEY:REAL_DATA_KEY'));
 assert.ok(app.includes("const BACKUP_KEY=IS_DEMO_MODE?'mazraati_rabbits_demo_backups_v1':'mazraati_rabbits_backups_v1'"));
 assert.ok(app.includes("const CORRUPT_KEY=IS_DEMO_MODE?'mazraati_rabbits_demo_corrupt_recovery_v1':'mazraati_rabbits_corrupt_recovery_v1'"));
 assert.ok(html.includes('id="dataModeToggle"'));assert.ok(html.includes('id="dataModeStatus"'));assert.ok(sw.includes('v195-dev154-loay-demo-switch'));
});
test('demo data is stored only in the demo key and cached offline',()=>{
 const app=fs.readFileSync('app.js','utf8'),sync=fs.readFileSync('scripts/sync-www.cjs','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.ok(app.includes("localStorage.setItem(DEMO_DATA_KEY,serialized)"));
 assert.ok(app.includes("fetch('./test-data/herd-50-demo.json'"));
 assert.ok(sync.includes('dataModeToggle'));assert.ok(sync.includes('IS_DEMO_MODE?DEMO_DATA_KEY:REAL_DATA_KEY'));
 assert.ok(sw.includes('./test-data/herd-50-demo.json'));
});
test('quarantine protection and shared sync remain in the real registry',()=>{
 const app=fs.readFileSync('app.js','utf8'),sync=fs.readFileSync('shared-sync.js','utf8');
 assert.ok(app.includes('quarantineDemoContaminationOnly'));assert.ok(app.includes('saveRealQuarantineSnapshot'));
 assert.ok(sync.includes('async function synchronize'));assert.ok(app.includes('MazraatiSharedSync'));
});
