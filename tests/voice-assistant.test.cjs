const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');
const api = fs.readFileSync(path.join(root, 'api', 'voice.js'), 'utf8');
const voiceTestHelpers = `let pendingVoiceConfirmation=null;let approvedVoiceConfirmation=null;function normalizeDateInput(value){const raw=String(value??'').trim();const m=raw.match(/^(\\d{4})-(\\d{1,2})-(\\d{1,2})$/);return m?m[1]+'-'+String(Number(m[2])).padStart(2,'0')+'-'+String(Number(m[3])).padStart(2,'0'):''}function validDate(value){return /^\\d{4}-\\d{2}-\\d{2}$/.test(String(value||''))}function confirmVoiceAction(transcript,question){return confirm(question)}function cancelPendingMatingsForRabbit(){return 0}function handleVoiceGroupCageCommand(){return false}`;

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
  assert.match(sw, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v179-stats-period-validation-20261212`/);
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
  assert.match(app, /const candidates=\[speechLanguage,'ar-EG'\]/);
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

test('mating and birth selectors remain explicit and the farm import uses the reviewed real-herd fixture', () => {
  assert.match(app, /اختر الأم/);
  assert.match(app, /اختر الذكر/);
  assert.match(app, /اختر الأم أولاً وسجّل تزاوجاً جارياً/);
  assert.match(app, /seedDemoBtn/);
  assert.match(app, /fetch\('data\/loay-real-herd-2026\.json'/);
  assert.match(app, /imported\.rabbits\.length!==28\|\|imported\.matings\.length!==9\|\|imported\.litters\.length!==7/);
});


test('native speech plugin is built before Android sync and loaded before the app', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/dev103-android-apk.yml'), 'utf8');
  assert.equal(pkg.dependencies['@capacitor-community/speech-recognition'], '^7.0.1');
  assert.match(pkg.scripts['build:voice'], /esbuild voice-bridge\.mjs.*www\/voice-bridge\.js/);
  assert.equal(pkg.scripts.build, 'npm run build:voice');
  assert.match(workflow, /npm run build:voice/);
  assert.match(workflow, /npm run sync:web/);
  assert.ok(html.indexOf('voice-bridge.js') < html.indexOf('app.js?v=stats-period-validation-20261212'));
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
  const veterinaryRoute = answer.indexOf("consultationMode:'veterinary'");
  const rabbitContext = answer.indexOf('const rabbitContext=typeof resolveVoiceRabbitContext', intent);
  assert.ok(veterinaryRoute >= 0 && intent > veterinaryRoute && rabbitContext > intent, 'veterinary mode routes first; general serial intent precedes ordinary rabbit context');
  assert.match(answer, /speakVoiceAnswer\(String\(latestUsedSerial\(\)\)\);return/);
});

test('all voice service prompts use clear respectful natural Arabic close to the user dialect', () => {
  const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');
  const fallbackApi = fs.readFileSync(path.join(root, 'api/voice.js'), 'utf8');
  assert.match(fallbackApi, /العربية الفصحى المعاصرة السليمة والواضحة/);
  assert.match(fallbackApi, /العربية الفصحى المعاصرة السليمة والواضحة/);
  assert.match(fallbackApi, /تجنّب اللهجات العامية والمكسّرة وخلط اللهجات والتراكيب الركيكة/);
  assert.ok(app.includes("const languages=['ar-PS','ar-SY','ar-EG']"));
  assert.ok(app.includes("const arabicVoice=['ar-PS','ar-SY','ar-EG']"));
  assert.match(app, /utterance\.lang=arabicVoice\?\.lang\|\|'ar-PS'/);
  assert.match(worker, /العربية الفصحى المعاصرة السليمة والواضحة/);
  assert.match(worker, /العربية الفصحى المعاصرة السليمة والواضحة/);
  assert.match(worker, /تجنّب اللهجات العامية والمكسّرة وخلط اللهجات والتراكيب الركيكة/);
  assert.match(worker, /اطلب موافقته قبل الحفظ/);
  assert.match(worker, /إذا سأل المستخدم عن رقم واحد أو عدد واحد فأجب بالقيمة المطلوبة وحدها/);
  assert.match(worker, /لا تعرض تفصيل الذكور والإناث والخلفة/);
});

test('voice recognition uses Arabic locale and routes recognized speech directly without a redundant confirmation', () => {
  assert.match(app, /rec\.lang='ar-SY'/);
  assert.match(app, /native\.start\(\{language:candidates\[candidateIndex\]/);
  assert.match(app, /preferredArabicSpeechLanguage\(\)/);
  assert.match(app, /async function preferredArabicSpeechLanguage\(\)\{return 'ar-SY';\}/);
  assert.match(app, /function acceptVoiceTranscript\(transcript\)/);
  const accept = app.slice(app.indexOf('function acceptVoiceTranscript(transcript)'), app.indexOf('async function voiceCallWithTimeout'));
  assert.match(accept, /answerVoiceQuestion\(clean\)/);
  assert.doesNotMatch(accept, /confirm\(/);
  assert.match(app, /function confirmVoiceAction\(transcript,legacyQuestion\)/); // voice writes require spoken confirmation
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

test('spoken birth handler validates mother and mating without automatic command execution', () => {
  assert.match(app, /async function handleVoiceBirthCommand\(transcript\)/);
  assert.doesNotMatch(app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition')), /handleVoiceBirthCommand\(t\)/);
  assert.match(app, /لم تذكر رقم الأم/);
  assert.match(app, /candidates\.length!==1/);
  assert.match(app, /هل تؤكد الحفظ/);
  assert.match(app, /mating\.done=true;mating\.outcome='تمت الولادة'/);
  assert.match(app, /لن أكرر السجل/);
});

test('spoken birth saves only after explicit confirmation and links kits to the uniquely matching mother and mating', async () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceBirthCommand(transcript)');
  const end = app.indexOf('function parseVoiceFinanceCommand(transcript)', start);
  assert.ok(start >= 0 && end > start);
  let id = 0; const spoken = [];
  const mother = {id:'rabbit-15',name:'M015',sex:'أنثى',cage:'C001',breed:'بلدي'};
  const mating = {id:'mating-1',female:'rabbit-15',male:'rabbit-20',date:'2026-10-25',done:false};
  const context = {
    db:{rabbits:[mother,{id:'rabbit-20',name:'M020',sex:'ذكر',cage:'C002'}],matings:[mating],litters:[]},
    today:()=> '2026-11-29', validDate:x=>/^2026-\d{2}-\d{2}$/.test(x),
    prompt:()=> 'M015', confirm:()=>true, uid:()=>`id-${++id}`,
    allocateRabbitIds:async(prefix,count)=>Array.from({length:count},(_,i)=>prefix+String(i+1)),idWasUsed:()=>false,
    save:()=>true, MazraatiSharedSync:{createRabbitSyncId:()=>`sync-${++id}`}, speakVoiceAnswer:x=>spoken.push(x),
  };
  vm.createContext(context);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.handle=handleVoiceBirthCommand',context);
  assert.equal(await context.handle('اليوم ولدت أرنبة جابت خمسة في القفص رقم 3'),true);
  assert.equal(context.db.litters.length,1);
  assert.equal(context.db.rabbits.length,7);
  assert.equal(context.db.litters[0].mother,'rabbit-15');
  assert.equal(context.db.rabbits[2].cage,'3');
  assert.equal(context.db.matings[0].done,true);
  assert.match(spoken.at(-1),/تم تسجيل الولادة/);
});

test('spoken birth refuses ambiguous mating history without mutating records', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceBirthCommand(transcript)');
  const end = app.indexOf('function parseVoiceFinanceCommand(transcript)', start);
  let saved=0; const spoken=[];
  const mother={id:'r1',name:'M015',sex:'أنثى',cage:'C1'};
  const context={db:{rabbits:[mother],matings:[{id:'m1',female:'r1',date:'2026-10-01',done:false},{id:'m2',female:'r1',date:'2026-10-10',done:false}],litters:[]},today:()=> '2026-11-29',validDate:x=>/^2026-\d{2}-\d{2}$/.test(x),prompt:()=> 'M015',confirm:()=>true,uid:()=> 'new-id',nextKitId:()=>`B${context.db.rabbits.filter(r=>/^B\d+$/.test(r.id)).length+1}`,save:()=>{saved++;return true},speakVoiceAnswer:x=>spoken.push(x)};
  vm.createContext(context);vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.handle=handleVoiceBirthCommand',context);
  context.handle('اليوم ولدت أرنبة جابت خمسة');
  assert.equal(context.db.litters.length,0);assert.equal(context.db.rabbits.length,1);assert.equal(saved,0);
  assert.match(spoken.at(-1),/أكثر من سجل تزاوج مفتوح/);
});


test('spoken question "هل في ولادات متوقعة؟" is recognized without requiring the definite article', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function answerVoiceQuestion(transcript)');
  const end = app.indexOf('let activeVoiceRecognition=null;', start);
  assert.ok(start >= 0 && end > start);
  const answers = [];
  const context = {
    db: { rabbits: [{id:'f1',name:'لوزة',sex:'أنثى'}], matings: [{id:'m1',female:'f1',due:'2026-12-10',done:false}] },
    activeRabbits: () => [{id:'f1',name:'لوزة',sex:'أنثى'}],
    parseVoiceBirthCommand:()=>null,parseVoiceRabbitCommand:()=>null,parseVoiceFinanceCommand:()=>null,
    handleVoiceRabbitCommand: () => false,
    handleVoiceBirthCommand: () => false,
    handleVoiceArchiveCommand: () => false,
    handleVoiceCageCommand: () => false,
    handleVoiceFinance: () => false,
    answerVoiceFinanceLifetime: () => false,
    answerVoiceFinancePeriod: () => false,
    formatDate: () => '10/12/2026',
    normalizeVoiceText: value => String(value||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\s+/g,' ').trim(),
    speakVoiceAnswer: value => answers.push(value)
  };
  vm.createContext(context);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end) + ';this.answer=answerVoiceQuestion', context);
  context.answer('هل في ولادات متوقعة؟');
  assert.match(answers.at(-1), /لديك 1 ولادة متوقعة/);
  assert.doesNotMatch(answers.at(-1), /سمعتك/);
});

test('spoken female-count question is answered directly and not sent to the generic fallback', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function answerVoiceQuestion(transcript)');
  const end = app.indexOf('let activeVoiceRecognition=null;', start);
  const answers = [];
  const context = {db:{rabbits:[],matings:[]},activeRabbits:()=>[{id:'f1',sex:'أنثى'},{id:'m1',sex:'ذكر'}],parseVoiceBirthCommand:()=>null,parseVoiceRabbitCommand:()=>null,parseVoiceFinanceCommand:()=>null,handleVoiceRabbitCommand:()=>false,handleVoiceBirthCommand:()=>false,handleVoiceArchiveCommand:()=>false,handleVoiceCageCommand:()=>false,handleVoiceFinance:()=>false,answerVoiceFinanceLifetime:()=>false,answerVoiceFinancePeriod:()=>false,normalizeVoiceText:value=>String(value||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\s+/g,' ').trim(),speakVoiceAnswer:x=>answers.push(x)};
  vm.createContext(context);vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.answer=answerVoiceQuestion',context);
  context.answer('كم عدد الإناث الموجودات في التطبيق؟');
  assert.match(answers.at(-1), /عدد الإناث النشطات 1/);
  assert.doesNotMatch(answers.at(-1), /سمعتك/);
});

test('web microphone reports no-speech and does not process duplicate recognition results', () => {
  assert.match(app, /let receivedResult=false,reportedError=false/);
  assert.match(app, /e\.error==='no-speech'.*لم ألتقط كلاماً/s);
  assert.match(app, /activeVoiceRecognition!==rec/);
  assert.match(app, /انتهى الاستماع دون التقاط كلام/);
});

test('one microphone session processes only its first transcript and explains no-speech', async () => {
  const vm = require('node:vm');
  const start = app.indexOf('let activeVoiceRecognition=null;');
  const end = app.indexOf("$('voiceBtn').addEventListener", start);
  assert.ok(start >= 0 && end > start);
  const instances = [];
  class FakeRecognition { constructor(){instances.push(this)} start(){} stop(){} }
  const answers = [], alerts = [];
  const label = {textContent:''};
  const button = {disabled:false,querySelector:()=>label};
  const context = {window:{SpeechRecognition:FakeRecognition},$:()=>button,alert:x=>alerts.push(x),confirm:()=>true,answerVoiceQuestion:x=>answers.push(x),voiceConversationActive:false,voiceConversationRestartPending:false,voiceResponsePending:false,voiceOutputActive:false,voiceConversationHistory:[],console:{error(){}}};
  vm.createContext(context);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.handle=handleVoiceButton',context);
  await context.handle();
  const rec = instances[0];
  rec.onresult({resultIndex:0,results:[{isFinal:true,0:{transcript:'كم عدد الإناث؟'}}]});
  rec.onresult({resultIndex:1,results:[{isFinal:true,0:{transcript:'كم عدد الإناث؟'}},{isFinal:true,0:{transcript:'هل في ولادات متوقعة؟'}}]});
  rec.onend();
  assert.deepEqual(answers,['كم عدد الإناث؟، هل في ولادات متوقعة؟']);
  assert.equal(alerts.length,0);
  const noSpeechInstances=[],noSpeechAlerts=[];
  class NoSpeechRecognition { constructor(){noSpeechInstances.push(this)} start(){} stop(){} }
  const noSpeechButton={disabled:false,querySelector:()=>({textContent:''})};
  const noSpeechContext={window:{SpeechRecognition:NoSpeechRecognition},$:()=>noSpeechButton,alert:x=>noSpeechAlerts.push(x),confirm:()=>true,answerVoiceQuestion:()=>{},voiceConversationActive:false,voiceConversationRestartPending:false,voiceResponsePending:false,voiceOutputActive:false,console:{error(){}}};
  vm.createContext(noSpeechContext);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.handle=handleVoiceButton',noSpeechContext);
  await noSpeechContext.handle();
  noSpeechInstances[0].onerror({error:'no-speech'});
  noSpeechInstances[0].onend();
  assert.match(noSpeechAlerts[0],/لم ألتقط كلاماً/);
});

test('voice control stays in the top bar and never covers the app screen', () => {
  assert.match(html, /class=\"topbar-actions\"[\s\S]*id=\"voiceBtn\"/);
  assert.match(html, /id=\"voiceBtn\" class=\"assistant-action voice-control-btn\" type=\"button\"/);
  assert.doesNotMatch(html, /class=\"voice-fab\"/);
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  assert.match(css, /\.voice-control-btn\{/);
  assert.doesNotMatch(css, /\.voice-fab\{position:fixed/);
});


test('native Arabic speech prefers Palestinian and falls back without language-list delay', () => {
  assert.match(app, /const languages=\['ar-PS','ar-SY','ar-EG'\]/);
  assert.match(app, /for\(const language of languages\)/);
  assert.doesNotMatch(app, /preferredNativeTtsLanguages/);
  assert.doesNotMatch(app, /nativeTts\.getSupportedLanguages\(\)/);
  assert.doesNotMatch(app, /TTS_LANGUAGE_LIST_TIMEOUT/);
  assert.match(app, /nativeTts\.speak\(\{text:lastVoiceAnswer,lang:language/);
});

test('all-time spoken finance summary uses audited totals and excludes invalid future records', () => {
  const answer=app.slice(app.indexOf('function answerVoiceQuestion(transcript)'),app.indexOf('let activeVoiceRecognition'));
  assert.match(answer,/financeTotals\(db\.sales,db\.expenses\)/);
  assert.match(answer,/financeAudit\(db\.sales,db\.expenses\)/);
  assert.match(answer,/غير صالحة/);
});

test('Android speech output uses the native text-to-speech plugin and Arabic locale', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const bridge = fs.readFileSync(path.join(root, 'voice-bridge.mjs'), 'utf8');
  assert.equal(pkg.dependencies['@capacitor-community/text-to-speech'], '^6.0.0');
  assert.match(bridge, /TextToSpeech/);
  assert.match(app, /nativeTts\.speak\(\{text:lastVoiceAnswer,lang:language/);
  assert.doesNotMatch(app, /nativeTts\.getSupportedLanguages\(\)/);
  assert.doesNotMatch(app, /nativeTts\.openInstall\(\)/);
  assert.match(app, /TTS_PLAYBACK_TIMEOUT/);
  assert.match(app, /nativeTts\.stop\?\.\(\)/);
  assert.match(app,/const endpoint=MAZRAATI_APPROVED_AI_ENDPOINT/);
  assert.match(app, /\$\('speakerBtn'\)\?\.addEventListener\('click',\(\)=>\{/);
  assert.match(app, /stopVoiceInputBeforePlayback\(\)\.then\(\(\)=>speakVoiceAnswer\(lastVoiceAnswer\)\)/);
});


test('natural rabbit arrival phrasing is accepted and asks for missing record details', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function parseVoiceRabbitCommand(transcript)');
  const end = app.indexOf('async function handleVoiceRabbitCommand(transcript)', start);
  const context = {}; vm.createContext(context);
  vm.runInContext(app.slice(app.indexOf('function normalizeVoiceText('),end)+';this.parse=parseVoiceRabbitCommand',context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('جبت أرنب جديد بدي تسجل لي إياه'))), {name:'',sex:'',cage:''});
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('جبت أرنب اسمه بندق ذكر في القفص C005'))), {name:'بندق',sex:'ذكر',cage:'C005'});
});

test('voice assistant calculates the previous calendar month profit and loss', () => {
   const helperStart=app.indexOf('const normalizeDateInput='),helperEnd=app.indexOf('const formatDate=',helperStart);
   const start=app.indexOf('function resolveVoiceFinanceMonth(transcript)'),end=app.indexOf('async function askMazraatiAI(raw,context)',start);
   assert.ok(helperStart>=0&&helperEnd>helperStart&&start>=0&&end>start);
   const answers=[],fields={financeFrom:{value:''},financeTo:{value:''}};
   const context={Number,Date,today:()=> '2026-11-30',db:{sales:[{date:'2026-10-02',amount:400},{date:'2026-11-01',amount:900}],expenses:[{date:'2026-10-05',amount:120}]},normalizeVoiceText:value=>String(value||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\s+/g,' ').trim(),$:id=>fields[id],renderFinance:()=>{},document:{querySelector:()=>null},setDateFieldValue:(input,value)=>{input.value=value},speakVoiceAnswer:x=>answers.push(x)};
   const vm=require('node:vm');vm.createContext(context);
   vm.runInContext(app.slice(helperStart,helperEnd)+app.slice(start,end)+';this.answer=answerVoiceFinancePeriod',context);
   context.answer('احسب لي أرباح وخسائر الشهر الماضي');
   assert.equal(fields.financeFrom.value,'2026-10-01');assert.equal(fields.financeTo.value,'2026-10-31');
   assert.match(answers.at(-1),/المبيعات 400 من 1 عملية، المصاريف 120 من 1 حركة، الصافي ربح 280/);
 });

test('Arabic speech normalization accepts conversational rabbit-addition phrasing', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function normalizeVoiceText(');
  const end = app.indexOf('async function handleVoiceRabbitCommand(', start);
  assert.ok(start >= 0 && end > start);
  const context = {};
  vm.createContext(context);
  vm.runInContext(app.slice(app.indexOf('function normalizeVoiceText('), end) + ';this.parse=parseVoiceRabbitCommand', context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('أنا جبت أرنب جديد اسمه بندق ذكر في القفص C005'))), {name:'بندق',sex:'ذكر',cage:'C005'});
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('بدي أضيف أرنبة اسمها لوزة أنثى بالقفص C010'))), {name:'لوزة',sex:'أنثى',cage:'C010'});
});

test('Arabic speech finance period understands الشهر اللي فات', () => {
  assert.match(app, /الشهر اللي فات/);
  assert.match(app, /الشهر اللي راح/);
  assert.match(app, /function normalizeVoiceText\(/);
});



test('spoken assistant questions never execute rabbit, birth, or finance mutations', () => {
  const start = app.indexOf('function answerVoiceQuestion(transcript)');
  const end = app.indexOf('let activeVoiceRecognition', start);
  const source = app.slice(start, end);
  assert.doesNotMatch(source, /handleVoiceRabbitCommand\(t\)|handleVoiceBirthCommand\(t\)|handleVoiceFinance\(t\)/);
  assert.match(source, /answerVoiceFinancePeriod\(t\)/);
  assert.match(source, /void askMazraatiAI\(raw,\{\.\.\.aiContext,consultationMode:veterinaryMode\?'veterinary':'general'\}\)/);
});

test('unknown spoken questions use a secure server-side AI proxy, never a client-side API key', () => {
  const api = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');
  assert.match(app, /fetch\(endpoint/);
  assert.match(app, /async function askMazraatiAI\(raw,context\)/);
  assert.match(app, /const MAZRAATI_APPROVED_AI_ENDPOINT='https:\/\/mazraati-gemini-ai\.loayarandas62\.workers\.dev\/api\/voice'/);
  assert.doesNotMatch(app, /localStorage\.getItem\('mazraatiAiEndpoint'\)/);
  assert.match(app, /localStorage\.setItem\('mazraatiAiEndpoint',MAZRAATI_APPROVED_AI_ENDPOINT\)/);
  assert.match(app, /const endpoint=MAZRAATI_APPROVED_AI_ENDPOINT/);
  assert.doesNotMatch(app, /if\(!endpoint&&nativeApp\)\{activateTab\('settings'\)/);
  assert.match(api, /env\.GEMINI_API_KEY/);
  assert.match(api, /generativelanguage\.googleapis\.com\/v1beta\/models\//);
  assert.match(api, /العربية الفصحى المعاصرة السليمة والواضحة/);
  assert.match(api, /Cache-Control.*no-store/);
  assert.match(api, /gemini-3\.5-flash-lite/);
  assert.doesNotMatch(app, /sk-[A-Za-z0-9]{20,}/);
});


test('Android JSON backup creates a native file and shares its URI', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const bridge = fs.readFileSync(path.join(root, 'voice-bridge.mjs'), 'utf8');
  assert.equal(pkg.dependencies['@capacitor/filesystem'], '^7.0.1');
  assert.equal(pkg.dependencies['@capacitor/share'], '^7.0.1');
  assert.ok(bridge.includes("from '@capacitor/filesystem'"));
  assert.ok(bridge.includes("from '@capacitor/share'"));
  assert.ok(bridge.includes('window.MazraatiBackup'));
  const start = app.indexOf('async function exportBackup(data=db)');
  const end = app.indexOf('function normalizeImported', start);
  const source = app.slice(start, end);
  for (const marker of ['Filesystem.writeFile','Directory.Cache','Filesystem.getUri','Share.share','saved.uri']) assert.ok(source.includes(marker), marker);
});


test('date field programmatic updates stay synchronized with the Android-safe visible input', () => {
  assert.ok(app.includes('function setDateFieldValue(input,value)'));
  assert.ok(app.includes("setDateFieldValue($('dateEditInput'),target.date||today())"));
  assert.ok(app.includes("setDateFieldValue($('rabbitBirth'),r?.birth||'')"));
  assert.doesNotMatch(app, /\$\('(matingDate|birthDate|financeFrom|financeTo|financeDate|purchaseRabbitBirth|statsFrom|statsTo|rabbitBirth|dateEditInput)'\)\.value\s*=/);
});

test('last used rabbit sequence includes all archived and historical identifiers and displays a prefixed serial', () => {
  const start=app.indexOf('const latestAssignedRabbitId=rabbits=>');
  const end=app.indexOf('\nfunction replaceRabbitId',start);
  assert.ok(start>=0&&end>start);
  const vm=require('node:vm'),context={};
  vm.createContext(context);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.latest=latestAssignedRabbitId',context);
  const rabbits=Array.from({length:41},(_,i)=>({id:i===30?'B030':(i%2?'F':'M')+String(i+1).padStart(3,'0'),sex:i%2?'أنثى':'ذكر',createdAt:new Date(2026,0,i+1).toISOString()}));
  rabbits[30].archived=true;
  assert.equal(context.latest(rabbits),'M041');
  assert.equal(context.latest([]),'—');
});


test('dashboard navigation includes section X controls and settings stores only the HTTPS worker endpoint', () => {
  assert.match(html, /data-tab="home">الرئيسية/);
  assert.match(html, /data-tab="settings">الإعدادات/);
  assert.match(html, /id="settingsPanel"/);
  assert.match(html, /id="aiEndpointInput"/);
  assert.match(app, /function installPanelCloseButtons\(\)/);
  assert.match(app, /button\.className='panel-close'/);
  assert.match(app, /button\.addEventListener\('click',\(\)=>activateTab\('home'\)\)/);
  assert.match(app, /function activateTab\(name\)/);
  assert.match(app, /localStorage\.setItem\('mazraatiAiEndpoint'/);
  assert.match(html, /لا تضع مفتاح Gemini السري في التطبيق/);
});


test('native Android speaker sends Arabic text to the Capacitor text-to-speech plugin', async () => {
  const vm = require('node:vm');
  const calls = [];
  const context = {
    window: { MazraatiTextToSpeech: { speak: async options => { calls.push(options); } } },
    console, alert:()=>{}, setTimeout, clearTimeout
  };
  vm.createContext(context);
  const start = app.indexOf("const LAST_VOICE_ANSWER_STORAGE_KEY='mazraatiLastVoiceAnswer';");
  const end = app.indexOf('function normalizeVoiceText(', start);
  assert.ok(start >= 0 && end > start, 'voice output implementation is present');
  vm.runInContext(app.slice(start, end) + ';this.speak=speakVoiceAnswer;this.last=()=>lastVoiceAnswer', context);
  await context.speak('عدد الإناث ثلاثة');
  assert.equal(context.last(), 'عدد الإناث ثلاثة');
  assert.equal(calls.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), { text: 'عدد الإناث ثلاثة', lang: 'ar-PS', rate: 1.12, pitch: 1, volume: 1 });
});

test('speaker does not block playback when Android reports no installed Arabic locale', async () => {
  const vm = require('node:vm');
  const calls = [];
  const context = { window: { MazraatiTextToSpeech: {
    speak: async options => { calls.push(options); }
  } }, console, alert:()=>{}, setTimeout, clearTimeout };
  vm.createContext(context);
  const start = app.indexOf("const LAST_VOICE_ANSWER_STORAGE_KEY='mazraatiLastVoiceAnswer';");
  const end = app.indexOf('function normalizeVoiceText(', start);
  vm.runInContext(app.slice(start, end) + ';this.speak=speakVoiceAnswer', context);
  await context.speak('أهلاً بك');
  assert.equal(calls.length, 1);
  assert.deepEqual(calls.map(call=>call.lang), ['ar-PS']);
});

test('speaker falls back to browser speech synthesis if the native plugin rejects playback', async () => {
  const vm = require('node:vm');
  const spoken = [];
  class Utterance { constructor(text) { this.text = text; } }
  const synthesis = { cancel() {}, getVoices: () => [{ lang: 'ar-SA' }], speak: utterance => { spoken.push(utterance); queueMicrotask(() => utterance.onend?.()); } };
  const context = {
    window: { MazraatiTextToSpeech: { speak: async () => { throw new Error('native TTS unavailable'); } }, speechSynthesis: synthesis, SpeechSynthesisUtterance: Utterance },
    speechSynthesis: synthesis,
    SpeechSynthesisUtterance: Utterance,
    console, setTimeout, clearTimeout,
    alert: message => { throw new Error(message); }
  };
  vm.createContext(context);
  const start = app.indexOf("const LAST_VOICE_ANSWER_STORAGE_KEY='mazraatiLastVoiceAnswer';");
  const end = app.indexOf('function normalizeVoiceText(', start);
  vm.runInContext(app.slice(start, end) + ';this.speak=speakVoiceAnswer', context);
  await context.speak('تم تسجيل الولادة');
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].text, 'تم تسجيل الولادة');
  assert.equal(spoken[0].lang, 'ar-PS');
});

test('Android speech plugin reuses healthy recognizer and recreates it after native errors', () => {
  const patch = fs.readFileSync(path.join(root, 'scripts/patch-speech-recognition.cjs'), 'utf8');
  assert.match(patch, /MAZRAATI_REUSE_RECOGNIZER/);
  assert.match(patch, /if \(speechRecognizer == null\)/);
  assert.match(patch, /MAZRAATI_RECOVER_RECOGNIZER_ON_ERROR/);
  assert.match(patch, /speechRecognizer\.destroy\(\)/);
  assert.match(patch, /speechRecognizer = null/);
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.postinstall, 'node scripts/patch-speech-recognition.cjs');
});
test('persistent home button is visible in the top bar and returns from any section', () => {
  assert.match(html, /id="homeQuickBtn"/);
  assert.match(app, /\$\('homeQuickBtn'\)\?\.addEventListener\('click',\(\)=>activateTab\('home'\)\)/);
  assert.match(app, /const isHome=String\(name\)==='home'/);
});

test('dedicated veterinary button bypasses count shortcuts and sends a veterinary consultation context', () => {
  assert.match(html, /id="vetConsultBtn"/);
  assert.match(html, /class="assistant-label">المساعد الذكي<\/span>/);
  assert.doesNotMatch(html, /class="assistant-label">طبيبي البيطري<\/span>/);
  assert.match(app, /vetConsultBtn[\s\S]*?veterinaryConsultationPending=true/);
  const dispatch = app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition'));
  assert.match(dispatch, /if\(typeof veterinaryConsultationPending!=='undefined'&&veterinaryConsultationPending\)[\s\S]*consultationMode:'veterinary'[\s\S]*askMazraatiAI\(raw,vetContext\)/);
  assert.match(app, /veterinaryConsultationPending=false/);
});

test('unknown voice questions are routed to the configured Gemini assistant', () => {
  assert.match(html, /id="vetConsultBtn"/);
  assert.match(app, /void askMazraatiAI\(raw,\{\.\.\.aiContext,consultationMode:veterinaryMode\?'veterinary':'general'\}\)/);
  assert.match(app, /MAZRAATI_APPROVED_AI_ENDPOINT/);
});


test('voice sale and purchase commands create linked records only after confirmation', async () => {
  const vm=require('node:vm'),answers=[],confirmations=[];
  const male={id:'M015',name:'M015',sex:'ذكر',status:'سليم',cage:'C1'};
  const female={id:'F004',name:'F004',sex:'أنثى',status:'سليم',cage:'C2'};
  const db={rabbits:[male,female],sales:[],expenses:[]};
  const context={db,normalizeCageId:value=>String(value||'').trim().toUpperCase().replace(/^C0*(\d+)$/i,(_,n)=>'C'+Number(n)),normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[\\u064B-\\u065F\\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\\s+/g,' ').trim().toLowerCase(),findRabbitByInputId:id=>db.rabbits.find(r=>r.id===String(id).toUpperCase())||null,uid:()=> 'FIN1',today:()=> '2026-12-07',confirm:q=>(confirmations.push(q),true),prompt:()=> 'C3',allocateRabbitIds:async(prefix,count)=>Array.from({length:count},(_,i)=>prefix+String(16+i)),idWasUsed:()=>false,MazraatiSharedSync:{createRabbitSyncId:()=> 'sync-new-rabbit'},save:()=>true,speakVoiceAnswer:x=>answers.push(x),Number,Date};
  vm.createContext(context);
  const start=app.indexOf('function parseVoiceFinanceCommand(transcript)');
  const end=app.indexOf('function resolveVoiceFinanceMonth(transcript)',start);
  assert.ok(start>=0&&end>start);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.handle=handleVoiceFinance;this.parse=parseVoiceFinanceCommand;',context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.parse('اشتريت أرنب ذكر بمبلغ 100'))),{kind:'purchase',item:'شراء أرنب',amount:100});
  assert.equal(await context.handle('سجل بيع الأرنب M015 بمبلغ 400'),true);
  assert.equal(db.sales.length,1);assert.deepEqual(JSON.parse(JSON.stringify(db.sales[0].rabbitIds)),['M015']);assert.equal(male.archived,true);assert.equal(male.archiveSaleId,'FIN1');
  assert.equal(await context.handle('اشتريت أرنب ذكر بمبلغ 100'),true);
  assert.equal(db.rabbits.at(-1).id,'M16');assert.equal(db.rabbits.at(-1).purchaseFinanceId,'FIN1');assert.equal(db.expenses.length,1);
  assert.equal(confirmations.length,2);
});

test('voice sale command refuses missing, archived, or duplicate rabbit IDs without changing data', () => {
  const vm=require('node:vm'),answers=[];
  const db={rabbits:[{id:'M015',archived:true}],sales:[],expenses:[]};
  const context={db,normalizeVoiceText:value=>String(value||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').trim().toLowerCase(),findRabbitByInputId:id=>db.rabbits.find(r=>r.id===String(id).toUpperCase())||null,uid:()=> 'S2',today:()=> '2026-12-07',confirm:()=>true,save:()=>true,speakVoiceAnswer:x=>answers.push(x),Number,Date};
  vm.createContext(context);
  const start=app.indexOf('function parseVoiceFinanceCommand(transcript)'),end=app.indexOf('function resolveVoiceFinanceMonth(transcript)',start);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.handle=handleVoiceFinance;',context);
  context.handle('سجل بيع الأرنب M015 بمبلغ 400');
  assert.equal(db.sales.length,0);assert.equal(db.rabbits[0].archived,true);assert.match(answers.at(-1),/لم أسجل البيع/);
});

test('voice archive requires explicit mortality reason and confirmation', () => {
  const vm=require('node:vm'),answers=[],confirmations=[];
  const rabbit={id:'F004',name:'F004',sex:'أنثى',status:'مريض',cage:'C002'};
  const context={db:{rabbits:[rabbit],sales:[]},normalizeVoiceText:value=>String(value||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\s+/g,' ').trim().toLowerCase(),findRabbitByInputId:id=>String(id).toUpperCase()==='F004'?rabbit:null,today:()=> '2026-12-06',confirm:q=>(confirmations.push(q),true),save:()=>true,speakVoiceAnswer:x=>answers.push(x)};
  vm.createContext(context);
  const start=app.indexOf('function handleVoiceArchiveCommand(transcript)');
  const end=app.indexOf('function answerVoiceQuestion(transcript)',start);
  assert.ok(start>=0&&end>start);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.handle=handleVoiceArchiveCommand',context);
  assert.equal(context.handle('أرشف الأرنب F004'),true);
  assert.equal(rabbit.archived,undefined);
  assert.match(answers.at(-1),/حدد سبب الأرشفة/);
  context.handle('أرشف الأرنب F004 لأنه نافق');
  assert.equal(rabbit.archived,true);
  assert.equal(rabbit.archiveReason,'نافق');
  assert.equal(confirmations.length,1);
});

test('voice restore reverses an archived sale only after confirmation', () => {
  const vm=require('node:vm'),answers=[];
  const rabbit={id:'F005',archived:true,archiveSaleId:'S1',archiveReason:'تم بيعه',status:'تم بيعه',statusBeforeArchive:'سليم',cageBeforeArchive:'C1'};
  const sale={id:'S1',amount:200,rabbitIds:['F005']};
  const db={rabbits:[rabbit],sales:[sale]};const context={db,normalizeVoiceText:value=>String(value||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\s+/g,' ').trim().toLowerCase(),findRabbitByInputId:id=>String(id).toUpperCase()==='F005'?rabbit:null,confirm:()=>true,save:()=>true,speakVoiceAnswer:x=>answers.push(x)};
  vm.createContext(context);
  const start=app.indexOf('function handleVoiceArchiveCommand(transcript)');
  const end=app.indexOf('function answerVoiceQuestion(transcript)',start);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.handle=handleVoiceArchiveCommand',context);
  assert.equal(context.handle('استعد الأرنب F005'),true);
  assert.equal(rabbit.archived,false);
  assert.equal(rabbit.cage,'C1');
  assert.equal(context.db.sales.length,0);
  assert.match(answers.at(-1),/استعادة/);
});


test('voice cage transfer confirms and preserves the dated cage history', () => {
  const vm=require('node:vm'),answers=[],rabbit={id:'F006',cage:'C1',cageHistory:[],archived:false};
  const context={normalizeCageId:value=>String(value||'').trim().toUpperCase().replace(/^C0*(\d+)$/i,(_,n)=>'C'+Number(n)),normalizeVoiceText:value=>String(value||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\s+/g,' ').trim().toLowerCase(),findRabbitByInputId:id=>String(id).toUpperCase()==='F006'?rabbit:null,today:()=> '2026-12-06',confirm:()=>true,save:()=>true,speakVoiceAnswer:x=>answers.push(x)};
  vm.createContext(context);
  const start=app.indexOf('function handleVoiceCageCommand(transcript)');
  const end=app.indexOf('function handleVoiceGroupCageCommand(transcript)',start);
  assert.ok(start>=0&&end>start);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.handle=handleVoiceCageCommand',context);
  assert.equal(context.handle('انقل الأرنب F006 إلى القفص C009'),true);
  assert.equal(rabbit.cage,'C9');
  assert.deepEqual(JSON.parse(JSON.stringify(rabbit.cageHistory)),[{from:'C1',to:'C9',date:'2026-12-06'}]);
  assert.match(answers.at(-1),/تم نقل/);
  context.handle('حط الأرنب F006 على القفص C010');
  assert.equal(rabbit.cage,'C10');
  assert.equal(rabbit.cageHistory.length,2);
  assert.equal(rabbit.cageHistory[1].to,'C10');
});


test('active rabbit count question is answered from live records without the AI fallback', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function answerVoiceQuestion(transcript)');
  const end = app.indexOf('let activeVoiceRecognition=null;', start);
  const answers = [];
  const herd = [{id:'F1',sex:'أنثى'},{id:'M1',sex:'ذكر'},{id:'B1',sex:'غير محدد'}];
  const context = {
    db:{rabbits:[],matings:[]}, activeRabbits:()=>herd,
    parseVoiceBirthCommand:()=>null,parseVoiceRabbitCommand:()=>null,parseVoiceFinanceCommand:()=>null,
    handleVoiceRabbitCommand:()=>false,handleVoiceBirthCommand:()=>false,
    handleVoiceArchiveCommand:()=>false,handleVoiceCageCommand:()=>false,
    handleVoiceFinance:()=>false,answerVoiceFinanceLifetime:()=>false,answerVoiceFinancePeriod:()=>false,
    normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\\s+/g,' ').trim().toLocaleLowerCase('ar'),
    speakVoiceAnswer:value=>answers.push(value),window:{MAZRAATI_AI_ENABLED:true},
    askMazraatiAI:()=>{throw Error('must not call AI for a local count')}
  };
  vm.createContext(context);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.answer=answerVoiceQuestion',context);
  context.answer('اجمع لي الأرانب النشطة');
  assert.match(answers.at(-1),/3/);
});

test('first microphone tap automatically retries Android Did not understand error and answers', async () => {
  const vm = require('node:vm');
  const start = app.indexOf('let activeVoiceRecognition=null;');
  const end = app.indexOf("$('voiceBtn').addEventListener", start);
  let starts=0;const attemptedLanguages=[];
  const native = {
    available:async()=>({available:true}),
    checkPermissions:async()=>({speechRecognition:'granted'}),
    getSupportedLanguages:async()=>({languages:['ar-SY']}),
    start:async(options)=>{starts++;attemptedLanguages.push(options.language);if(starts===1){const error=new Error("Didn't understand, try again.");error.code=7;throw error;}button.dataset.voiceStopRequested='true';return {matches:['كم عدد الإناث؟']};},
    stop:async()=>({status:'stopped'})
  };
  const answers=[],alerts=[],label={textContent:''},button={dataset:{},querySelector:()=>label};
  const context={
    window:{MazraatiSpeechRecognition:native,Capacitor:{isNativePlatform:()=>true}},
    $:()=>button,alert:value=>alerts.push(value),confirm:()=>true,
    answerVoiceQuestion:value=>answers.push(value),
    acceptVoiceTranscript:value=>answers.push(value),
    voiceConversationActive:false,voiceConversationRestartPending:false,voiceResponsePending:false,voiceOutputActive:false,voiceConversationHistory:[],
    console:{error(){},warn(){}},setTimeout,clearTimeout
  };
  vm.createContext(context);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.handle=handleVoiceButton',context);
  await context.handle();
  assert.equal(starts,2,'the first tap should retry without requiring another user tap');
  assert.deepEqual(attemptedLanguages,['ar-SY','ar-EG'],'a no-match switches from Syrian to Egyptian recognition');
  assert.deepEqual(answers,['كم عدد الإناث؟']);
  assert.equal(alerts.length,0);
});

test('a second microphone tap requests native stop while the first recognition call is pending', async () => {
  const vm = require('node:vm');
  const start = app.indexOf('let activeVoiceRecognition=null;');
  const end = app.indexOf("$('voiceBtn').addEventListener", start);
  let resolveStart, resolveStarted, stops=0;
  const started=new Promise(resolve=>{resolveStarted=resolve});
  const native = {
    available:async()=>({available:true}),
    checkPermissions:async()=>({speechRecognition:'granted'}),
    getSupportedLanguages:async()=>({languages:['ar-SY']}),
    start:()=>{resolveStarted();return new Promise(resolve=>{resolveStart=resolve})},
    stop:async()=>{stops++;resolveStart?.({matches:[]})}
  };
  const alerts=[],label={textContent:''},button={dataset:{},querySelector:()=>label};
  const context={
    window:{MazraatiSpeechRecognition:native,Capacitor:{isNativePlatform:()=>true}},
    $:()=>button,alert:value=>alerts.push(value),confirm:()=>true,setTimeout,clearTimeout,
    console:{error(){},warn(){}},
    voiceConversationActive:false,voiceConversationRestartPending:false,voiceResponsePending:false,voiceOutputActive:false,voiceConversationHistory:[]
  };
  vm.createContext(context);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.handle=handleVoiceButton',context);
  const first=context.handle();
  await started;
  await context.handle();
  await first;
  assert.equal(stops,1);
  assert.equal(button.dataset.voiceListening,'false');
});


test('manual native microphone finish submits the turn; playback cancellation remains separate', () => {
  assert.match(app, /if\(button\.dataset\.voiceListening==='true'\)\{[\s\S]*?button\.dataset\.voiceStopRequested='true'/);
  assert.match(app, /button\.dataset\.voiceCancelled='true'/);
  assert.match(app, /if\(button\.dataset\.voiceCancelled==='true'\)\{if\(typeof veterinaryConsultationPending!=='undefined'\)veterinaryConsultationPending=false;return;\}/);
  assert.match(app, /button\.dataset\.voiceListening='false';\s*button\.dataset\.voiceStarting='false';/);
  assert.match(app, /button\.dataset\.voiceCancelled='false'/);
});


test('microphone startup uses the configured Syrian Arabic locale without a slow language discovery call', () => {
  assert.match(app, /async function preferredArabicSpeechLanguage\(\)\{return 'ar-SY';\}/);
  assert.doesNotMatch(app, /native\.getSupportedLanguages\(\)/);
  assert.match(app, /voiceCallWithTimeout\(\(\)=>native\.checkPermissions\(\),7000,'VOICE_PERMISSION_TIMEOUT'\)/);
  assert.match(app, /voiceCallWithTimeout\(\(\)=>native\.requestPermissions\(\),10000,'VOICE_PERMISSION_TIMEOUT'\)/);
  assert.match(app, /voiceCallWithTimeout\(\(\)=>native\.available\(\),5000,'VOICE_AVAILABILITY_TIMEOUT'\)/);
});

test('voice assistant lists each active female with her linked active offspring count', () => {
  const vm=require('node:vm'),answers=[];
  const rabbits=[
    {id:'F1',sex:'أنثى',birthHistory:[{date:'2026-10-01',count:3}]},
    {id:'F2',sex:'أنثى',birthHistory:[]},
    {id:'B1',sex:'غير محدد',isOffspring:true,parentIds:{mother:'F1'}},
    {id:'B2',sex:'غير محدد',isOffspring:true,parentIds:{mother:'F1'}},
    {id:'B3',sex:'غير محدد',isOffspring:true,parentIds:{mother:'F2'}}
  ];
  const context={
    db:{rabbits,litters:[],matings:[]},activeRabbits:()=>rabbits,
    isOffspringRecord:r=>Boolean(r.isOffspring),
    isKitRecord:r=>Boolean(r.isOffspring),
    femaleBirthHistory:(female)=>female.birthHistory||[],
    parseVoiceBirthCommand:()=>null,parseVoiceRabbitCommand:()=>null,parseVoiceFinanceCommand:()=>null,
    handleVoiceRabbitCommand:()=>false,handleVoiceBirthCommand:()=>false,
    handleVoiceArchiveCommand:()=>false,handleVoiceCageCommand:()=>false,
    handleVoiceFinance:()=>false,answerVoiceFinanceLifetime:()=>false,answerVoiceFinancePeriod:()=>false,
    normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\s+/g,' ').trim().toLowerCase(),
    speakVoiceAnswer:value=>answers.push(value),window:{MAZRAATI_AI_ENABLED:true},
    askMazraatiAI:()=>{throw Error('female offspring breakdown is a local question')}
  };
  vm.createContext(context);
  const start=app.indexOf('function answerFemaleOffspringBreakdown(active)');
  const end=app.indexOf('let activeVoiceRecognition=null;',start);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.answer=answerVoiceQuestion',context);
  context.answer('كل أنثى كم عدد خلف لديها؟');
  assert.match(answers.at(-1),/F1: 2 خلف نشط مرتبط بها، وإجمالي ولاداتها المسجلة 3/);
  assert.match(answers.at(-1),/F2: 1 خلف نشط مرتبط بها/);
});

test('Android recognizer cleanup is synchronous and preserves healthy recognizer after no-match', () => {
  const patch = fs.readFileSync(path.join(root, 'scripts/patch-speech-recognition.cjs'), 'utf8');
  assert.match(patch, /ERROR_SERVER_DISCONNECTED && speechRecognizer != null/);
  assert.match(patch, /previousPartialResults = new JSONArray\(\)/);
  assert.match(patch, /finish cleanup before rejecting start/);
  assert.doesNotMatch(patch, /bridge\.getWebView\(\)\.post\(\(\) ->/);
});

test('Android speech recognizer postinstall patch is idempotent and never reverses reuse mode', () => {
  const patch = fs.readFileSync(path.join(root, 'scripts/patch-speech-recognition.cjs'), 'utf8');
  assert.match(patch, /Idempotent: an already-patched source must remain patched/);
  assert.doesNotMatch(patch, /source\.replace\(newLifecycle, oldLifecycle\)/);
});

test('speaker replays only a real latest answer and never substitutes a canned test phrase', () => {
  assert.match(app, /if\(!lastVoiceAnswer\)\{alert\('لا يوجد رد سابق لتشغيله/);
  assert.match(app, /stopVoiceInputBeforePlayback\(\)\.then\(\(\)=>speakVoiceAnswer\(lastVoiceAnswer\)\)/);
  assert.doesNotMatch(app, /lastVoiceAnswer\|\|'اختبار السماعة/);
});


test('dev65 keeps the dedicated speaker control wired to the latest spoken answer', () => {
  assert.match(html, /id="speakerBtn"/);
  assert.match(app, /\$\('speakerBtn'\)\?\.addEventListener\('click',\(\)=>\{/);
  assert.match(app, /if\(!lastVoiceAnswer\)\{alert\('لا يوجد رد سابق لتشغيله/);
  assert.match(app, /voiceConversationActive=false;voiceConversationRestartPending=false;/);
  assert.match(app, /nativeTts\.speak\(\{text:lastVoiceAnswer/);
  assert.match(app, /speechSynthesis\.speak\(utterance\)/);
});


test('dev65 preserves safe rabbit guidance and routes indirect questions to the concise assistant', () => {
  const api = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');
  assert.match(api, /أنت مساعد صوتي شخصي للمستخدم/);
  assert.match(api, /لا تصف نفسك بطبيب أو مستشار/);
  assert.match(api, /افهم السؤال حتى لو صيغ بصورة غير مباشرة/);
  for (const topic of ['التغذية المتوازنة','التزاوج والحمل والولادة','رعاية الخلفة','للمشكلات الصحية']) {
    assert.ok(api.includes(topic), 'veterinary advisor topic retained: ' + topic);
  }
  assert.match(api, /لا تدّع تشخيص المرض عن بُعد/);
  assert.match(api, /لا تصف دواءً أو جرعة/);
  assert.match(api, /توقف الأرنب عن الأكل/);
  assert.match(html, /id="vetConsultBtn"/);
  const dispatch = app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition'));
  assert.match(dispatch, /void askMazraatiAI\(raw,\{\.\.\.aiContext,consultationMode:veterinaryMode\?'veterinary':'general'\}\)/);
  assert.match(app, /const MAZRAATI_APPROVED_AI_ENDPOINT='https:\/\/mazraati-gemini-ai\.loayarandas62\.workers\.dev\/api\/voice'/);
});


test('speaker restores the last spoken answer after the app is recreated', async () => {
  const vm = require('node:vm');
  const stored = new Map();
  const localStorage = {
    getItem: key => stored.has(key) ? stored.get(key) : null,
    setItem: (key, value) => stored.set(key, String(value)),
    removeItem: key => stored.delete(key)
  };
  const start = app.indexOf("const LAST_VOICE_ANSWER_STORAGE_KEY='mazraatiLastVoiceAnswer';");
  const end = app.indexOf('function normalizeVoiceText(', start);
  assert.ok(start >= 0 && end > start, 'persistent voice output implementation is present');
  const createAppContext = () => {
    const context = {
      window: { MazraatiTextToSpeech: { speak: async () => {} } },
      localStorage, console, alert:()=>{}, setTimeout, clearTimeout
    };
    vm.createContext(context);
    vm.runInContext(app.slice(start, end) + ';this.speak=speakVoiceAnswer;this.last=()=>lastVoiceAnswer', context);
    return context;
  };
  const firstLaunch = createAppContext();
  await firstLaunch.speak('عدد الإناث النشطات ثلاثة');
  assert.equal(stored.get('mazraatiLastVoiceAnswer'), 'عدد الإناث النشطات ثلاثة');
  const relaunched = createAppContext();
  assert.equal(relaunched.last(), 'عدد الإناث النشطات ثلاثة');
});


test('native TTS uses a duration-aware timeout above the former 12-second limit', () => {
  assert.match(app, /const playbackTimeout=Math\.min\(180000,Math\.max\(45000,lastVoiceAnswer\.length\*300\+30000\)\)/);
  assert.doesNotMatch(app, /setTimeout\([^\n]*12000/);
});


test('common Arabic greetings are answered immediately without a Gemini round trip', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function answerVoiceQuestion(transcript)');
  const end = app.indexOf('let activeVoiceRecognition=null;', start);
  const answers = [];
  const context = {
    db:{rabbits:[],matings:[]}, activeRabbits:()=>[],
    parseVoiceBirthCommand:()=>null,parseVoiceRabbitCommand:()=>null,parseVoiceFinanceCommand:()=>null,
    handleVoiceRabbitCommand:()=>false,handleVoiceBirthCommand:()=>false,
    handleVoiceArchiveCommand:()=>false,handleVoiceCageCommand:()=>false,
    handleVoiceFinance:()=>false,answerVoiceFinanceLifetime:()=>false,answerVoiceFinancePeriod:()=>false,
    normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\\s+/g,' ').trim().toLocaleLowerCase('ar'),
    speakVoiceAnswer:value=>answers.push(value),window:{MAZRAATI_AI_ENABLED:true},
    askMazraatiAI:()=>{throw Error('a greeting must not call Gemini')}
  };
  vm.createContext(context);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.answer=answerVoiceQuestion',context);
  context.answer('السلام عليكم');
  assert.match(answers.at(-1),/وعليكم السلام/);
  assert.equal(answers.at(-1),'وعليكم السلام.');
});


test('spoken questions about kits and total rabbits return concise direct counts', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function answerVoiceQuestion(transcript)');
  const end = app.indexOf('let activeVoiceRecognition=null;', start);
  const answers = [];
  const rabbits = [
    {id:'f1',sex:'أنثى',isOffspring:false},
    {id:'b1',sex:'غير محدد',mother:'f1',isOffspring:true},
    {id:'b2',sex:'غير محدد',mother:'f1',isOffspring:true},
    {id:'m1',sex:'ذكر'}
  ];
  const context = {
    db:{rabbits,matings:[]},
    activeRabbits:()=>rabbits,
    isOffspringRecord:r=>Boolean(r.isOffspring),
    isKitRecord:r=>Boolean(r.isOffspring),
    parseVoiceBirthCommand:()=>null,parseVoiceRabbitCommand:()=>null,parseVoiceFinanceCommand:()=>null,
    handleVoiceRabbitCommand:()=>false,handleVoiceBirthCommand:()=>false,
    handleVoiceArchiveCommand:()=>false,handleVoiceCageCommand:()=>false,
    handleVoiceFinance:()=>false,answerVoiceFinanceLifetime:()=>false,answerVoiceFinancePeriod:()=>false,
    normalizeVoiceText:value=>String(value||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\\s+/g,' ').trim(),
    speakVoiceAnswer:value=>answers.push(value)
  };
  vm.createContext(context);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.answer=answerVoiceQuestion',context);
  context.answer('كم عدد الخلفة؟');
  assert.equal(answers.at(-1),'عدد الخلفة: 2');
  context.answer('كم عدد الأرانب؟');
  assert.equal(answers.at(-1),'عدد الأرانب: 4');
});


test('voice assistant resolves rabbit-specific compound and follow-up questions by context', () => {
  const voiceHandler=app.slice(app.indexOf('function answerVoiceQuestion(transcript)'),app.indexOf('let activeVoiceRecognition=null;'));
  assert.match(voiceHandler,/const rabbitContext=typeof resolveVoiceRabbitContext==='function'\?resolveVoiceRabbitContext\(raw,t\):null/);
  assert.match(voiceHandler,/if\(rabbitContext\?\.directAnswer\)\{speakVoiceAnswer\(rabbitContext\.directAnswer\);return;\}/);
  assert.match(voiceHandler,/selectedRabbit:rabbitContext/);
  const vm=require('node:vm');
  const rabbits=[
    {id:'F005',name:'F005',sex:'أنثى',status:'سليم',birthHistory:[{date:'2026-10-01',count:4,litterId:'L1'},{date:'2026-11-01',count:2,litterId:'L2'}]},
    {id:'B001',name:'B001',sex:'غير محدد',isOffspring:true,parentIds:{mother:'F005'}},
    {id:'B002',name:'B002',sex:'غير محدد',isOffspring:true,parentIds:{mother:'F005'}}
  ];
  const context={
    db:{
      rabbits,
      litters:[{id:'L1',mother:'F005',date:'2026-10-01',count:4},{id:'L2',mother:'F005',date:'2026-11-01',count:2}],
      matings:[{id:'M1',female:'F005',male:'M001',date:'2026-12-01',due:'2026-12-31',done:false,outcome:'بانتظار الفحص'}]
    },
    normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\s+/g,' ').trim().toLowerCase(),
    findRabbitByInputId:value=>{const key=String(value||'').toUpperCase().replace(/^([MFB])0+(\d+)$/,'$1$2');const found=rabbits.filter(r=>r.id.toUpperCase().replace(/^([MFB])0+(\d+)$/,'$1$2')===key);return found.length===1?found[0]:null;},
    formatDate:value=>value,
    femaleBirthHistory:(female,litters)=>{const records=new Map();for(const h of female.birthHistory||[])records.set(h.litterId||('legacy:'+h.date+':'+h.count),h);for(const l of litters.filter(x=>x.mother===female.id))if(!records.has(l.id))records.set(l.id,l);return [...records.values()]},
    isOffspringRecord:r=>Boolean(r&&(r.litterId||/^B\d+$/.test(String(r.id||''))))
  };
  vm.createContext(context);
  const start=app.indexOf("let lastVoiceRabbitId='';");
  const end=app.indexOf('function answerVoiceQuestion(transcript)',start);
  assert.ok(start>=0&&end>start,'contextual rabbit resolver exists');
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.resolve=resolveVoiceRabbitContext',context);
  const first=context.resolve('الأنثى رقم خمسة كم خلف لديها وهل هي حامل؟','');
  assert.equal(first.rabbit.id,'F005');
  assert.equal(first.born,6);
  assert.equal(first.liveKits,2);
  assert.match(first.directAnswer,/إجمالي الصغار المسجلين لها 6/);
  assert.match(first.directAnswer,/الحمل غير مؤكد/);
  const followup=context.resolve('ومتى تم تعشيرها؟','');
  assert.equal(followup.rabbit.id,'F005');
  assert.match(followup.directAnswer,/2026-12-01/);
  assert.match(followup.directAnswer,/2026-12-31/);
});


test('microphone startup stops native and browser speech output before listening', () => {
  assert.match(app, /async function stopVoiceOutputBeforeListening\(\)/);
  assert.match(app, /await stopVoiceOutputBeforeListening\(\);/);
  assert.match(app, /nativeTts\.stop\(\)/);
  assert.match(app, /speechSynthesis\.cancel\(\)/);
});

test('veterinary button routes every question to veterinary AI before local count shortcuts', () => {
  const start=app.indexOf('function answerVoiceQuestion(transcript)');
  const body=app.slice(start,app.indexOf('function ',start+20));
  assert.ok(body.indexOf("consultationMode:'veterinary'")<body.indexOf("if(/(?:اخر|الاخير|الاخيره)"));
  assert.match(app, /if\(mic\?\.dataset\.voiceListening==='true'\).*?أكمل سؤالك للمساعد الذكي/s);
});
test('speaker replay cancels an unfinished veterinary question instead of leaking vet mode', () => {
  assert.match(app, /async function stopVoiceInputBeforePlayback\(\)[\s\S]*?if\(typeof veterinaryConsultationPending!=='undefined'\)veterinaryConsultationPending=false;/);
});
test('manual replay from speaker starts browser playback directly inside the tap when microphone is idle', () => {
  const start = app.indexOf("$('speakerBtn')?.addEventListener");
  const end = app.indexOf('if(cageMigrationBackup', start);
  const handler = app.slice(start, end);
  assert.match(handler, /voiceConversationActive=false;voiceConversationRestartPending=false/);
  assert.match(handler, /else\{\s*void speakVoiceAnswer\(lastVoiceAnswer\);\s*\}/);
});
test('speaker playback cancels an active microphone session first', () => {
  assert.match(app, /async function stopVoiceInputBeforePlayback\(\)/);
  assert.match(app, /button\.dataset\.voiceCancelled='true'/);
  assert.match(app, /native\.stop\(\)/);
  assert.match(app, /stopVoiceInputBeforePlayback\(\)\.then\(\(\)=>speakVoiceAnswer\(lastVoiceAnswer\)\)/);
});

test('speaker cancellation suppresses the browser recognizer final transcript', () => {
  assert.match(app, /activeVoiceRecognition\.__mazraatiSuppressTranscript=true;activeVoiceRecognition\.stop\(\)/);
  assert.match(app, /if\(rec\.__mazraatiSuppressTranscript\)\{transcripts\.length=0;\}else if\(transcripts\.length\)acceptVoiceTranscript/);
});

test('microphone timeout notice matches the 120-second recognition safety limit', () => {
  assert.match(app, /VOICE_RECOGNITION_TIMEOUT[\s\S]*?30000/);
  assert.match(app, /انتهت مهلة الاستماع بعد 30 ثانية/);
});


test('spoken finance questions resolve named Arabic months, including October, without requiring the word calculate', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function resolveVoiceFinanceMonth(transcript)');
  const end = app.indexOf('function answerVoiceFinancePeriod(transcript)', start);
  assert.ok(start >= 0 && end > start);
  const sandbox = {normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar'),today:()=> '2026-12-07'};
  vm.runInNewContext(voiceTestHelpers+';'+app.slice(start,end) + '\nthis.resolve=resolveVoiceFinanceMonth;', sandbox);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.resolve('كم كانت المبيعات في شهر أكتوبر؟'))), {year:2026,month:10});
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.resolve('احسب مصاريف تشرين الثاني 2025'))), {year:2025,month:11});
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.resolve('كم المبيعات في شباط'))), {year:2026,month:2});
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.resolve('إجمالي المصروفات في شهر ديسمبر'))), {year:2026,month:12});
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.resolve('هل يوجد سجل مصاريف نوفمبر؟'))), {year:2026,month:11});
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.resolve('مصاريف شهر 11'))), {year:2026,month:11});
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.resolve('حساب الشهر الماضي'))), {year:2026,month:11});
});

test('spoken monthly finance answer uses validated cent-rounded totals and reports excluded records', () => {
  const start = app.indexOf('function answerVoiceFinancePeriod(transcript)');
  const end = app.indexOf('async function askMazraatiAI(raw,context)', start);
  assert.ok(start >= 0 && end > start);
  assert.match(app.slice(start,end), /financeTotals\(db\.sales,db\.expenses,from,to\)/);
  assert.match(app.slice(start,end), /financeAudit\(db\.sales,db\.expenses,from,to\)/);
  assert.match(app.slice(start,end), /استبعدت/);
});


test('named-month finance questions are handled before spoken finance-entry commands', () => {
  const answer = app.slice(app.indexOf('function answerVoiceQuestion(transcript)'), app.indexOf('let activeVoiceRecognition'));
  assert.ok(answer.indexOf('answerVoiceFinancePeriod(t)') < answer.indexOf('handleVoiceFinance(raw)'));
  const start = app.indexOf('function parseVoiceFinanceCommand(transcript)');
  const end = app.indexOf('async function handleVoiceFinance(transcript)', start);
  const vm = require('node:vm');
  const sandbox = {};
  vm.runInNewContext(voiceTestHelpers+';'+app.slice(start,end) + '\nthis.parse=parseVoiceFinanceCommand;', sandbox);
  assert.equal(sandbox.parse('احسب مصاريف تشرين الثاني 2025'), null);
});


test('dev78 answers female offspring totals by mother and identifies unlinked kits', () => {
  const vm=require('node:vm'),answers=[];
  const females=[{id:'F1',sex:'أنثى',birthHistory:[{count:4}]},{id:'F2',sex:'أنثى',birthHistory:[]}];
  const kits=[
    {id:'B1',isOffspring:true,parentIds:{mother:'F1'}},
    {id:'B2',isOffspring:true,mother:'F1'},
    {id:'B3',isOffspring:true,parentIds:{mother:'F2'}},
    {id:'B4',isOffspring:true}
  ];
  const context={db:{litters:[]},isOffspringRecord:r=>Boolean(r.isOffspring),
    femaleBirthHistory:r=>r.birthHistory||[],speakVoiceAnswer:value=>answers.push(value)};
  vm.createContext(context);
  const start=app.indexOf('function answerFemaleOffspringBreakdown(active)');
  const end=app.indexOf('function answerVoiceQuestion(transcript)',start);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.answer=answerFemaleOffspringBreakdown',context);
  context.answer([...females,...kits]);
  assert.match(answers[0],/F1: 2 خلف/);
  assert.match(answers[0],/F2: 1 خلف/);
  assert.match(answers[0],/في 1 من الصغار ما إلهم أم مرتبطة/);
});

test('dev78 monthly expense-only question does not read sales or net totals', () => {
  const vm=require('node:vm'),answers=[];
  const context={
    normalizeVoiceText:value=>String(value||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي'),
    resolveVoiceFinanceMonth:()=>({year:2026,month:10}),today:()=> '2026-12-08',
    setDateFieldValue:()=>{},renderFinance:()=>{},document:{querySelector:()=>({click(){}})},
    financeTotals:()=>({sales:900,salesCount:2,expenses:230,expenseCount:4,net:670}),
    financeAudit:()=>({sales:{invalidDate:0,invalidAmount:0,future:0},legacySales:{invalidDate:0,invalidAmount:0,future:0},expenses:{invalidDate:0,invalidAmount:0,future:0}}),
    formatVoiceFinanceAmount:value=>String(Number(Number(value||0).toFixed(2))),
    db:{sales:[],expenses:[{id:'E1',item:'علف',amount:100,date:'2026-10-02'},{id:'E2',item:'تبن',amount:50,date:'2026-10-04'},{id:'E3',item:'دواء',amount:30,date:'2026-10-06'},{id:'E4',item:'ماء',amount:50,date:'2026-10-08'}]},$:()=>({}),speakVoiceAnswer:value=>answers.push(value)
  };
  vm.createContext(context);
  const start=app.indexOf('function answerVoiceFinancePeriod(transcript)');
  const end=app.indexOf('async function askMazraatiAI(raw,context)',start);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.answer=answerVoiceFinancePeriod',context);
  assert.equal(context.answer('كم مصاريف شهر أكتوبر؟'),true);
  assert.match(answers[0],/يوجد 4 مصروف مسجل في أكتوبر 2026 بإجمالي 230/);
  assert.doesNotMatch(answers[0],/مبيعات|صافي|ربح/);
});

test('December expense question filters only December dates, not the lifetime ledger', () => {
  const vm=require('node:vm'),answers=[],ranges=[];
  const context={
    normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\\s+/g,' ').trim().toLocaleLowerCase('ar'),
    resolveVoiceFinanceMonth:transcript=>({year:2026,month:12}),today:()=> '2026-12-08',
    setDateFieldValue:()=>{},renderFinance:()=>{},document:{querySelector:()=>({click(){}})},
    financeTotals:(sales,expenses,from,to)=>{ranges.push([from,to]);return {sales:900,salesCount:2,expenses:55,expenseCount:2,net:845}},
    financeAudit:()=>({sales:{invalidDate:0,invalidAmount:0,future:0},legacySales:{invalidDate:0,invalidAmount:0,future:0},expenses:{invalidDate:0,invalidAmount:0,future:0}}),
    db:{sales:[],expenses:[{id:'D1',item:'علف',amount:25,date:'2026-12-02'},{id:'D2',item:'تبن',amount:30,date:'2026-12-07'}]},$:()=>({}),speakVoiceAnswer:value=>answers.push(value)
  };
  vm.createContext(context);
  const start=app.indexOf('function answerVoiceFinancePeriod(transcript)');
  const end=app.indexOf('async function askMazraatiAI(raw,context)',start);
  vm.runInContext(voiceTestHelpers+';'+app.slice(app.indexOf('function formatVoiceFinanceAmount('),app.indexOf('\n}',app.indexOf('function formatVoiceFinanceAmount('))+2)+';'+app.slice(start,end)+';this.answer=answerVoiceFinancePeriod',context);
  assert.equal(context.answer('إجمالي المصروفات في شهر ديسمبر'),true);
  assert.deepEqual(ranges,[['2026-12-01','2026-12-31']]);
  assert.match(answers[0],/يوجد 2 مصروف مسجل في ديسمبر 2026 بإجمالي 55/);
  assert.doesNotMatch(answers[0],/900|المبيعات|الصافي/);
});


test('zero monthly expenses are spoken as no recorded expenses without decimal zeros or zero movement count', () => {
  const vm=require('node:vm'),answers=[];
  const context={
    normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\\s+/g,' ').trim().toLocaleLowerCase('ar'),
    resolveVoiceFinanceMonth:()=>({year:2026,month:12}),today:()=> '2026-12-08',
    setDateFieldValue:()=>{},renderFinance:()=>{},document:{querySelector:()=>({click(){}})},
    financeTotals:()=>({sales:0,salesCount:0,expenses:0,expenseCount:0,net:0}),
    financeAudit:()=>({sales:{invalidDate:0,invalidAmount:0,future:0},legacySales:{invalidDate:0,invalidAmount:0,future:0},expenses:{invalidDate:0,invalidAmount:0,future:0}}),
    db:{sales:[],expenses:[]},$:()=>({}),speakVoiceAnswer:value=>answers.push(value)
  };
  vm.createContext(context);
  const start=app.indexOf('function answerVoiceFinancePeriod(transcript)');
  const end=app.indexOf('async function askMazraatiAI(raw,context)',start);
  vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.answer=answerVoiceFinancePeriod',context);
  assert.equal(context.answer('مصاريف ديسمبر 2026'),true);
  assert.equal(answers[0],'لم أجد مصروفات صالحة للحساب في ديسمبر 2026.');
  assert.doesNotMatch(answers[0],/صفر|0\\.00|من 0 حركة/);
});

test('web speech fallback waits until spoken answer finishes before restarting microphone',()=>{
 const start=app.indexOf('async function speakVoiceAnswer(message)');
 const end=app.indexOf('// Each microphone activation is one user turn',start);
 const speech=app.slice(start,end);
 assert.match(speech,/await new Promise\(\(resolve,reject\)=>/);
 assert.match(speech,/utterance\.onend=\(\)=>finish\(\)/);
 assert.match(speech,/utterance\.onerror=event=>finish\(/);
 assert.match(speech,/speechSynthesis\.speak\(utterance\)/);
 assert.match(speech,/TTS_PLAYBACK_TIMEOUT/);
});
 
test('microphone does not automatically reopen after an answer; next turn requires a new tap',()=>{
  assert.match(app,/let voiceConversationActive=false/);
  assert.match(app,/const speakVoiceAnswerOnce=speakVoiceAnswer/);
  assert.match(app,/function resumeVoiceConversation\(\)\{voiceConversationActive=false;voiceConversationRestartPending=false;\}/);
  assert.match(app,/if\(button\.dataset\.voiceListening==='true'\)\{\s*voiceConversationRestartPending=false;[\s\S]*?button\.dataset\.voiceStopRequested='true'/);
  assert.match(app,/catch\(error\)\{console\.error\('voice-input',error\);voiceConversationActive=false;voiceConversationRestartPending=false/);
  assert.match(app,/const languages=\['ar-PS','ar-SY','ar-EG'\]/);
  assert.match(app,/const arabicVoice=\['ar-PS','ar-SY','ar-EG'\]/);
});


test('voice rabbit edits require explicit confirmation before changing a record', () => {
 const vm=require('node:vm');
 const start=app.indexOf('function handleVoiceRabbitEditCommand(');
 const end=app.indexOf('\nasync function handleVoiceRabbitCommand',start);
 assert.ok(start>=0&&end>start,'voice edit handler exists');
 const rabbit={id:'F001',name:'F001',sex:'أنثى',status:'سليم',cage:'C001',statusHistory:[],cageHistory:[]};
 const spoken=[];let approved=false,saves=0;
 const context={
  db:{rabbits:[rabbit]},normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[؟،]/g,' ').replace(/\s+/g,' ').trim().toLowerCase(),
  findRabbitByInputId:id=>String(id).toUpperCase()==='F001'?rabbit:null,
  today:()=> '2026-12-07',validDate:value=>/^\d{4}-\d{2}-\d{2}$/.test(value),
  normalizeDateInput:value=>String(value),confirm:()=>approved,save:()=>{saves++;return true},
  speakVoiceAnswer:value=>spoken.push(value)
 };
 vm.createContext(context);
 vm.runInContext(voiceTestHelpers+';'+app.slice(start,end)+';this.edit=handleVoiceRabbitEditCommand',context);
 assert.equal(context.edit('عدّل الأرنب F001 وخلي الحالة مريض'),true);
 assert.equal(rabbit.status,'سليم','declining confirmation must preserve the record');
 assert.equal(saves,0);
 approved=true;
 context.edit('عدّل الأرنب F001 وخلي الحالة مريض');
 assert.equal(rabbit.status,'مريض');
 assert.equal(rabbit.statusHistory.length,1);
 assert.equal(saves,1);
});

test('native voice collects speech segments across pauses and has a 30-second safety timeout', () => {
  assert.match(app, /while\(button\.dataset\.voiceListening==='true'&&button\.dataset\.voiceStopRequested!=='true'\)/);
  assert.match(app, /transcripts\.push\(segment\)/);
  assert.match(app, /VOICE_RECOGNITION_TIMEOUT'\)\),30000/);
  assert.match(app, /اضغط المايك لما تخلص/);
});


test('lactating-mother questions never fall through to total female count', () => {
  const start = app.indexOf('function answerVoiceQuestion(transcript)');
  const end = app.indexOf('\nlet activeVoiceRecognition', start);
  const body = app.slice(start, end);
  const guardAt = body.indexOf('الامهات المرضعات');
  const femaleFallbackAt = body.indexOf("if(/(?:عدد|كم|اجمالي|الاجمالي|كمية)");
  assert.ok(guardAt >= 0, 'lactation query guard exists');
  assert.ok(femaleFallbackAt > guardAt, 'lactation guard runs before female-count fallback');
  assert.match(body, /ما في سجلّ صريح بحالة الرضاعة/);
});


test('voice dialogue keeps recent user and assistant turns for contextual follow-up questions',()=>{
 assert.match(app,/let voiceConversationHistory=\[\]/);
 assert.match(app,/voiceConversationHistory\.push\(\{role:'user',text:clean\}\)/);
 assert.match(app,/voiceConversationHistory\.push\(\{role:'assistant',text:lastVoiceAnswer\}\)/);
 assert.match(app,/voiceConversationHistory=voiceConversationHistory\.slice\(-12\)/);
 assert.match(app,/recentConversation:voiceConversationHistory\.slice\(-12\)/);
});

test('voice assistant is instructed to resolve pronouns, follow-up instructions, and corrections from dialogue history',()=>{
 const worker=fs.readFileSync(path.join(root,'cloudflare-worker.mjs'),'utf8');
 assert.match(worker,/استخدم recentConversation في بيانات السياق كسجل للمحادثة الحالية/);
 assert.match(worker,/افهم الضمائر/);
 assert.match(worker,/إذا طلب المستخدم تصحيح جوابك فراجع البيانات والحساب من جديد/);
});


test('native Android microphone releases listening state before dispatching the final transcript',()=>{
 const start=app.indexOf('async function handleVoiceButton(event)');
 const end=app.indexOf("$('voiceBtn').addEventListener",start);
 const body=app.slice(start,end);
 const transcriptAt=body.indexOf('acceptVoiceTranscript(transcript)');
 assert.ok(transcriptAt>0);
 const before=body.slice(0,transcriptAt);
 assert.match(before,/button\.dataset\.voiceListening='false';button\.dataset\.voiceStarting='false';button\.dataset\.active='false'/);
 assert.match(before,/label\.textContent='وصل كلامك، بجهّز الجواب…'/);
});

test('voice finance answers only the requested category and suppresses zero amounts', () => {
  const vm = require('node:vm');
  const start = app.indexOf('function buildVoiceFinanceAnswer(');
  const end = app.indexOf('function answerVoiceQuestion(', start);
  assert.ok(start >= 0 && end > start);
  const context = { normalizeVoiceText: value => String(value || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي') };
  vm.createContext(context);
  vm.runInContext(app.slice(start, end) + ';this.answer=buildVoiceFinanceAnswer', context);
  const totals = { sales: 420, expenses: 135, net: 285 };
  assert.equal(context.answer('كم المصروفات؟', totals), 'إجمالي المصروفات 135.');
  assert.equal(context.answer('كم المبيعات؟', totals), 'إجمالي المبيعات 420.');
  assert.equal(context.answer('احكيلي عن المبيعات والمصاريف', totals), 'إجمالي الحسابات: المبيعات 420، المصروفات 135.');
  assert.equal(context.answer('كم المصروفات؟', { sales: 0, expenses: 0, net: 0 }), 'ما في مصروفات مسجلة.');
  assert.equal(context.answer('الحسابات', { sales: 0, expenses: 0, net: 0 }), 'ما في حركات مالية مسجلة.');
});


test('voice output has a clear stop action and always releases the microphone UI state', () => {
  assert.match(app, /button\.dataset\.voiceOutput='true'/);
  assert.match(app, /إيقاف الرد الصوتي/);
  assert.match(app, /async function stopVoicePlaybackAndReset\(\)/);
  assert.match(app, /await stopVoicePlaybackAndReset\(\)/);
  assert.match(app, /voicePlaybackGeneration\+\+;voiceRequestGeneration\+\+;voiceResponsePending=false/);
  assert.match(app, /button\.dataset\.voiceListening='false';button\.dataset\.voiceStarting='false';button\.dataset\.voiceCancelled='false';button\.dataset\.voiceOutput='false';button\.dataset\.active='false'/);
  assert.match(app, /button\.dataset\.voiceOutput==='true'/);
});

test('voice speech rate is increased for both Android and browser speech engines', () => {
  assert.match(app, /rate:1\.12/);
  assert.match(app, /utterance\.rate=1\.12/);
});

test('Gemini voice instructions use clear respectful natural Arabic', () => {
  const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');
  assert.match(worker, /العربية الفصحى المعاصرة السليمة والواضحة/);
  assert.match(worker, /العربية الفصحى المعاصرة السليمة والواضحة/);
  assert.match(worker, /لا تطل في الإجابة الصوتية/);
});


test('voice controls update the visible text label without replacing the microphone icon', () => {
  assert.match(app, /querySelector\('\.assistant-label'\)/);
  assert.doesNotMatch(app, /querySelector\('span'\)/);
  assert.match(html, /class="assistant-icon"[^>]*>🎙<\/span><span class="assistant-label">احكي معي<\/span>/);
});

test('assistant groups active females and kits by their recorded cages for spoken distribution requests',()=>{
 const start=app.indexOf('function buildVoiceCageGroupAnswer(active,kind)');
 const end=app.indexOf('function answerVoiceQuestion(transcript)',start);
 assert.ok(start>=0&&end>start);
 const vm=require('node:vm'),sandbox={isKitRecord:r=>r.sex==='غير محدد'};
 vm.runInNewContext(app.slice(start,end)+';this.answer=buildVoiceCageGroupAnswer',sandbox);
 const herd=[
  {id:'F1',sex:'أنثى',cage:'C1'},
  {id:'F2',sex:'أنثى',cage:'C2'},
  {id:'F3',sex:'أنثى',cage:''},
  {id:'M1',sex:'ذكر',cage:'C1'},
  {id:'B1',sex:'غير محدد',cage:'C2'},
  {id:'B2',sex:'غير محدد',cage:'C2'},
  {id:'B3',sex:'غير محدد',cage:''}
 ];
 assert.equal(sandbox.answer(herd,'female'),'توزيع الإناث حسب الأقفاص حالياً: C1: F1؛ C2: F2؛ القفص غير محدد: F3. هذا عرض للتوزيع المسجل، ولم أغيّر أي قفص.');
 assert.equal(sandbox.answer(herd,'kits'),'توزيع الصغار حسب الأقفاص حالياً: C2: B1، B2؛ القفص غير محدد: B3. هذا عرض للتوزيع المسجل، ولم أغيّر أي قفص.');
});
 
test('spoken group cage commands move females and kits only after confirmation and keep cage history',()=>{
 const start=app.indexOf('function handleVoiceGroupCageCommand(transcript)');
 const end=app.indexOf('function handleVoiceArchiveCommand(transcript)',start);
 assert.ok(start>=0&&end>start);
 const herd=[{id:'F1',sex:'أنثى',cage:'C2'},{id:'F2',sex:'أنثى',cage:''},{id:'M1',sex:'ذكر',cage:'C3'},{id:'B1',sex:'غير محدد',cage:'C3'},{id:'B2',sex:'غير محدد',cage:''}];
 const spoken=[],confirmations=[];
 const sandbox={
  normalizeVoiceText:v=>String(v||'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي'),
  normalizeCageId:v=>{const m=/^C0*(\d+)$/.exec(String(v||'').toUpperCase());return m?'C'+Number(m[1]):String(v||'').toUpperCase();},
  activeRabbits:()=>herd.filter(r=>!r.archived),isKitRecord:r=>/^B\d+$/.test(r.id),
  confirmVoiceAction:(t,q)=>{confirmations.push(q);return true;},today:()=> '2026-12-12',
  save:()=>true,render:()=>{},speakVoiceAnswer:m=>spoken.push(m)
 };
 require('node:vm').runInNewContext(app.slice(start,end)+';this.moveGroup=handleVoiceGroupCageCommand;',sandbox);
 assert.equal(sandbox.moveGroup('انقل الإناث إلى القفص C1'),true);
 assert.deepEqual(herd.slice(0,3).map(r=>r.cage),['C1','C1','C3']);
 assert.deepEqual(JSON.parse(JSON.stringify(herd[0].cageHistory)),[{from:'C2',to:'C1',date:'2026-12-12'}]);
 assert.deepEqual(JSON.parse(JSON.stringify(herd[1].cageHistory)),[{from:'',to:'C1',date:'2026-12-12'}]);
 assert.equal(sandbox.moveGroup('وزع الصغار على القفص C2'),true);
 assert.deepEqual(herd.slice(3).map(r=>r.cage),['C2','C2']);
 assert.equal(confirmations.length,2);
 assert.match(spoken[0],/تم توزيع 2 من الإناث/);
 assert.match(spoken[1],/تم توزيع 2 من الصغار/);
});

test('voice distributes a group across multiple requested cages by balancing occupancy',()=>{
 const start=app.indexOf('function handleVoiceGroupCageCommand(transcript)');
 const end=app.indexOf('function handleVoiceArchiveCommand(transcript)',start);
 const herd=[{id:'F1',sex:'أنثى',cage:''},{id:'F2',sex:'أنثى',cage:''},{id:'M1',sex:'ذكر',cage:'C1'}],spoken=[],confirmations=[];
 const sandbox={normalizeVoiceText:v=>String(v||'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي'),normalizeCageId:v=>String(v||'').toUpperCase(),activeRabbits:()=>herd,isKitRecord:r=>/^B\d+$/.test(r.id),confirmVoiceAction:(t,q)=>{confirmations.push(q);return true;},today:()=> '2026-12-12',save:()=>true,render:()=>{},speakVoiceAnswer:m=>spoken.push(m)};
 require('node:vm').runInNewContext(app.slice(start,end)+';this.moveGroup=handleVoiceGroupCageCommand;',sandbox);
 assert.equal(sandbox.moveGroup('وزع الإناث على C1 وC2'),true);
 assert.deepEqual(herd.slice(0,2).map(r=>r.cage),['C2','C1']);
 assert.equal(confirmations.length,1);
 assert.match(spoken[0],/بالتوازن/);
 assert.deepEqual(JSON.parse(JSON.stringify(herd[0].cageHistory)),[{from:'',to:'C2',date:'2026-12-12'}]);
});
 
test('voice asks safely when no registered cages exist for automatic distribution',()=>{
 const start=app.indexOf('function handleVoiceGroupCageCommand(transcript)');
 const end=app.indexOf('function handleVoiceArchiveCommand(transcript)',start);
 const herd=[{id:'F1',sex:'أنثى',cage:''}],spoken=[];let saved=0;
 const sandbox={normalizeVoiceText:v=>String(v||'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي'),normalizeCageId:v=>v,activeRabbits:()=>herd,isKitRecord:()=>false,confirmVoiceAction:()=>{throw Error('must not confirm without cages')},today:()=> '2026-12-12',save:()=>{saved++;return true},render:()=>{},speakVoiceAnswer:m=>spoken.push(m),buildVoiceCageGroupAnswer:()=>''};
 require('node:vm').runInNewContext(app.slice(start,end)+';this.moveGroup=handleVoiceGroupCageCommand;',sandbox);
 assert.equal(sandbox.moveGroup('وزع الإناث على الأقفاص'),true);
 assert.equal(saved,0);assert.equal(herd[0].cage,'');
 assert.match(spoken[0],/لا توجد أقفاص مرقمة/);
});
 
test('voice automatically distributes groups across cages already registered in the herd',()=>{
 const start=app.indexOf('function handleVoiceGroupCageCommand(transcript)');
 const end=app.indexOf('function handleVoiceArchiveCommand(transcript)',start);
 const herd=[{id:'B1',sex:'غير محدد',cage:''},{id:'B2',sex:'غير محدد',cage:''},{id:'M1',sex:'ذكر',cage:'C1'},{id:'F1',sex:'أنثى',cage:'C2'}],spoken=[],confirmations=[];
 const sandbox={normalizeVoiceText:v=>String(v||'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي'),normalizeCageId:v=>String(v||'').toUpperCase(),activeRabbits:()=>herd,isKitRecord:r=>/^B\d+$/.test(r.id),confirmVoiceAction:(t,q)=>{confirmations.push(q);return true;},today:()=> '2026-12-12',save:()=>true,render:()=>{},speakVoiceAnswer:m=>spoken.push(m)};
 require('node:vm').runInNewContext(app.slice(start,end)+';this.moveGroup=handleVoiceGroupCageCommand;',sandbox);
 assert.equal(sandbox.moveGroup('وزع الصغار على الأقفاص'),true);
 assert.deepEqual(herd.slice(0,2).map(r=>r.cage),['C1','C2']);
 assert.equal(confirmations.length,1);assert.match(spoken[0],/بالتوازن/);
});
 
test('read-only cage distribution queries remain separate from transfer commands',()=>{
 const start=app.indexOf('function handleVoiceGroupCageCommand(transcript)');
 const end=app.indexOf('function handleVoiceArchiveCommand(transcript)',start),spoken=[];
 const sandbox={normalizeVoiceText:v=>String(v||'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي'),normalizeCageId:v=>v,activeRabbits:()=>[{id:'F1',sex:'أنثى',cage:'C1'}],isKitRecord:()=>false,buildVoiceCageGroupAnswer:()=> 'التوزيع الحالي',speakVoiceAnswer:m=>spoken.push(m)};
 require('node:vm').runInNewContext(app.slice(start,end)+';this.moveGroup=handleVoiceGroupCageCommand;',sandbox);
 assert.equal(sandbox.moveGroup('اعرض توزيع الإناث على الأقفاص'),true);assert.deepEqual(spoken,['التوزيع الحالي']);
});

test('group cage transfer handler is reachable before count shortcuts in normal voice mode',()=>{
 const start=app.indexOf('function answerVoiceQuestion(transcript)'),end=app.indexOf('let activeVoiceRecognition',start),body=app.slice(start,end);
 const group=body.indexOf('if(handleVoiceGroupCageCommand(raw))return;'),femaleCount=body.indexOf('عدد الإناث النشطات'),kitCount=body.indexOf('عدد الخلفة:');
 assert.ok(group>=0&&group<femaleCount&&group<kitCount);
 assert.ok(group>body.indexOf('const rabbitContext=typeof resolveVoiceRabbitContext'));
});
 
test('assistant lists every active male rabbit with its recorded cage for distribution questions', () => {
  const start = app.indexOf('function buildVoiceMaleCageAnswer(active)');
  const end = app.indexOf('function answerVoiceQuestion(transcript)', start);
  assert.ok(start >= 0 && end > start);
  const vm = require('node:vm');
  const sandbox = {};
  vm.runInNewContext(app.slice(start, end) + '\nthis.buildVoiceMaleCageAnswer=buildVoiceMaleCageAnswer;', sandbox);
  assert.equal(sandbox.buildVoiceMaleCageAnswer([
    {id:'M001',sex:'ذكر',cage:'C001'},
    {id:'M002',sex:'ذكر',cage:'C003'},
    {id:'F001',sex:'أنثى',cage:'C004'},
    {id:'M003',sex:'ذكر',cage:''}
  ]), 'توزيع الذكور على الأقفاص: M001: C001، M002: C003، M003: القفص غير محدد.');
  assert.match(app, /buildVoiceMaleCageAnswer\(active\)/);
});

test('AI instructions do not blanket-refuse execution and never claim an unconfirmed write', () => {
  const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');
  assert.doesNotMatch(worker, /لا تنفذ ولا تدّع تنفيذ أي تعديل/);
  assert.match(worker, /أنت مساعد داخل تطبيق إدارة المزرعة ولست للاستشارة فقط/);
  assert.match(worker, /لا تدّع أن تعديلاً أو حفظاً أو بيعاً أو شراءً تم/);
});

test('voice finance recording accepts natural commands and Arabic or Persian numerals', () => {
  const vm=require('node:vm');
  const normalizeStart=app.indexOf('function normalizeVoiceText');
  const normalizeEnd=app.indexOf('\n',normalizeStart);
  const financeStart=app.indexOf('function parseVoiceFinanceCommand(transcript)');
  const financeEnd=app.indexOf('\nasync function handleVoiceFinance(transcript)',financeStart);
  assert.ok(normalizeStart>=0&&normalizeEnd>normalizeStart&&financeStart>normalizeEnd&&financeEnd>financeStart);
  const sandbox={};
  vm.runInNewContext(app.slice(normalizeStart,normalizeEnd)+'\n'+app.slice(financeStart,financeEnd)+'\nthis.parse=parseVoiceFinanceCommand;',sandbox);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.parse('سجل مصروف العلف بمبلغ ٥٧٠'))),{kind:'expense',item:'العلف',amount:570});
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.parse('دون مصروف الشعير ۱۲۵'))),{kind:'expense',item:'الشعير',amount:125});
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.parse('أدخل مصروف السلك بقيمة ٣٢٫٥'))),{kind:'expense',item:'السلك',amount:32.5});
});

test('assistant instructions support several general topics and preserve conversational follow-ups', () => {
  const worker=fs.readFileSync(path.join(root,'cloudflare-worker.mjs'),'utf8');
  const fallback=fs.readFileSync(path.join(root,'api/voice.js'),'utf8');
  assert.match(app,/الحوار المفتوح في مواضيع متعددة/);
  assert.match(worker,/لا تحصر الحوار بموضوع المزرعة ولا تفرض موضوعاً واحداً/);
  assert.match(worker,/recentConversation/);
  assert.match(fallback,/العلوم والتاريخ والثقافة والأخبار والتقنية والتعليم/);
  assert.match(fallback,/استخدم recentConversation/);
  assert.match(fallback,/لا تدّع أن الحفظ أو التعديل تم قبل تأكيده/);
});


test('monthly finance questions without a year use the app current year and inspect the exact month key', () => {
  assert.ok(app.includes('finance.months بالمفتاح YYYY-MM'));
  assert.ok(app.includes('currentDate'));

  assert.match(worker, /استخدم سنة currentDate من السياق أولاً وابحث عن المفتاح المطابق/);
  assert.match(worker, /لا تقل إن البيانات غير متوفرة قبل فحص المفتاح/);
});
