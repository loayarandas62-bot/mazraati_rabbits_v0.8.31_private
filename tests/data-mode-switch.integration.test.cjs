'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('Mohammad app is permanently pinned to the real registry and never switches datasets',()=>{
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(app,/const IS_DEMO_MODE=false/);assert.match(app,/const KEY=REAL_DATA_KEY/);
 assert.match(app,/const BACKUP_KEY=IS_DEMO_MODE\?'mazraati_rabbits_demo_backups_v1':'mazraati_rabbits_backups_v1'/);
 assert.match(app,/const CORRUPT_KEY=IS_DEMO_MODE\?'mazraati_rabbits_demo_corrupt_recovery_v1':'mazraati_rabbits_corrupt_recovery_v1'/);
 assert.doesNotMatch(app,/switchFarmDataMode|dataModeToggleTop/);
 assert.doesNotMatch(html,/dataModeToggleTop|dataModeStatus|demoHerdBtn|seedDemoBtn/);
 assert.match(html,/مزرعة محمد/);assert.match(html,/المساعد الذكي/);
 assert.match(html,/data-mode\.js/);assert.match(sw,/v215-dev160-weaning-cache-refresh/);
});
test('real data and quarantine protection remain enabled while cloud sync is disabled',()=>{
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(app,/quarantineDemoContaminationOnly/);assert.match(app,/saveRealQuarantineSnapshot/);
 assert.match(app,/mazraati_rabbits_real_quarantine_v1/);
 assert.match(app,/const SYNC_DISABLED=true/);
 assert.doesNotMatch(html,/sharedSyncConnectBtn|sharedSyncTestBtn|sharedSyncPreviewBtn|sharedSyncNowBtn|sharedSupabaseUrl/);
 assert.match(html,/المزامنة السحابية متوقفة نهائياً/);
 assert.doesNotMatch(sw,/loay-real-herd-2026\\.json/);
});
test('web app never imports the demo fixture into the real registry',()=>{
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8'),sync=fs.readFileSync('scripts/sync-www.cjs','utf8');
 assert.doesNotMatch(app,/new URL\('\.\/test-data\/herd-50-demo\.json'/);
 assert.doesNotMatch(app,/localStorage\.setItem\(DEMO_DATA_KEY/);
 assert.doesNotMatch(html,/dataModeToggleTop|demoHerdBtn|seedDemoBtn/);
 assert.match(sync,/app\.includes\('const KEY=REAL_DATA_KEY;'\)/);
 assert.match(sync,/switchFarmDataMode/);
});
