const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const bridge = fs.readFileSync(path.join(root, 'voice-bridge.mjs'), 'utf8');

test('dark screen background is explicit and not near white', () => {
  assert.match(css, /background:#263b34/);
  assert.match(css, /linear-gradient\(180deg,#263b34 0,#30483f 240px,#263b34 100%\)/);
  assert.match(html, /theme-color" content="#263b34"/);
});

test('Android safe areas reserve space above and below the app content', () => {
  assert.match(css, /safe-area-inset-top/);
  assert.match(css, /main\{padding-bottom:calc\(28px \+ env\(safe-area-inset-bottom\)\)\}/);
  assert.match(html, /viewport-fit=cover/);
});

test('all Gregorian month labels are Arabic while stored dates remain ISO', () => {
  assert.match(app, /months=\['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'\]/);
  assert.match(app, /const date=.*\.value/);
});

test('birth production records and finance records expose edit actions and save handlers', () => {
  assert.match(app, /data-litter-edit/);
  assert.match(app, /const edit=e\.target\.closest\('\[data-litter-edit\]'\)/);
  assert.match(app, /const l=db\.litters\.find\(x=>x\.id===edit\.dataset\.litterEdit\)/);
  assert.match(app, /data-finance-edit/);
  assert.match(app, /Object\.assign\(item,\{item:item\.item,amount:n,date:d,notes\}\)/);
});

test('native Arabic speech output is wired alongside native speech recognition', () => {
  assert.match(bridge, /@capacitor-community\/speech-recognition/);
  assert.match(bridge, /@capacitor-community\/text-to-speech/);
  assert.match(bridge, /window\.MazraatiTextToSpeech = TextToSpeech/);
  assert.match(app, /nativeTts\.speak\(\{text:lastVoiceAnswer,lang:'ar-SA'/);
});


test('Arabic month labels use January-to-December order without changing ISO date storage', () => {
  assert.match(app, /months=\['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'\]/);
  assert.match(app, /date\.split\('-'\)/);
});

test('editing a birth keeps the litter count synchronized with individual kit records', () => {
  assert.match(app, /if\(count<kits\.length\)\{alert/);
  assert.match(app, /for\(let i=kits\.length;i<count;i\+\+\)\{\s*const kitId=nextKitId\(\)/);
  assert.match(app, /db\.rabbits\.filter\(r=>r\.litterId===l\.id\)\.forEach\(r=>r\.birth=date\)/);
  assert.match(app, /parentIds:\{mother:l\.mother,father:l\.father\}/);
});


test('editing a litter recalculates the mother latest birth date', () => {
  assert.doesNotMatch(app, /mother\.lastBirth=mother\.birthHistory\.map\(h=>h\.date\)/);
  assert.match(app, /mother\.lastBirth=\(mother\.birthHistory\|\|\[\]\)\.map\(x=>x\.date\)\.filter\(validDate\)\.sort\(\)\.at\(-1\)\|\|null/);
  assert.match(app, /m=>m\.id===l\.matingId\|\|m\.litterId===l\.id/);
});


test('legacy birth-history entries without litter IDs are matched by the original date and count when editing', () => {
  assert.match(app, /!x\.litterId&&x\.date===oldDate&&Number\(x\.count\)===Number\(oldCount\)/);
  assert.match(app, /const oldDate=l\.date,oldCount=l\.count/);
});


test('birth-history search accepts the female name, current ID, and previous ID',()=>{
 assert.match(app,/String\(r\.name\|\|''\)\.trim\(\)\.toLocaleUpperCase\(\)===normalizedQuery/);
 assert.match(app,/r\.previousIds\|\|\[\]\)\.some/);
 assert.match(fs.readFileSync('index.html','utf8'),/اسم الأنثى أو رقمها/);
});

test('sale rabbit IDs use a multiline field and accept comma or whitespace separators',()=>{
 assert.match(fs.readFileSync('index.html','utf8'),/<textarea id="saleRabbitIds"/);
 assert.ok(app.includes("split(/[,،;؛\\s]+/)"));
});

test('dev47 uses a separate Android package ID to install alongside the older app',()=>{
 const config=JSON.parse(fs.readFileSync(path.join(root,'capacitor.config.json'),'utf8'));
 assert.equal(config.appId,'com.mazraati.rabbits.dev47');
});


test('weight date field is widened to show the full date on narrow phones', () => {
  assert.ok(css.includes('#weightsPanel .two-cols label:has(#farmWeightDate){grid-column:1 / -1}'));
  assert.ok(css.includes('#weightsPanel #farmWeightDate{min-width:0;width:100%;text-align:right}'));
  assert.ok(css.includes('#weightsPanel .ar-date-field{width:100%;min-width:0}'));
  assert.ok(css.includes('#weightsPanel .ar-date-field .ar-date-display{min-width:0;flex:1 1 auto}'));
});
