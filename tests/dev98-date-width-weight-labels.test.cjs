const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
const css=fs.readFileSync('styles.css','utf8');

test('dev99 weight entry clearly labels rabbit ID, cage number, and numeric weight',()=>{
  assert.match(html,/<label><span class="field-title">رقم الأرنب<\\/span><select id="farmWeightRabbit"/);
  assert.match(html,/<label><span class="field-title">رقم القفص<\/span><input id="farmWeightCage" type="text"[^>]*placeholder="الحالي أو الجديد"/);
  assert.match(html,/<label><span class="field-title">الوزن<\/span><input id="farmWeightValue" type="number" min="1" step="1" inputmode="numeric" placeholder="أدخل الوزن" required><\/label>/);
  assert.match(html,/<label><span class="field-title">تاريخ الوزن<\/span><input id="farmWeightDate" type="date"/);
});

test('dev99 shows a caption above every requested date field',()=>{
  for(const id of ['matingDate','birthDate','reminderAt','financeFrom','financeTo','financeDate','purchaseRabbitBirth','farmWeightDate','statsFrom','statsTo','femaleBirthFrom','femaleBirthTo','rabbitBirth','dateEditInput','financeEditDate']){
    const at=html.indexOf('id="'+id+'"');
    const start=html.lastIndexOf('<label',at);
    const end=html.indexOf('</label>',at);
    assert.ok(at>=0&&start>=0&&end>at&&html.slice(start,end).includes('class="field-title"'),id);
  }
  const app=fs.readFileSync('app.js','utf8');
  assert.ok(app.includes('<span class="field-title">تاريخ النقل</span><input id="cageDate"'));
  assert.ok(app.includes('<span class="field-title">تاريخ الفطام الفعلي</span><input id="weanDate"'));
});
test('mother birth-history from/to fields use a wider mobile layout',()=>{
  assert.match(html,/class="two-cols female-birth-range"/);
  assert.match(html,/id="femaleBirthFrom"/);
  assert.match(html,/id="femaleBirthTo"/);
  assert.match(css,/@media\(max-width:520px\)\{\s*#statsPanel \.female-birth-range\{grid-template-columns:minmax\(0,1fr\)\}/);
});

test('dev99 transaction and birth-date fields are widened without widening unrelated controls',()=>{
  assert.match(html,/class="finance-date-field"[^>]*><span class="field-title">التاريخ<\/span><input id="financeDate"/);
  assert.match(html,/class="purchase-birth-field"[^>]*><span class="field-title">تاريخ الميلاد<\/span><input id="purchaseRabbitBirth"/);
  assert.match(html,/class="rabbit-birth-field"[^>]*><span class="field-title">تاريخ الميلاد<\/span><input id="rabbitBirth"/);
  assert.match(css,/#purchaseFields \.purchase-birth-field\{grid-column:1\/-1\}/);
  assert.match(css,/#financePanel \.finance-date-field,\s*#financePanel \.purchase-birth-field,\s*#rabbitDialog \.rabbit-birth-field\{width:100%;min-width:0\}/);
});

test('litter management separates original births, unsexed kits, identified kits, and exits',()=>{
  const app=fs.readFileSync('app.js','utf8');
  assert.match(app,/إجمالي المواليد:.*غير محدد الجنس:.*تم تحديد الجنس:.*الخارج\/المؤرشف:/);
  assert.match(app,/Number\(l\.count\|\|0\)-exited-identified/);
});
test('each active kit has quick cage and white weight inputs with a save action',()=>{
  const app=fs.readFileSync('app.js','utf8');
  assert.match(app,/data-kit-cage/);
  assert.match(app,/data-kit-weight value=\"\"/);
  assert.match(css,/\.kit-management-card \.kit-quick-fields input\{[^}]*background:#fff!important/);
  assert.match(app,/data-kit-save/);
  assert.match(app,/function saveQuickKitDetails/);
  assert.match(app,/r\.cageHistory\.push\(\{from:oldCage,to:nextCage,date:today\(\)\}\)/);
  assert.match(app,/r\.weights\.push\(\{value:weight,date:today\(\)\}\)/);
});
test('Loay app uses the Palestinian flag and side-profile rabbit launcher artwork',()=>{
  const icon=fs.readFileSync('icons/loay-palestine-rabbit.svg','utf8');
  const android=fs.readFileSync('android-resources/drawable/mazraati_launcher_foreground_loay.xml','utf8');
  const workflow=fs.readFileSync('.github/workflows/dev99-dual-apps.yml','utf8');
  assert.match(icon,/#050505/);
  assert.match(icon,/#ed101b/);
  assert.match(icon,/#079b39/);
  assert.match(icon,/fill="#fff"/);
  assert.match(android,/#ED101B/);
  assert.match(android,/#079B39/);
  assert.doesNotMatch(workflow,/git fetch origin ui\/loay-dev93-radical-palette/);
});

test('quick kit cage saves do not duplicate previous weight unless a new value is entered',()=>{
  const app=fs.readFileSync('app.js','utf8');
  assert.match(app,/weightText===''\?null:Number\(weightText\)/);
  assert.match(app,/if\(weight!==null\)\{r\.weights\|\|=\[\]/);
});

test('mother history date text is committed before filtering the selected date range',()=>{
  const app=fs.readFileSync('app.js','utf8');
  assert.match(app,/for\(const fieldId of \['femaleBirthFrom','femaleBirthTo'\]\)/);
  assert.match(app,/commitArabicDateInput\(display,input\)/);
  assert.match(css,/#statsPanel \.female-birth-range \.ar-date-field\{display:flex;width:100%;max-width:none/);
});

test('individual kit cage and weight controls are visible without opening a collapsed details panel',()=>{
  assert.match(html,/<h3>سجلات الصغار الفردية<\/h3>[\s\S]*?<div id="kitList" class="rabbit-list"><\/div>/);
  assert.doesNotMatch(html,/<details class="kits-details">/);
});

test('a kit can leave the litter count without archiving or deleting its rabbit record',()=>{
  const app=fs.readFileSync('app.js','utf8');
  assert.match(app,/r\.litterExited=true;r\.litterExitDate=today\(\);r\.litterExitCage=nextCage/);
  assert.match(app,/r\.archived\|\|r\.litterExited/);
  assert.match(app,/const young=db\.rabbits\.filter\(isUnsexedKitRecord\)/);
  assert.match(app,/data-kit-exit/);
  assert.match(app,/سيبقى الأرنب في المزرعة وسجله محفوظاً/);
});
