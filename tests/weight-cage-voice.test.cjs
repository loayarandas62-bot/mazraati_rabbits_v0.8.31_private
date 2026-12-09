const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');

test('weighing form keeps rabbit selector compact beside the cage field', () => {
  assert.match(html, /class="two-cols weight-rabbit-row"[^>]*>[\s\S]*id="farmWeightRabbit"[\s\S]*id="farmWeightCage"/);
  assert.match(css, /\.weight-rabbit-row\{grid-template-columns:minmax\(0,\.85fr\) minmax\(0,1\.15fr\)/);
  assert.match(html, /id="farmWeightCage"[^>]*required/);
});

test('selecting a rabbit loads its current cage and saving a new cage records a move with the weight', () => {
  assert.match(app, /\$\('farmWeightRabbit'\)\.onchange=\(\)=>\{const r=db\.rabbits\.find\(x=>x\.id===\$\('farmWeightRabbit'\)\.value&&!x\.archived\);\$\('farmWeightCage'\)\.value=r\?String\(r\.cage\|\|''\):'';\}/);
  assert.match(app, /r\.cageHistory\.push\(\{from:oldCage,to:cage,date\}\);r\.cage=cage/);
  assert.match(app, /r\.weights\.push\(\{value,date\}\)/);
  assert.doesNotMatch(app, /r\.weights\.push\(\{value,date,cage/);
});

test('weight form preserves the selected rabbit after rerendering', () => {
  assert.match(app, /const selectedRabbit=\$\('farmWeightRabbit'\)\.value/);
  assert.match(app, /if\(active\.some\(r=>r\.id===selectedRabbit\)\)\$\('farmWeightRabbit'\)\.value=selectedRabbit/);
});

test('microphone cannot start a new recognition session while the answer is pending or speaking', () => {
  assert.match(app, /let voiceResponsePending=false/);
  assert.match(app, /voiceResponsePending=true;try\{answerVoiceQuestion\(clean\)\}/);
  assert.match(app, /if\(\(typeof voiceResponsePending!=='undefined'&&voiceResponsePending\)\|\|\(typeof voiceOutputActive!=='undefined'&&voiceOutputActive\)\)\{/);
  assert.match(app, /async function cancelVoiceAnswer\(\)/);
  assert.match(app, /activeVoiceAnswerController=controller/);
  assert.match(app, /voiceOutputGeneration\+\+/);
  assert.match(app, /voiceResponsePending=false/);
  assert.match(app, /ما التقطت السؤال بوضوح\. جرّب مرة ثانية بهدوء/);
  assert.match(app, /انقطع اتصال خدمة التعرّف على الصوت/);
});

test('voice conversation ends after each answer and requires a fresh user tap', () => {
  assert.match(app, /function resumeVoiceConversation\(\)/);
  assert.match(app, /voiceConversationActive=false;\s*voiceConversationRestartPending=false/);
  assert.doesNotMatch(app, /voiceConversationActive&&button&&button\.dataset\.voiceListening!=='true'[^\n]*void handleVoiceButton/);
});

test('voice replies require correct, natural Palestinian Arabic and grounded parentage counts', () => {
  assert.match(worker, /سلامة اللغة إلزامية/);
  assert.match(worker, /اعتمد حصراً على سجلات وحقول السياق/);
  assert.match(worker, /لا تخترع أعداداً أو أرقام أرانب/);
});

test('dev83 advances the offline cache', () => {
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v129-dev83`/);
});


test('legacy cage codes are normalized in records and movement history without changing rabbit IDs', () => {
  const vm=require('node:vm');
  const start=app.indexOf('function normalizeCageCode(value)');
  const end=app.indexOf('let storageLoadError=null;',start);
  assert.ok(start>=0&&end>start);
  const context={};
  vm.createContext(context);
  vm.runInContext(app.slice(start,end)+';this.normalize=normalizeCageData;this.code=normalizeCageCode',context);
  const data={rabbits:[{id:'F001',cage:'C001',cageBeforeArchive:'C004',cageHistory:[{from:'C001',to:'C002',date:'2026-12-01'}]}]};
  assert.equal(context.normalize(data),true);
  assert.equal(data.rabbits[0].id,'F001');
  assert.equal(data.rabbits[0].cage,'C1');
  assert.equal(data.rabbits[0].cageBeforeArchive,'C4');
  assert.deepEqual(data.rabbits[0].cageHistory[0],{from:'C1',to:'C2',date:'2026-12-01'});
  assert.equal(context.code('C0007'),'C7');
});

test('female distribution question groups female rabbit IDs by cage before generic cage counting', () => {
  const vm=require('node:vm'),answers=[];
  const start=app.indexOf('function answerFemaleCageDistribution(active)');
  const end=app.indexOf('function answerVoiceQuestion(transcript)',start);
  assert.ok(start>=0&&end>start);
  const context={speakVoiceAnswer:value=>answers.push(value)};
  vm.createContext(context);
  vm.runInContext(app.slice(start,end)+';this.answer=answerFemaleCageDistribution',context);
  context.answer([{id:'F001',sex:'أنثى',cage:'C1'},{id:'F002',sex:'أنثى',cage:'C1'},{id:'F003',sex:'أنثى',cage:'C2'},{id:'M001',sex:'ذكر',cage:'C2'}]);
  assert.match(answers[0],/القفص C1: F001، F002/);
  assert.match(answers[0],/القفص C2: F003/);
  assert.match(answers[0],/عدد الإناث 3/);
  const heard='وزع الادوات على الاقفاص';
  assert.match(heard,/(?:وزع|توزيع|قسم).{0,35}(?:الاناث|اناث|انثى|انثي|الادوات|ادوات).{0,35}(?:الاقفاص|القفص)/);
  const answer=app.slice(app.indexOf('function answerVoiceQuestion(transcript)'),app.indexOf('let activeVoiceRecognition=null;'));
  assert.ok(answer.indexOf('answerFemaleCageDistribution(active)')<answer.indexOf("if(/(?:الاقفاص|القفص|عدد الاقفاص)/.test(t))"));
});
