'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('Loay app switches between independent registries and keeps backups isolated',()=>{
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(app,/const IS_DEMO_MODE=DATA_MODE\\.readMode\\(localStorage\\)==='demo'/);assert.match(app,/const KEY=IS_DEMO_MODE\\?DEMO_DATA_KEY:REAL_DATA_KEY/);
 assert.match(app,/const BACKUP_KEY=IS_DEMO_MODE\\?'mazraati_rabbits_demo_backups_v1':'mazraati_rabbits_backups_v1'/);
 assert.match(app,/const CORRUPT_KEY=IS_DEMO_MODE\\?'mazraati_rabbits_demo_corrupt_recovery_v1':'mazraati_rabbits_corrupt_recovery_v1'/);
 assert.match(app,/switchFarmDataMode/);assert.match(html,/id="dataModeToggle"/);assert.match(html,/id="dataModeStatus"/);
 assert.match(html,/مزرعة لؤي/);assert.match(html,/المساعد الذكي/);assert.match(sw,/v195-dev154-loay-demo-switch/);
});

test('real data, quarantine protection, and sync remain enabled without demo selection',()=>{
 const app=fs.readFileSync('app.js','utf8'),sync=fs.readFileSync('shared-sync.js','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(app,/quarantineDemoContaminationOnly/);assert.match(app,/saveRealQuarantineSnapshot/);
 assert.match(app,/mazraati_rabbits_real_quarantine_v1/);
 assert.match(sync,/async function synchronize/);assert.match(app,/MazraatiSharedSync/);
 assert.doesNotMatch(sw,/loay-real-herd-2026\.json/);
});
test('demo mode loads only into the demo key and offline cache includes its fixture',()=>{
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8'),sync=fs.readFileSync('scripts/sync-www.cjs','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(app,/localStorage\\.setItem\\(DEMO_DATA_KEY/);
 assert.match(app,/fetch\\('\.\\/test-data\\/herd-50-demo\\.json'/);
 assert.match(sync,/dataModeToggle/);assert.match(sync,/IS_DEMO_MODE\\?DEMO_DATA_KEY:REAL_DATA_KEY/);
 assert.match(sw,/v195-dev154-loay-demo-switch/);assert.match(sw,/\.\/test-data\/herd-50-demo\.json/);
 assert.match(html,/id="dataModeToggle"/);
});
