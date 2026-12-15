'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

test('production build has no real/demo dataset switching path',()=>{
 const app=fs.readFileSync('app.js','utf8');
 const html=fs.readFileSync('index.html','utf8');
 for(const term of ['switchFarmDataMode','DATA_MODE.switchMode','DEMO_DATA_KEY','dataModeToggleTop']) assert.equal(app.includes(term),false);
 assert.equal(html.includes('dataModeToggleTop'),false);
});
