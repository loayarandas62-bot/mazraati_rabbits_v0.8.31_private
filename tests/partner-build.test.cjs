const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {transform,VERSION,APP_ID,APP_NAME}=require('../scripts/prepare-partner-build.cjs');
const root=path.resolve(__dirname,'..');
const source=Object.fromEntries(['app.js','index.html','manifest.webmanifest','sw.js','capacitor.config.json','package.json'].map(n=>[n,fs.readFileSync(path.join(root,n),'utf8')]));
test('partner build has independent app identity',()=>{const o=transform(source);assert.equal(JSON.parse(o['capacitor.config.json']).appId,APP_ID);assert.equal(JSON.parse(o['package.json']).version,VERSION);assert.match(o['index.html'],/مزرعتي للأرانب - الشريك/);assert.equal(JSON.parse(o['manifest.webmanifest']).short_name,'مزرعتي شريك')});
test('partner storage and backups are isolated',()=>{const a=transform(source)['app.js'];assert.match(a,/mazraati_rabbits_partner_v1/);assert.match(a,/mazraati_rabbits_partner_backups_v1/);assert.match(a,/mazraati_rabbits_partner_corrupt_recovery_v1/);assert.match(a,/_mazraatiEdition:'partner'/);assert.match(a,/payload\?\._mazraatiEdition!=='partner'/);assert.doesNotMatch(a,/const KEY='mazraati_rabbits_v1'/)});
test('partner offline cache is isolated',()=>{const sw=transform(source)['sw.js'];assert.match(sw,/mazraati-rabbits-partner-/);assert.match(sw,/CACHE_PREFIX}v1/)});
test('transform fails closed if owner storage source changes',()=>assert.throws(()=>transform({...source,'app.js':source['app.js'].replace("const KEY='mazraati_rabbits_v1';",'')}),/storage key/));
