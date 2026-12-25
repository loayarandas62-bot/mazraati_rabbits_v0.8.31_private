const fs=require('node:fs');const path=require('node:path');const test=require('node:test');const assert=require('node:assert/strict');const root=path.resolve(__dirname,'..');const app=fs.readFileSync(path.join(root,'app.js'),'utf8');const css=fs.readFileSync(path.join(root,'styles.css'),'utf8');const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
test('offspring list exposes the saved weaning record form for B records and converted IDs',()=>{assert.match(app,/data-kit-detail/);assert.match(app,/weaningDate/);assert.match(app,/isOffspringRecord\(r\)/);});
test('mating cards expose deletion and preserve an actual litter by detaching its mating link',()=>{assert.match(app,/data-delete-mating/);assert.match(app,/db\.litters\.forEach\(l=>\{if\(l\.matingId===m\.id\)delete l\.matingId/);assert.match(app,/db\.matings=db\.matings\.filter\(x=>x\.id!==m\.id\)/);});
test('mating delete action is available for active and failed attempts',()=>{const render=app.slice(app.indexOf('const activeHtml='),app.indexOf("$('matingList').innerHTML="));assert.match(render,/data-delete-mating/);assert.match(render,/failedHtml/);});
test('service worker cache is refreshed for the restored records UI',()=>{assert.match(sw,/v217-dev160-description-contrast-fix/);});

const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
test('weaning age is an editable one-time input and the entered value is saved',()=>{assert.match(app,/id="weanAge" type="number"[^>]*required/);assert.doesNotMatch(app,/id="weanAge"[^>]*readonly/);assert.match(app,/ageValue=ageInput\.value\.trim\(\)/);assert.match(app,/r\.weaningAge=Number\(ageValue\)/);});
test('converted F/M rabbits keep offspring history but have no active weaning entry',()=>{assert.ok(app.includes("const isWeaningListRecord=r=>Boolean(isOffspringRecord(r)&&!/^[FM]"));assert.ok(app.includes("const young=db.rabbits.filter(r=>isOffspringRecord(r)&&!r.archived)"));assert.ok(app.includes(":isWeaningListRecord(r)?"));assert.ok(app.includes('data-kit-detail="${esc(r.id)}"'));});
test('rabbit description remains editable, saved, and visible in the rabbit record',()=>{assert.ok(html.includes('<label>وصف الأرنب (للأرانب الجديدة والحالية)<textarea id="rabbitDescription"'));assert.ok(app.includes("description:$('rabbitDescription').value.trim()"));assert.ok(app.includes("وصف الأرنب:</b>"));});

test('converted offspring retain a visible direct button to open the weaning record',()=>{
 const list=app.slice(app.indexOf("const young=db.rabbits.filter"),app.indexOf("\n}",app.indexOf("const young=db.rabbits.filter")));
 assert.match(list,/data-kit-detail=/);
 assert.match(list,/بيانات الفطام/);
 assert.match(list,/تسجيل الفطام/);
 assert.doesNotMatch(list,/isWeaningListRecord\(r\)\?\x60<button[^\n]*data-kit-detail/);
});
test('weaning inputs remain available until date, weight, and age are all saved',()=>{
 assert.match(app,/r\.weaningDate&&Number\(r\.weaningWeight\)>0&&Number\(r\.weaningAge\)>0/);
 assert.match(app,/if\(r\.weaningDate&&Number\(r\.weaningWeight\)>0&&Number\(r\.weaningAge\)>0\)/);
});

test('existing rabbit descriptions are visible and editable from existing records',()=>{
 assert.match(app,/rabbit-description-preview/);
 assert.match(app,/r\.description\|\|'غير مضاف بعد — افتح تعديل لإضافته'/);
 assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
 assert.match(app,/rabbitDescriptionForm/);
 assert.match(app,/r\.description=\$\('rabbitDescriptionInput'\)\.value\.trim\(\)/);
});
test('weaning entry and saved cards use unmistakable high-contrast styles',()=>{
 assert.match(css,/#detailContent form#weanForm\.weaning-card/);
 assert.match(css,/#detailContent form#weanForm\.weaning-card input/);
 assert.match(css,/#detailContent section\.weaning-card/);
 assert.match(sw,/v217-dev160-description-contrast-fix/);
});
