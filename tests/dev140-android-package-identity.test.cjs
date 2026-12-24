'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('independent dev160 build has its own Android identity and stable signing key',()=>{
 const config=JSON.parse(fs.readFileSync('capacitor.config.json','utf8'));
 const workflow=fs.readFileSync('.github/workflows/dev160-android.yml','utf8');
 const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
 assert.equal(config.appId,'com.mazraati.rabbits.mohammad.independent');
 assert.equal(config.appName,'مزرعة محمد');
 assert.equal(pkg.version,'0.8.48-dev.160');
 assert.notEqual(config.appId,'com.mazraati.rabbits.loay.independent');
 assert.match(workflow,/versionCode 160/);
 assert.match(workflow,/signing\/mazraati-debug\.keystore/);
 assert.match(workflow,/storeFile rootProject\.file\("mazraati-debug\.keystore"\)/);
 assert.match(workflow,/assembleDebug/);
});
