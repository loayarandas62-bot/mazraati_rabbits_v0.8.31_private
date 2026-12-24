const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
const sw=fs.readFileSync('sw.js','utf8');
const pkg=require('../package.json');
const capacitor=JSON.parse(fs.readFileSync('capacitor.config.json','utf8'));
test('Mohammad dev159 keeps its distinct app identity and independent Android package',()=>{
 assert.equal(pkg.version,'0.8.48-dev.160');
 assert.equal(capacitor.appId,'com.mazraati.rabbits.mohammad.independent');
 assert.equal(capacitor.appName,'مزرعة محمد');
 assert.match(html,/dev160/);assert.match(html,/مزرعة محمد/);
 assert.ok(html.includes('icons/mohammed-rabbit.svg'));
 assert.equal(manifest.name,'مزرعة محمد');
 assert.ok(manifest.icons.some(icon=>icon.src==='./icons/mohammed-rabbit.svg'));
 assert.match(sw,/v217-dev160-independent-birth-weaning-cage-fix/);
 assert.ok(sw.includes('icons/mohammed-rabbit.svg'));
});
test('web and Android launcher artwork uses Mohammad rabbit identity',()=>{
 const svg=fs.readFileSync('icons/mohammed-rabbit.svg','utf8');
 const native=fs.readFileSync('android-resources/drawable/mazraati_launcher_foreground.xml','utf8');
 assert.match(svg,/<svg[^>]*viewBox="0 0 512 512"/);
 assert.match(svg,/#49358F/i);assert.match(svg,/#268FAD/i);assert.match(svg,/مزرعة محمد/);
 assert.match(native,/#241A46/);assert.match(native,/#16A6A1/);assert.match(native,/#F0B94B/);
});
