const fs=require('node:fs');const path=require('node:path');const test=require('node:test');const assert=require('node:assert/strict');const root=path.resolve(__dirname,'..');const app=fs.readFileSync(path.join(root,'app.js'),'utf8');const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
test('offspring list exposes the saved weaning record form for B records and converted IDs',()=>{assert.match(app,/data-kit-detail/);assert.match(app,/weaningDate/);assert.match(app,/isOffspringRecord\(r\)/);});
test('mating cards expose deletion and preserve an actual litter by detaching its mating link',()=>{assert.match(app,/data-delete-mating/);assert.match(app,/db\.litters\.forEach\(l=>\{if\(l\.matingId===m\.id\)delete l\.matingId/);assert.match(app,/db\.matings=db\.matings\.filter\(x=>x\.id!==m\.id\)/);});
test('mating delete action is available for active and failed attempts',()=>{const render=app.slice(app.indexOf('const activeHtml='),app.indexOf("$('matingList').innerHTML="));assert.match(render,/data-delete-mating/);assert.match(render,/failedHtml/);});
test('service worker cache is refreshed for the restored records UI',()=>{assert.match(sw,/v215-dev160-preserve-description-weaning-current-cage/);});

test('rabbit description remains editable, saved, and visible in details',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.match(html,/<label>وصف الأرنب<input id="rabbitDescription"/);
 assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
 assert.match(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
 assert.match(app,/r\.description=data\.description/);
 assert.match(app,/وصف الأرنب:<\/b> \$\{esc\(r\.description\|\|'—'\)\}/);
});
test('weaning form remains one-time entry from the lower form and saves weight, date, and age',()=>{
 assert.match(app,/isOffspringRecord\(r\)\?\x60<form id="weanForm"/);
 assert.match(app,/id="weanDate"/);assert.match(app,/id="weanWeight"/);assert.match(app,/id="weanAge"/);
 assert.match(app,/if\(r\.weaningDate\|\|Number\(r\.weaningWeight\)>0\)/);
 assert.match(app,/r\.weaningDate=date;r\.weaningWeight=Number\(weight\);r\.weaningAge=Math\.round/);
 assert.match(app,/if\(save\(\)\)detail\(r\)/);
 assert.match(app,/بيانات الفطام المسجلة/);
});