const fs=require('node:fs');const path=require('node:path');const test=require('node:test');const assert=require('node:assert/strict');const root=path.resolve(__dirname,'..');const app=fs.readFileSync(path.join(root,'app.js'),'utf8');const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
test('weaning data is cleared from the active register after a kit is converted to a sexed rabbit',()=>{
 const start=app.indexOf('const wasOffspring=isOffspringRecord(r)'),end=app.indexOf('}else{const prefix=data.sex',start),conversion=app.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(conversion,/Object\.assign\(r,data\);if\(wasOffspring&&\['ذكر','أنثى'\]\.includes\(data\.sex\)\)\{delete r\.weaningDate;delete r\.weaningWeight\}/);
});
test('mating cards expose deletion and preserve an actual litter by detaching its mating link',()=>{assert.match(app,/data-delete-mating/);assert.match(app,/db\.litters\.forEach\(l=>\{if\(l\.matingId===m\.id\)delete l\.matingId/);assert.match(app,/db\.matings=db\.matings\.filter\(x=>x\.id!==m\.id\)/);});
test('mating delete action is available for active and failed attempts',()=>{const render=app.slice(app.indexOf('const activeHtml='),app.indexOf("$('matingList').innerHTML="));assert.match(render,/data-delete-mating/);assert.match(render,/failedHtml/);});
test('service worker cache is refreshed for the restored records UI',()=>{assert.match(sw,/v215-dev160-weaning-cache-refresh/);});
