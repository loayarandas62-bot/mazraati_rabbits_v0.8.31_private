const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const bridge = fs.readFileSync(path.join(root, 'voice-bridge.mjs'), 'utf8');

test('main page background is tinted without replacing the established interface palette', () => {
  assert.ok(css.includes('body{background:linear-gradient(135deg,#dcdaf2 0%,#d3e9eb 54%,#f3dfdc 100%)!important}'));
  assert.match(css, /--navy:#29265f/);
  assert.match(css, /body\{background:linear-gradient\(135deg,#dcdaf2 0%,#d3e9eb 54%,#f3dfdc 100%\)!important\}/);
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
    assert.ok(app.includes('Object.assign(item,{amount:n,date:d,notes}'));
});

test('native Arabic speech output is wired alongside native speech recognition', () => {
  assert.match(bridge, /@capacitor-community\/speech-recognition/);
  assert.match(bridge, /@capacitor-community\/text-to-speech/);
  assert.match(bridge, /window\.MazraatiTextToSpeech = TextToSpeech/);
  assert.match(app, /nativeTts\.speak\(\{text:lastVoiceAnswer,lang:language/);
  assert.match(app, /const requestedLocale=requestedVoiceLocale\(\)/);
  assert.match(app, /for\(const language of languages\)/);
  assert.doesNotMatch(app, /preferredNativeTtsLanguages/);
    assert.doesNotMatch(app, /nativeTts\.getSupportedLanguages\(\)/);
});


test('Arabic month labels use January-to-December order without changing ISO date storage', () => {
  assert.match(app, /months=\['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'\]/);
  assert.match(app, /date\.split\('-'\)/);
});

test('editing a birth keeps the litter count synchronized with individual kit records', () => {
  assert.match(app, /if\(count<kits\.length\)\{alert/);
  assert.match(app, /allocateRabbitIds\('B',count-kits\.length\)[\s\S]*?const kitId=kitIds\[i-kits\.length\]/);
  assert.match(app, /db\.rabbits\.filter\(r=>r\.litterId===l\.id\)\.forEach\(r=>r\.birth=date\)/);
  assert.match(app, /parentIds:\{mother:l\.mother,father:l\.father\}/);
});


test('editing a litter recalculates the mother latest birth date', () => {
  assert.doesNotMatch(app, /mother\.lastBirth=mother\.birthHistory\.map\(h=>h\.date\)/);
  assert.match(app, /mother\.lastBirth=\(mother\.birthHistory\|\|\[\]\)\.map\(x=>x\.date\)\.filter\(validDate\)\.sort\(\)\.at\(-1\)\|\|null/);
  assert.doesNotMatch(app, /m=>m\.id===l\.matingId\|\|m\.litterId===l\.id/);
  assert.doesNotMatch(app.match(/function applyLitterBirthDate\(l,date\)\{[\s\S]*?\n\}/)?.[0]||'', /db\.matings|mating\.actualBirth/);
});


test('legacy birth-history entries without litter IDs are matched by the original date and count when editing', () => {
  assert.match(app, /!x\.litterId&&x\.date===oldDate&&Number\(x\.count\)===Number\(oldCount\)/);
  assert.match(app, /const oldDate=l\.date,oldCount=l\.count/);
});

test('purchased rabbit age is calculated from birth and purchase dates', () => {
  assert.match(html, /id="purchaseRabbitAge"[^>]*readonly/);
  assert.match(app, /function ageAtDate\(b,reference\)/);
  assert.match(app, /updatePurchaseRabbitAge/);
  assert.match(app, /ageAtDate\(birth,purchase\)/);
});
