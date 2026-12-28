'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('Loay dev159 keeps the established Android identity and signing key',()=>{
 const config=JSON.parse(fs.readFileSync('capacitor.config.json','utf8'));
 const workflow=fs.readFileSync('.github/workflows/build-dev159-loay-slaughter-apk.yml','utf8');
 const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
 assert.equal(config.appId,'com.mazraati.rabbits.loay.standalone'); assert.equal(config.appName,'مزرعة لؤي المستقلة');
 assert.equal(pkg.version,'0.8.48-dev.164');
 assert.match(workflow,/versionCode 159/); assert.match(workflow,/signing\/mazraati-debug\.keystore/);
 assert.match(workflow,/storeFile rootProject\.file\("mazraati-debug\.keystore"\)/);
 assert.match(workflow,/Verify APK metadata/);
});
