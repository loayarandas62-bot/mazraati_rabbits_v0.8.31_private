const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const birthCompletionHelper = app.slice(app.indexOf('function completeExpectedBirthForMother('), app.indexOf('function cancelPendingMatingsForRabbit('));
const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');
const api = fs.readFileSync(path.join(root, 'api', 'voice.js'), 'utf8');
const voiceTestHelpers = `let pendingVoiceConfirmation=null;let approvedVoiceConfirmation=null;function requestedVoiceLocale(){return 'ar'}async function preferredArabicSpeechLanguage(){return 'ar'}function confirmVoiceAction(transcript,question){return confirm(question)}function cancelPendingMatingsForRabbit(){return 0}function createSafeRabbitSyncId(){return MazraatiSharedSync.createRabbitSyncId()}function updateAssistantTranscript(){}`;
const archiveHelperStart=app.indexOf('function archiveRabbitWithReason(');
const archiveHelperEnd=app.indexOf('\nconst idWasUsed=',archiveHelperStart);
const archiveTestHelper=app.slice(archiveHelperStart,archiveHelperEnd);

test('voice assistant answers across farm sections and can search by spoken name', () => {
  assert.match(app, /function answerVoiceQuestion\(transcript\)/);
  for (const phrase of ['الإناث', 'الذكور', 'مريض', 'موعد الولادة', 'الصغار', 'الأرشيف', 'الأقفاص', 'المبيعات', 'ابحث عن']) {
    assert.ok(app.includes(phrase), `voice intent exists: ${phrase}`);
  }
  assert.match(app, /\$\('searchInput'\)\.value=term/);
  assert.match(app, /document\.querySelector\('\[data-tab="rabbits"\]'\)/);
});

test('AI voice request cannot hang forever and reports a bounded timeout', () => {
  assert.match(app, /new AbortController\(\)/);
  assert.match(app, /setTimeout\(\(\)=>controller\.abort\(\),42000\)/);
  assert.match(app, /تأخر رد Gemini عن المهلة المحددة/);
  assert.match(app, /clearTimeout\(timeout\)/);
});

test('voice greetings are short and do not introduce the assistant as a veterinarian', () => {
  assert.match(app, /وعليكم السلام\./);
  assert.match(app, /أهلاً، تفضل\./);
  assert.doesNotMatch(app, /أنا مستشارك البيطري لمزرعتك/);
});

test('voice input gives microphone status and handles unavailable or failed recognition', () => {
  assert.match(app, /window\.SpeechRecognition\|\|window\.webkitSpeechRecognition/);
  assert.match(app, /rec\.onerror=/);
  assert.match(app, /rec\.onend=/);
  assert.match(html, /id="voiceBtn"/);
});

test('voice update advances offline cache version', () => {
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v217-dev164-weaning-cage-fix`/);
});

test('cancelling native speech clears pending veterinary mode', () => {
  assert.ok(app.includes("if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;"));
  assert.ok(app.includes("if(button.dataset.voiceCancelled==='true'){if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;return;}"));
  assert.ok(app.includes("candidateIndex<candidates.length-1"));
});

test('voice finance parser and confirmation handler dispatch only after confirmation', () => {
  assert.match(app, /function parseVoiceFinanceCommand\(transcript\)/);
  assert.match(app, /async function handleVoiceFinance\(transcript\)/);
  assert.match(app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition')), /handleVoiceFinance\(raw\)/);
  assert.match(app, /function confirmVoiceAction\(transcript,legacyQuestion\)/);
  assert.match(app, /أُدخل بالصوت/);
  assert.match(app, /٠١٢٣٤٥٦٧٨٩/);
});

test('spoken finance parser extracts expense and sale details and Arabic-Indic digits', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceFinanceCommand(transcript)');
  const end = app.indexOf('async function handleVoiceFinance(transcript)', start);
  assert.ok(start >= 0 && end > start);
  const sandbox = {};
  vm.runInNewContext(app.slice(start, end) + '\nthis.parseVoiceFinanceCommand=parseVoiceFinanceCommand;', sandbox);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.parseVoiceFinanceCommand('سجل مصروف علف بمبلغ 50 شيكل'))), {kind:'expense', item:'علف', amount:50});
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.parseVoiceFinanceCommand('سجل بيع أرنب M015 بمبلغ ٢٠'))), {kind:'sale', item:'M015', amount:20});
  assert.match(sandbox.parseVoiceFinanceCommand('سجل مصروف علف').error, /المبلغ/);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.parseVoiceFinanceCommand('اشتريت علف بمبلغ 50'))), {kind:'expense',item:'علف',amount:50});
});


test('Android voice retries speech-service network and no-match errors across Arabic locales', () => {
  assert.match(app, /const candidates=\[\.\.\.new Set\(\[speechLanguage,speechLanguage\.split\('-'\)\[0\]/);
  assert.match(app, /while\(button\.dataset\.voiceListening==='true'&&button\.dataset\.voiceStopRequested!=='true'\)/);
  assert.match(app, /didn't understand/);
  assert.match(app, /server disconnected/);
  assert.match(app, /message\.includes\('network'\)/);
  assert.match(app, /Number\(error\?\.code\)===2/);
  assert.match(app, /Number\(error\?\.code\)===11/);
  assert.match(app, /await new Promise\(resolve=>setTimeout\(resolve,220\)\)/);
});

test('Android voice uses the native Capacitor plugin and catches failures without closing the app', () => {
  assert.match(app, /window\.MazraatiSpeechRecognition/);
  assert.match(app, /native\.requestPermissions\(\)/);
  assert.match(app, /const speechLanguage=await preferredArabicSpeechLanguage\(\)/);
  assert.match(app, /native\.start\(\{language:candidates\[candidateIndex\],maxResults:3,popup:false/);
  assert.match(app, /catch\(error\)\{[\s\S]{0,120}console\.error\('voice-input',error\)/);
});

test('mating and birth selectors remain explicit and the real fixture stays packaged separately', () => {
  assert.match(app, /اختر الأم/);
  assert.match(app, /اختر الذكر/);
  assert.match(html, /id="independentBirthForm"/);
  assert.match(html, /id="independentBirthMother"/);
  assert.doesNotMatch(app, /birthMating|birthSave/);
  assert.match(app, /const IS_DEMO_MODE=false/);
  assert.match(app, /const KEY=REAL_DATA_KEY/);
  assert.doesNotMatch(app, /dataModeToggleTop|switchFarmDataMode/);
  assert.doesNotMatch(app, /fetch\('data\/loay-real-herd-2026\.json'/);
  assert.match(fs.readFileSync(path.join(root, 'scripts/sync-www.cjs'), 'utf8'), /loay-real-herd-2026\.json/);
});

test('native speech plugin is built before Android sync and loaded before the app', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/dev124-android-apk.yml'), 'utf8');
  assert.equal(pkg.dependencies['@capacitor-community/speech-recognition'], '^7.0.1');
  assert.match(pkg.scripts['build:voice'], /esbuild voice-bridge\.mjs.*www\/voice-bridge\.js/);
  assert.equal(pkg.scripts.build, 'npm run build:voice');
  assert.match(workflow, /npm run build:voice/);
  assert.match(workflow, /npm run sync:web/);
  assert.ok(html.indexOf('voice-bridge.js') < html.search(/app\.js\?v=/));
});


test('native microphone timeout releases UI without waiting on the unresolved Android stop promise', () => {
  assert.match(app, /Promise\.race\(\[\s*native\.start\(/);
  assert.match(app, /VOICE_RECOGNITION_TIMEOUT/);
  assert.match(app, /setTimeout\(\(\)=>reject\(new Error\('VOICE_RECOGNITION_TIMEOUT'\)\),30000\)/);
  assert.match(app, /const stopping=native\.stop\(\)/);
  assert.doesNotMatch(app, /await native\.stop\(\)/);
  assert.match(app, /finally\{if\(timer\)clearTimeout\(timer\)\}/);
});

test('female cage distribution does not fall through to the female-count shortcut', () => {
  assert.ok(app.includes("if(/(?:عدد|كم|اجمالي|الاجمالي|كمية)"));
  assert.ok(!app.includes("if(/(?:الاناث|اناث|انثي|انثى|الانثي)/.test(t))"));
  assert.match(worker, /عند طلب توزيع الإناث على الأقفاص/);
});

test('AI receives the exact last serial and audited month totals instead of guessing from partial records', () => {
  assert.match(app, /serial:\{lastUsed:latestUsedSerial\(\),latestAssignedId:latestAssignedRabbitId\(db\.rabbits\)\}/);
  assert.match(app, /financeMonths=Object\.fromEntries\(financeMonthKeys\.map/);
  assert.match(app, /finance:\{\.\.\.financeTotals\(db\.sales,db\.expenses\),months:financeMonths\}/);
  assert.match(worker, /serial\.lastUsed/);
  assert.match(worker, /finance\.months/);
  assert.match(app, /operationExecution:\{performed:false\}/);
  assert.match(worker, /operationExecution\.performed/);
  assert.match(api, /operationExecution\.performed/);
});

test('general last serial question returns one overall numeric serial, not separate sex-specific IDs', () => {
  const answer = app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition'));
  const intent = answer.indexOf('latestUsedSerial()');
  const rabbitContext = answer.indexOf('const rabbitContext=typeof resolveVoiceRabbitContext', intent);
  assert.ok(intent >= 0 && rabbitContext > intent, 'general serial intent is handled before ordinary rabbit context');
  assert.ok(answer.includes("consultationMode:veterinaryMode?'veterinary':'general'"));
  assert.match(answer, /speakVoiceAnswer\(String\(latestUsedSerial\(\)\)\);return/);
});

test('voice locale selection supports named languages, regional dialects, locale tags, and persistence', () => {
  const vm=require('node:vm');
  const start=app.indexOf('// Respect a language or dialect selected by the user, and retain it for later turns.');
  const end=app.indexOf('async function speakVoiceAnswer(message)',start);
  assert.ok(start>=0&&end>start);
  const values=new Map();
  const context={
    voiceConversationHistory:[{role:'user',text:'تحدث معي بالفرنسية'}],
    lastVoiceAnswer:'Bonjour',
    localStorage:{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,String(value))}
  };
  vm.createContext(context);
  vm.runInContext(app.slice(start,end)+';this.getLocale=requestedVoiceLocale;',context);
  assert.equal(context.getLocale(),'fr-FR');
  context.voiceConversationHistory.push({role:'user',text:'What would you recommend next?'});
  assert.equal(context.getLocale(),'fr-FR');
  context.voiceConversationHistory.push({role:'user',text:'تكلم باللهجة المصرية'});
  assert.equal(context.getLocale(),'ar-EG');
  context.voiceConversationHistory.push({role:'user',text:'Please use locale en-AU'});
  assert.equal(context.getLocale(),'en-AU');
  context.voiceConversationHistory=[];
  assert.equal(context.getLocale(),'en-AU');
  const defaultContext={voiceConversationHistory:[],lastVoiceAnswer:'',localStorage:{getItem:()=>null,setItem(){}}};
  vm.createContext(defaultContext);
  vm.runInContext(app.slice(start,end)+';this.getLocale=requestedVoiceLocale;',defaultContext);
  assert.equal(defaultContext.getLocale(),'ar');
});
 
test('voice services honor the language and dialect selected by the user', () => {
  const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');
  const fallbackApi = fs.readFileSync(path.join(root, 'api/voice.js'), 'utf8');
  assert.match(fallbackApi, /مساعد صوتي متعدد اللغات واللهجات/);
  assert.match(worker, /مساعد صوتي متعدد اللغات واللهجات/);
  assert.match(worker, /لا تفرض العربية أو الفصحى أو لهجة افتراضية/);
  assert.match(app, /function requestedVoiceLocale\(\)/);
  assert.match(app, /const requestedLocale=requestedVoiceLocale\(\)/);
  assert.match(app, /utterance\.lang=selectedVoice\?\.lang\|\|requestedLocale/);
  assert.match(worker, /اطلب موافقته قبل الحفظ/);
  assert.match(worker, /إذا سأل المستخدم عن رقم واحد أو عدد واحد فأجب بالقيمة المطلوبة وحدها/);
  assert.match(worker, /لا تعرض تفصيل الذكور والإناث والخلفة/);
  assert.doesNotMatch(worker, /تحدث بالعربية الفصحى المعاصرة/);
});
 
test('voice recognition follows the currently selected language and keeps direct transcript routing', () => {
  assert.match(app, /rec\.lang=requestedVoiceLocale\(\)/);
  assert.match(app, /native\.start\(\{language:candidates\[candidateIndex\]/);
  assert.match(app, /preferredArabicSpeechLanguage\(\)/);
  assert.match(app, /async function preferredArabicSpeechLanguage\(\)\{return requestedVoiceLocale\(\);\}/);
  assert.match(app, /function acceptVoiceTranscript\(transcript\)/);
  const accept = app.slice(app.indexOf('function acceptVoiceTranscript(transcript)'), app.indexOf('async function voiceCallWithTimeout'));
  assert.match(accept, /answerVoiceQuestion\(clean\)/);
  assert.doesNotMatch(accept, /confirm\(/);
  assert.match(app, /function confirmVoiceAction\(transcript,legacyQuestion\)/);
});
 
test('voice rabbit parser and confirmation handler dispatch only after confirmation', () => {
  assert.match(app, /function parseVoiceRabbitCommand\(transcript\)/);
  assert.match(app, /async function handleVoiceRabbitCommand\(transcript\)/);
  assert.match(app, /ما جنس الأرنب؟ اكتب ذكر أو أنثى/);
  assert.match(app, /هذا الاسم مسجل بالفعل/);
  assert.match(app, /await allocateRabbitIds\(sex==='ذكر'\?'M':'F',1\)/);
  assert.match(app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition')), /handleVoiceRabbitCommand\(raw\)/);
  assert.match(app, /جبت|اشتريت/);
});

test('spoken rabbit creation parser handles masculine and feminine Arabic phrases correctly', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceRabbitCommand(');
  const end = app.indexOf('async function handleVoiceRabbitCommand(', start);
  assert.ok(start >= 0 && end > start, 'voice rabbit parser is present');
  const context = {};
  vm.createContext(context);
  vm.runInContext(app.slice(app.indexOf('function normalizeVoiceText('), end) + ';this.parse=parseVoiceRabbitCommand', context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('أضف أرنب اسمه بندق ذكر في القفص C005'))), { name: 'بندق', sex: 'ذكر', cage: 'C005' });
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('اضف أرنبة اسمها لوزة أنثى في القفص C010'))), { name: 'لوزة', sex: 'أنثى', cage: 'C010' });
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('أضف أرنب اسمه بندق'))), {name:'بندق',sex:'',cage:''});
  assert.equal(context.parse('عندي أرنب مريض'), null);
});

test('spoken birth parser extracts Arabic number words, mother identifier, and kits cage', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceBirthCommand(transcript)');
  const end = app.indexOf('async function handleVoiceBirthCommand(transcript)', start);
  assert.ok(start >= 0 && end > start);
  const context = {};
  vm.createContext(context);
  vm.runInContext(app.slice(start, end) + ';this.parse=parseVoiceBirthCommand', context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('اليوم ولدت أرنبة جابت خمسة والأم M015 في القفص رقم 3'))), {count:5,cage:'3',mother:'M015'});
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('ولدت أرنبة جابت ٦ في القفص C003'))), {count:6,cage:'C003',mother:''});
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('الأرنبة F004 خلفت تلاتة'))), {count:3,cage:'',mother:'F004'});
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('الأرنبة F004 خلفت تمانية'))), {count:8,cage:'',mother:'F004'});
  assert.match(context.parse('ولدت أرنبة في القفص 3').error, /عدد الصغار/);
});

test('spoken birth handler validates mother and asks for confirmation without requiring mating', () => {
  const start=app.indexOf('async function handleVoiceBirthCommand(transcript)');
  const end=app.indexOf('function parseVoiceFinanceCommand',start);
  const handler=app.slice(start,end);
  assert.ok(start>=0&&end>start);
  assert.doesNotMatch(app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition')), /handleVoiceBirthCommand\\(t\\)/);
  assert.match(handler, /لم تذكر رقم الأم/);
  assert.match(handler, /hasBirthInMonth/);
  assert.match(handler, /هل تؤكد الحفظ/);
  assert.doesNotMatch(handler, /candidates|mating\\.done|matingId|actualBirth|db\\.matings/);
});
test('spoken birth saves only after explicit confirmation and creates an independent litter', async () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceBirthCommand(transcript)');
  const end = app.indexOf('function parseVoiceFinanceCommand(transcript)', start);
  assert.ok(start >= 0 && end > start);
  let id = 0; const spoken = [];
  const mother = {id:'rabbit-15',name:'M015',sex:'أنثى',cage:'C001',breed:'بلدي',birthHistory:[]};
  const mating = {id:'mating-1',female:'rabbit-15',male:'rabbit-20',date:'2026-10-25',done:false};
  const context = {
    db:{rabbits:[mother,{id:'rabbit-20',name:'M020',sex:'ذكر',cage:'C002'}],matings:[mating],litters:[]},
    today:()=> '2026-11-29', validDate:x=>/^2026-\\d{2}-\\d{2}$/.test(x),hasBirthInMonth:()=>false,
    prompt:()=> 'M015', confirm:()=>true, uid:()=>`id-${++id}`,
    allocateRabbitIds:async(prefix,count)=>Array.from({length:count},(_,i)=>prefix+String(i+1)),idWasUsed:()=>false,
    save:()=>true, MazraatiSharedSync:{createRabbitSyncId:()=>`sync-${++id}`}, speakVoiceAnswer:x=>spoken.push(x),
  };
  vm.createContext(context);
  vm.runInContext(voiceTestHelpers+';'+archiveTestHelper+';'+birthCompletionHelper+';'+app.slice(start,end)+';this.handle=handleVoiceBirthCommand',context);
  assert.equal(await context.handle('اليوم ولدت أرنبة جابت خمسة في القفص رقم 3'),true);
  assert.equal(context.db.litters.length,1);
  assert.equal(context.db.rabbits.length,7);
  assert.equal(context.db.litters[0].mother,'rabbit-15');
  assert.equal(context.db.litters[0].father,null);
  assert.equal(context.db.rabbits[2].cage,'3');
  assert.equal(context.db.matings[0].done,false);
  assert.equal(context.db.matings[0].actualBirth,undefined);
  assert.equal(context.db.litters[0].matingId,undefined);
  assert.match(spoken.at(-1),/دون إنشاء أو تعديل أي سجل تزاوج/);
});
test('spoken birth is recorded independently even when mating history is ambiguous', async () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceBirthCommand(transcript)');
  const end = app.indexOf('function parseVoiceFinanceCommand(transcript)', start);
  let saved=0; const spoken=[];let id=0;
  const mother={id:'r1',name:'M015',sex:'أنثى',cage:'C1',birthHistory:[]};
  const matings=[{id:'m1',female:'r1',date:'2026-10-01',done:false},{id:'m2',female:'r1',date:'2026-10-10',done:false}];
  const context={db:{rabbits:[mother],matings,litters:[]},today:()=> '2026-11-29',validDate:x=>/^2026-\\d{2}-\\d{2}$/.test(x),hasBirthInMonth:()=>false,prompt:()=> 'M015',confirm:()=>true,uid:()=> 'new-id',allocateRabbitIds:async(prefix,count)=>Array.from({length:count},(_,i)=>prefix+String(i+1)),idWasUsed:()=>false,MazraatiSharedSync:{createRabbitSyncId:()=>`sync-${++id}`},save:()=>{saved++;return true},speakVoiceAnswer:x=>spoken.push(x)};
  vm.createContext(context);vm.runInContext(voiceTestHelpers+';'+birthCompletionHelper+';'+app.slice(start,end)+';this.handle=handleVoiceBirthCommand',context);
  await context.handle('اليوم ولدت أرنبة جابت خمسة');
  assert.equal(context.db.litters.length,1);assert.equal(context.db.rabbits.length,6);assert.equal(saved,1);
  assert.equal(context.db.litters[0].matingId,undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(context.db.matings)),JSON.parse(JSON.stringify(matings)));
  assert.match(spoken.at(-1),/دون إنشاء أو تعديل أي سجل تزاوج/);
});


test('voice assistant answers across farm sections and can search by spoken name', () => {
  assert.match(app, /function answerVoiceQuestion\(transcript\)/);
  for (const phrase of ['الإناث', 'الذكور', 'مريض', 'موعد الولادة', 'الصغار', 'الأرشيف', 'الأقفاص', 'المبيعات', 'ابحث عن']) {
    assert.ok(app.includes(phrase), `voice intent exists: ${phrase}`);
  }
  assert.match(app, /\$\('searchInput'\)\.value=term/);
  assert.match(app, /document\.querySelector\('\[data-tab="rabbits"\]'\)/);
});

test('AI voice request cannot hang forever and reports a bounded timeout', () => {
  assert.match(app, /new AbortController\(\)/);
  assert.match(app, /setTimeout\(\(\)=>controller\.abort\(\),42000\)/);
  assert.match(app, /تأخر رد Gemini عن المهلة المحددة/);
  assert.match(app, /clearTimeout\(timeout\)/);
});

test('voice greetings are short and do not introduce the assistant as a veterinarian', () => {
  assert.match(app, /وعليكم السلام\./);
  assert.match(app, /أهلاً، تفضل\./);
  assert.doesNotMatch(app, /أنا مستشارك البيطري لمزرعتك/);
});

test('voice input gives microphone status and handles unavailable or failed recognition', () => {
  assert.match(app, /window\.SpeechRecognition\|\|window\.webkitSpeechRecognition/);
  assert.match(app, /rec\.onerror=/);
  assert.match(app, /rec\.onend=/);
  assert.match(html, /id="voiceBtn"/);
});

test('voice update advances offline cache version', () => {
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v217-dev164-weaning-cage-fix`/);
});

test('cancelling native speech clears pending veterinary mode', () => {
  assert.ok(app.includes("if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;"));
  assert.ok(app.includes("if(button.dataset.voiceCancelled==='true'){if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;return;}"));
  assert.ok(app.includes("candidateIndex<candidates.length-1"));
});

test('voice finance parser and confirmation handler dispatch only after confirmation', () => {
  assert.match(app, /function parseVoiceFinanceCommand\(transcript\)/);
  assert.match(app, /async function handleVoiceFinance\(transcript\)/);
  assert.match(app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition')), /handleVoiceFinance\(raw\)/);
  assert.match(app, /function confirmVoiceAction\(transcript,legacyQuestion\)/);
  assert.match(app, /أُدخل بالصوت/);
  assert.match(app, /٠١٢٣٤٥٦٧٨٩/);
});

test('spoken finance parser extracts expense and sale details and Arabic-Indic digits', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceFinanceCommand(transcript)');
  const end = app.indexOf('async function handleVoiceFinance(transcript)', start);
  assert.ok(start >= 0 && end > start);
  const sandbox = {};
  vm.runInNewContext(app.slice(start, end) + '\nthis.parseVoiceFinanceCommand=parseVoiceFinanceCommand;', sandbox);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.parseVoiceFinanceCommand('سجل مصروف علف بمبلغ 50 شيكل'))), {kind:'expense', item:'علف', amount:50});
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.parseVoiceFinanceCommand('سجل بيع أرنب M015 بمبلغ ٢٠'))), {kind:'sale', item:'M015', amount:20});
  assert.match(sandbox.parseVoiceFinanceCommand('سجل مصروف علف').error, /المبلغ/);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.parseVoiceFinanceCommand('اشتريت علف بمبلغ 50'))), {kind:'expense',item:'علف',amount:50});
});


test('Android voice retries speech-service network and no-match errors across Arabic locales', () => {
  assert.match(app, /const candidates=\[\.\.\.new Set\(\[speechLanguage,speechLanguage\.split\('-'\)\[0\]/);
  assert.match(app, /while\(button\.dataset\.voiceListening==='true'&&button\.dataset\.voiceStopRequested!=='true'\)/);
  assert.match(app, /didn't understand/);
  assert.match(app, /server disconnected/);
  assert.match(app, /message\.includes\('network'\)/);
  assert.match(app, /Number\(error\?\.code\)===2/);
  assert.match(app, /Number\(error\?\.code\)===11/);
  assert.match(app, /await new Promise\(resolve=>setTimeout\(resolve,220\)\)/);
});

test('Android voice uses the native Capacitor plugin and catches failures without closing the app', () => {
  assert.match(app, /window\.MazraatiSpeechRecognition/);
  assert.match(app, /native\.requestPermissions\(\)/);
  assert.match(app, /const speechLanguage=await preferredArabicSpeechLanguage\(\)/);
  assert.match(app, /native\.start\(\{language:candidates\[candidateIndex\],maxResults:3,popup:false/);
  assert.match(app, /catch\(error\)\{[\s\S]{0,120}console\.error\('voice-input',error\)/);
});

test('mating and birth selectors remain explicit and the real fixture stays packaged separately', () => {
  assert.match(app, /اختر الأم/);
  assert.match(app, /اختر الذكر/);
  assert.match(html, /id="independentBirthForm"/);
  assert.match(html, /id="independentBirthMother"/);
  assert.doesNotMatch(app, /birthMating|birthSave/);
  assert.match(app, /const IS_DEMO_MODE=false/);
  assert.match(app, /const KEY=REAL_DATA_KEY/);
  assert.doesNotMatch(app, /dataModeToggleTop|switchFarmDataMode/);
  assert.doesNotMatch(app, /fetch\('data\/loay-real-herd-2026\.json'/);
  assert.match(fs.readFileSync(path.join(root, 'scripts/sync-www.cjs'), 'utf8'), /loay-real-herd-2026\.json/);
});

test('native speech plugin is built before Android sync and loaded before the app', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/dev124-android-apk.yml'), 'utf8');
  assert.equal(pkg.dependencies['@capacitor-community/speech-recognition'], '^7.0.1');
  assert.match(pkg.scripts['build:voice'], /esbuild voice-bridge\.mjs.*www\/voice-bridge\.js/);
  assert.equal(pkg.scripts.build, 'npm run build:voice');
  assert.match(workflow, /npm run build:voice/);
  assert.match(workflow, /npm run sync:web/);
  assert.ok(html.indexOf('voice-bridge.js') < html.search(/app\.js\?v=/));
});


test('native microphone timeout releases UI without waiting on the unresolved Android stop promise', () => {
  assert.match(app, /Promise\.race\(\[\s*native\.start\(/);
  assert.match(app, /VOICE_RECOGNITION_TIMEOUT/);
  assert.match(app, /setTimeout\(\(\)=>reject\(new Error\('VOICE_RECOGNITION_TIMEOUT'\)\),30000\)/);
  assert.match(app, /const stopping=native\.stop\(\)/);
  assert.doesNotMatch(app, /await native\.stop\(\)/);
  assert.match(app, /finally\{if\(timer\)clearTimeout\(timer\)\}/);
});

test('female cage distribution does not fall through to the female-count shortcut', () => {
  assert.ok(app.includes("if(/(?:عدد|كم|اجمالي|الاجمالي|كمية)"));
  assert.ok(!app.includes("if(/(?:الاناث|اناث|انثي|انثى|الانثي)/.test(t))"));
  assert.match(worker, /عند طلب توزيع الإناث على الأقفاص/);
});

test('AI receives the exact last serial and audited month totals instead of guessing from partial records', () => {
  assert.match(app, /serial:\{lastUsed:latestUsedSerial\(\),latestAssignedId:latestAssignedRabbitId\(db\.rabbits\)\}/);
  assert.match(app, /financeMonths=Object\.fromEntries\(financeMonthKeys\.map/);
  assert.match(app, /finance:\{\.\.\.financeTotals\(db\.sales,db\.expenses\),months:financeMonths\}/);
  assert.match(worker, /serial\.lastUsed/);
  assert.match(worker, /finance\.months/);
  assert.match(app, /operationExecution:\{performed:false\}/);
  assert.match(worker, /operationExecution\.performed/);
  assert.match(api, /operationExecution\.performed/);
});

test('general last serial question returns one overall numeric serial, not separate sex-specific IDs', () => {
  const answer = app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition'));
  const intent = answer.indexOf('latestUsedSerial()');
  const rabbitContext = answer.indexOf('const rabbitContext=typeof resolveVoiceRabbitContext', intent);
  assert.ok(intent >= 0 && rabbitContext > intent, 'general serial intent is handled before ordinary rabbit context');
  assert.ok(answer.includes("consultationMode:veterinaryMode?'veterinary':'general'"));
  assert.match(answer, /speakVoiceAnswer\(String\(latestUsedSerial\(\)\)\);return/);
});

test('voice locale selection supports named languages, regional dialects, locale tags, and persistence', () => {
  const vm=require('node:vm');
  const start=app.indexOf('// Respect a language or dialect selected by the user, and retain it for later turns.');
  const end=app.indexOf('async function speakVoiceAnswer(message)',start);
  assert.ok(start>=0&&end>start);
  const values=new Map();
  const context={
    voiceConversationHistory:[{role:'user',text:'تحدث معي بالفرنسية'}],
    lastVoiceAnswer:'Bonjour',
    localStorage:{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,String(value))}
  };
  vm.createContext(context);
  vm.runInContext(app.slice(start,end)+';this.getLocale=requestedVoiceLocale;',context);
  assert.equal(context.getLocale(),'fr-FR');
  context.voiceConversationHistory.push({role:'user',text:'What would you recommend next?'});
  assert.equal(context.getLocale(),'fr-FR');
  context.voiceConversationHistory.push({role:'user',text:'تكلم باللهجة المصرية'});
  assert.equal(context.getLocale(),'ar-EG');
  context.voiceConversationHistory.push({role:'user',text:'Please use locale en-AU'});
  assert.equal(context.getLocale(),'en-AU');
  context.voiceConversationHistory=[];
  assert.equal(context.getLocale(),'en-AU');
  const defaultContext={voiceConversationHistory:[],lastVoiceAnswer:'',localStorage:{getItem:()=>null,setItem(){}}};
  vm.createContext(defaultContext);
  vm.runInContext(app.slice(start,end)+';this.getLocale=requestedVoiceLocale;',defaultContext);
  assert.equal(defaultContext.getLocale(),'ar');
});
 
test('voice services honor the language and dialect selected by the user', () => {
  const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');
  const fallbackApi = fs.readFileSync(path.join(root, 'api/voice.js'), 'utf8');
  assert.match(fallbackApi, /مساعد صوتي متعدد اللغات واللهجات/);
  assert.match(worker, /مساعد صوتي متعدد اللغات واللهجات/);
  assert.match(worker, /لا تفرض العربية أو الفصحى أو لهجة افتراضية/);
  assert.match(app, /function requestedVoiceLocale\(\)/);
  assert.match(app, /const requestedLocale=requestedVoiceLocale\(\)/);
  assert.match(app, /utterance\.lang=selectedVoice\?\.lang\|\|requestedLocale/);
  assert.match(worker, /اطلب موافقته قبل الحفظ/);
  assert.match(worker, /إذا سأل المستخدم عن رقم واحد أو عدد واحد فأجب بالقيمة المطلوبة وحدها/);
  assert.match(worker, /لا تعرض تفصيل الذكور والإناث والخلفة/);
  assert.doesNotMatch(worker, /تحدث بالعربية الفصحى المعاصرة/);
});
 
test('voice recognition follows the currently selected language and keeps direct transcript routing', () => {
  assert.match(app, /rec\.lang=requestedVoiceLocale\(\)/);
  assert.match(app, /native\.start\(\{language:candidates\[candidateIndex\]/);
  assert.match(app, /preferredArabicSpeechLanguage\(\)/);
  assert.match(app, /async function preferredArabicSpeechLanguage\(\)\{return requestedVoiceLocale\(\);\}/);
  assert.match(app, /function acceptVoiceTranscript\(transcript\)/);
  const accept = app.slice(app.indexOf('function acceptVoiceTranscript(transcript)'), app.indexOf('async function voiceCallWithTimeout'));
  assert.match(accept, /answerVoiceQuestion\(clean\)/);
  assert.doesNotMatch(accept, /confirm\(/);
  assert.match(app, /function confirmVoiceAction\(transcript,legacyQuestion\)/);
});
 
test('voice rabbit parser and confirmation handler dispatch only after confirmation', () => {
  assert.match(app, /function parseVoiceRabbitCommand\(transcript\)/);
  assert.match(app, /async function handleVoiceRabbitCommand\(transcript\)/);
  assert.match(app, /ما جنس الأرنب؟ اكتب ذكر أو أنثى/);
  assert.match(app, /هذا الاسم مسجل بالفعل/);
  assert.match(app, /await allocateRabbitIds\(sex==='ذكر'\?'M':'F',1\)/);
  assert.match(app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition')), /handleVoiceRabbitCommand\(raw\)/);
  assert.match(app, /جبت|اشتريت/);
});

test('spoken rabbit creation parser handles masculine and feminine Arabic phrases correctly', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceRabbitCommand(');
  const end = app.indexOf('async function handleVoiceRabbitCommand(', start);
  assert.ok(start >= 0 && end > start, 'voice rabbit parser is present');
  const context = {};
  vm.createContext(context);
  vm.runInContext(app.slice(app.indexOf('function normalizeVoiceText('), end) + ';this.parse=parseVoiceRabbitCommand', context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('أضف أرنب اسمه بندق ذكر في القفص C005'))), { name: 'بندق', sex: 'ذكر', cage: 'C005' });
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('اضف أرنبة اسمها لوزة أنثى في القفص C010'))), { name: 'لوزة', sex: 'أنثى', cage: 'C010' });
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('أضف أرنب اسمه بندق'))), {name:'بندق',sex:'',cage:''});
  assert.equal(context.parse('عندي أرنب مريض'), null);
});

test('spoken birth parser extracts Arabic number words, mother identifier, and kits cage', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceBirthCommand(transcript)');
  const end = app.indexOf('async function handleVoiceBirthCommand(transcript)', start);
  assert.ok(start >= 0 && end > start);
  const context = {};
  vm.createContext(context);
  vm.runInContext(app.slice(start, end) + ';this.parse=parseVoiceBirthCommand', context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('اليوم ولدت أرنبة جابت خمسة والأم M015 في القفص رقم 3'))), {count:5,cage:'3',mother:'M015'});
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('ولدت أرنبة جابت ٦ في القفص C003'))), {count:6,cage:'C003',mother:''});
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('الأرنبة F004 خلفت تلاتة'))), {count:3,cage:'',mother:'F004'});
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('الأرنبة F004 خلفت تمانية'))), {count:8,cage:'',mother:'F004'});
  assert.match(context.parse('ولدت أرنبة في القفص 3').error, /عدد الصغار/);
});

test('spoken birth handler validates mother and asks for confirmation without requiring mating', () => {
  const start=app.indexOf('async function handleVoiceBirthCommand(transcript)');
  const end=app.indexOf('function parseVoiceFinanceCommand',start);
  const handler=app.slice(start,end);
  assert.ok(start>=0&&end>start);
  assert.doesNotMatch(app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition')), /handleVoiceBirthCommand\\(t\\)/);
  assert.match(handler, /لم تذكر رقم الأم/);
  assert.match(handler, /hasBirthInMonth/);
  assert.match(handler, /هل تؤكد الحفظ/);
  assert.doesNotMatch(handler, /candidates|mating\\.done|matingId|actualBirth|db\\.matings/);
});
test('spoken birth saves only after explicit confirmation and creates an independent litter', async () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceBirthCommand(transcript)');
  const end = app.indexOf('function parseVoiceFinanceCommand(transcript)', start);
  assert.ok(start >= 0 && end > start);
  let id = 0; const spoken = [];
  const mother = {id:'rabbit-15',name:'M015',sex:'أنثى',cage:'C001',breed:'بلدي',birthHistory:[]};
  const mating = {id:'mating-1',female:'rabbit-15',male:'rabbit-20',date:'2026-10-25',done:false};
  const context = {
    db:{rabbits:[mother,{id:'rabbit-20',name:'M020',sex:'ذكر',cage:'C002'}],matings:[mating],litters:[]},
    today:()=> '2026-11-29', validDate:x=>/^2026-\\d{2}-\\d{2}$/.test(x),hasBirthInMonth:()=>false,
    prompt:()=> 'M015', confirm:()=>true, uid:()=>`id-${++id}`,
    allocateRabbitIds:async(prefix,count)=>Array.from({length:count},(_,i)=>prefix+String(i+1)),idWasUsed:()=>false,
    save:()=>true, MazraatiSharedSync:{createRabbitSyncId:()=>`sync-${++id}`}, speakVoiceAnswer:x=>spoken.push(x),
  };
  vm.createContext(context);
  vm.runInContext(voiceTestHelpers+';'+archiveTestHelper+';'+birthCompletionHelper+';'+app.slice(start,end)+';this.handle=handleVoiceBirthCommand',context);
  assert.equal(await context.handle('اليوم ولدت أرنبة جابت خمسة في القفص رقم 3'),true);
  assert.equal(context.db.litters.length,1);
  assert.equal(context.db.rabbits.length,7);
  assert.equal(context.db.litters[0].mother,'rabbit-15');
  assert.equal(context.db.litters[0].father,null);
  assert.equal(context.db.rabbits[2].cage,'3');
  assert.equal(context.db.matings[0].done,false);
  assert.equal(context.db.matings[0].actualBirth,undefined);
  assert.equal(context.db.litters[0].matingId,undefined);
  assert.match(spoken.at(-1),/دون إنشاء أو تعديل أي سجل تزاوج/);
});

