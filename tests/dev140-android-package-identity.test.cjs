'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('Mohammad dev159 uses a separate Android application identity',()=>{
 const config=JSON.parse(fs.readFileSync('capacitor.config.json','utf8'));
 const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
 assert.equal(config.appId,'com.mazraati.rabbits.mohammad');
 assert.equal(config.appName,'مزرعة محمد');
 assert.equal(pkg.version,'0.8.48-dev.161');
 assert.notEqual(config.appId,'com.mazraati.rabbits.loay');
});
