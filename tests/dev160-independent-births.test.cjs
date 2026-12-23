const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.js','utf8');
const html = fs.readFileSync('index.html','utf8');
test('dev160 manual and voice births are independent of mating',()=>{
 assert.match(html,/id="birthFather"/);
 assert.match(app,/const selectedBirthFather=\$\('birthFather'\)\.value/);
 const manual=app.slice(app.indexOf("$('birthForm').onsubmit="),app.indexOf('function parseFinanceRabbitIds'));
 assert.match(manual,/fatherId=\$\('birthFather'\)\.value/);
 assert.match(manual,/father:father\?\.id\|\|''/);
 assert.doesNotMatch(manual,/matingId/);
 const voice=app.slice(app.indexOf('async function handleVoiceBirthCommand'),app.indexOf('function parseVoiceFinanceCommand'));
 assert.doesNotMatch(voice,/db\.matings|matingId|mating\.done|actualBirth/);
 assert.match(voice,/دون المساس بسجلات التزاوج/);
});
