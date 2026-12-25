const fs=require('node:fs');const path=require('node:path');const test=require('node:test');const assert=require('node:assert/strict');const root=path.resolve(__dirname,'..');const app=fs.readFileSync(path.join(root,'app.js'),'utf8');const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');test('weaning details are reachable from offspring list',()=>{assert.match(app,/data-kit-detail/);assert.match(app,/weaningDate/);assert.match(app,/isOffspringRecord\(r\)/)});test('mating deletion preserves actual litter and detaches its link',()=>{assert.match(app,/data-delete-mating/);assert.match(app,/db\.litters\.forEach\(l=>\{if\(l\.matingId===m\.id\)delete l\.matingId/);assert.match(app,/db\.matings=db\.matings\.filter\(x=>x\.id!==m\.id\)/)});test('service worker cache refreshed',()=>assert.match(sw,/v215-dev160-preserve-description-weaning-current-cage/));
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