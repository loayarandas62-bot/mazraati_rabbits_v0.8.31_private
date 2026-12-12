// Re-run build after birth-date test correction.
// Rabbit birth date inputs are normalized before validation and persistence.
const DATA_MODE=window.MazraatiDataMode;
const REAL_DATA_KEY=DATA_MODE.REAL_DATA_KEY;
const DEMO_DATA_KEY=DATA_MODE.DEMO_DATA_KEY;
const DATA_MODE_KEY=DATA_MODE.DATA_MODE_KEY;
const IS_DEMO_MODE=DATA_MODE.readMode(localStorage)==='demo';
const KEY=IS_DEMO_MODE?DEMO_DATA_KEY:REAL_DATA_KEY;
// Keep backups and corrupt-data recovery isolated per data mode.
// The real farm retains its existing keys so previously saved backups remain available.
const BACKUP_KEY=IS_DEMO_MODE?'mazraati_rabbits_demo_backups_v1':'mazraati_rabbits_backups_v1';
const CORRUPT_KEY=IS_DEMO_MODE?'mazraati_rabbits_demo_corrupt_recovery_v1':'mazraati_rabbits_corrupt_recovery_v1';
const MAX_BACKUPS=10;
const $=id=>document.getElementById(id);
// Android WebView compatibility: use the native dialog API when available,
// and a safe non-modal fallback rather than aborting the whole interaction.
function showAppDialog(dialog){if(!dialog)return;try{if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','')}catch(error){dialog.setAttribute('open','');console.error('dialog-open',error)}}
function closeAppDialog(dialog){if(!dialog)return;try{if(typeof dialog.close==='function'&&dialog.open)dialog.close();else dialog.removeAttribute('open')}catch(error){dialog.removeAttribute('open');console.error('dialog-close',error)}}
function showRuntimeError(message){let box=document.getElementById('runtimeErrorNotice');if(!box){box=document.createElement('div');box.id='runtimeErrorNotice';box.setAttribute('role','alert');box.style.cssText='position:fixed;z-index:99999;top:8px;left:8px;right:8px;padding:12px;background:#7f1d1d;color:#fff;border-radius:12px;font:14px system-ui;direction:rtl;';document.body.appendChild(box)}box.textContent='حدث خطأ داخل التطبيق: '+String(message||'خطأ غير معروف').slice(0,240)}
window.addEventListener('error',event=>showRuntimeError(event.message||event.error?.message));
window.addEventListener('unhandledrejection',event=>showRuntimeError(event.reason?.message||event.reason));
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const normalizeDateInput=value=>{let raw=String(value??'').trim().replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660));let y,m,d;const iso=raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[Tt\s].*)?$/);if(iso){[,y,m,d]=iso.map((x,i)=>i===0?x:Number(x));}else{raw=raw.replace(/[.\s]/g,'/');if(/^\d{8}$/.test(raw))raw=raw.slice(0,2)+'/'+raw.slice(2,4)+'/'+raw.slice(4);const parts=raw.split('/');if(parts.length!==3||!parts.every(x=>/^\d{1,4}$/.test(x)))return raw;[d,m,y]=parts.map(Number);if(y<100)y+=y>=50?1900:2000}const date=String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');return validDate(date)?date:raw};
const validDate=date=>{if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;const [y,m,d]=date.split('-').map(Number),v=new Date(Date.UTC(y,m-1,d));return v.getUTCFullYear()===y&&v.getUTCMonth()===m-1&&v.getUTCDate()===d};
const validFinanceDate=value=>{const date=normalizeDateInput(value);return validDate(date)&&date<=today()};
function financeLedger(sales=[],expenses=[],from='',to=''){
 const currentDay=today(),seen=new Set(),rows={sales:[],expenses:[]},duplicates=[];
 const add=(records,type)=>{
  for(const record of Array.isArray(records)?records:[]){
   if(!record||typeof record!=='object')continue;
   const id=String(record.id||'').trim();
   if(id&&seen.has(id)){duplicates.push({id,type,record});continue;}
   if(id)seen.add(id);
   const date=normalizeDateInput(record.date);
   const legacy=type==='expenses'&&record.kind==='sale';
   rows[legacy?'sales':type].push({...record,_financeDate:date,_legacySale:legacy});
  }
 };
 add(sales,'sales');
 add(expenses,'expenses');
 const valid=record=>{
  const date=record._financeDate,amount=Number(record.amount);
  return validDate(date)&&date<=currentDay&&Number.isFinite(amount)&&amount>0&&(!from||date>=from)&&(!to||date<=to);
 };
 const salesRows=rows.sales.filter(valid),expenseRows=rows.expenses.filter(valid);
 const cents=list=>list.reduce((sum,r)=>sum+Math.round((Number(r.amount)+Number.EPSILON)*100),0);
 return {salesRows,expenseRows,duplicates,salesCents:cents(salesRows),expenseCents:cents(expenseRows)};
}
function financeTotals(sales=[],expenses=[],from='',to=''){
 const ledger=financeLedger(sales,expenses,from,to);
 return {sales:ledger.salesCents/100,expenses:ledger.expenseCents/100,net:(ledger.salesCents-ledger.expenseCents)/100,salesCount:ledger.salesRows.length,expenseCount:ledger.expenseRows.length,legacySaleCount:ledger.salesRows.filter(x=>x._legacySale).length,duplicateCount:ledger.duplicates.length};
}
function financeAudit(sales=[],expenses=[],from='',to=''){
 const currentDay=today(),excluded=[];
 const inspect=(records,label)=>{const rows=Array.isArray(records)?records:[],stats={total:rows.length,included:0,invalidDate:0,invalidAmount:0,future:0,outside:0};for(const record of rows){const date=normalizeDateInput(record?.date),amount=Number(record?.amount);let reason='';if(!validDate(date)){stats.invalidDate++;reason='تاريخ غير مفهوم'}else if(!Number.isFinite(amount)||amount<=0){stats.invalidAmount++;reason='مبلغ غير صالح'}else if(date>currentDay){stats.future++;reason='تاريخ بعد اليوم'}else if((from&&date<from)||(to&&date>to)){stats.outside++;reason='خارج الفترة'}else stats.included++;if(reason&&excluded.length<8)excluded.push(label+': '+String(record?.item||record?.id||'حركة بلا اسم')+' · التاريخ '+String(record?.date??'—')+' · المبلغ '+String(record?.amount??'—')+' · '+reason)}return stats};
 const ledger=financeLedger(sales,expenses,from,to);
 const legacySales=(Array.isArray(expenses)?expenses:[]).filter(x=>x?.kind==='sale');
 const normalExpenses=(Array.isArray(expenses)?expenses:[]).filter(x=>x?.kind!=='sale');
 const legacyAudit=inspect(legacySales,'مبيعات قديمة');
 const countedLegacy=ledger.salesRows.filter(x=>x._legacySale).length;
 legacyAudit.included=countedLegacy;
 return {sales:inspect(sales,'مبيعات'),expenses:inspect(normalExpenses,'مصاريف'),legacySales:legacyAudit,excluded,legacySaleRows:countedLegacy,duplicateCount:ledger.duplicates.length};
}
const formatDate=date=>{if(!validDate(date))return String(date||'—');const [y,m,d]=date.split('-').map(Number),months=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];return `${d} ${months[m-1]} ${y}`};
const formatDateTime=value=>{const raw=String(value||'');const match=raw.match(/^(\d{4}-\d{2}-\d{2})(?:T| )(\d{2}:\d{2})/);return match?`${formatDate(match[1])} · ${match[2]}`:formatDate(raw)};
const validDateTime=value=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return false;const [date,time]=value.split('T');if(!validDate(date))return false;const [h,m]=time.split(':').map(Number);return h>=0&&h<=23&&m>=0&&m<=59};
const dateAdd=(date,days)=>{if(!validDate(date)||!Number.isInteger(days))throw Error('تاريخ غير صالح');const [y,m,d]=date.split('-').map(Number),base=new Date(Date.UTC(y,m-1,d));base.setUTCDate(base.getUTCDate()+days);return `${base.getUTCFullYear()}-${String(base.getUTCMonth()+1).padStart(2,'0')}-${String(base.getUTCDate()).padStart(2,'0')}`};
const matingValidation=(femaleId,maleId,date,rabbits,matings)=>{const female=rabbits.find(r=>r.id===femaleId&&!r.archived);if(!female||female.sex!=='أنثى')return 'اختر أنثى مسجلة ونشطة.';if(!maleId)return 'اختر الذكر الأب قبل حفظ التزاوج.';{const male=rabbits.find(r=>r.id===maleId&&!r.archived);if(!male||male.sex!=='ذكر')return 'الذكر المختار غير صحيح أو غير نشط.'}if(!validDate(date)||date>today())return 'تاريخ التزاوج يجب أن يكون صحيحاً واليوم أو تاريخاً سابقاً.';return ''};
const findReplaceableMating=(femaleId,matings)=>matings.filter(m=>m.female===femaleId&&!m.actualBirth&&!m.litterId&&m.outcome!=='تمت الولادة'&&(!m.done||m.outcome==='لم يحدث حمل')).sort((x,y)=>String(y.date||'').localeCompare(String(x.date||'')))[0]||null;
const hasBirthInMonth=(femaleId,date,litters,rabbits,excludeLitterId='',excludeLegacyDate='')=>{const month=String(date||'').slice(0,7);if(!/^\d{4}-\d{2}$/.test(month))return false;if((litters||[]).some(l=>l.id!==excludeLitterId&&l.mother===femaleId&&String(l.date||'').slice(0,7)===month))return true;const mother=(rabbits||[]).find(r=>r.id===femaleId);return (mother?.birthHistory||[]).some(h=>h.litterId!==excludeLitterId&&h.date!==excludeLegacyDate&&String(h.date||'').slice(0,7)===month)};
const uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random());
const esc=(s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Counters are part of the farm dataset so exports/restores preserve each M/F/B sequence.
function fresh(){return {rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[],rabbitIdCounters:{M:0,F:0,B:0}}}
function normalizeCageId(value){const raw=String(value??'').trim().toUpperCase(),match=/^C0*(\d+)$/.exec(raw);return match?'C'+String(Number(match[1])):raw;}
function normalizeRabbitCageFields(r){if(!r||typeof r!=='object')return false;let changed=false;const set=(target,key)=>{if(target[key]===undefined||target[key]===null||!String(target[key]).trim())return;const next=normalizeCageId(target[key]);if(next!==target[key]){target[key]=next;changed=true;}};set(r,'cage');set(r,'cageBeforeArchive');for(const h of Array.isArray(r.cageHistory)?r.cageHistory:[]){if(h&&typeof h==='object'){set(h,'from');set(h,'to');}}return changed;}
let cageMigrationBackup=null;
let storageLoadError=null;function load(){
 let raw=null;
 try{
  raw=localStorage.getItem(KEY);
  if(raw===null)return fresh();
  const d=JSON.parse(raw);
  if(!d||typeof d!=='object'||Array.isArray(d))throw Error('invalid stored data');
  for(const k of ['rabbits','matings','litters','reminders','alerts','expenses','sales'])if(d[k]===undefined)d[k]=[];else if(!Array.isArray(d[k]))throw Error('invalid collection: '+k);
  if(d.rabbitIdCounters===undefined)d.rabbitIdCounters={M:0,F:0,B:0};
  else if(!d.rabbitIdCounters||typeof d.rabbitIdCounters!=='object'||Array.isArray(d.rabbitIdCounters))throw Error('invalid rabbit ID counters');
  for(const prefix of ['M','F','B']){
   const value=Number(d.rabbitIdCounters[prefix]||0);
   if(!Number.isSafeInteger(value)||value<0)throw Error('invalid rabbit ID counter');
   d.rabbitIdCounters[prefix]=value;
  }
  for(const r of d.rabbits){
   for(const id of [r?.id,...(Array.isArray(r?.previousIds)?r.previousIds:[])]){
    const match=/^([MFB])0*(\\d+)$/i.exec(String(id||''));
    if(match){const p=match[1].toUpperCase(),n=Number(match[2]);if(Number.isSafeInteger(n))d.rabbitIdCounters[p]=Math.max(d.rabbitIdCounters[p],n);}
   }
  }
  let cagesChanged=false;
  d.rabbits.forEach(r=>{if(!r||typeof r!=='object'||Array.isArray(r))throw Error('invalid rabbit');r.weights ||= [];r.cageHistory ||= [];r.healthHistory ||= [];r.statusHistory ||= [];r.parentIds ||= {};cagesChanged=normalizeRabbitCageFields(r)||cagesChanged;});
  if(cagesChanged)cageMigrationBackup=raw;
  return d;
 }catch(err){
  cageMigrationBackup=null;
  storageLoadError=err;
  if(raw!==null){try{if(localStorage.getItem(CORRUPT_KEY)===null)localStorage.setItem(CORRUPT_KEY,raw)}catch(_){} }
  return fresh();
 }
}
let db=load();
let summaryFilter='all';
let lastSavedDb=JSON.parse(JSON.stringify(db));
function readBackups(){try{const x=JSON.parse(localStorage.getItem(BACKUP_KEY)||'[]');return Array.isArray(x)?x.filter(b=>b&&typeof b.data==='string'&&b.id):[]}catch{return []}}
function makeBackup(data,reason='حفظ تلقائي'){
 const raw=JSON.stringify(data),list=readBackups();
 if(list.length&&list[list.length-1].data===raw)return;
 list.push({id:uid(),at:new Date().toISOString(),reason,data:raw});
 // إذا اقتربت مساحة التخزين من الامتلاء، نقلّل عدد النسخ تدريجياً مع إبقاء أحدث نسخة.
 for(let keep=Math.min(MAX_BACKUPS,list.length);keep>=1;keep--){
  try{localStorage.setItem(BACKUP_KEY,JSON.stringify(list.slice(-keep)));return}
  catch(err){if(keep===1)throw err}
 }
}
function save(){
 if(storageLoadError){alert('توقفت الكتابة لحماية بياناتك: تعذرت قراءة السجل المحفوظ. لم تُستبدل البيانات التالفة، ويمكنك استعادة نسخة احتياطية سليمة.');return false}
 db.rabbits.forEach(normalizeRabbitCageFields);
 const raw=JSON.stringify(db);
 try{
  // تُكتب نسخة الاسترداد أولاً؛ إذا فشل النسخ لا نستبدل سجل البيانات الأساسي بصمت.
  makeBackup(db);
  localStorage.setItem(KEY,raw);
  lastSavedDb=JSON.parse(raw);
 }catch(err){
  db=JSON.parse(JSON.stringify(lastSavedDb));
  alert('تعذّر إكمال الحفظ الآمن. أُعيدت البيانات في الذاكرة إلى آخر نسخة محفوظة بنجاح. صدّر نسخة JSON أو حرّر مساحة ثم حاول مجدداً.');
  render();
  return false;
 }
 render();if($('backupList'))renderBackups();if(!IS_DEMO_MODE)queueSharedSync(false);return true;
}
function backupStats(data){const rabbits=Array.isArray(data?.rabbits)?data.rabbits:[],active=rabbits.filter(r=>!r.archived).length,archived=rabbits.length-active,finance=financeTotals(data?.sales,data?.expenses);return {total:rabbits.length,active,archived,sales:finance.sales,expenses:finance.expenses,net:finance.net}}
function showBackupDetails(id){const item=readBackups().find(x=>x.id===id);if(!item)return;try{const data=JSON.parse(item.data),stats=backupStats(data);$('backupDetailTitle').textContent='تفاصيل النسخة';$('backupDetailContent').innerHTML='<p><b>التاريخ:</b> '+esc(formatDateTime(item.at))+'</p><p><b>سبب الحفظ:</b> '+esc(item.reason||'نسخة تلقائية')+'</p><p><b>إجمالي سجلات الأرانب:</b> '+stats.total+'</p><p><b>الأرانب النشطة:</b> '+stats.active+'</p><p><b>الأرانب في الأرشيف:</b> '+stats.archived+'</p><p><b>إجمالي المبيعات:</b> '+stats.sales.toFixed(2)+'</p><p><b>إجمالي المصاريف:</b> '+stats.expenses.toFixed(2)+'</p><p><b>الصافي:</b> '+stats.net.toFixed(2)+'</p>';}catch{$('backupDetailContent').textContent='تعذر قراءة بيانات هذه النسخة.';}showAppDialog($('backupDetailDialog'))}
function renderBackups(){const list=readBackups().slice().reverse();$('backupList').innerHTML=list.length?list.map(b=>{let stats={total:0,active:0,archived:0};try{stats=backupStats(JSON.parse(b.data))}catch{}return `<article class="rabbit-card"><div><h3>${esc(formatDateTime(b.at))}</h3><div class="muted">${esc(b.reason)} · نشط ${stats.active} · أرشيف ${stats.archived} · الإجمالي ${stats.total}</div></div><div class="rabbit-actions"><button class="small-btn" data-backup-details="${esc(b.id)}">تفاصيل</button><button class="small-btn" data-backup-restore="${esc(b.id)}">استعادة النسخة</button></div></article>`}).join(''):'<div class="empty">لا توجد نسخ محفوظة بعد.</div>'}
async function exportBackup(data=db){
 const filename=`نسخة-مزرعتي-${today()}.json`;
 const json=JSON.stringify(data,null,2);
 // Native Android: create a real JSON file and share its content URI.
 try{
  const nativeBackup=window.MazraatiBackup;
  if(window.Capacitor?.isNativePlatform?.()&&nativeBackup?.Filesystem&&nativeBackup?.Share){
   const path=`mazraati-backups/${filename}`;
   await nativeBackup.Filesystem.writeFile({path,data:json,directory:nativeBackup.Directory.Cache,encoding:nativeBackup.Encoding.UTF8,recursive:true});
   const saved=await nativeBackup.Filesystem.getUri({path,directory:nativeBackup.Directory.Cache});
   if(!saved?.uri)throw Error('تعذر الحصول على مسار ملف النسخة');
   await nativeBackup.Share.share({title:'نسخة احتياطية من مزرعتي للأرانب',text:'ملف النسخة الاحتياطية بصيغة JSON',url:saved.uri,dialogTitle:'حفظ أو مشاركة النسخة الاحتياطية'});
   return true;
  }
 }catch(error){
  if(error?.name==='AbortError')return false;
  console.error('native-backup-export-failed',error);
  alert('تعذر إنشاء أو مشاركة ملف النسخة الاحتياطية على الجهاز. لم تتغير بيانات القطيع.');
  return false;
 }
 // Browser fallback for non-native web use.
 try{
  const blob=new Blob([json],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=filename;link.style.display='none';document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  return true;
 }catch(error){
  console.error('backup-export-failed',error);
  alert('تعذر تصدير ملف JSON. لم تتغير بيانات القطيع؛ جرّب مرة أخرى.');
  return false;
 }
}
function normalizeImported(d){
 if(!d||typeof d!=='object'||Array.isArray(d)||!Array.isArray(d.rabbits)||!Array.isArray(d.matings))throw Error('invalid backup structure');
 for(const k of Object.keys(fresh()))if(d[k]===undefined){d[k]=k==='rabbitIdCounters'?{M:0,F:0,B:0}:[]}else if(k==='rabbitIdCounters'&&(!d[k]||typeof d[k]!=='object'||Array.isArray(d[k])))throw Error('invalid rabbit ID counters');else if(k!=='rabbitIdCounters'&&!Array.isArray(d[k]))throw Error('invalid backup collection');
 const ids=new Set();
 for(const r of d.rabbits){if(!r||typeof r!=='object'||Array.isArray(r)||typeof r.id!=='string'||!r.id.trim()||typeof r.name!=='string'||!r.name.trim()||!['ذكر','أنثى','غير محدد'].includes(r.sex))throw Error('invalid rabbit record');if(ids.has(r.id))throw Error('duplicate rabbit id');ids.add(r.id);if(r.birth&& !validDate(r.birth))throw Error('invalid rabbit birth date');r.weights ||= [];r.cageHistory ||= [];r.healthHistory ||= [];r.statusHistory ||= [];r.parentIds ||= {};if(typeof normalizeRabbitCageFields==='function')normalizeRabbitCageFields(r);if(!Array.isArray(r.weights)||!Array.isArray(r.cageHistory)||!Array.isArray(r.healthHistory)||!Array.isArray(r.statusHistory)||typeof r.parentIds!=='object'||Array.isArray(r.parentIds))throw Error('invalid rabbit history')}
 const matingIds=new Set();
 for(const m of d.matings){const cancelled=Boolean(m?.cancelledAt);const validCancellation=cancelled&&validDate(m.cancelledAt)&&validDate(m.cancelledDue)&&m.done===true&&(m.due===null||m.due===m.cancelledDue)&&['أُلغي بسبب بيع الأنثى','أُلغي بسبب نفوق الأنثى'].includes(m.outcome);if(!m||typeof m!=='object'||Array.isArray(m)||typeof m.id!=='string'||!m.id.trim()||matingIds.has(m.id)||typeof m.female!=='string'||!m.female.trim()||!validDate(m.date)||(!validCancellation&&(!validDate(m.due)||m.due!==dateAdd(m.date,30)))||typeof m.done!=='boolean'||(m.outcome!==undefined&&!['بانتظار الفحص','حامل','لم يحدث حمل','تمت الولادة','أُلغي بسبب بيع الأنثى','أُلغي بسبب نفوق الأنثى'].includes(m.outcome)))throw Error('invalid mating record');matingIds.add(m.id);const female=d.rabbits.find(r=>r.id===m.female);if(!female||female.sex!=='أنثى')throw Error('missing or invalid mating female');if(m.male){const male=d.rabbits.find(r=>r.id===m.male);if(!male||male.sex!=='ذكر')throw Error('missing or invalid mating male')}if(m.actualBirth&&(!validDate(m.actualBirth)||m.actualBirth<m.date||!m.done))throw Error('invalid actual birth date')}
 const checkHistoryDate=(item,key='date')=>item&&typeof item==='object'&&!Array.isArray(item)&&validDate(item[key]);
 for(const r of d.rabbits){
  if(r.previousIds!==undefined&&(!Array.isArray(r.previousIds)||new Set(r.previousIds).size!==r.previousIds.length||r.previousIds.some(id=>typeof id!=='string'||!id.trim())))throw Error('invalid previous rabbit identifiers');
  for(const w of r.weights)if(!checkHistoryDate(w)||!Number.isFinite(Number(w.value))||Number(w.value)<=0)throw Error('invalid weight history');
  for(const h of r.cageHistory)if(!checkHistoryDate(h)||typeof h.to!=='string')throw Error('invalid cage history');
  for(const h of r.healthHistory)if(!checkHistoryDate(h)||typeof h.symptoms!=='string'||!h.symptoms.trim()||(h.recovered&&!validDate(h.recovered)))throw Error('invalid health history');
  for(const h of r.statusHistory)if(!checkHistoryDate(h)||typeof h.to!=='string')throw Error('invalid status history');
  if(r.birthHistory!==undefined){if(!Array.isArray(r.birthHistory))throw Error('invalid birth history');for(const h of r.birthHistory)if(!checkHistoryDate(h)||!Number.isInteger(Number(h.count))||Number(h.count)<1)throw Error('invalid birth history item')}
  if(r.weaningDate!==undefined&&r.weaningDate!==null&&(!validDate(r.weaningDate)||!validDate(r.birth)||r.weaningDate<r.birth))throw Error('invalid weaning date');
  if(r.parentIds?.mother&&!ids.has(r.parentIds.mother))throw Error('missing kit mother');if(r.parentIds?.father&&!ids.has(r.parentIds.father))throw Error('missing kit father');
 }
 const usedRabbitAliases=new Set(ids);for(const r of d.rabbits)for(const alias of r.previousIds||[]){if(usedRabbitAliases.has(alias))throw Error('duplicate current or previous rabbit identifier');usedRabbitAliases.add(alias)}
 const litterIds=new Set();
 for(const l of d.litters){if(!l||typeof l!=='object'||Array.isArray(l)||typeof l.id!=='string'||!l.id.trim()||litterIds.has(l.id)||!validDate(l.date)||!Number.isInteger(Number(l.count))||Number(l.count)<1||Number(l.count)>30||!ids.has(l.mother))throw Error('invalid litter record');litterIds.add(l.id);const mother=d.rabbits.find(r=>r.id===l.mother);if(mother.sex!=='أنثى')throw Error('invalid litter mother');if(l.father&&!ids.has(l.father))throw Error('missing litter father');if(l.matingId&&!matingIds.has(l.matingId))throw Error('missing litter mating')}
 for(const r of d.rabbits)if(r.litterId&&!litterIds.has(r.litterId))throw Error('missing rabbit litter');
 for(const group of ['expenses','sales'])for(const item of d[group])if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.id!=='string'||!item.id.trim()||typeof item.item!=='string'||!item.item.trim()||!Number.isFinite(Number(item.amount))||Number(item.amount)<=0||!validDate(item.date))throw Error('invalid finance record');
 for(const sale of d.sales){if(sale.rabbitIds!==undefined){if(!Array.isArray(sale.rabbitIds)||!sale.rabbitIds.length||new Set(sale.rabbitIds).size!==sale.rabbitIds.length)throw Error('invalid sale rabbit links');for(const id of sale.rabbitIds){const rabbit=d.rabbits.find(r=>r.id===id);if(!rabbit||!rabbit.archived||rabbit.archiveSaleId!==sale.id||rabbit.archiveDate!==sale.date)throw Error('sale and archive link mismatch')}}}
 for(const purchase of d.expenses.filter(x=>x.kind==='purchase')){const ids=Array.isArray(purchase.rabbitIds)&&purchase.rabbitIds.length?purchase.rabbitIds:[purchase.rabbitId];if(!ids.length||new Set(ids).size!==ids.length)throw Error('invalid purchase rabbit links');for(const id of ids){const rabbit=d.rabbits.find(r=>r.id===id);if(!rabbit||rabbit.purchaseFinanceId!==purchase.id||rabbit.purchaseDate!==purchase.date)throw Error('purchase and rabbit link mismatch')}}
 const reminderIds=new Set();for(const item of d.reminders){if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.id!=='string'||!item.id.trim()||reminderIds.has(item.id)||typeof item.title!=='string'||!item.title.trim()||!validDateTime(item.at)||typeof item.seen!=='boolean')throw Error('invalid reminder record');reminderIds.add(item.id)}
 // Keep each independent ID sequence monotonic across JSON export/import, even if old records were deleted.
 const counters=d.rabbitIdCounters&&typeof d.rabbitIdCounters==='object'&&!Array.isArray(d.rabbitIdCounters)?d.rabbitIdCounters:{};
 d.rabbitIdCounters={M:0,F:0,B:0};
 for(const prefix of ['M','F','B']){const stored=Number(counters[prefix]);d.rabbitIdCounters[prefix]=Number.isSafeInteger(stored)&&stored>0?stored:0;}
 for(const rabbit of d.rabbits)for(const identifier of [rabbit.id,...(rabbit.previousIds||[])]){const match=/^([MFB])0*(\d+)$/i.exec(String(identifier||'').trim());if(!match)continue;const prefix=match[1].toUpperCase(),serial=Number(match[2]);if(Number.isSafeInteger(serial))d.rabbitIdCounters[prefix]=Math.max(d.rabbitIdCounters[prefix],serial)}
 return d
}
function ageAtDate(b,reference){if(!b||!validDate(b)||!reference||!validDate(reference)||b>reference)return '';const [by,bm,bd]=b.split('-').map(Number),[ny,nm,nd]=reference.split('-').map(Number);let years=ny-by,months=nm-bm,days=nd-bd;if(days<0){months--;days+=new Date(Date.UTC(ny,nm-1,0)).getUTCDate()}if(months<0){years--;months+=12}const parts=[];if(years)parts.push(`${years} سنة`);if(months)parts.push(`${months} شهر`);if(days||!parts.length)parts.push(`${days} يوم`);return parts.join(' و ')}
function age(b){if(!b)return 'غير مسجل';if(!validDate(b))return 'تاريخ غير صالح';const current=today();if(b>current)return 'لم يولد بعد';const [by,bm,bd]=b.split('-').map(Number),[ny,nm,nd]=current.split('-').map(Number);let years=ny-by,months=nm-bm,days=nd-bd;if(days<0){months--;const daysInPreviousMonth=new Date(Date.UTC(ny,nm-1,0)).getUTCDate();days+=daysInPreviousMonth}if(months<0){years--;months+=12}const parts=[];if(years)parts.push(`${years} سنة`);if(months)parts.push(`${months} شهر`);if(days||!parts.length)parts.push(`${days} يوم`);return parts.join(' و ')}
function activeRabbits(){return db.rabbits.filter(r=>!r.archived)}
function activePendingMatings(matings=db.matings,rabbits=db.rabbits){const activeFemales=new Set(rabbits.filter(r=>!r.archived&&r.sex==='أنثى').map(r=>r.id));const latestByFemale=new Map();for(const m of matings){if(m.done||m.cancelledAt||m.outcome==='لم يحدث حمل'||!activeFemales.has(m.female))continue;const previous=latestByFemale.get(m.female);if(!previous||String(m.date||'').localeCompare(String(previous.date||''))>0||(m.date===previous.date&&String(m.id||'').localeCompare(String(previous.id||''))>0))latestByFemale.set(m.female,m)}return [...latestByFemale.values()]}
function cancelPendingMatingsForRabbit(rabbit,reason,date,matings=db.matings){if(!rabbit?.id)return 0;let n=0;for(const m of matings){if(m.female!==rabbit.id||m.done||m.actualBirth||m.litterId)continue;m.cancelledAt=date||today();m.cancelReason=reason;m.cancelledDue=m.due||null;m.due=null;m.done=true;m.outcome=reason==='تم بيعه'?'أُلغي بسبب بيع الأنثى':'أُلغي بسبب نفوق الأنثى';n++}return n}
const idWasUsed=id=>{const key=String(id||'').trim().toUpperCase();return db.rabbits.some(r=>[r.id,...(r.previousIds||[])].some(value=>String(value||'').trim().toUpperCase()===key))};
const allRabbitIdentifiers=()=>db.rabbits.flatMap(r=>[r.id,...(r.previousIds||[])]).map(id=>String(id||'').trim().toUpperCase());
const latestUsedSerial=prefix=>Math.max(Number.isSafeInteger(Number(db.rabbitIdCounters?.[prefix]))?Number(db.rabbitIdCounters[prefix]):0,0,...allRabbitIdentifiers().map(id=>new RegExp('^'+(prefix||'[MFB]')+'(\\d+)$','i').exec(id)).filter(Boolean).map(m=>Number(m[1])));
function rememberRabbitIdHighWater(ids){
 db.rabbitIdCounters ||= {};
 for(const id of ids){const match=/^([MFB])(\d+)$/i.exec(String(id||'').trim());if(!match)continue;const prefix=match[1].toUpperCase(),number=Number(match[2]);if(Number.isSafeInteger(number))db.rabbitIdCounters[prefix]=Math.max(Number(db.rabbitIdCounters[prefix])||0,number)}
}
function nextLocalRabbitIds(prefix,count){
 if(!['M','F','B'].includes(prefix)||!Number.isInteger(count)||count<1||count>1000)throw Error('نوع أو عدد الأرقام المطلوبة غير صالح');
 let serial=latestUsedSerial(prefix)+1;const taken=new Set(allRabbitIdentifiers()),ids=[];
 while(ids.length<count){const id=prefix+serial++;if(!taken.has(id)){taken.add(id);ids.push(id)}}
 rememberRabbitIdHighWater(ids);
 return ids;
}
async function allocateRabbitIds(prefix,count=1){
 const cfg=sharedSyncClient.config(),hasAnySyncSetting=Boolean(cfg.url||cfg.anonKey||cfg.farmId);
 if(!hasAnySyncSetting)return nextLocalRabbitIds(prefix,count);
 if(!cfg.url||!cfg.anonKey||!cfg.farmId||!sharedSyncClient.session()?.access_token)throw Error('إعداد المزامنة غير مكتمل أو لم يتم تسجيل الدخول؛ أكمل إعداد الحساب قبل إنشاء أرقام مشتركة');
 const ids=await sharedSyncClient.allocateRabbitIds(prefix,count);
 rememberRabbitIdHighWater(ids);
 return ids;
}
const isKitRecord=r=>Boolean(r&&/^B\d+$/.test(String(r.id||'')));
 const isOffspringRecord=r=>Boolean(r&&(r.litterId||isKitRecord(r)));
const latestAssignedRabbitId=rabbits=>{
 if(!Array.isArray(rabbits)||!rabbits.length)return '—';
 const hasAssignmentDates=rabbits.some(r=>r.idAssignedAt||r.createdAt);
 const latest=hasAssignmentDates?rabbits.slice().sort((a,b)=>String(b.idAssignedAt||b.createdAt||'').localeCompare(String(a.idAssignedAt||a.createdAt||'')))[0]:rabbits[rabbits.length-1];
 return String(latest?.id||'—');
};
function replaceRabbitId(oldId,newId){if(oldId===newId)return;for(const r of db.rabbits){if(r.parentIds?.mother===oldId)r.parentIds.mother=newId;if(r.parentIds?.father===oldId)r.parentIds.father=newId}for(const m of db.matings){if(m.female===oldId)m.female=newId;if(m.male===oldId)m.male=newId}for(const l of db.litters){if(l.mother===oldId)l.mother=newId;if(l.father===oldId)l.father=newId}for(const sale of db.sales){if(sale.rabbitId===oldId)sale.rabbitId=newId;if(Array.isArray(sale.rabbitIds))sale.rabbitIds=sale.rabbitIds.map(id=>id===oldId?newId:id)}for(const expense of db.expenses){if(expense.rabbitId===oldId)expense.rabbitId=newId;if(Array.isArray(expense.rabbitIds))expense.rabbitIds=expense.rabbitIds.map(id=>id===oldId?newId:id)}}
function migratePaddedRabbitIds(){
 let changed=false;
 for(const r of db.rabbits.slice()){
  const match=/^([MFB])0+([1-9][0-9]*)$/i.exec(String(r.id||''));
  if(!match)continue;
  const oldId=r.id,nextId=match[1].toUpperCase()+String(Number(match[2]));
  if(idWasUsed(nextId))continue;
  replaceRabbitId(oldId,nextId);
  r.previousIds=[...(r.previousIds||[]),oldId];
  r.id=nextId;
  if(r.name===oldId)r.name=nextId;
  changed=true;
 }
 if(changed)save();
 return changed;
}
async function migrateSexIdentifiedKitIds(){
 const candidates=db.rabbits.filter(r=>!r.archived&&/^B\d+$/.test(String(r.id||''))&&(r.sex==='ذكر'||r.sex==='أنثى'));
 let changed=false;
 for(const rabbit of candidates){
  const oldId=rabbit.id,prefix=rabbit.sex==='ذكر'?'M':'F';
  let nextId;
  try{nextId=(await allocateRabbitIds(prefix,1))[0]}catch(error){console.error('kit-sex-id-migration',error);break}
  if(!nextId||idWasUsed(nextId)){console.error('kit-sex-id-migration-collision',nextId);break}
  rabbit.previousIds=[...(rabbit.previousIds||[]),oldId];
  replaceRabbitId(oldId,nextId);
  rabbit.id=nextId;
  if(rabbit.name===oldId)rabbit.name=nextId;
  rabbit.idAssignedAt=new Date().toISOString();
  changed=true;
 }
 if(changed)save();
 return changed;
}

const normalizeRabbitLookup=value=>String(value??'').replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660)).trim().replace(/[\u064B-\u065F\u0670]/g,'').toLocaleUpperCase().replace(/\s+/g,'').replace(/^([MFB])0+(\d+)$/,'$1$2');
const findRabbitByInputId=value=>{const key=normalizeRabbitLookup(value),matches=db.rabbits.filter(r=>normalizeRabbitLookup(r.id)===key);return matches.length===1?matches[0]:null};
const rabbitIdMatchesQuery=(id,query)=>{const q=normalizeRabbitLookup(query),candidate=normalizeRabbitLookup(id);if(!q)return true;if(candidate===q)return true;if(/^\d+$/.test(q))return /^[MFB]0*\d+$/i.test(candidate)&&Number(candidate.slice(1))===Number(q);return false};
function render(){const active=activeRabbits(),pending=activePendingMatings();$('totalCount').textContent=active.length;$('femaleCount').textContent=active.filter(r=>r.sex==='أنثى').length;$('maleCount').textContent=active.filter(r=>r.sex==='ذكر').length;$('kitCount').textContent=active.filter(isKitRecord).length;$('dueCount').textContent=pending.filter(m=>m.outcome!=='لم يحدث حمل').length;$('archivedCount').textContent=db.rabbits.filter(r=>r.archived).length;$('lastUsedId').textContent=latestAssignedRabbitId(db.rabbits);
 const q=$('searchInput').value.trim();const lookup=normalizeRabbitLookup(q);const list=active.filter(r=>(summaryFilter==='all'||(summaryFilter==='female'&&r.sex==='أنثى')||(summaryFilter==='male'&&r.sex==='ذكر')||(summaryFilter==='kits'&&isKitRecord(r)))&&(!q||rabbitIdMatchesQuery(r.id,q)||(r.previousIds||[]).some(id=>rabbitIdMatchesQuery(id,q))||String(r.cage||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()||String(r.name||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()));
 $('rabbitList').innerHTML=list.length?list.map(r=>{const latestWeight=latestRabbitWeight(r),litter=db.litters.find(x=>x.id===r.litterId),mother=db.rabbits.find(x=>x.id===(r.parentIds?.mother||litter?.mother)),father=db.rabbits.find(x=>x.id===(r.parentIds?.father||litter?.father));return `<article class="rabbit-card"><div><h3>${esc(r.id)} <span class="rabbit-id-cage">· القفص ${esc(r.cage||"غير محدد")}</span></h3><div class="muted">${esc(r.sex)} · ${esc(r.status)} · العمر ${age(r.birth)}</div><div class="rabbit-meta"><span class="rabbit-meta-weight">⚖️ الوزن: ${latestWeight?`${Number(latestWeight.value).toLocaleString('ar')} غ`:'غير مسجل'}</span><span class="rabbit-meta-cage">🏠 القفص: ${esc(r.cage||'غير محدد')}</span></div>${isOffspringRecord(r)?`<div class="muted">الأم: ${esc(mother?.id||'غير مسجلة')} · الأب: ${esc(father?.id||'غير مسجل')}</div>`:''}</div><div class="rabbit-actions"><button class="small-btn" data-detail="${r.id}">السجل</button><button class="small-btn" data-edit="${r.id}">تعديل</button></div></article>`}).join(''):'<div class="empty">لا توجد نتائج.</div>';
 const searchSummary=$('searchSummary');if(searchSummary){const exactCage=q?active.filter(r=>String(r.cage||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()):[];const rabbitMatches=q?active.filter(r=>rabbitIdMatchesQuery(r.id,q)||(r.previousIds||[]).some(id=>rabbitIdMatchesQuery(id,q))):[];if(exactCage.length){searchSummary.innerHTML=`<article class="search-result-summary"><h3>القفص ${esc(exactCage[0].cage)}</h3><p>عدد الأرانب الموجودة حالياً: <b>${exactCage.length}</b></p><p>${exactCage.map(r=>esc(r.id)).join('، ')}</p></article>`}else if(rabbitMatches.length){searchSummary.innerHTML=rabbitMatches.map(r=>{const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father),health=(r.healthHistory||[]).slice().reverse().find(x=>!x.recovered),mating=db.matings.filter(x=>x.female===r.id||x.male===r.id).slice().sort((a,b)=>b.date.localeCompare(a.date))[0],births=(r.birthHistory||[]).reduce((n,x)=>n+Number(x.count||0),0);return `<article class="search-result-summary"><h3>${esc(r.id)}</h3><p>${esc(r.sex)} · ${esc(r.status)} · العمر ${age(r.birth)} · القفص ${esc(r.cage||'—')}</p><p>النسب: الأم ${esc(mother?.id||'غير مسجلة')} · الأب ${esc(father?.id||'غير مسجل')}</p><p>الصحة: ${health?`مريض منذ ${esc(formatDate(health.date))} — ${esc(health.symptoms)}`:'لا توجد حالة مرضية مفتوحة'}</p><p>آخر تزاوج: ${mating?`${esc(formatDate(mating.date))} — ${esc(mating.outcome||'بانتظار الفحص')}`:'لا يوجد'} · المواليد المسجلون للأم: ${births}</p><button class="small-btn" type="button" data-search-detail="${esc(r.id)}">فتح السجل الكامل</button></article>`}).join('')}else searchSummary.innerHTML=''}
 const females=active.filter(r=>r.sex==='أنثى'),males=active.filter(r=>r.sex==='ذكر');
 const selectedMatingFemale=$('matingFemale').value,selectedMatingMale=$('matingMale').value;
 $('matingFemale').innerHTML='<option value="">اختر الأم</option>'+females.map(r=>`<option value="${r.id}">${esc(r.id)}</option>`).join('');$('matingFemale').disabled=!females.length;
 $('matingFemale').value=females.some(r=>r.id===selectedMatingFemale)?selectedMatingFemale:'';
 $('matingMale').innerHTML='<option value="">اختر الذكر</option>'+(males.length?males.map(r=>`<option value="${r.id}">${esc(r.id)}</option>`).join(''):'<option value="__none" disabled>لا توجد ذكور مسجلة بعد</option>');$('matingMale').disabled=false;
 $('matingMale').value=males.some(r=>r.id===selectedMatingMale)?selectedMatingMale:'';
  const currentMatings=activePendingMatings().filter(m=>m.outcome!=='لم يحدث حمل');
  const failedMatings=db.matings.filter(m=>m.outcome==='لم يحدث حمل');
  const activeHtml=currentMatings.slice().reverse().map(m=>{const f=db.rabbits.find(r=>r.id===m.female),male=db.rabbits.find(r=>r.id===m.male);const left=Math.ceil((new Date(m.due+'T12:00:00')-new Date(today()+'T12:00:00'))/86400000),previous=(m.history||[]).map(h=>formatDate(h.date)).join('، ');return `<article class="rabbit-card"><div><h3>${esc(f?.id||'أنثى غير موجودة')}</h3><div class="muted">تاريخ التزاوج: ${esc(formatDate(m.date))} · الذكر: ${esc(male?.id||'غير محدد')}</div><div class="muted">موعد الولادة المتوقع: ${esc(formatDate(m.due))} · ${left>=0?`باقي ${left} يوم`:'تجاوز الموعد ولم تُسجّل الولادة بعد'}</div>${previous?`<div class="muted">محاولات سابقة محفوظة: ${esc(previous)}</div>`:''}</div></article>`}).join('');
  const failedHtml=failedMatings.length?'<h3>محاولات سابقة لم يحدث فيها حمل</h3>'+failedMatings.slice().reverse().map(m=>{const f=db.rabbits.find(r=>r.id===m.female);return `<article class="rabbit-card"><div><h3>${esc(f?.id||'أنثى غير موجودة')}</h3><div class="muted">تاريخ المحاولة: ${esc(formatDate(m.date))} · النتيجة: لم يحدث حمل</div></div></article>`}).join(''):'';
  $('matingList').innerHTML=(activeHtml||'<div class="empty">لا توجد حالات تزاوج جارية حالياً.</div>')+failedHtml;
 renderAlerts();renderArchive();renderBirths();renderFinance();renderWeights();renderCages();renderStats();if($('backupList'))renderBackups();}

function renderWeights(){
  const active=activeRabbits();
  const selectedRabbit=$('farmWeightRabbit').value;
  $('farmWeightRabbit').innerHTML='<option value="">اختر الأرنب</option>'+active.map(r=>`<option value="${esc(r.id)}">${esc(r.id)} · ${esc(r.sex)}</option>`).join('');
  if(active.some(r=>r.id===selectedRabbit))$('farmWeightRabbit').value=selectedRabbit;
  const query=normalizeRabbitLookup($('farmWeightSearch')?.value||'');
  const all=db.rabbits;
  const searched=query?all.find(r=>normalizeRabbitLookup(r.id)===query||(r.previousIds||[]).some(id=>normalizeRabbitLookup(id)===query)):null;
  const shown=query?(searched?[searched]:[]):active;
  const rows=[];
  shown.forEach(r=>{const weights=(r.weights||[]).slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));weights.forEach((w,index)=>rows.push({rabbit:r,weight:w,index,change:index?calculateWeightChange(weights[index-1],w):null}))});
  rows.sort((a,b)=>String(b.weight.date||'').localeCompare(String(a.weight.date||''))||String(a.rabbit.id).localeCompare(String(b.rabbit.id)));
  $('farmWeightList').innerHTML=rows.length?rows.map(x=>{const changeText=x.change?`فرق الوزن: ${x.change.diff>0?'+':''}${x.change.diff.toLocaleString('ar')} غ · المعدل: ${x.change.gramsPerDay===null?'غير متاح لعدم وجود أيام بين القياسين':`${x.change.gramsPerDay>0?'+':''}${x.change.gramsPerDay.toFixed(1)} غ/اليوم`}`:'لا يوجد قياس سابق';return `<article class="rabbit-card"><div><h3>${esc(x.rabbit.id)} · ${Number(x.weight.value).toLocaleString('ar')} غ</h3><div class="muted">${esc(formatDate(x.weight.date))} · القفص وقت القياس: ${esc(x.weight.cage||'غير مسجل في القياسات القديمة')}</div><div class="muted">${changeText}</div></div><button class="small-btn" type="button" data-weight-rabbit="${esc(x.rabbit.id)}">فتح سجل الأرنب</button></article>`}).join(''):'<div class="empty">'+(query&&searched?'لا توجد قياسات أوزان مسجلة لهذا الأرنب بعد.':'لا توجد قياسات أوزان مسجلة.')+'</div>';
  const result=$('farmWeightSearchResult');
  if(result){
   if(!query)result.innerHTML='';
   else if(!searched)result.innerHTML='<div class="empty">لم يُعثر على أرنب بهذا الرقم.</div>';
   else{
    const moves=(searched.cageHistory||[]).slice().sort((x,y)=>String(x.date||'').localeCompare(String(y.date||''))),lastMove=moves.at(-1);
    const cage=searched.archived?(searched.cageBeforeArchive||searched.cage||'غير مسجل'):(searched.cage||'غير محدد');
    const place=searched.archived?'الأرشيف':`القفص ${cage}`;
    const moveText=lastMove?`آخر نقل: ${formatDate(lastMove.date)} · من ${lastMove.from||'—'} إلى ${lastMove.to||'—'}`:'لا يوجد نقل قفص مسجل';
    result.innerHTML=`<article class="search-result-summary"><h3>${esc(searched.id)}</h3><p>المكان الحالي: ${esc(place)} · الحالة: ${esc(searched.archived?'مؤرشف':searched.status||'نشط')}</p><p>${esc(moveText)}</p><p>عدد قياسات الوزن: ${(searched.weights||[]).length}</p></article>`;
   }
  }
 }
 function renderCages(){
 const groups=new Map();activeRabbits().forEach(r=>{const cage=String(r.cage||'بدون قفص');if(!groups.has(cage))groups.set(cage,[]);groups.get(cage).push(r)});
 const html=[...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0],'ar')).map(([cage,rows])=>`<article class="rabbit-card"><div><h3>القفص ${esc(cage)}</h3><div class="muted">${rows.length} أرنب · ${rows.map(r=>esc(r.name)).join('، ')}</div></div><strong>${rows.length}</strong></article>`).join('');
 $('cageSummary').innerHTML=html||'<div class="empty">لا توجد أرانب مسجلة لعرض الأقفاص.</div>';
 $('cageStats').innerHTML=html||'<div class="empty">لا توجد بيانات أقفاص.</div>';
}
function renderStats(){
 const a=activeRabbits(),pending=activePendingMatings(),pregnant=new Set(pending.map(m=>m.female)).size;
 const females=a.filter(r=>r.sex==='أنثى').map(r=>{const history=Array.isArray(r.birthHistory)?r.birthHistory:[];return {rabbit:r,births:history.length,kits:history.reduce((n,h)=>n+Number(h.count||0),0)}}).sort((x,y)=>y.births-x.births||y.kits-x.kits||String(x.rabbit.name).localeCompare(String(y.rabbit.name),'ar'));
 $('femaleProduction').innerHTML=females.length?females.map(x=>{const next=activePendingMatings().find(m=>m.female===x.rabbit.id)||null;return `<article class="rabbit-card female-production-card"><div><h3>${esc(x.rabbit.id)}</h3><div class="muted">${x.births} ولادة · ${x.kits} مولوداً مسجلاً · القادمة: ${esc(next?.due?formatDate(next.due):'غير محددة')}</div></div><button class="small-btn" type="button" data-female-detail="${esc(x.rabbit.id)}">سجل الأم</button></article>`}).join(''):'<div class="empty">لا توجد إناث نشطة للمقارنة.</div>';
 const values=[['الإجمالي',a.length],['الإناث',a.filter(r=>r.sex==='أنثى').length],['الذكور',a.filter(r=>r.sex==='ذكر').length],['حوامل/لديهن تزاوج غير منتهٍ',pregnant],['الولادات المتوقعة',pending.filter(m=>m.outcome!=='لم يحدث حمل').length],['الصغار',a.filter(isKitRecord).length],['إجمالي الولادات',db.litters.length]];
 $('statsSummary').innerHTML=values.map(([label,value])=>`<article class="summary"><span>${label}</span><strong>${value}</strong></article>`).join('');
 if(!$('statsFrom').value){const d=new Date();d.setDate(1);setDateFieldValue($('statsFrom'),`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`);}
 if(!$('statsTo').value)setDateFieldValue($('statsTo'),today());
}
function calculatePeriod(){const from=$('statsFrom').value,to=$('statsTo').value;if(!from||!to||from>to){$('periodStats').textContent='تحقق من تاريخ البداية والنهاية.';return}const litters=db.litters.filter(l=>l.date>=from&&l.date<=to);const kits=litters.reduce((n,l)=>n+Number(l.count||0),0);$('periodStats').textContent=`خلال الفترة من ${formatDate(from)} إلى ${formatDate(to)}: ${litters.length} ولادة، بإجمالي ${kits} صغير.`;}
function femaleBirthHistory(female,litters=[]){
 const records=new Map();
 for(const h of Array.isArray(female?.birthHistory)?female.birthHistory:[]){
  if(!h||!validDate(h.date))continue;
  const key=h.litterId?'litter:'+h.litterId:'legacy:'+h.date+':'+Number(h.count||0);
  records.set(key,{date:h.date,count:Number(h.count||0),litterId:h.litterId||''});
 }
 for(const l of (Array.isArray(litters)?litters:[]).filter(x=>x?.mother===female?.id)){
  if(!validDate(l.date))continue;
  const key=l.id?'litter:'+l.id:'legacy:'+l.date+':'+Number(l.count||0);
  if(!records.has(key))records.set(key,{date:l.date,count:Number(l.count||0),litterId:l.id||''});
 }
 return [...records.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
function searchFemaleBirthHistory(){
 const id=String($('femaleBirthSearchId').value||'').trim().toUpperCase();
 const from=$('femaleBirthFrom').value,to=$('femaleBirthTo').value,output=$('femaleBirthSearchResult');
 if(!id){output.textContent='أدخل رقم الأنثى للبحث.';return}
 if(Boolean(from)!==Boolean(to)||(from&&(!validDate(from)||!validDate(to)||from>to))){output.textContent='أدخل تاريخ البداية والنهاية معاً، وتأكد من صحة الفترة.';return}
 const female=db.rabbits.find(r=>r.sex==='أنثى'&&(String(r.id||'').toUpperCase()===id||(r.previousIds||[]).some(x=>String(x||'').toUpperCase()===id)));
 if(!female){output.textContent='لم يتم العثور على أنثى بهذا الرقم.';return}
 const all=femaleBirthHistory(female,db.litters),records=all.filter(x=>(!from||x.date>=from)&&(!to||x.date<=to));
 const kits=records.reduce((n,x)=>n+Number(x.count||0),0),range=from?`من ${formatDate(from)} إلى ${formatDate(to)}`:'من بداية السجل إلى اليوم';
 const rows=records.map((x,i)=>`<div class="detail-row">${i+1}. ${esc(formatDate(x.date))} · ${Number(x.count)||0} مولود</div>`).join('');
 output.innerHTML=`<article class="search-result-summary"><h3>سجل الأنثى ${esc(female.id)}</h3><p>الفترة: ${range}</p><p><b>${records.length}</b> ولادة · <b>${kits}</b> مولوداً مسجلاً</p>${rows||'<p>لا توجد ولادات مسجلة في هذه الفترة.</p>'}</article>`;
}

function calculateFinancePeriod(){
 const fromInput=$('financeFrom'),toInput=$('financeTo');
 for(const input of [fromInput,toInput]){
  const display=input.parentElement?.querySelector('.ar-date-display');
  if(display&&!commitArabicDateInput(display,input)){
   $('financeAudit').hidden=false;$('financeAudit').textContent='لم يتم الحصر: تحقق من كتابة التاريخين بصيغة يوم/شهر/سنة.';
   $('netTotal').textContent='تحقق من التاريخ';
   return false;
  }
 }
 const from=normalizeDateInput(fromInput.value),to=normalizeDateInput(toInput.value);
 if(!validDate(from)||!validDate(to)){
  $('financeAudit').hidden=false;$('financeAudit').textContent='لم يتم الحصر: أدخل تاريخ البداية وتاريخ النهاية بشكل صحيح.';
  $('netTotal').textContent='تحقق من التاريخ';
  return false;
 }
 if(from>to){
  $('financeAudit').hidden=false;$('financeAudit').textContent='لم يتم الحصر: تاريخ البداية يجب أن يكون قبل تاريخ النهاية أو مساوياً له.';
  $('netTotal').textContent='تحقق من ترتيب التاريخين';
  return false;
 }
 renderFinance();
 $('financeAudit').textContent='تم حصر الحسابات من '+formatDate(from)+' إلى '+formatDate(to)+'.\n'+$('financeAudit').textContent;
 return true;
}

function renderFinance(){
 if(!$('financeFrom').value){const d=new Date();d.setDate(1);setDateFieldValue($('financeFrom'),String(d.getFullYear())+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01');}
 if(!$('financeTo').value)setDateFieldValue($('financeTo'),today());
 const from=normalizeDateInput($('financeFrom').value),to=normalizeDateInput($('financeTo').value),valid=validDate(from)&&validDate(to)&&from<=to;
 const all=financeTotals(db.sales,db.expenses),period=valid?financeTotals(db.sales,db.expenses,from,to):{sales:0,expenses:0,net:0};
 const auditAll=financeAudit(db.sales,db.expenses),auditPeriod=valid?financeAudit(db.sales,db.expenses,from,to):null;
 const mergeStats=(a,b)=>Object.fromEntries(['total','included','invalidDate','invalidAmount','future','outside'].map(k=>[k,(a?.[k]||0)+(b?.[k]||0)]));
 const countText=x=>`الإجمالي ${x.total} · المحتسب ${x.included} · المستبعد ${x.total-x.included} (تاريخ غير صالح ${x.invalidDate}، مبلغ غير صالح ${x.invalidAmount}، مستقبلي ${x.future}، خارج الفترة ${x.outside})`;
 const auditSummary=a=>`المبيعات: ${countText(mergeStats(a.sales,a.legacySales))}. المصاريف: ${countText(a.expenses)}.`;
 $('financeAudit').hidden=true;
 $('financeAudit').textContent=`تدقيق السجل الكامل من البداية حتى اليوم — ${auditSummary(auditAll)}${auditPeriod?'\nتدقيق الفترة المختارة — '+auditSummary(auditPeriod):'\nالفترة المختارة غير صالحة؛ لم تُحتسب.'}${auditAll.duplicateCount?`\nتم منع احتساب ${auditAll.duplicateCount} حركة مكررة بالمعرّف نفسه.`:''}${auditAll.excluded.length?'\nحركات غير صالحة في السجل الكامل:\n'+auditAll.excluded.join('\n'):''}${auditPeriod?.excluded.length?'\nحركات مستبعدة من الفترة:\n'+auditPeriod.excluded.join('\n'):''}`;
 $('allSalesTotal').textContent=all.sales.toFixed(2);
 $('allExpensesTotal').textContent=all.expenses.toFixed(2);
 $('allNetTotal').textContent=all.net.toFixed(2);
 $('incomeTotal').textContent=period.sales.toFixed(2);
 $('expenseTotal').textContent=period.expenses.toFixed(2);
 $('netTotal').textContent=valid?period.net.toFixed(2):'تحقق من الفترة';
 const money=value=>{const n=Number(value);return Number.isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:0};
 const ledger=financeLedger(db.sales,db.expenses);
 const rows=[...ledger.salesRows.map(x=>({...x,kind:'sale',label:x._legacySale?'مبيعات قديمة':'مبيعات'})),...ledger.expenseRows.map(x=>({...x,kind:x.kind==='purchase'?'purchase':'expense',label:x.kind==='purchase'?'شراء أرنب':'مصروف'}))].sort((a,b)=>String(b._financeDate||b.date).localeCompare(String(a._financeDate||a.date)));
 $('financeList').innerHTML=rows.length?rows.map(x=>`<article class="rabbit-card"><div><h3>${esc(x.item||x.label)}</h3><div class="muted">${esc(formatDate(x._financeDate||x.date))} · ${x.label} · ${esc(x.notes||'—')}</div></div><div class="rabbit-actions"><strong>${x.kind==='sale'?'+':'−'}${money(x.amount).toFixed(2)}</strong><button class="small-btn" type="button" data-finance-edit="${esc(x.id)}" data-finance-kind="${x._legacySale?'legacy-sale':x.kind}">تعديل</button><button class="small-btn" type="button" data-finance-delete="${esc(x.id)}" data-finance-kind="${x._legacySale?'legacy-sale':x.kind}">حذف</button></div></article>`).join(''):'<div class="empty">لا توجد حركات مالية مسجلة.</div>';
}

function latestRabbitWeight(r){return (r?.weights||[]).slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))).at(-1)||null}
function rabbitWeightLabel(r){const w=latestRabbitWeight(r);return w?`${Number(w.value).toLocaleString('ar')} غ`:'غير مسجل'}
function renderBirths(){
 const selectedFemale=$('matingFemale').value;
 const eligible=activePendingMatings().filter(m=>m.female===selectedFemale);
 const selectedMating=eligible.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0]||null;
 $('birthMating').innerHTML=selectedMating?`<option value="${selectedMating.id}">${esc(selectedFemale)} · موعد متوقع ${esc(formatDate(selectedMating.due))}</option>`:'<option value="">اختر الأم أولاً وسجّل تزاوجاً جارياً</option>';
 $('birthMating').value=selectedMating?.id||'';
 $('birthMating').disabled=!selectedMating;
 $('birthSave').disabled=!selectedMating;
 $('litterList').innerHTML=db.litters.length?db.litters.slice().reverse().map(l=>{const f=db.rabbits.find(r=>r.id===l.mother),father=db.rabbits.find(r=>r.id===l.father),mating=db.matings.find(m=>m.id===l.matingId);const kits=db.rabbits.filter(r=>r.litterId===l.id);return `<article class="rabbit-card"><div><h3>${esc(f?.id||'أم غير موجودة')} · الولادة: ${esc(formatDate(l.date))}</h3><div class="muted">الموعد المتوقع: ${esc(mating?.due?formatDate(mating.due):'غير مسجل')} · الأب: ${esc(father?.id||'—')}</div><div class="muted">الخلفة: ${l.count} · السجلات الفردية: ${kits.length}</div></div><div class="rabbit-actions"><button class="small-btn" type="button" data-litter-date-edit="${esc(l.id)}">تعديل تاريخ الولادة</button><button class="small-btn" type="button" data-litter-edit="${esc(l.id)}">تعديل العدد</button></div></article>`}).join(''):'<div class="empty">لا توجد ولادات مسجلة بعد.</div>';
 const young=db.rabbits.filter(r=>isKitRecord(r)&&!r.archived).slice().sort((a,b)=>String(a.id).localeCompare(String(b.id),undefined,{numeric:true}));$('kitList').innerHTML=young.length?young.map(r=>{const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father);return `<article class="rabbit-card"><div><h3>${esc(r.id)} · ${esc(r.sex)}</h3><div class="muted">${esc(formatDate(r.birth))} · الأم ${esc(mother?.id||'—')} · الأب ${esc(father?.id||'—')} · القفص ${esc(r.cage||'—')} · الوزن ${esc(rabbitWeightLabel(r))}</div></div><button class="small-btn" type="button" data-kit-edit="${esc(r.id)}">تحديد الجنس / تعديل السجل</button></article>`}).join(''):'<div class="empty">لا توجد خلفة صغيرة مسجلة.</div>';
}
function renderAlerts(){const items=[];activePendingMatings().filter(m=>!m.seen).forEach(m=>{const f=db.rabbits.find(r=>r.id===m.female&&!r.archived);items.push({id:m.id,title:`موعد ولادة متوقع: ${f?.name||'أنثى'}`,at:m.due,kind:'mating',seen:false})});db.reminders.filter(r=>!r.seen).forEach(r=>items.push({...r,kind:'reminder'}));$('alertList').innerHTML=items.length?items.map(a=>`<article class="rabbit-card"><div><h3>${esc(a.title)}</h3><div class="muted">${esc(formatDateTime(a.at))} ${a.seen?'· تمت المشاهدة':'· لم تتم المشاهدة'}</div></div><button class="small-btn" data-seen="${a.id}" data-kind="${a.kind}">اطلعت</button></article>`).join(''):'<div class="empty">لا توجد تنبيهات غير مؤكدة حالياً.</div>'}
let alarmContext=null;let lastAlarmAt=0;let lastAlarmKeys='';
function unlockAlarmAudio(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!alarmContext)alarmContext=new AC();if(alarmContext.state==='suspended')alarmContext.resume()}catch(e){}}
function playAlarm(){try{if(!alarmContext||alarmContext.state!=='running')return;const start=alarmContext.currentTime;for(let i=0;i<3;i++){const osc=alarmContext.createOscillator(),gain=alarmContext.createGain();osc.type='sine';osc.frequency.value=880;gain.gain.setValueAtTime(0.0001,start+i*.32);gain.gain.exponentialRampToValueAtTime(.16,start+i*.32+.025);gain.gain.exponentialRampToValueAtTime(.0001,start+i*.32+.2);osc.connect(gain);gain.connect(alarmContext.destination);osc.start(start+i*.32);osc.stop(start+i*.32+.22)}}catch(e){}}
function checkDueAlarms(){const now=Date.now(),due=[];activePendingMatings().filter(m=>!m.seen&&validDate(m.due)&&m.due<=today()).forEach(m=>due.push(`m:${m.id}`));db.reminders.filter(r=>!r.seen&&validDateTime(r.at)&&new Date(r.at).getTime()<=now).forEach(r=>due.push(`r:${r.id}`));const keys=due.sort().join('|');if(keys&&keys!==lastAlarmKeys){lastAlarmKeys=keys;lastAlarmAt=0}if(keys&&now-lastAlarmAt>=60000){playAlarm();lastAlarmAt=now}}
document.addEventListener('pointerdown',unlockAlarmAudio,{passive:true});document.addEventListener('keydown',unlockAlarmAudio);setInterval(checkDueAlarms,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkDueAlarms();renderAlerts()}});
function renderArchive(){const q=normalizeRabbitLookup($('archiveSearch')?.value||'');const rows=db.rabbits.filter(r=>r.archived&&[r.name,r.id,...(r.previousIds||[]),r.cage,r.archiveReason,r.archiveDate,r.archiveSaleId].some(v=>normalizeRabbitLookup(v).includes(q)));$('archiveList').innerHTML=rows.length?rows.map(r=>{const sale=r.archiveSaleId?db.sales.find(s=>s.id===r.archiveSaleId):null;const saleInfo=sale?` · مبلغ البيع المسجل: ${esc(sale.amount)} · تاريخ البيع: ${esc(formatDate(sale.date))}`:'';const purchaseInfo=r.archiveReason==='تم إرجاعه للمورّد'?` · استرداد شراء: ${esc(r.returnedPurchaseAmount??'—')} · تاريخ الإرجاع: ${esc(formatDate(r.purchaseReturnDate||r.archiveDate))}`:'';const restore=r.archiveReason==='تم إرجاعه للمورّد'?'':`<button class="small-btn" data-restore="${r.id}">إرجاع للقطيع</button>`;return `<article class="rabbit-card"><div><h3>${esc(r.id)}</h3><div class="muted">${esc(r.archiveReason||'مؤرشف')} · ${esc(r.archivedAt||'')} · القفص السابق ${esc(r.cageBeforeArchive||r.cage||'—')}${saleInfo}${purchaseInfo}</div></div>${restore}</article>`}).join(''):'<div class="empty">الأرشيف فارغ.</div>'}
function updateRabbitAge(){const birth=normalizeDateInput($('rabbitBirth').value);$('rabbitAge').value=birth?ageAtDate(birth,today()):''}
$('rabbitBirth').addEventListener('change',updateRabbitAge);
function openRabbit(r){$('dialogTitle').textContent=r?'تعديل سجل الأرنب':'إضافة أرنب';$('rabbitId').value=r?.id||'';$('rabbitDisplayId').value=r?.id||'سيُنشأ تلقائياً عند الحفظ';$('rabbitName').value=r?.name||'';$('rabbitSex').value=r?.sex||'غير محدد';$('rabbitBreed').value=r?.breed||'';$('rabbitCage').value=r?.cage||'';setDateFieldValue($('rabbitBirth'),r?.birth||'');$('rabbitNotes').value=r?.notes||'';updateRabbitAge();showAppDialog($('rabbitDialog'))}
function calculateWeightChange(previous,current){if(!previous||!current)return null;const days=Math.round((new Date(current.date+'T12:00:00')-new Date(previous.date+'T12:00:00'))/86400000),diff=Number(current.value)-Number(previous.value);return {days,diff,gramsPerDay:days>0?diff/days:null}}
function detail(r){$('detailTitle').textContent=`سجل ${r.id}`;
 const linkedPurchase=r.purchaseFinanceId?db.expenses.find(x=>x.id===r.purchaseFinanceId&&x.kind==='purchase'):null;
 const cages=(r.cageHistory||[]).slice().reverse().map(x=>`<div class="detail-row">${esc(formatDate(x.date))}: من القفص ${esc(x.from||'—')} إلى ${esc(x.to||'—')}</div>`).join('')||'<p class="muted">لا توجد انتقالات أقفاص.</p>';

 const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father);
 const children=db.rabbits.filter(x=>x.parentIds?.mother===r.id||x.parentIds?.father===r.id);
 const family=`<div class="detail-row"><b>النسب:</b> الأم ${esc(mother?.id||'غير مسجلة')} · الأب ${esc(father?.id||'غير مسجل')}</div>`;
 const offspring=children.length?children.map(x=>`<div class="detail-row">${esc(x.id)} · ${esc(x.birth?formatDate(x.birth):'تاريخ الميلاد غير مسجل')}</div>`).join(''):'<p class="muted">لا توجد سجلات صغار مرتبطة بهذا الأرنب.</p>';
 const matingHistory=db.matings.filter(m=>m.female===r.id||m.male===r.id).slice().reverse().map(m=>{const partner=db.rabbits.find(x=>x.id===(m.female===r.id?m.male:m.female));return `<div class="detail-row">${esc(formatDate(m.date))} · الطرف الآخر: ${esc(partner?.id||'غير محدد')} · الموعد المتوقع: ${esc(formatDate(m.due))} · النتيجة: ${esc(m.outcome||(m.done?'مكتمل':'بانتظار الفحص'))}</div>`}).join('')||'<p class="muted">لا يوجد سجل تزاوج مرتبط.</p>';
 const birthHistory=(r.birthHistory||[]).slice().reverse().map(x=>`<div class="detail-row">${esc(formatDate(x.date))} · ${Number(x.count)||0} مولود</div>`).join('')||'<p class="muted">لا يوجد سجل ولادات مسجل لهذا الأرنب.</p>';
 $('detailContent').innerHTML=`<div class="detail-row"><b>المعرّف:</b> ${esc(r.id)}${r.previousIds?.length?` · المعرّفات السابقة: ${r.previousIds.map(esc).join('، ')}`:''} · <b>الجنس:</b> ${esc(r.sex)}</div><div class="detail-row"><b>السلالة:</b> ${esc(r.breed||'—')} · <b>القفص الحالي:</b> ${esc(r.cage||'—')}</div><div class="detail-row"><b>تاريخ الميلاد:</b> ${esc(r.birth?formatDate(r.birth):'—')} · <b>العمر:</b> ${age(r.birth)}</div><div class="detail-row"><b>ملاحظات:</b> ${esc(r.notes||'—')}</div>${family}<h3>سجل التزاوج</h3>${matingHistory}<h3>سجل الولادات</h3>${birthHistory}<h3>الصغار المرتبطون</h3>${offspring}${r.litterId?`<form id="weanForm" class="form-card"><label>تاريخ الفطام الفعلي<input id="weanDate" type="date" lang="ar-EG" value="${esc(r.weaningDate||'')}"></label><button class="small-btn">حفظ تاريخ الفطام</button></form>`:''}
 <h3>نقل القفص</h3><form id="cageForm" class="form-card"><label>رقم القفص الجديد<input id="newCage" required value="${esc(r.cage||'')}"></label><label>تاريخ النقل<input id="cageDate" type="date" lang="ar-EG" value="${today()}" required></label><button class="primary" type="submit">حفظ النقل</button></form>${cages}

  ${linkedPurchase&&!r.archived?`<button id="returnPurchasedRabbit" class="small-btn" type="button">إرجاع للمورّد واسترداد المبلغ</button>`:''}<button id="archiveRabbit" class="small-btn" type="button">أرشفة الأرنب</button>`;
 showAppDialog($('detailDialog'));
 if($('weanForm'))$('weanForm').onsubmit=e=>{e.preventDefault();const date=$('weanDate').value;if(date&&(!validDate(date)||date>today()||date<r.birth)){alert('تاريخ الفطام يجب أن يكون صحيحاً بين تاريخ الميلاد واليوم.');return}r.weaningDate=date||null;if(save())detail(r)};
 $('cageForm').onsubmit=e=>{e.preventDefault();const next=normalizeCageId($('newCage').value),date=normalizeDateInput($('cageDate').value);if(!next||!validDate(date)||date>today()){alert('أدخل رقم قفص وتاريخ نقل صحيحاً ليس في المستقبل.');return}if(next!==String(r.cage||'')){r.cageHistory ||= [];r.cageHistory.push({from:r.cage||'',to:next,date});r.cage=next;if(save())detail(r)}else detail(r)};
 if(linkedPurchase&&!r.archived)$('returnPurchasedRabbit').onclick=()=>{const ids=Array.isArray(linkedPurchase.rabbitIds)&&linkedPurchase.rabbitIds.length?linkedPurchase.rabbitIds:[linkedPurchase.rabbitId||r.id];const targets=ids.map(id=>db.rabbits.find(x=>x.id===id&&x.purchaseFinanceId===linkedPurchase.id&&!x.archived));if(targets.some(x=>!x)||targets.length!==ids.length){alert('تعذر التحقق من جميع الأرانب المرتبطة بالشراء؛ لم تُنفذ عملية الإرجاع.');return}if(!confirmVoiceAction(transcript,`إرجاع ${targets.length} أرنباً للمورّد واسترداد مبلغ الشراء ${Number(linkedPurchase.amount).toFixed(2)}؟ ستُحذف حركة الشراء من المصروفات وتُنقل السجلات إلى الأرشيف.`))return;targets.forEach(item=>{item.archived=true;item.archiveReason='تم إرجاعه للمورّد';item.statusBeforeArchive=item.status;item.status='تم إرجاعه للمورّد';item.archivedAt=today();item.archiveDate=today();item.cageBeforeArchive=item.cage;item.cage='';item.returnedPurchaseAmount=Number(linkedPurchase.amount);item.purchaseReturnDate=today();delete item.purchaseFinanceId;delete item.purchaseDate});db.expenses=db.expenses.filter(x=>x.id!==linkedPurchase.id);if(save())closeAppDialog($('detailDialog'))};
 $('archiveRabbit').onclick=()=>{const reason=prompt('اكتب سبب الأرشفة فقط: تم بيعه أو نافق','تم بيعه');if(reason===null)return;const value=reason.trim();if(!['تم بيعه','نافق'].includes(value)){alert('الأرشفة مسموحة فقط عند البيع أو النفوق.');return}r.archived=true;cancelPendingMatingsForRabbit(r,value,today());r.archiveReason=value;r.statusBeforeArchive=r.status;r.status=value;r.archivedAt=today();r.archiveDate=today();r.cageBeforeArchive=r.cage;r.cage='';if(save())closeAppDialog($('detailDialog'))}}
function activateTab(name){const isHome=String(name)==='home';const target=isHome?$('homePanel'):document.getElementById(String(name)+'Panel');if(!target){showRuntimeError('القسم المطلوب غير موجود: '+name);return false}document.querySelectorAll('.tab').forEach(button=>{const active=button.dataset.tab===String(name);button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active))});document.querySelectorAll('main .panel, #homePanel').forEach(panel=>panel.classList.toggle('hidden',panel!==target));target.classList.remove('hidden');target.scrollIntoView({behavior:'smooth',block:'start'});return true}
// Section navigation uses the existing main dashboard navigation.

function activateSummary(card){const kind=card.dataset.summary;if(kind==='due'){activateTab('breeding');return}summaryFilter=['all','female','male','kits'].includes(kind)?kind:'all';$('searchInput').value='';activateTab('rabbits');render()}
document.querySelector('.summary-grid[aria-label="ملخص المزرعة"]').addEventListener('click',e=>{const card=e.target.closest('[data-summary]');if(card)activateSummary(card)});
document.querySelector('.summary-grid[aria-label="ملخص المزرعة"]').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-summary]')){e.preventDefault();activateSummary(e.target)}});
$('searchSummary').onclick=e=>{const b=e.target.closest('[data-search-detail]');if(b){const rabbit=db.rabbits.find(r=>r.id===b.dataset.searchDetail);if(rabbit)detail(rabbit)}};
function updatePurchaseRabbitId(){$('purchaseRabbitIdPreview').value='سيُحجز الرقم الآمن عند تأكيد الشراء'} $('financeType').onchange=()=>{const type=$('financeType').value;$('purchaseFields').classList.toggle('hidden',type!=='purchase');$('saleFields').classList.toggle('hidden',type!=='sale');$('saleRabbitIds').required=type==='sale';if(type==='purchase'){updatePurchaseRabbitId();updatePurchaseRabbitAge()}};$('purchaseRabbitSex').onchange=updatePurchaseRabbitId;
function updatePurchaseRabbitAge(){const birth=normalizeDateInput($('purchaseRabbitBirth').value),purchase=normalizeDateInput($('financeDate').value);$('purchaseRabbitAge').value=birth&&purchase?ageAtDate(birth,purchase):''}
$('purchaseRabbitBirth').onchange=updatePurchaseRabbitAge;$('financeDate').addEventListener('change',updatePurchaseRabbitAge);$('addRabbitBtn').onclick=()=>openRabbit();$('closeDialog').onclick=()=>closeAppDialog($('rabbitDialog'));$('closeDetail').onclick=()=>closeAppDialog($('detailDialog'));$('searchInput').oninput=render;$('archiveSearch').oninput=renderArchive;
$('rabbitForm').onsubmit=async e=>{e.preventDefault();const rid=$('rabbitId').value;const data={name:'',sex:$('rabbitSex').value,breed:$('rabbitBreed').value.trim(),cage:normalizeCageId($('rabbitCage').value),birth:normalizeDateInput($('rabbitBirth').value),notes:$('rabbitNotes').value.trim()};if(data.birth&&(!validDate(data.birth)||data.birth>today())){alert('تاريخ الميلاد يجب أن يكون صحيحاً وليس في المستقبل.');return}if(rid){const r=db.rabbits.find(x=>x.id===rid);if(!r){alert('لم أجد سجل الأرنب المطلوب؛ لم يتم الحفظ.');return}if(String(r.cage||'')!==data.cage){r.cageHistory ||= [];r.cageHistory.push({from:r.cage||'',to:data.cage,date:today()})}const desiredPrefix=data.sex==='ذكر'?'M':data.sex==='أنثى'?'F':'B',currentPrefix=/^([MFB])/.exec(r.id)?.[1];if(data.sex!=='غير محدد'&&(currentPrefix==='B'||currentPrefix!==desiredPrefix)){let nextId;try{nextId=(await allocateRabbitIds(desiredPrefix,1))[0]}catch(error){alert('تعذر حجز رقم التحويل: '+(error.message||'خطأ غير معروف')+'. بقي سجل الأرنب كما هو.');return}if(idWasUsed(nextId)){alert('الرقم المحجوز مستخدم محلياً؛ لم يتغير سجل الأرنب.');return}r.previousIds=[...(r.previousIds||[]),r.id];replaceRabbitId(r.id,nextId);r.id=nextId;r.idAssignedAt=new Date().toISOString();data.name=nextId}else data.name=r.name||r.id;Object.assign(r,data)}else{const prefix=data.sex==='ذكر'?'M':data.sex==='أنثى'?'F':'B';let id;try{id=(await allocateRabbitIds(prefix,1))[0]}catch(error){alert('تعذر حجز رقم أرنب آمن: '+(error.message||'خطأ غير معروف')+'. لم يُحفظ السجل.');return}if(idWasUsed(id)){alert('الرقم المحجوز مستخدم في السجل المحلي؛ أوقفنا الإضافة دون حفظ.');return}data.name=id;const createdAt=new Date().toISOString();db.rabbits.push({id,syncId:MazraatiSharedSync.createRabbitSyncId(),...data,status:'سليم',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt,idAssignedAt:createdAt})}closeAppDialog($('rabbitDialog'));save()};
$('rabbitList').onclick=e=>{const edit=e.target.closest('[data-edit]'),det=e.target.closest('[data-detail]');if(edit)openRabbit(db.rabbits.find(r=>r.id===edit.dataset.edit));if(det)detail(db.rabbits.find(r=>r.id===det.dataset.detail))};
$('femaleProduction').onclick=e=>{const b=e.target.closest('[data-female-detail]');if(!b)return;const mother=db.rabbits.find(r=>r.id===b.dataset.femaleDetail&&!r.archived&&r.sex==='أنثى');if(mother)detail(mother)};
$('archiveList').onclick=e=>{const b=e.target.closest('[data-restore]');if(!b)return;const r=db.rabbits.find(x=>x.id===b.dataset.restore);if(!r||!r.archived)return;const sale=r.archiveSaleId?db.sales.find(x=>x.id===r.archiveSaleId):null;const ids=sale&&Array.isArray(sale.rabbitIds)&&sale.rabbitIds.length?sale.rabbitIds:[r.id];const targets=ids.map(id=>db.rabbits.find(x=>x.id===id&&x.archived)).filter(Boolean);const message=sale?`هذا الأرنب جزء من عملية بيع جماعية. استعادة ${targets.length} أرنباً وإلغاء حركة البيع بقيمة ${sale.amount}؟`:'استعادة السجل المؤرشف إلى الأرانب النشطة؟';if(!confirm(message))return;if(sale)db.sales=db.sales.filter(x=>x.id!==sale.id);targets.forEach(item=>{item.archived=false;item.archivedAt=null;item.archiveReason='';item.status=item.statusBeforeArchive||'سليم';delete item.statusBeforeArchive;if(!item.cage)item.cage=item.cageBeforeArchive||'';delete item.cageBeforeArchive;delete item.archiveSaleId;delete item.archiveDate});save()};
$('seedDemoBtn').onclick=async()=>{
 if(!confirm('سيتم فحص السجل الحالي. إذا كان هو سجل التجربة القديم (50 أرنباً)، سينقله التطبيق كما هو إلى مساحة التجربة، ثم يضع سجل المزرعة الحقيقي في مساحة مستقلة. لن تُحذف بيانات التجربة. هل تريد المتابعة؟'))return;
 try{
  const response=await fetch('data/loay-real-herd-2026.json',{cache:'no-store'});
  if(!response.ok)throw Error('تعذر الوصول إلى ملف سجل المزرعة');
  const imported=normalizeImported(await response.json());
  if(imported.rabbits.length!==28||imported.matings.length!==9||imported.litters.length!==7)throw Error('عدد سجل ملف المزرعة لا يطابق النسخة التي تمت مراجعتها');
  const currentRaw=localStorage.getItem(REAL_DATA_KEY);
  if(currentRaw){
   const current=JSON.parse(currentRaw);
   const legacyTrial=Array.isArray(current.rabbits)&&current.rabbits.length===50&&Array.isArray(current.matings)&&current.matings.length===11&&Array.isArray(current.litters)&&current.litters.length===6&&Array.isArray(current.expenses)&&current.expenses.length===8&&Array.isArray(current.sales)&&current.sales.length===9;
   if(legacyTrial){
    DATA_MODE.migrateLegacyDemo(localStorage,current,imported);
    location.reload();
    return;
   }
   if(IS_DEMO_MODE){
    if(localStorage.getItem(REAL_DATA_KEY)){DATA_MODE.setMode(localStorage,'real');location.reload();return;}
   }
   alert('السجل الحالي لا يطابق سجل التجربة القديم، لذلك لم أستبدله. لم تُمس أي بيانات.');
   return;
  }
  localStorage.setItem(REAL_DATA_KEY,JSON.stringify(imported));
  if(localStorage.getItem(REAL_DATA_KEY)!==JSON.stringify(imported))throw Error('تعذر التحقق من حفظ السجل الحقيقي');
  DATA_MODE.setMode(localStorage,'real');
  location.reload();
 }catch(error){console.error('real-herd-migration-failed',error);alert('تعذر فصل السجلين أو التحقق منهما. لم يُحذف أي سجل. '+(error.message||''));}
};
$('demoHerdBtn').textContent=IS_DEMO_MODE?'العودة إلى السجل الحقيقي':'التبديل إلى السجل التجريبي';
$('dataModeStatus').textContent=IS_DEMO_MODE?'السجل الحالي: تجريبي (50 أرنباً)':'السجل الحالي: حقيقي';
$('dataModeToggleTop').textContent=IS_DEMO_MODE?'العودة للسجل الحقيقي':'فتح السجل التجريبي';
$('dataModeToggleTop').setAttribute('aria-label',IS_DEMO_MODE?'العودة إلى السجل الحقيقي':'فتح السجل التجريبي الذي يحتوي 50 أرنباً');
$('dataModeToggleTop').onclick=()=>$('demoHerdBtn').click();
$('demoHerdBtn').onclick=async()=>{
 if(IS_DEMO_MODE){
  if(!confirm('ستعود إلى بيانات مزرعتك الحقيقية. ستبقى بيانات التجربة محفوظة في مساحة منفصلة ولن تُدمج معها. هل تريد المتابعة؟'))return;
  try{DATA_MODE.setMode(localStorage,'real');location.reload()}catch(error){alert('تعذر تبديل مساحة البيانات. لم تتغير السجلات.');console.error('data-mode-switch',error)}
  return;
 }
 if(!confirm('سيتم فتح بيئة تجريبية مستقلة تحتوي 50 أرنباً. بيانات مزرعتك الحقيقية ستبقى محفوظة كما هي ولن تختلط ببيانات التجربة. هل تريد المتابعة؟'))return;
 try{
  let imported;
  const savedDemo=localStorage.getItem(DEMO_DATA_KEY);
  if(savedDemo){
   imported=normalizeImported(JSON.parse(savedDemo));
  }else{
   const demoUrl=new URL('./test-data/herd-50-demo.json',document.baseURI).toString();
   const response=await fetch(demoUrl,{cache:'no-store'});
   if(!response.ok)throw Error('تعذر الوصول إلى ملف بيانات التجربة');
   imported=normalizeImported(await response.json());
  }
  if(imported.rabbits.length!==50||imported.matings.length!==11||imported.litters.length!==6||imported.expenses.length!==8||imported.sales.length!==9)throw Error('بيانات التجربة لا تطابق الأعداد المعتمدة');
  localStorage.setItem(DEMO_DATA_KEY,JSON.stringify(imported));
  DATA_MODE.setMode(localStorage,'demo');
  location.reload();
 }catch(error){console.error('demo-herd-load-failed',error);alert('تعذر تحميل بيانات التجربة أو التحقق منها: '+(error.message||'خطأ غير معروف')+'. بيانات مزرعتك الحقيقية لم تتغير.');}
};
setDateFieldValue($('farmWeightDate'),today());
$('farmWeightRabbit').onchange=()=>{const r=db.rabbits.find(x=>x.id===$('farmWeightRabbit').value&&!x.archived);$('farmWeightCage').value=r?String(r.cage||''):'';};
$('farmWeightSearch').oninput=renderWeights;
$('farmWeightForm').onsubmit=e=>{e.preventDefault();const r=db.rabbits.find(x=>x.id===$('farmWeightRabbit').value&&!x.archived),value=Number($('farmWeightValue').value),date=normalizeDateInput($('farmWeightDate').value),cage=normalizeCageId($('farmWeightCage').value);if(!r||!Number.isFinite(value)||value<=0||!validDate(date)||date>today()||!cage){alert('اختر أرنباً نشطاً، وأدخل الوزن ورقم القفص وتاريخاً صحيحاً ليس في المستقبل.');return}const oldCage=String(r.cage||'').trim();if(oldCage!==cage){r.cageHistory||=[];r.cageHistory.push({from:oldCage,to:cage,date});r.cage=cage;}r.weights||=[];r.weights.push({value,date,cage});r.weights.sort((a,b)=>a.date.localeCompare(b.date));if(save()){$('farmWeightValue').value='';$('farmWeightDate').value=today();$('farmWeightCage').value=r.cage||cage;alert(oldCage!==cage?'تم حفظ الوزن وتحديث القفص مع تسجيل حركة النقل.':'تم حفظ قياس الوزن في سجل الأرنب.')}};
$('farmWeightList').onclick=e=>{const b=e.target.closest('[data-weight-rabbit]');if(b){const r=db.rabbits.find(x=>x.id===b.dataset.weightRabbit);if(r)detail(r)}};
setDateFieldValue($('matingDate'),today());$('matingForm').onsubmit=e=>{e.preventDefault();const female=$('matingFemale').value,male=$('matingMale').value,date=normalizeDateInput($('matingDate').value),error=matingValidation(female,male,date,db.rabbits,db.matings);if(error){alert(error);return}const existing=findReplaceableMating(female,db.matings),due=dateAdd(date,30);if(existing){if(!confirm(`لدى هذه الأنثى سجل تزاوج سابق بتاريخ ${formatDate(existing.date)}. هل أنت متأكد من استبدال تاريخ التزاوج القديم بتاريخ ${formatDate(date)}؟`))return;existing.history||=[];existing.history.push({date:existing.date,due:existing.due,male:existing.male||'',outcome:existing.outcome||'بانتظار الفحص',done:Boolean(existing.done),changedAt:today(),reason:'استبدال بمحاولة تزاوج جديدة'});existing.date=date;existing.due=due;existing.male=male;existing.done=false;existing.outcome='بانتظار الفحص';existing.seen=false;delete existing.closedAt;delete existing.actualBirth;delete existing.litterId;if(save())alert('تم استبدال سجل التزاوج السابق وحساب موعد الولادة المتوقع الجديد.');return}db.matings.push({id:uid(),female,male,date,due,done:false,outcome:'بانتظار الفحص',history:[]});if(save())alert('تم حفظ التزاوج وحساب موعد الولادة المتوقع.')};
$('matingFemale').addEventListener('change',renderBirths);
$('kitList').addEventListener('click',e=>{const b=e.target.closest('[data-kit-edit]');if(b){const rabbit=db.rabbits.find(r=>r.id===b.dataset.kitEdit);if(rabbit)openRabbit(rabbit)}});
let dateEditTarget=null;
function openDateEditor(target){
 dateEditTarget=target;
 const isBirth=target.type==='birth';
 $('dateEditTitle').textContent=isBirth?'تعديل تاريخ الولادة':'تعديل تاريخ التزاوج';
 $('dateEditLabelText').textContent=isBirth?'تاريخ الولادة':'تاريخ التزاوج';
 setDateFieldValue($('dateEditInput'),target.date||today());
 showAppDialog($('dateEditDialog'));
}
function openMatingDateEditor(matingId){
 const m=db.matings.find(x=>x.id===matingId);if(!m)return;
 const l=db.litters.find(x=>x.matingId===m.id||x.id===m.litterId);
 openDateEditor(l?{type:'birth',matingId:m.id,litterId:l.id,date:m.actualBirth||l.date}:{type:'mating',matingId:m.id,date:m.date});
}
function openLitterDateEditor(litterId){
 const l=db.litters.find(x=>x.id===litterId);if(!l)return;
 const m=db.matings.find(x=>x.id===l.matingId||x.litterId===l.id);
 if(!m){alert('لم أجد سجل التزاوج المرتبط؛ لم يتم تعديل التاريخ.');return;}
 openDateEditor({type:'birth',matingId:m.id,litterId:l.id,date:m.actualBirth||l.date});
}
function applyLitterBirthDate(l,date){
 const mating=db.matings.find(m=>m.id===l.matingId||m.litterId===l.id);
 if(!mating){alert('سجل التزاوج المرتبط غير موجود؛ لم يتم تعديل التاريخ.');return false;}
 if(!validDate(date)||date>today()||date<mating.date){alert('تاريخ الولادة يجب أن يكون صحيحاً بين تاريخ التزاوج واليوم.');return false;}
 if(hasBirthInMonth(l.mother,date,db.litters,db.rabbits,l.id,l.date)){alert('يوجد سجل ولادة آخر لهذه الأنثى في الشهر نفسه؛ لم يتم تعديل التاريخ.');return false;}
 const oldDate=l.date,oldCount=l.count,mother=db.rabbits.find(r=>r.id===l.mother);
 l.date=date;
 db.rabbits.filter(r=>r.litterId===l.id).forEach(r=>r.birth=date);
 mating.actualBirth=date;mating.done=true;mating.litterId=l.id;mating.outcome='تمت الولادة';
 if(mother){
  mother.birthHistory||=[];
  const h=mother.birthHistory.find(x=>x.litterId===l.id)||mother.birthHistory.find(x=>!x.litterId&&x.date===oldDate&&Number(x.count)===Number(oldCount));
  if(h){h.date=date;h.count=oldCount;h.litterId=l.id}else mother.birthHistory.push({date,count:oldCount,litterId:l.id});
  mother.lastBirth=(mother.birthHistory||[]).map(x=>x.date).filter(validDate).sort().at(-1)||null;
 }
 return true;
}
$('dateEditForm').onsubmit=e=>{
 e.preventDefault();
 const target=dateEditTarget,entered=$('dateEditInput').value,date=normalizeDateInput(entered);
 if(!target){alert('لم يتم تحديد السجل المطلوب تعديله.');return;}
 if(!validDate(date)||date>today()){alert('أدخل تاريخاً صحيحاً ليس في المستقبل.');return;}
 if(target.type==='mating'){
  const m=db.matings.find(x=>x.id===target.matingId);if(!m)return;
  if(date===m.date){closeAppDialog($('dateEditDialog'));dateEditTarget=null;return;}
  try{const due=dateAdd(date,30);m.history||=[];m.history.push({date:m.date,due:m.due,changedAt:today()});m.date=date;m.due=due;m.seen=false;}
  catch{alert('تاريخ التزاوج غير صالح.');return;}
 }else{
  const l=db.litters.find(x=>x.id===target.litterId);if(!l)return;
  if(!applyLitterBirthDate(l,date))return;
 }
 if(save()){closeAppDialog($('dateEditDialog'));dateEditTarget=null;}
};
$('closeDateEdit').onclick=()=>{closeAppDialog($('dateEditDialog'));dateEditTarget=null};
$('matingList').onclick=e=>{const b=e.target.closest('[data-edit-mating]');if(!b)return;const m=db.matings.find(x=>x.id===b.dataset.editMating);if(m)openMatingDateEditor(m.id)};
$('litterList').addEventListener('click',async e=>{
 const dateEdit=e.target.closest('[data-litter-date-edit]');
 if(dateEdit){openLitterDateEditor(dateEdit.dataset.litterDateEdit);return;}
 const edit=e.target.closest('[data-litter-edit]');
 if(!edit)return;
 const l=db.litters.find(x=>x.id===edit.dataset.litterEdit);if(!l)return;
 const countText=prompt('عدد الخلفة الجديد:',String(l.count));if(countText===null)return;
 const count=Number(countText),kits=db.rabbits.filter(r=>r.litterId===l.id);
 if(!Number.isInteger(count)||count<1||count>30){alert('عدد الخلفة يجب أن يكون من 1 إلى 30. لم يتم التعديل.');return;}
 if(count<kits.length){alert(`لا يمكن تخفيض العدد إلى ${count}؛ يوجد بالفعل ${kits.length} سجلاً فردياً للصغار. لم تُحذف أي أرانب.`);return;}
 let kitIds=[];
 if(count>kits.length){try{kitIds=await allocateRabbitIds('B',count-kits.length)}catch(error){alert('تعذر حجز أرقام الصغار الإضافيين: '+(error.message||'خطأ غير معروف')+'. لم يتغير سجل الولادة.');return}if(kitIds.some(id=>idWasUsed(id))){alert('تعارض رقم محجوز مع سجل محلي؛ لم يتغير سجل الولادة.');return}}
 const oldDate=l.date,oldCount=l.count,mother=db.rabbits.find(r=>r.id===l.mother);
 for(let i=kits.length;i<count;i++){
  const kitId=kitIds[i-kits.length];
  db.rabbits.push({id:kitId,syncId:MazraatiSharedSync.createRabbitSyncId(),name:kitId,sex:'غير محدد',status:'سليم',breed:mother?.breed||'',cage:mother?.cage||'',birth:l.date,notes:'مولود جديد',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId:l.id,parentIds:{mother:l.mother,father:l.father},weaningDate:null});
 }
 l.count=count;
 if(mother){
  mother.birthHistory||=[];
  const h=mother.birthHistory.find(x=>x.litterId===l.id)||mother.birthHistory.find(x=>!x.litterId&&x.date===oldDate&&Number(x.count)===Number(oldCount));
  if(h){h.count=count;h.litterId=l.id}else mother.birthHistory.push({date:l.date,count,litterId:l.id});
 }
 if(save())alert('تم تحديث عدد الخلفة مع الحفاظ على سجلات الصغار الموجودة.');
});
setDateFieldValue($('birthDate'),today());setDateFieldValue($('financeDate'),today());
$('birthForm').onsubmit=async e=>{e.preventDefault();const mating=db.matings.find(m=>m.id===$('birthMating').value);if(!mating||mating.done||db.litters.some(l=>l.matingId===mating.id||l.id===mating.litterId)){alert('سجل التزاوج غير متاح أو سبق تسجيل ولادته؛ لم يُنشأ سجل مكرر.');renderBirths();return}const date=$('birthDate').value,count=Number($('birthCount').value);if(!validDate(date)||date>today()||date<mating.date||!Number.isInteger(count)||count<1||count>30){alert('أدخل تاريخ ولادة صحيحاً بين تاريخ التزاوج واليوم، وعدداً صحيحاً من 1 إلى 30.');return}const mother=db.rabbits.find(r=>r.id===mating.female),father=mating.male?db.rabbits.find(r=>r.id===mating.male):null;if(!mother||mother.archived||mother.sex!=='أنثى'||!mating.male||!father||father.archived||father.sex!=='ذكر'){alert('يجب ربط الولادة بأم نشطة وأب ذكر نشط؛ لم تُسجل الولادة.');return}if(hasBirthInMonth(mating.female,date,db.litters,db.rabbits)){alert('تم تسجيل ولادة لهذه الأنثى في هذا الشهر؛ لا يمكن تسجيل ولادة ثانية. راجع سجل الولادات قبل المتابعة.');return}let kitIds;try{kitIds=await allocateRabbitIds('B',count)}catch(error){alert('تعذر حجز أرقام الصغار: '+(error.message||'خطأ غير معروف')+'. لم تُسجل الولادة ولم تُنشأ سجلات.');return}if(kitIds.some(id=>idWasUsed(id))){alert('تعارض رقم محجوز مع سجل محلي؛ أوقفنا تسجيل الولادة دون حفظ.');return}const litterId=uid();const litter={id:litterId,matingId:mating.id,mother:mating.female,father:mating.male,date,count};db.litters.push(litter);for(let i=1;i<=count;i++){const kitId=kitIds[i-1];db.rabbits.push({id:kitId,syncId:MazraatiSharedSync.createRabbitSyncId(),name:kitId,sex:'غير محدد',status:'سليم',breed:mother.breed||'',cage:mother.cage||'',birth:date,notes:'مولود جديد',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId,parentIds:{mother:mating.female,father:mating.male},weaningDate:null})}mating.done=true;mating.outcome='تمت الولادة';mating.actualBirth=date;mating.litterId=litterId;mother.birthHistory ||= [];mother.birthHistory.push({date,count,litterId});mother.lastBirth=date;if(!save())return;alert(`تم تسجيل الولادة وإنشاء ${count} سجلاً فردياً للصغار.`);$('birthForm').reset();setDateFieldValue($('birthDate'),today());renderBirths()};
function parseFinanceRabbitIds(value){return String(value||'').split(/[,،;؛\s]+/).map(x=>x.trim().toUpperCase()).filter(Boolean)}
function restoreSaleRabbit(r){r.archived=false;r.archivedAt=null;r.archiveReason='';r.status=r.statusBeforeArchive||'سليم';delete r.statusBeforeArchive;if(!r.cage)r.cage=r.cageBeforeArchive||'';delete r.cageBeforeArchive;delete r.archiveSaleId;delete r.archiveDate}
function editFinanceRecord(item,kind){
  const isSale=kind==='sale'||kind==='legacy-sale',isLegacySale=kind==='legacy-sale',isPurchase=!isSale&&item.kind==='purchase';
  const linked=(isSale&&!isLegacySale)||isPurchase;
  const ids=isSale?(Array.isArray(item.rabbitIds)?item.rabbitIds:(item.rabbitId?[item.rabbitId]:[])):(isPurchase?(Array.isArray(item.rabbitIds)?item.rabbitIds:(item.rabbitId?[item.rabbitId]:[])):[]);
  $('financeEditId').value=item.id;
  $('financeEditKind').value=kind;
  $('financeEditAmount').value=String(item.amount??'');
  $('financeEditDate').value=normalizeDateInput(item.date)||'';
  $('financeEditNotes').value=item.notes||'';
  $('financeEditRabbitIds').value=ids.join('، ');
  $('financeEditRabbitIdsWrap').classList.toggle('hidden',!linked);
  $('financeEditRabbitIdsLabel').textContent=isSale?'أرقام الأرانب المباعة':'أرقام الأرانب المشتراة';
  showAppDialog($('financeEditDialog'));
 }
 $('financeEditForm').onsubmit=e=>{
  e.preventDefault();
  const kind=$('financeEditKind').value,isLegacySale=kind==='legacy-sale',list=kind==='sale'?db.sales:db.expenses,item=list.find(x=>x.id===$('financeEditId').value);
  if(!item){alert('لم أجد الحركة المالية المطلوبة؛ لم يتم الحفظ.');return}
  const isSale=kind==='sale'||isLegacySale,isPurchase=!isSale&&item.kind==='purchase',linked=(isSale&&!isLegacySale)||isPurchase;
  const n=Number($('financeEditAmount').value),d=normalizeDateInput($('financeEditDate').value),notes=$('financeEditNotes').value.trim();
  if(!Number.isFinite(n)||n<=0||!validFinanceDate(d)){alert('تحقق من المبلغ والتاريخ؛ لم يتم التعديل.');return}
  const oldIds=linked?(Array.isArray(item.rabbitIds)?item.rabbitIds:(item.rabbitId?[item.rabbitId]:[])):[];
  let nextIds=oldIds.slice();
  if(linked){
   nextIds=parseFinanceRabbitIds($('financeEditRabbitIds').value);
   if(!nextIds.length||new Set(nextIds).size!==nextIds.length){alert('أدخل أرقام أرانب صحيحة دون تكرار؛ لم يتم التعديل.');return}
   if(isPurchase){
    if(nextIds.some(id=>! /^[MFB]\d+$/.test(id))||nextIds.some(id=>!oldIds.includes(id)&&idWasUsed(id))){alert('رقم الشراء الجديد غير صالح أو مستخدم سابقاً. لم يتم التعديل.');return}
   }else{
    const selected=nextIds.map(findRabbitByInputId);
    if(selected.some((rabbit,i)=>!rabbit||selected.indexOf(rabbit)!==i||(!oldIds.includes(rabbit.id)&&rabbit.archived)||(oldIds.includes(rabbit.id)&&rabbit.archived&&rabbit.archiveSaleId!==item.id))){alert('يجب أن تكون الأرقام موجودة ونشطة، أو مرتبطة بعملية البيع الحالية فقط. لم يتم التعديل.');return}
    nextIds=selected.map(r=>r.id);
   }
  }
  const confirmText=isLegacySale?'تأكيد تعديل حركة المبيعات القديمة؟':isSale?'تأكيد تعديل البيع إلى '+nextIds.length+' أرنباً ('+nextIds.join('، ')+')؟ ستُحدّث حالة الأرشيف والتاريخ والمبلغ.':isPurchase?'تأكيد تعديل الشراء إلى '+nextIds.length+' أرنباً ('+nextIds.join('، ')+')؟ ستبقى السجلات التي أزلتها محفوظة في القطيع دون ربط بحركة الشراء.':'تأكيد تعديل الحركة المالية؟';
  if(!confirm(confirmText))return;
  if(isSale&&!isLegacySale){
   const nextSet=new Set(nextIds);
   oldIds.filter(id=>!nextSet.has(id)).forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id&&r.archived&&r.archiveSaleId===item.id);if(rabbit)restoreSaleRabbit(rabbit)});
   nextIds.forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id);if(!rabbit.archived){rabbit.archived=true;cancelPendingMatingsForRabbit(rabbit,'تم بيعه',d);rabbit.archiveReason='تم بيعه';rabbit.statusBeforeArchive=rabbit.status;rabbit.status='تم بيعه';rabbit.cageBeforeArchive=rabbit.cage;rabbit.cage='';rabbit.archiveSaleId=item.id}rabbit.archiveDate=d;rabbit.archivedAt=d});
   item.rabbitIds=nextIds;item.rabbitId=nextIds[0];item.item='بيع أرانب: '+nextIds.join('، ');
  }else if(isPurchase){
   const nextSet=new Set(nextIds);
   oldIds.filter(id=>!nextSet.has(id)).forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id&&r.purchaseFinanceId===item.id);if(rabbit){delete rabbit.purchaseFinanceId;delete rabbit.purchaseDate}});
   nextIds.filter(id=>!oldIds.includes(id)).forEach(id=>{const sex=id.startsWith('M')?'ذكر':id.startsWith('F')?'أنثى':'غير محدد';db.rabbits.push({id,syncId:MazraatiSharedSync.createRabbitSyncId(),name:id,sex,status:'سليم',breed:'',cage:'',birth:'',notes:'أُضيف عند تعديل حركة شراء',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),idAssignedAt:new Date().toISOString(),purchaseDate:d,purchaseFinanceId:item.id})});
   nextIds.forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id);if(rabbit){rabbit.purchaseDate=d;rabbit.purchaseFinanceId=item.id}});
   item.rabbitIds=nextIds;item.rabbitId=nextIds[0];item.item='شراء أرانب: '+nextIds.join('، ');
  }else if(isLegacySale)item.item=item.item||'مبيعات قديمة';
  else item.item='مصروف';
  Object.assign(item,{amount:n,date:d,notes});
  if(save())closeAppDialog($('financeEditDialog'));
 };

$('financeList').addEventListener('click',e=>{const edit=e.target.closest('[data-finance-edit]'),del=e.target.closest('[data-finance-delete]');if(del){const list=del.dataset.financeKind==='sale'?db.sales:db.expenses;const i=list.findIndex(x=>x.id===del.dataset.financeDelete);if(i>=0&&(list[i].rabbitIds?.length||list[i].rabbitId)){alert('لا يمكن حذف حركة مرتبطة بسجل أرنب حتى لا ينفصل المال عن الأرشيف أو القطيع. صحّح السجل المرتبط أولاً.');return}if(!confirm('هل تريد حذف هذه الحركة المالية؟'))return;if(i>=0){list.splice(i,1);save()}return}if(edit){const list=edit.dataset.financeKind==='sale'?db.sales:db.expenses;const item=list.find(x=>x.id===edit.dataset.financeEdit);if(!item)return;editFinanceRecord(item,edit.dataset.financeKind)}});
$('financeForm').noValidate=true;$('financeForm').onsubmit=async e=>{e.preventDefault();const type=$('financeType').value;const item={id:uid(),item:type==='sale'?'بيع أرانب':type==='purchase'?'شراء أرانب':'مصروف',amount:Number($('financeAmount').value),date:normalizeDateInput($('financeDate').value),notes:$('financeNotes').value.trim()};if(!Number.isFinite(item.amount)||item.amount<=0||!validFinanceDate(item.date)){alert('تحقق من المبلغ والتاريخ، وأدخل تاريخاً صحيحاً ليس في المستقبل.');return}if(type==='sale'&&!$('saleRabbitIds').value.trim()){alert('أدخل رقم أرنب واحداً على الأقل لإتمام البيع.');return}
 const parseIds=value=>String(value||'').split(/[,،;؛\s]+/).map(x=>x.trim().toUpperCase()).filter(Boolean);
 if(type==='purchase'){
  const sex=$('purchaseRabbitSex').value,birth=$('purchaseRabbitBirth').value,cage=$('purchaseRabbitCage').value.trim(),breed=$('purchaseRabbitBreed').value.trim();
  if(!['ذكر','أنثى','غير محدد'].includes(sex)||(birth&&(!validDate(birth)||birth>item.date))){alert('اختر جنس الأرنب وأدخل تاريخ ميلاد صحيحاً لا يتجاوز تاريخ الشراء.');return}
  const prefix=sex==='ذكر'?'M':sex==='أنثى'?'F':'B';let id;try{id=(await allocateRabbitIds(prefix,1))[0]}catch(error){alert('تعذر حجز رقم الأرنب المشترى: '+(error.message||'خطأ غير معروف')+'. لم يُسجل الشراء.');return}
  if(idWasUsed(id)){alert('الرقم المحجوز مستخدم محلياً؛ لم يُسجل الشراء.');return}
  const ids=[id],message=`تأكيد شراء الأرنب ${id} (${sex}) وإضافته إلى القطيع بسعر ${item.amount}؟`;
  if(!confirm(message))return;
  item.kind='purchase';item.rabbitIds=ids;item.rabbitId=id;item.item='شراء أرنب: '+id;
  db.rabbits.push({id,syncId:MazraatiSharedSync.createRabbitSyncId(),name:id,sex,status:'سليم',breed,cage,birth,notes:'أُضيف عبر عملية شراء',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),idAssignedAt:new Date().toISOString(),purchaseDate:item.date,purchaseFinanceId:item.id});
  db.expenses.push(item);
 }else if(type==='sale'){
  const ids=parseIds($('saleRabbitIds').value);
  if(!ids.length||new Set(ids).size!==ids.length){alert('أدخل رقم أرنب واحداً على الأقل دون تكرار.');return}
  const selected=ids.map(findRabbitByInputId);
  if(selected.some((r,i)=>!r||r.archived||selected.indexOf(r)!==i)){alert('يوجد رقم غير صحيح أو أرنب غير نشط/مؤرشف أو رقم مكرر بصيغة مختلفة. لم يُسجل أي بيع.');return}
  const canonicalIds=selected.map(r=>r.id);
  const message=canonicalIds.length===1?`تأكيد بيع الأرنب ${canonicalIds[0]} بمبلغ ${item.amount}؟ سيُنقل سجله إلى الأرشيف ويُخصم من العدد.`:`تأكيد بيع ${canonicalIds.length} أرانب (${canonicalIds.join('، ')}) بإجمالي ${item.amount}؟ ستُنقل سجلاتها إلى الأرشيف وتُخصم من العدد.`;
  if(!confirm(message))return;
  item.item='بيع أرانب: '+canonicalIds.join('، ');item.rabbitIds=canonicalIds;db.sales.push(item);
  selected.forEach(r=>{r.archived=true;cancelPendingMatingsForRabbit(r,'تم بيعه',item.date);r.archiveReason='تم بيعه';r.statusBeforeArchive=r.status;r.status='تم بيعه';r.archivedAt=item.date;r.archiveDate=item.date;r.archiveSaleId=item.id;r.cageBeforeArchive=r.cage;r.cage=''});
 }else if(type==='expense')db.expenses.push(item);
 if(save()){e.target.reset();setDateFieldValue($('financeDate'),today());$('purchaseFields').classList.add('hidden');$('saleFields').classList.remove('hidden');$('saleRabbitIds').required=true;$('purchaseRabbitSex').value='غير محدد';updatePurchaseRabbitId();$('saleRabbitIds').value='';setDateFieldValue($('purchaseRabbitBirth'),'');$('purchaseRabbitCage').value='';$('purchaseRabbitBreed').value='';}
};
$('reminderForm').onsubmit=e=>{e.preventDefault();const title=$('reminderTitle').value.trim(),at=$('reminderAt').value;if(!title||!validDateTime(at)){alert('أدخل عنواناً وموعداً صحيحاً للتذكير.');return}db.reminders.push({id:uid(),title,at,seen:false});if(save())e.target.reset()};
$('alertList').onclick=e=>{const b=e.target.closest('[data-seen]');if(!b)return;if(b.dataset.kind==='reminder'){const r=db.reminders.find(x=>x.id===b.dataset.seen);if(r)r.seen=true}else{const m=db.matings.find(x=>x.id===b.dataset.seen);if(m)m.seen=true}save()};
$('statsApply').onclick=calculatePeriod;$('femaleBirthSearchBtn').onclick=searchFemaleBirthHistory;$('femaleBirthSearchId').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();searchFemaleBirthHistory()}});$('financeApply').onclick=calculateFinancePeriod;$('backupBtn').onclick=()=>exportBackup();
$('manualBackupBtn').onclick=()=>exportBackup();
if(!IS_DEMO_MODE){$('resetDataBtn').disabled=true;$('resetDataBtn').textContent='المسح متاح داخل بيئة التجربة فقط'}
$('resetDataBtn').onclick=()=>{
 if(!IS_DEMO_MODE){alert('حماية البيانات: لا يمكن مسح بيانات مزرعتك الحقيقية من هذا الزر. افتح بيئة التجربة أولاً لمسح بياناتها فقط.');return}
 if(!confirm('سيتم مسح بيانات بيئة التجربة فقط. ستبقى بيانات مزرعتك الحقيقية والنسخ الاحتياطية دون تغيير. هل تريد المتابعة؟'))return;
 try{makeBackup(db,'نسخة أمان قبل إعادة ضبط بيانات التجربة المنفصلة')}catch(err){alert('لم يتم المسح لأن إنشاء نسخة الأمان فشل. بيانات التجربة لم تتغير.');return}
 db=fresh();
 if(save())alert('تم مسح بيانات التجربة فقط. بيانات مزرعتك الحقيقية محفوظة في مساحتها المنفصلة.');
};
$('importBackupBtn').onclick=()=>$('restoreInput').click();
async function readBackupFile(file){
 if(!file)throw Error('لم يتم اختيار ملف.');
 let textError=null;
 if(typeof file.text==='function'){
  try{const value=await file.text();if(typeof value==='string')return value;throw Error('قراءة الملف لم تُرجع نصاً.')}catch(error){textError=error}
 }
 if(typeof FileReader==='undefined')throw(textError||Error('ميزة قراءة الملفات غير متاحة على هذا الجهاز.'));
 return await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('تعذر قراءة محتوى الملف كنص.'));
  reader.onerror=()=>reject(reader.error||textError||Error('حدث خطأ أثناء قراءة الملف.'));
  reader.onabort=()=>reject(Error('أُلغيت قراءة الملف قبل اكتمالها.'));
  try{reader.readAsText(file,'UTF-8')}catch(error){reject(error)}
 });
}
$('restoreInput').onchange=async e=>{
 const file=e.target.files?.[0];if(!file)return;
 let stage='قراءة ملف JSON';
 try{
  const payload=JSON.parse(await readBackupFile(file));
  let imported,migrationNotice='';
  stage='فحص بنية النسخة';
  if(payload?.app==='mazraati-rabbits'&&payload?.schemaVersion===1){
   if(typeof window.convertFlootBackup!=='function')throw Error('تعذر تحميل أداة تحويل Floot.');
   imported=window.convertFlootBackup(payload);
   const warnings=imported.migration.warnings||[];
   migrationNotice=`\n\nهذا ملف Floot وسيحوّل إلى صيغة التطبيق المستقل.\nالأرانب: ${imported.rabbits.length} | التزاوج: ${imported.matings.length} | الولادات: ${imported.litters.length}\nملاحظات تحتاج مراجعة: ${warnings.length}${warnings.length?'\n\nأول الملاحظات:\n'+warnings.slice(0,5).join('\n'):''}\n\nستُحفظ النسخة المصدرية كاملة داخل سجل التحويل.`;
  }else imported=payload;
  imported=normalizeImported(imported);
  if(!Array.isArray(imported.rabbits)||!Array.isArray(imported.matings))throw Error('بنية النسخة لا تحتوي سجلات القطيع والتزاوج.');
  if(confirm((migrationNotice||'')+'\n\nسيتم حفظ نسخة أمان من بياناتك الحالية أولاً، ثم استبدالها بالبيانات المستوردة. هل توافق؟')){
   stage='إنشاء نسخة أمان للبيانات الحالية';
   makeBackup(db,'نسخة أمان قبل الاستعادة');
   stage='حفظ البيانات المستوردة';
   storageLoadError=null;db=imported;
   if(!save())throw Error('تعذر حفظ البيانات في مساحة التخزين؛ لم تكتمل الاستعادة.');
   alert('تمت الاستعادة بنجاح.'+(imported.migration?' راجع ملاحظات التحويل في ملف النسخة المصدرية.':''));
  }
 }catch(err){
  console.error('backup-import-failed',stage,err);
  const detail=err?.message||String(err)||'خطأ غير معروف';
  alert('فشل الاستيراد أثناء: '+stage+'.\nالتفصيل: '+detail+'\nلم يتم تأكيد الاستعادة.');
 }
 e.target.value='';
};
$('backupList').onclick=e=>{const details=e.target.closest('[data-backup-details]');if(details){showBackupDetails(details.dataset.backupDetails);return}const b=e.target.closest('[data-backup-restore]');if(!b)return;const item=readBackups().find(x=>x.id===b.dataset.backupRestore);if(!item)return;if(!confirm('استعادة هذه النسخة؟ سيتم إنشاء نسخة أمان من بياناتك الحالية قبل الاستعادة.'))return;try{const restored=normalizeImported(JSON.parse(item.data));if(!Array.isArray(restored.rabbits)||!Array.isArray(restored.matings))throw Error();makeBackup(db,'نسخة أمان قبل الاستعادة');storageLoadError=null;db=restored;if(save())alert('تمت استعادة النسخة المختارة.')}catch{alert('تعذر استعادة هذه النسخة؛ بياناتك الحالية لم تُستبدل.')}};
$('closeBackupDetail').onclick=()=>closeAppDialog($('backupDetailDialog'));
 $('closeFinanceEdit').onclick=()=>closeAppDialog($('financeEditDialog'));
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>activateTab(b.dataset.tab));
function installPanelCloseButtons(){document.querySelectorAll('main .panel').forEach(panel=>{const head=panel.querySelector('.section-head');if(!head||head.querySelector('.panel-close'))return;const button=document.createElement('button');button.type='button';button.className='panel-close';button.textContent='×';button.setAttribute('aria-label','العودة للرئيسية');button.addEventListener('click',()=>activateTab('home'));head.appendChild(button)})}
installPanelCloseButtons();
$('settingsQuickBtn').onclick=()=>activateTab('settings');
$('homeQuickBtn')?.addEventListener('click',()=>activateTab('home'));
// dev72: general questions always reach the AI service; the dedicated veterinary button forces a safe veterinary consultation context.
const MAZRAATI_APPROVED_AI_ENDPOINT='https://mazraati-gemini-ai.loayarandas62.workers.dev/api/voice';
const aiEndpointInput=$('aiEndpointInput');
aiEndpointInput.value=MAZRAATI_APPROVED_AI_ENDPOINT;
try{localStorage.setItem('mazraatiAiEndpoint',MAZRAATI_APPROVED_AI_ENDPOINT)}catch{}
$('aiEndpointStatus').textContent='رابط المساعد المعتمد مثبت تلقائياً.';
$('saveAiEndpointBtn').onclick=()=>{try{localStorage.setItem('mazraatiAiEndpoint',MAZRAATI_APPROVED_AI_ENDPOINT)}catch{}aiEndpointInput.value=MAZRAATI_APPROVED_AI_ENDPOINT;$('aiEndpointStatus').textContent='تم تثبيت رابط المساعد المعتمد.'};
 // dev105: sync is serialized, conflict-aware, and disabled for the isolated demo dataset.
 const sharedSyncClient=MazraatiSharedSync.create(localStorage);
 let sharedSyncQueue=Promise.resolve();
 function persistSharedSnapshot(state,reason){
  const imported=normalizeImported(JSON.parse(JSON.stringify(state)));
  const raw=JSON.stringify(imported);
  makeBackup(db,reason||'قبل تطبيق السجل المشترك');
  localStorage.setItem(KEY,raw);
  if(localStorage.getItem(KEY)!==raw)throw Error('تعذر التحقق من حفظ السجل المستلم محلياً');
  db=imported;lastSavedDb=JSON.parse(raw);render();if($('backupList'))renderBackups();
 }
 async function runSharedSync(manual=false){
  const status=$('sharedSyncStatus');
  if(IS_DEMO_MODE){if(manual)status.textContent='المزامنة متوقفة داخل السجل التجريبي؛ بيانات التجربة منفصلة تماماً.';return}
  const cfg=sharedSyncClient.config(),session=sharedSyncClient.session();
  if(!cfg.url||!cfg.anonKey||!cfg.farmId||!session?.access_token){if(manual)status.textContent='أدخل إعدادات المزرعة المشتركة وسجّل الدخول أولاً.';return}
  status.textContent='جارٍ فحص السجلين ومزامنة التغييرات الآمنة…';
  const before=JSON.stringify(db);
  const identity=await sharedSyncClient.ensureLegacyRabbitIdentities(db);
  if(identity.assigned){
   makeBackup(JSON.parse(before),'قبل إضافة الهويات الثابتة للأرانب القديمة');
   const raw=JSON.stringify(db);localStorage.setItem(KEY,raw);
   if(localStorage.getItem(KEY)!==raw)throw Error('تعذر حفظ الهويات الثابتة محلياً؛ أوقفت المزامنة');
   lastSavedDb=JSON.parse(raw);
  }
  const localSnapshot=JSON.stringify(db);
  const result=await sharedSyncClient.synchronize(JSON.parse(localSnapshot));
  if(JSON.stringify(db)!==localSnapshot){status.textContent='حُفظت التغييرات الجديدة محلياً؛ ستُعاد المزامنة بعد انتهائها دون استبدالها.';return}
  if(result.status==='download'||result.status==='synced'){
   if(JSON.stringify(result.state)!==localSnapshot)persistSharedSnapshot(result.state,'قبل تنزيل أو دمج السجل المشترك');
   status.textContent=result.status==='download'?'تم استلام السجل المشترك وحفظه محلياً.':'تمت مزامنة تغييرات الجهازين بنجاح. إصدار السجل: '+result.revision;
  }else if(result.status==='uploaded')status.textContent='تم رفع السجل المحلي إلى المزرعة المشتركة. إصدار السجل: '+result.revision;
  else if(result.status==='equal')status.textContent='السجلان متطابقان ولا توجد تغييرات جديدة. إصدار السجل: '+result.revision;
  else if(result.status==='needs-reconciliation')status.textContent='السجلان يحتويان بيانات مختلفة ولا توجد نقطة أساس مشتركة؛ أوقفنا النقل لحماية السجلات. يلزم توحيد النسختين أولاً.';
  else if(result.status==='conflict')status.textContent='تعارض في '+(result.conflicts?.length||0)+' سجل؛ لم ندمج السجلات المتعارضة ولم نحذف شيئاً.';
  else if(result.status==='identity-required')status.textContent='توجد هويات أرانب ناقصة أو مكررة؛ لم تُنقل البيانات.';
  else if(result.status==='revision-conflict')status.textContent='تغير السجل السحابي أثناء المزامنة؛ لم نستبدل أي بيانات. اضغط مزامنة الآن لإعادة المحاولة.';
  else status.textContent='حالة المزامنة: '+result.status;
 }
 function queueSharedSync(manual=false){
  if(IS_DEMO_MODE){if(manual)$('sharedSyncStatus').textContent='المزامنة متوقفة داخل السجل التجريبي؛ بيانات التجربة منفصلة تماماً.';return Promise.resolve()}
  sharedSyncQueue=sharedSyncQueue.catch(()=>{}).then(()=>runSharedSync(manual)).catch(error=>{$('sharedSyncStatus').textContent='تعذرت المزامنة الآمنة: '+(error.message||'خطأ غير معروف')+'؛ بقيت البيانات المحلية محفوظة.'});
  return sharedSyncQueue;
 }
 try{const cfg=sharedSyncClient.config();$('sharedSupabaseUrl').value=cfg.url||'';$('sharedSupabaseAnonKey').value=cfg.anonKey||'';$('sharedFarmId').value=cfg.farmId||'';const activeSession=sharedSyncClient.session();if(activeSession?.user?.email)$('sharedSyncEmail').value=activeSession.user.email;if(activeSession?.access_token)$('sharedSyncStatus').textContent='تم تسجيل الدخول؛ جارٍ فحص المزامنة الآمنة.';}catch(error){console.error('shared-sync-config-read',error)}
 $('sharedSyncTestBtn').onclick=async()=>{const button=$('sharedSyncTestBtn'),status=$('sharedSyncStatus');button.disabled=true;status.textContent='جارٍ اختبار صلاحية الحساب وقراءة السجل السحابي…';try{const result=await sharedSyncClient.getState();const state=result.state;const counts=['rabbits','matings','litters','reminders','alerts','expenses','sales'].map(key=>Array.isArray(state[key])?state[key].length:0);status.textContent='نجح الاتصال وقراءة السجل المشترك. رقم الإصدار: '+result.revision+'؛ الأرانب: '+counts[0]+'؛ التلقيحات: '+counts[1]+'؛ البطون: '+counts[2]+'. لم تُعدّل بيانات الهاتف أو السحابة.';}catch(error){status.textContent='فشل اختبار الاتصال: '+(error.message||'خطأ غير معروف');}finally{button.disabled=false;}};
 $('sharedSyncPreviewBtn').onclick=async()=>{const button=$('sharedSyncPreviewBtn'),status=$('sharedSyncStatus');button.disabled=true;status.textContent='جارٍ مقارنة السجلين للقراءة فقط…';try{const result=await sharedSyncClient.inspectSync(db);const names={equal:'السجل المحلي مطابق للسجل السحابي تماماً.', 'local-empty':'السجل المحلي فارغ والسجل السحابي يحتوي بيانات؛ لم يحدث نقل.', 'cloud-empty':'السجل السحابي فارغ والسجل المحلي يحتوي بيانات؛ لم يحدث رفع.', different:'السجلان مختلفان؛ أوقفنا النقل لتجنب استبدال أي بيانات.', 'identity-required':'لا يمكن مزامنة السجلين بأمان بعد: توجد سجلات أرانب بلا معرّف داخلي ثابت أو بمعرّفات مكررة. يلزم توحيد هوية السجلات القديمة أولاً.'};status.textContent=names[result.status]+' إصدار السحابة: '+result.revision+'؛ الأرانب محلي/سحابي: '+result.localCounts.rabbits+'/'+result.cloudCounts.rabbits+'. معرّفات ناقصة محلي/سحابي: '+(result.localIdentity?.missing||0)+'/'+(result.cloudIdentity?.missing||0)+'. لم تتغير بيانات أي طرف.';}catch(error){status.textContent='تعذرت المعاينة: '+(error.message||'خطأ غير معروف');}finally{button.disabled=false;}};
$('sharedSyncNowBtn').onclick=()=>queueSharedSync(true);
$('sharedSyncConnectBtn').onclick=async()=>{const button=$('sharedSyncConnectBtn'),status=$('sharedSyncStatus');button.disabled=true;status.textContent='جارٍ التحقق من الاتصال وتسجيل الدخول…';try{sharedSyncClient.saveConfig({url:$('sharedSupabaseUrl').value,anonKey:$('sharedSupabaseAnonKey').value,farmId:$('sharedFarmId').value});await sharedSyncClient.signIn($('sharedSyncEmail').value,$('sharedSyncPassword').value);$('sharedSyncPassword').value='';status.textContent='نجح تسجيل الدخول؛ جارٍ فحص السجل المشترك دون استبدال البيانات المتعارضة.';queueSharedSync(true);}catch(error){status.textContent='تعذر الاتصال: '+(error.message||'خطأ غير معروف');}finally{button.disabled=false;}};
if(IS_DEMO_MODE)$('sharedSyncStatus').textContent='السجل التجريبي مستقل؛ المزامنة مع السجل الحقيقي متوقفة.';
else if(sharedSyncClient.session()?.access_token)queueSharedSync(false);
if(typeof document!=='undefined'){
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!IS_DEMO_MODE&&sharedSyncClient.session()?.access_token)queueSharedSync(false)});
 if(typeof setInterval==='function')setInterval(()=>{if(!document.hidden&&!IS_DEMO_MODE&&sharedSyncClient.session()?.access_token)queueSharedSync(false)},30000);
}
const LAST_VOICE_ANSWER_STORAGE_KEY='mazraatiLastVoiceAnswer';
function readLastVoiceAnswer(){try{return String(localStorage.getItem(LAST_VOICE_ANSWER_STORAGE_KEY)||'')}catch{return ''}}
let lastVoiceAnswer=readLastVoiceAnswer();
let voiceOutputActive=false;
let voiceConversationActive=false;
let voiceConversationRestartPending=false;
let voiceResponsePending=false;
let voicePlaybackGeneration=0;
let voiceRequestGeneration=0;
let activeVoiceAnswerController=null;
let voiceConversationHistory=[];
let nativeTtsLanguage='ar-SY';let nativeTtsLanguagesPromise=null;
function storeLastVoiceAnswer(message){
 lastVoiceAnswer=String(message||'');
 try{if(lastVoiceAnswer)localStorage.setItem(LAST_VOICE_ANSWER_STORAGE_KEY,lastVoiceAnswer);else localStorage.removeItem(LAST_VOICE_ANSWER_STORAGE_KEY)}catch(error){console.warn('voice-answer-storage-unavailable',error)}
}
async function speakVoiceAnswer(message){
 const playbackGeneration=voicePlaybackGeneration;
 storeLastVoiceAnswer(message);if(!lastVoiceAnswer)return;
 if(typeof voiceResponsePending!=='undefined'&&voiceResponsePending&&typeof voiceConversationHistory!=='undefined'&&voiceConversationHistory.length&&voiceConversationHistory[voiceConversationHistory.length-1].role==='user'){
  voiceConversationHistory.push({role:'assistant',text:lastVoiceAnswer});
  voiceConversationHistory=voiceConversationHistory.slice(-12);
 }
 const nativeTts=window.MazraatiTextToSpeech;
 const withTimeout=(promise,ms,label)=>new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error(label)),ms);
  Promise.resolve(promise).then(value=>{clearTimeout(timer);resolve(value)},error=>{clearTimeout(timer);reject(error)});
 });
 if(nativeTts?.speak){
  try{
   // Prefer Palestinian Arabic for spoken replies; fall back immediately if the device lacks that locale.
   if(playbackGeneration!==voicePlaybackGeneration)return;
   const playbackTimeout=Math.min(180000,Math.max(45000,lastVoiceAnswer.length*300+30000));
   let nativeSpoken=false,lastNativeError=null;
   const languages=['ar-PS','ar-SY','ar-EG'];
   for(const language of languages){
    voiceOutputActive=true;
    try{
     await withTimeout(nativeTts.speak({text:lastVoiceAnswer,lang:language,rate:1.12,pitch:1,volume:1}),playbackTimeout,'TTS_PLAYBACK_TIMEOUT');
     nativeSpoken=true;break;
    }catch(error){
     lastNativeError=error;
     if(playbackGeneration!==voicePlaybackGeneration)return;
    }finally{voiceOutputActive=false;}
   }
   if(nativeSpoken)return;
   throw lastNativeError||new Error('NATIVE_TTS_UNAVAILABLE');
  }catch(error){
   voiceOutputActive=false;
   if(playbackGeneration!==voicePlaybackGeneration)return;
   console.warn('native-voice-output-failed',error);
   try{await withTimeout(nativeTts.stop?.(),500,'TTS_STOP_TIMEOUT')}catch(_){}
  }
 }
 if(playbackGeneration!==voicePlaybackGeneration)return;
 if(!('speechSynthesis'in window)||typeof SpeechSynthesisUtterance==='undefined'){alert('تعذر تشغيل الصوت على هذا الجهاز. سيبقى الرد مكتوباً: '+lastVoiceAnswer);return}
 try{
  speechSynthesis.cancel();
  const voices=speechSynthesis.getVoices?.()||[];
  const arabicVoice=['ar-PS','ar-SY','ar-EG'].map(code=>voices.find(v=>String(v.lang||'').toLowerCase()===code.toLowerCase())).find(Boolean);
  const utterance=new SpeechSynthesisUtterance(lastVoiceAnswer);utterance.lang=arabicVoice?.lang||'ar-PS';utterance.rate=1.12;
  if(arabicVoice)utterance.voice=arabicVoice;
  // Wait for actual playback completion before the listening loop restarts.
  await new Promise((resolve,reject)=>{
   let settled=false;
   const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);voiceOutputActive=false;if(error)reject(error);else resolve()};
   const timer=setTimeout(()=>finish(new Error('TTS_PLAYBACK_TIMEOUT')),Math.min(180000,Math.max(45000,lastVoiceAnswer.length*300+30000)));
   utterance.onstart=()=>{voiceOutputActive=true};
   utterance.onend=()=>finish();
   utterance.onerror=event=>finish(new Error(event?.error||'TTS_PLAYBACK_ERROR'));
   try{speechSynthesis.speak(utterance)}catch(error){finish(error)}
  });
 }catch(error){console.error('voice-output',error);alert('تعذر إخراج الصوت؛ الرد مكتوب: '+lastVoiceAnswer)}
}
// Each microphone activation is one user turn; do not reopen the microphone automatically.
const speakVoiceAnswerOnce=speakVoiceAnswer;
speakVoiceAnswer=async function(message){
 const playbackGeneration=++voicePlaybackGeneration;
 const button=typeof $==='function'?$('voiceBtn'):null,label=button?.querySelector('.assistant-label');
 if(button){button.dataset.voiceOutput='true';button.setAttribute?.('aria-label','إيقاف الرد الصوتي');}
 if(label)label.textContent='إيقاف الرد الصوتي';
 try{await speakVoiceAnswerOnce(message)}
 finally{
  if(playbackGeneration===voicePlaybackGeneration){
   voiceResponsePending=false;
   if(button){button.dataset.voiceOutput='false';button.setAttribute?.('aria-label','بدء التحدث');}
   if(label&&button?.dataset.voiceListening!=='true'&&button?.dataset.voiceStarting!=='true')label.textContent='احكي معي';
   resumeVoiceConversation();
  }
 }
};
function resumeVoiceConversation(){voiceConversationActive=false;voiceConversationRestartPending=false;}
function normalizeVoiceText(value){return String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar');}
function parseVoiceRabbitCommand(transcript){
 const raw=String(transcript||'').trim(),t=normalizeVoiceText(raw);
 const command=/(?:اضف|اضيف|ضيف|سجل|دخل|جبت|اشتريت|شريت|جابولي|اجاني|جاءني)\s+(?:لي\s+)?(?:ارنب(?:ة|ه)?)(?:\s+جديد(?:ة|ه)?)?|(?:ارنب(?:ة|ه)?)(?:\s+جديد(?:ة|ه)?)?\s+(?:اضف|اضيف|ضيف|سجل|دخل|جبت|اشتريت|شريت)/.exec(t);
 if(!command)return null;
 let body=t.replace(command[0],' ').replace(/\s+/g,' ').trim();
 const sexMatch=body.match(/(?:^|\s)(ذكر|انثي)(?=\s|$)/);
 const sex=sexMatch?(sexMatch[1]==='ذكر'?'ذكر':'أنثى'):'';
 const cageMatch=body.match(/(?:(?:في|ب)\s*)?القفص\s+(?:رقم\s+)?([a-z0-9٠-٩۰-۹_-]+)/i);
 const cage=cageMatch?cageMatch[1].replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)>=0x06f0?d.charCodeAt(0)-0x06f0:d.charCodeAt(0)-0x0660)).toUpperCase():'';
 const stopWords=new Set(['اسمها','اسمه','اسم','جديد','جديده','بدي','بدّي','تسجله','تسجلها','سجله','سجلها','تسجل','سجل','لي','عندي','اياه','اياها','انا','اريد','عايز','ضيف','اضف','اضيف']);
 const name=body.replace(/(?:(?:في|ب)\s*)?القفص\s+(?:رقم\s+)?[a-z0-9٠-٩۰-۹_-]+/ig,' ').split(/\s+/).filter(word=>word&&!stopWords.has(word)&&!['ذكر','انثي'].includes(word)).join(' ').trim();
 if(name.length>50)return {error:'اسم الأرنب طويل جداً؛ اختصر الاسم ثم أعد المحاولة.'};
 return {name,sex,cage};
}
let pendingVoiceConfirmation=null;
let approvedVoiceConfirmation=null;
function confirmVoiceAction(transcript,legacyQuestion){
 const key=String(transcript||'').trim();
 // Keep direct handler tests and non-conversational callers compatible; the live voice session uses spoken confirmation.
 if(typeof voiceConversationHistory==='undefined'||!Array.isArray(voiceConversationHistory)){if(!confirm(legacyQuestion||'هل أنت متأكد؟')){speakVoiceAnswer('ألغيت العملية، وما تغيّر أي سجل.');return false;}return true;}
 if(approvedVoiceConfirmation===key){approvedVoiceConfirmation=null;return true;}
 pendingVoiceConfirmation={transcript:key};
 speakVoiceAnswer('هل أنت متأكد؟');
 return false;
}
function handleVoiceRabbitEditCommand(transcript){
 const raw=String(transcript||'').trim(),t=normalizeVoiceText(raw);
 if(!/(?:عدل|غير|بدل|خلي)/.test(t)||!/(?:الارنب|ارنب)/.test(t))return false;
 const idMatch=raw.match(/\b([MFB]\s*0*\d{1,5})\b/i);
 if(!idMatch){speakVoiceAnswer('اذكر رقم الأرنب أولاً، مثل F001، حتى ما أعدّل سجلّاً غلط.');return true;}
 const rabbit=findRabbitByInputId(idMatch[1].replace(/\s+/g,''));
 if(!rabbit||rabbit.archived){speakVoiceAnswer('ما لقيت أرنباً نشطاً بهذا الرقم؛ ما تغيّر أي سجل.');return true;}
 const changes=[];
 const cageMatch=raw.match(/(?:القفص|قفص)\s*(?:رقم\s*)?([A-Za-z]\s*[0-9٠-٩۰-۹]{1,5}|[0-9٠-٩۰-۹]{1,5})/i);
 const statusMatch=t.match(/(?:حالته|حالتها|الحالة|خليه|خليها)?\s*(مريض|سليم)/);
 const breedMatch=raw.match(/(?:السلالة|السلاله)\s+(.+?)(?=\s+(?:القفص|الحالة|حالته|تاريخ الميلاد|الاسم)(?:\s|$)|$)/i);
 const nameMatch=raw.match(/(?:الاسم|اسمه|اسمها)\s+(.+?)(?=\s+(?:القفص|الحالة|حالته|السلالة|تاريخ الميلاد)(?:\s|$)|$)/i);
 const birthMatch=raw.match(/(?:تاريخ الميلاد|ميلاده|ميلادها)\s+([0-9٠-٩۰-۹]{4}[-/.][0-9٠-٩۰-۹]{1,2}[-/.][0-9٠-٩۰-۹]{1,2}|[0-9٠-٩۰-۹]{1,2}[-/.][0-9٠-٩۰-۹]{1,2}[-/.][0-9٠-٩۰-۹]{2,4})/);
 if(cageMatch){const value=cageMatch[1].replace(/\s+/g,'').toUpperCase();if(!/^[A-Z]?\d{1,5}$/.test(value))return true;if(value!==String(rabbit.cage||'').toUpperCase())changes.push({key:'cage',label:'القفص',value});}
 if(statusMatch&&statusMatch[1]!==normalizeVoiceText(rabbit.status||''))changes.push({key:'status',label:'الحالة',value:statusMatch[1]==='مريض'?'مريض':'سليم'});
 if(breedMatch){const value=breedMatch[1].trim();if(!value||value.length>60){speakVoiceAnswer('اسم السلالة غير واضح أو طويل؛ ما غيّرت السجل.');return true;}if(value!==String(rabbit.breed||''))changes.push({key:'breed',label:'السلالة',value});}
 if(nameMatch){const value=nameMatch[1].trim();if(!value||value.length>50){speakVoiceAnswer('اسم الأرنب غير واضح أو طويل؛ ما غيّرت السجل.');return true;}if(value!==String(rabbit.name||''))changes.push({key:'name',label:'الاسم',value});}
 if(birthMatch){const value=normalizeDateInput(birthMatch[1]);if(!validDate(value)||value>today()){speakVoiceAnswer('تاريخ الميلاد غير صحيح أو بالمستقبل؛ ما غيّرت السجل.');return true;}if(value!==rabbit.birth)changes.push({key:'birth',label:'تاريخ الميلاد',value});}
 if(!changes.length){speakVoiceAnswer('حدّد شو بدك أعدّل: القفص أو الحالة أو السلالة أو الاسم أو تاريخ الميلاد. وما رح أغيّر أي شيء قبل موافقتك.');return true;}
 const summary=changes.map(change=>change.label+': '+(change.key==='cage'?(rabbit.cage||'غير محدد')+' ← '+change.value:change.value)).join('، ');
 if(!confirmVoiceAction(transcript,'تأكيد تعديل الأرنب '+rabbit.id+'؟ '+summary+'. هل توافق على الحفظ؟'))return true;
 for(const change of changes){
  if(change.key==='cage'){rabbit.cageHistory ||= [];rabbit.cageHistory.push({from:rabbit.cage||'',to:change.value,date:today()});}
  if(change.key==='status'){rabbit.statusHistory ||= [];rabbit.statusHistory.push({from:rabbit.status||'',to:change.value,date:today()});}
  rabbit[change.key]=change.value;
 }
 if(save())speakVoiceAnswer('تم تعديل سجل '+rabbit.id+' بعد موافقتك.');
 return true;
}
async function handleVoiceRabbitCommand(transcript){
 const parsed=parseVoiceRabbitCommand(transcript);if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 let name=parsed.name,sex=parsed.sex,cage=normalizeCageId(parsed.cage);
 if(!name){name=prompt('ما اسم الأرنب الجديد كما تريد تسجيله؟');if(name===null||!String(name).trim()){speakVoiceAnswer('لم أضف الأرنب؛ الاسم مطلوب.');return true}name=String(name).trim();}
 if(!sex){const answer=prompt('ما جنس الأرنب؟ اكتب ذكر أو أنثى.');if(answer===null){speakVoiceAnswer('ألغيت الإضافة.');return true}sex=/^(?:ذكر|دكر)$/i.test(String(answer).trim())?'ذكر':/^(?:أنثى|انثى)$/i.test(String(answer).trim())?'أنثى':'';if(!sex){speakVoiceAnswer('لم أضف الأرنب؛ الجنس غير واضح.');return true}}
 if(!cage){const answer=prompt('ما رقم القفص؟ اتركه فارغاً إذا لم تحدده الآن.');if(answer===null){speakVoiceAnswer('ألغيت الإضافة.');return true}cage=String(answer).trim();}
 if(db.rabbits.some(r=>!r.archived&&String(r.name||'').trim().toLocaleLowerCase()===name.toLocaleLowerCase())){speakVoiceAnswer('هذا الاسم مسجل بالفعل. لم أنشئ سجلاً مكرراً.');return true;}
 const question=`سأضيف أرنباً جديداً: ${name}، الجنس ${sex}، القفص ${cage||'غير محدد'}. هل تؤكد؟`;
 if(!confirmVoiceAction(transcript,question))return true;
 let rabbitId;try{rabbitId=(await allocateRabbitIds(sex==='ذكر'?'M':'F',1))[0]}catch(error){speakVoiceAnswer('تعذر حجز رقم آمن للأرنب؛ لم أضف أي سجل. '+(error.message||''));return true}
 if(idWasUsed(rabbitId)){speakVoiceAnswer('الرقم المحجوز مستخدم في السجل؛ لم أضف الأرنب.');return true}
 const createdAt=new Date().toISOString();
 db.rabbits.push({id:rabbitId,syncId:MazraatiSharedSync.createRabbitSyncId(),name,sex,status:'سليم',breed:'',cage,birth:'',notes:'أُضيف بالصوت',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt,idAssignedAt:createdAt});
 if(save()){render();speakVoiceAnswer('تمت إضافة الأرنب بنجاح.');}
 return true;
}
function parseVoiceBirthCommand(transcript){
 const raw=String(transcript||'').trim();
 if(!/(?:ولدت|جابت|أنجبت|انجبت|خلفت)/.test(raw)||!/(?:أرنبة|أرنبه|أرنب|الأم|الام)/.test(raw))return null;
 const t=raw.replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660));
 const numberWords={'واحد':1,'واحدة':1,'اثنين':2,'اثنتين':2,'ثلاثة':3,'ثلاث':3,'تلاتة':3,'تلات':3,'أربعة':4,'اربعة':4,'أربع':4,'اربع':4,'خمسة':5,'خمس':5,'ستة':6,'ست':6,'سبعة':7,'سبع':7,'ثمانية':8,'ثمان':8,'تمانية':8,'تمنية':8,'تسعة':9,'تسع':9,'عشرة':10,'عشر':10};
 const countMatch=t.match(/(?:جابت|ولدت|أنجبت|انجبت|خلفت)\s*(\d{1,2}|واحد|واحدة|اثنين|اثنتين|ثلاثة|ثلاث|تلاتة|تلات|أربعة|اربعة|أربع|اربع|خمسة|خمس|ستة|ست|سبعة|سبع|ثمانية|ثمان|تمانية|تمنية|تسعة|تسع|عشرة|عشر)/);
 if(!countMatch)return {error:'لم أفهم عدد الصغار. أعد الجملة واذكر العدد بوضوح.'};
 const count=Number(countMatch[1])||numberWords[countMatch[1]];
 if(!Number.isInteger(count)||count<1||count>30)return {error:'عدد الصغار يجب أن يكون من 1 إلى 30.'};
 const cageMatch=t.match(/(?:في\s+)?القفص\s+(?:رقم\s+)?([A-Za-z0-9_-]+)/i);
 const motherMatch=t.match(/(?:الأم|الام|الأرنبة|الارنبة)\s+(?:رقم\s+)?([A-Za-z0-9_-]+)/i);
 return {count,cage:cageMatch?cageMatch[1]:'',mother:motherMatch?motherMatch[1]:''};
}
async function handleVoiceBirthCommand(transcript){
 const parsed=parseVoiceBirthCommand(transcript);if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 let motherKey=parsed.mother;
 if(!motherKey)motherKey=prompt('لم تذكر رقم الأم. اكتب رقم الأرنب أو اسمه كما هو مسجل، ولن أحفظ قبل التأكيد.');
 if(motherKey===null||!String(motherKey||'').trim()){speakVoiceAnswer('لم أسجل الولادة؛ لم يتم تحديد الأم.');return true;}
 const mother=db.rabbits.find(r=>!r.archived&&r.sex==='أنثى'&&(String(r.id)===String(motherKey).trim()||String(r.name||'').trim().toLocaleLowerCase()===String(motherKey).trim().toLocaleLowerCase()));
 if(!mother){speakVoiceAnswer('لم أجد أنثى مطابقة لهذا الرقم أو الاسم. لم أحفظ شيئاً.');return true;}
 const date=today();
 if(db.litters.some(x=>x.mother===mother.id&&x.date===date)){speakVoiceAnswer('يوجد سجل ولادة لهذه الأم اليوم بالفعل. لن أكرر السجل.');return true;}
 const candidates=db.matings.filter(m=>m.female===mother.id&&!m.done&&validDate(m.date)&&m.date<=date);
 if(candidates.length!==1){speakVoiceAnswer(candidates.length?'للأم أكثر من سجل تزاوج مفتوح. لن أخمّن أي سجل؛ سجّل الولادة من النموذج بعد تحديد التزاوج الصحيح.':'لم أجد سجل تزاوج مفتوحاً لهذه الأم بتاريخ لا يتجاوز اليوم. لم أحفظ الولادة.');return true;}
 const mating=candidates[0],father=db.rabbits.find(r=>r.id===mating.male);if(!father||father.archived||father.sex!=='ذكر'){speakVoiceAnswer('سجل التزاوج لا يحتوي أباً صالحاً ونشطاً. لم أحفظ الولادة؛ صحح سجل التزاوج أولاً.');return true;}const cage=parsed.cage||mother.cage||'';
 const question=`سأسجل ولادة اليوم ${date}: الأم ${mother.name}، العدد ${parsed.count}، قفص الصغار ${cage||'غير محدد'}، وسجل التزاوج بتاريخ ${mating.date}. هل تؤكد الحفظ؟`;
 if(!confirmVoiceAction(transcript,question))return true;
 let kitIds;try{kitIds=await allocateRabbitIds('B',parsed.count)}catch(error){speakVoiceAnswer('تعذر حجز أرقام الصغار؛ لم أسجل الولادة. '+(error.message||''));return true}
 if(kitIds.some(id=>idWasUsed(id))){speakVoiceAnswer('تعارض رقم محجوز مع السجل المحلي؛ لم أسجل الولادة.');return true}
 const litterId=uid();db.litters.push({id:litterId,matingId:mating.id,mother:mother.id,father:mating.male,date,count:parsed.count});
 for(let i=1;i<=parsed.count;i++){const kitId=kitIds[i-1];db.rabbits.push({id:kitId,syncId:MazraatiSharedSync.createRabbitSyncId(),name:kitId,sex:'غير محدد',status:'سليم',breed:mother.breed||'',cage,birth:date,notes:'مولود جديد أُدخل بالصوت',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId,parentIds:{mother:mother.id,father:mating.male},weaningDate:null})}
 mating.done=true;mating.outcome='تمت الولادة';mating.actualBirth=date;mating.litterId=litterId;
 mother.birthHistory ||= [];mother.birthHistory.push({date,count:parsed.count,litterId});mother.lastBirth=date;
 if(save())speakVoiceAnswer(`تم تسجيل الولادة وإنشاء ${parsed.count} سجلات للصغار في القفص ${cage||'غير المحدد'}.`);
 return true;
}
function parseVoiceFinanceCommand(transcript){
 const raw=String(transcript||'').trim(),t=raw.normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').toLocaleLowerCase('ar');
 if(!/(?:سجل|اضف|ضيف|ادخل|دخل|دون|اشتريت|شريت|بعت|صرف)/.test(t)||!/(?:مصروف|مصاريف|شراء|علف|ايراد|مبيعات|بيع|ارنب)/.test(t))return null;
 const normalized=raw.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٫]/g,'.');
 const amountMatch=normalized.match(/(?:بمبلغ|مبلغ|بقيمة)\s*(\d+(?:[.,]\d{1,2})?)|(?<![A-Za-z])((?:\d+(?:[.,]\d{1,2})?))\s*(?:شيكل|شواكل|دولار|دولارات)/) || normalized.match(/(?:^|\s)(\d+(?:[.,]\d{1,2})?)\s*$/);
 if(!amountMatch)return {error:'لم ألتقط المبلغ بوضوح. أعد الجملة واذكر المبلغ بالأرقام.'};
 const amountText=amountMatch[1]||amountMatch[2],amount=Number(amountText.replace(',','.'));
 if(!Number.isFinite(amount)||amount<=0)return {error:'المبلغ غير صحيح. أعد المحاولة بمبلغ أكبر من صفر.'};
 const kind=/(?:ايراد|مبيعات|بيع|بعت)/.test(t)?'sale':/(?:شراء|اشتريت|شريت)/.test(t)&&/(?:ارنب)/.test(t)?'purchase':'expense';
 const cleanItem=value=>String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar');
 let item=cleanItem(normalized.replace(amountMatch[0],' '))
  .replace(/^(?:يا\s*)?(?:سجل|اضف|ضيف|ادخل|دخل|دون|اشتريت|شريت|بعت)(?:\s+لي)?\s*/,'')
  .replace(/(?:مصروف|مصاريف|ايراد|مبيعات|بيع|شراء|بمبلغ|مبلغ|بقيمة|شيكل|شواكل|دولار|دولارات|ارنب|ذكر|انثي)/g,' ')
  .replace(/\s+/g,' ').trim();
 if(/^m\s*0*\d+$/i.test(item))item=item.replace(/\s+/g,'').toUpperCase();
 if(!item)item=kind==='sale'?'مبيعات':kind==='purchase'?'شراء أرنب':'مصروف';
 return {kind,item,amount};
}
async function handleVoiceFinance(transcript){
 const parsed=parseVoiceFinanceCommand(transcript);
 if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 if(parsed.kind==='sale'){
  const ids=[...String(transcript||'').matchAll(/(?:^|[\s،,;])([MFB]\s*0*\d+)(?=$|[\s،,;])/gi)].map(match=>match[1].replace(/\s+/g,'').toUpperCase());
  if(!ids.length){speakVoiceAnswer('اذكر رقم الأرنب أو الأرانب مع أمر البيع؛ لم أسجل أي حركة.');return true;}
  const selected=ids.map(findRabbitByInputId);
  if(selected.some((rabbit,index)=>!rabbit||rabbit.archived||selected.indexOf(rabbit)!==index)){
   speakVoiceAnswer('يوجد رقم غير صحيح أو أرنب مؤرشف أو رقم مكرر؛ لم أسجل البيع.');return true;
  }
  const canonicalIds=selected.map(rabbit=>rabbit.id);
  const record={id:uid(),item:'بيع أرانب: '+canonicalIds.join('، '),amount:parsed.amount,date:today(),notes:'أُدخل بالصوت',rabbitIds:canonicalIds};
  const question=canonicalIds.length===1?'تأكيد بيع الأرنب '+canonicalIds[0]+' بمبلغ '+parsed.amount+'؟ سينتقل سجله إلى الأرشيف.':'تأكيد بيع '+canonicalIds.length+' أرانب ('+canonicalIds.join('، ')+') بإجمالي '+parsed.amount+'؟ ستنتقل سجلاتها إلى الأرشيف.';
  if(!confirmVoiceAction(transcript,question))return true;
  db.sales.push(record);
  selected.forEach(rabbit=>{rabbit.archived=true;cancelPendingMatingsForRabbit(rabbit,'تم بيعه',record.date);rabbit.archiveReason='تم بيعه';rabbit.statusBeforeArchive=rabbit.status;rabbit.status='تم بيعه';rabbit.archivedAt=record.date;rabbit.archiveDate=record.date;rabbit.archiveSaleId=record.id;rabbit.cageBeforeArchive=rabbit.cage;rabbit.cage='';});
  if(save())speakVoiceAnswer('تم تسجيل البيع وأرشفة '+canonicalIds.length+' أرنباً.');
  return true;
 }
 if(parsed.kind==='purchase'){
  let sex=/انثي/.test(normalizeVoiceText(transcript))?'أنثى':/(?:^|\s)ذكر(?:\s|$)/.test(normalizeVoiceText(transcript))?'ذكر':'';
  if(!sex){const answer=prompt('ما جنس الأرنب المشترى؟ اكتب ذكر أو أنثى أو غير محدد.');if(answer===null){speakVoiceAnswer('ألغيت الشراء.');return true;}sex=/^(?:ذكر|دكر)$/i.test(String(answer).trim())?'ذكر':/^(?:أنثى|انثى)$/i.test(String(answer).trim())?'أنثى':/^غير محدد$/.test(String(answer).trim())?'غير محدد':'';}
  if(!sex){speakVoiceAnswer('الجنس غير واضح؛ لم أسجل الشراء.');return true;}
  let cage=prompt('ما رقم قفص الأرنب المشترى؟ اتركه فارغاً إذا لم تحدده.');
  if(cage===null){speakVoiceAnswer('ألغيت الشراء.');return true;}
  cage=normalizeCageId(cage);
  const prefix=sex==='ذكر'?'M':sex==='أنثى'?'F':'B';let id;try{id=(await allocateRabbitIds(prefix,1))[0]}catch(error){speakVoiceAnswer('تعذر حجز رقم آمن للأرنب المشترى؛ لم أسجل الشراء. '+(error.message||''));return true}
  if(idWasUsed(id)){speakVoiceAnswer('الرقم المحجوز مستخدم في السجل؛ لم أسجل الشراء.');return true}
  const record={id:uid(),item:'شراء أرنب: '+id,amount:parsed.amount,date:today(),notes:'أُدخل بالصوت',kind:'purchase',rabbitIds:[id],rabbitId:id};
  if(!confirmVoiceAction(transcript,'تأكيد شراء الأرنب '+id+' ('+sex+') بمبلغ '+parsed.amount+'؟'))return true;
  db.rabbits.push({id,syncId:MazraatiSharedSync.createRabbitSyncId(),name:id,sex,status:'سليم',breed:'',cage,birth:'',notes:'أُضيف عبر شراء صوتي',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),idAssignedAt:new Date().toISOString(),purchaseDate:record.date,purchaseFinanceId:record.id});
  db.expenses.push(record);
  if(save())speakVoiceAnswer('تم تسجيل شراء الأرنب '+id+' وربط المبلغ بسجل مصروفاته.');
  return true;
 }
 const question='سأسجل مصروف '+parsed.item+' بمبلغ '+parsed.amount+'. هل تؤكد الحفظ؟';
 if(!confirmVoiceAction(transcript,question))return true;
 db.expenses.push({id:uid(),item:parsed.item||'مصروف',amount:parsed.amount,date:today(),notes:'أُدخل بالصوت'});
 if(save())speakVoiceAnswer('تم حفظ المصروف.');
 return true;
}
function resolveVoiceFinanceMonth(transcript){
 const t=normalizeVoiceText(transcript).replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)>=0x06f0?d.charCodeAt(0)-0x06f0:d.charCodeAt(0)-0x0660));
 const monthAliases=[
  ['يناير','كانون الثاني'],['فبراير','شباط'],['مارس','اذار'],['ابريل'],['مايو','ايار'],['يونيو','حزيران'],
  ['يوليو','تموز'],['اغسطس','اب'],['سبتمبر','ايلول'],['اكتوبر','تشرين الاول'],['نوفمبر','تشرين الثاني'],['ديسمبر','كانون الاول']
 ];
 let month=0;
 for(let i=0;i<monthAliases.length;i++){
  if(monthAliases[i].some(name=>new RegExp('(?:^|\\s)'+name+'(?=\\s|$)').test(t))){month=i+1;break;}
 }
 const now=today().split('-').map(Number);
 const yearMatch=t.match(/(?:^|\s)((?:19|20)\d{2})(?=\s|$)/);
 let year=yearMatch?Number(yearMatch[1]):now[0];
 if(/(?:السنه الماضيه|العام الماضي|السنه السابقه|العام السابق)/.test(t)&&!yearMatch)year--;
 if(!month){
  const previous=/(?:الشهر الماضي|الشهر السابق|الشهر الفائت|الشهر اللي فات|الشهر الي فات|الشهر اللي راح|الشهر المنصرم)/.test(t);
  const current=/(?:هذا الشهر|هالشهر|الشهر الحالي|الشهر الجاري)/.test(t);
  if(!previous&&!current)return null;
  month=now[1];
  if(previous){month--;if(month===0){month=12;year--;}}
 }
 return {year,month};
}
// Month-scoped voice finance answers use the same validated date-filtered totals as the finance screen.
function formatVoiceFinanceAmount(value){const amount=Number(value||0);return Number.isFinite(amount)?amount.toFixed(2).replace(/\.?0+$/,''):'0';}
function answerVoiceFinanceLifetime(transcript){
 const t=normalizeVoiceText(transcript);
 const financeIntent=/(?:مبيعات|المبيعات|بعنا|بيعنا|بيع|المبيع|مصروفات|المصروفات|مصاريف|صرفنا|الصرف|الارباح|ارباح|الربح|الخسائر|الخساره|الخسارة|صافي|دخل|ايراد|ايرادات|اجمالي|الاجمالي|المجموع|الحسابات المالية|حسابات المال|حساب المال)/.test(t);
 const lifetimeIntent=/(?:من\s*(?:البداي(?:ة|ه)|اول|بداي(?:ة|ه))|من\s*بداي(?:ة|ه)\s*(?:السجل|النشاط|المزرعة|المزرعه)|من\s*اول\s*يوم|حتى\s*اليوم|لحد\s*اليوم|لغاية\s*اليوم|لحد\s*هسا|لليوم|من\s*اول\s*ما\s*بلشنا)/.test(t);
 if(!financeIntent||!lifetimeIntent)return false;
 const totals=financeTotals(db.sales,db.expenses),audit=financeAudit(db.sales,db.expenses);
 const expenseOnly=/(?:مصاريف|المصاريف|مصروفات|المصروفات|صرفنا|الصرف)/.test(t)&&!/(?:مبيعات|المبيعات|بعنا|بيعنا|الربح|الارباح|صافي|دخل|ايراد|ايرادات)/.test(t);
 const salesOnly=/(?:مبيعات|المبيعات|بعنا|بيعنا)/.test(t)&&!/(?:مصاريف|المصاريف|مصروفات|المصروفات|الربح|الارباح|صافي)/.test(t);
 const excludedSales=audit.sales.invalidDate+audit.sales.invalidAmount+audit.sales.future+audit.legacySales.invalidDate+audit.legacySales.invalidAmount+audit.legacySales.future;
 const excludedExpenses=audit.expenses.invalidDate+audit.expenses.invalidAmount+audit.expenses.future;
 const warning=expenseOnly&&excludedExpenses?' تنبيه: استبعدت '+excludedExpenses+' مصروفات غير صالحة.':salesOnly&&excludedSales?' تنبيه: استبعدت '+excludedSales+' مبيعات غير صالحة.':!expenseOnly&&!salesOnly&&(excludedSales+excludedExpenses)?' تنبيه: استبعدت '+(excludedSales+excludedExpenses)+' حركات غير صالحة.':'';
 const duplicateWarning=audit.duplicateCount?' تم تجاهل '+audit.duplicateCount+' حركة مكررة بالمعرّف نفسه.':'';
 if(expenseOnly)speakVoiceAnswer(totals.expenseCount===0&&Number(totals.expenses||0)===0?'ما في مصاريف مسجلة من بداية السجل حتى اليوم.':'إجمالي المصاريف من بداية السجل حتى اليوم: '+formatVoiceFinanceAmount(totals.expenses)+' من '+totals.expenseCount+' حركة.'+warning+duplicateWarning);
 else if(salesOnly)speakVoiceAnswer(totals.salesCount===0&&Number(totals.sales||0)===0?'ما في مبيعات مسجلة من بداية السجل حتى اليوم.':'إجمالي المبيعات من بداية السجل حتى اليوم: '+formatVoiceFinanceAmount(totals.sales)+' من '+totals.salesCount+' عملية.'+warning+duplicateWarning);
 else if(totals.salesCount===0&&totals.expenseCount===0)speakVoiceAnswer('ما في حركات مالية مسجلة من بداية السجل حتى اليوم.');
 else {const parts=[];if(totals.salesCount>0)parts.push('المبيعات '+formatVoiceFinanceAmount(totals.sales)+' من '+totals.salesCount+' عملية');if(totals.expenseCount>0)parts.push('المصاريف '+formatVoiceFinanceAmount(totals.expenses)+' من '+totals.expenseCount+' حركة');parts.push((totals.net>=0?'الصافي ربح ':'الصافي خسارة ')+formatVoiceFinanceAmount(Math.abs(totals.net)));speakVoiceAnswer('الحساب من بداية السجل حتى اليوم: '+parts.join('، ')+'.'+warning+duplicateWarning);}
 renderFinance();document.querySelector('[data-tab="finance"]')?.click();
 return true;
}
function answerVoiceFinancePeriod(transcript){
 const t=normalizeVoiceText(transcript);
 const period=resolveVoiceFinanceMonth(transcript);
 const financeIntent=/(?:مبيعات|المبيعات|بعنا|بيعنا|بيع|المبيع|مصروفات|المصروفات|مصاريف|صرفنا|الصرف|الارباح|ارباح|الربح|الخسائر|الخساره|الخسارة|صافي|دخل|ايراد|ايرادات|الحسابات المالية|حسابات المال|حساب المال)/.test(t);
 if(!period||!financeIntent)return false;
 const year=period.year,month=period.month;
 const from=String(year)+'-'+String(month).padStart(2,'0')+'-01';
 const lastDay=new Date(Date.UTC(year,month,0)).getUTCDate();
 const to=String(year)+'-'+String(month).padStart(2,'0')+'-'+String(lastDay).padStart(2,'0');
 setDateFieldValue($('financeFrom'),from);setDateFieldValue($('financeTo'),to);renderFinance();document.querySelector('[data-tab="finance"]')?.click();
 const totals=financeTotals(db.sales,db.expenses,from,to);
 const audit=financeAudit(db.sales,db.expenses,from,to);
 const monthNames=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
 const expenseOnly=/(?:مصاريف|المصاريف|مصروفات|المصروفات|صرفنا|الصرف)/.test(t)&&!/(?:مبيعات|المبيعات|بعنا|بيعنا|الربح|الارباح|صافي|دخل|ايراد|ايرادات)/.test(t);
 const salesOnly=/(?:مبيعات|المبيعات|بعنا|بيعنا)/.test(t)&&!/(?:مصاريف|المصاريف|مصروفات|المصروفات|الربح|الارباح|صافي)/.test(t);
 const excludedSales=audit.sales.invalidDate+audit.sales.invalidAmount+audit.sales.future+audit.legacySales.invalidDate+audit.legacySales.invalidAmount+audit.legacySales.future;
 const excludedExpenses=audit.expenses.invalidDate+audit.expenses.invalidAmount+audit.expenses.future;
 const warning=(expenseOnly&&excludedExpenses?' تنبيه: استبعدت '+excludedExpenses+' مصروفات غير صالحة.':salesOnly&&excludedSales?' تنبيه: استبعدت '+excludedSales+' مبيعات غير صالحة.':!expenseOnly&&!salesOnly&&(excludedSales+excludedExpenses)?' تنبيه: استبعدت '+(excludedSales+excludedExpenses)+' حركات غير صالحة.':'');
 const duplicateWarning=audit.duplicateCount?' تم تجاهل '+audit.duplicateCount+' حركة مكررة بالمعرّف نفسه.':'';
 const monthLabel=monthNames[month-1]+' '+year;
 if(expenseOnly)speakVoiceAnswer(totals.expenseCount===0&&Number(totals.expenses||0)===0?'ما في مصاريف مسجلة في '+monthLabel+'.':'مصاريف '+monthLabel+': '+formatVoiceFinanceAmount(totals.expenses)+' من '+totals.expenseCount+' حركة.'+warning+duplicateWarning);
 else if(salesOnly)speakVoiceAnswer(totals.salesCount===0&&Number(totals.sales||0)===0?'ما في مبيعات مسجلة في '+monthLabel+'.':'مبيعات '+monthLabel+': '+formatVoiceFinanceAmount(totals.sales)+' من '+totals.salesCount+' عملية.'+warning+duplicateWarning);
 else if(totals.salesCount===0&&totals.expenseCount===0)speakVoiceAnswer('ما في حركات مالية مسجلة في '+monthLabel+'.');
 else {const parts=[];if(totals.salesCount>0)parts.push('المبيعات '+formatVoiceFinanceAmount(totals.sales)+' من '+totals.salesCount+' عملية');if(totals.expenseCount>0)parts.push('المصاريف '+formatVoiceFinanceAmount(totals.expenses)+' من '+totals.expenseCount+' حركة');parts.push((totals.net>=0?'الصافي ربح ':'الصافي خسارة ')+formatVoiceFinanceAmount(Math.abs(totals.net)));speakVoiceAnswer('حساب '+monthLabel+': '+parts.join('، ')+'.'+warning+duplicateWarning);}
 return true;
}
async function askMazraatiAI(raw,context){
 const endpoint=MAZRAATI_APPROVED_AI_ENDPOINT;
 const veterinaryMode=context?.consultationMode==='veterinary';
 const generalScope='أنت مساعد ذكي. الحوار المفتوح في مواضيع متعددة، ولست محصوراً بموضوع واحد أو بتربية الأرانب. ناقش الموضوع الذي يختاره المستخدم، مثل العلوم والتاريخ والثقافة والأخبار والتقنية والتعليم والحياة اليومية والتخطيط والهوايات والأفكار، ولا تحوّل السؤال العام إلى موضوع المزرعة. تابع الحديث وافهم أسئلة المتابعة والضمائر من سياق المحادثة، ويمكنك اقتراح موضوع جديد عندما يطلب المستخدم ذلك أو يبدو مناسباً دون فرضه. كن محايداً ودقيقاً، واطلب توضيحاً واحداً عند الغموض. أجب باختصار. تحدث بالعربية الفصحى المعاصرة السليمة والواضحة، بجمل قصيرة مكتملة وطبيعية وسهلة النطق. تجنّب اللهجات العامية والمكسّرة وخلط اللهجات والتراكيب الركيكة. عند السؤال عن آخر رقم تسلسلي استخدم context.serial.lastUsed كما هو ولا تعدّ السجلات. عند السؤال عن مصاريف أو مبيعات شهر محدد استخدم context.finance.months بالمفتاح YYYY-MM. إذا ذكر المستخدم الشهر دون سنة فاعتمد سنة context.currentDate، وافحص المفتاح المطابق قبل الإجابة؛ لا تقل إن البيانات غير متوفرة قبل فحصه، ولا تطلب السنة ما دامت سنة التاريخ الحالي واضحة. لا تستنتج نتيجة الشهر من الإجمالي التراكمي.';
 const veterinaryGuidance=' إذا كان السؤال عن الأرانب فاستفد من خبرتك في تربيتها، وفي المسائل الصحية قدّم إرشادات آمنة، ولا تجزم بتشخيص عن بُعد أو تقترح أدوية أو جرعات، ووضّح علامات الخطر ومتى يلزم الطبيب البيطري.';
 const message=generalScope+(veterinaryMode?veterinaryGuidance:'')+' سؤال المستخدم: '+raw;
 const controller=new AbortController();
 const requestGeneration=++voiceRequestGeneration;
 activeVoiceAnswerController=controller;
 const timeout=setTimeout(()=>controller.abort(),42000);
 try {
  const response=await fetch(endpoint,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({message,context:{...context,operationExecution:{performed:false},recentConversation:voiceConversationHistory.slice(-12)}}),
   signal:controller.signal,
   cache:'no-store'
  });
  const payload=await response.json().catch(()=>({}));
  if(!response.ok){
   const providerStatus=Number(payload.provider_status||0);
   const providerCode=String(payload.provider_code||'');
   const detail=providerStatus?' · Gemini '+providerStatus+' '+providerCode:'';
   throw new Error('HTTP '+response.status+': '+String(payload.error||'provider_error')+detail);
  }
  const answer=String(payload.answer||'').trim();
  if(!answer)throw new Error('وصل رد فارغ من المساعد الذكي');
  await speakVoiceAnswer(answer);
 } catch(error) {
  if(requestGeneration!==voiceRequestGeneration)return;
  console.error('mazraati-ai',error);
  const errorText=String(error?.message||'');
  const status=Number(/^HTTP\s+(\d+)/.exec(errorText)?.[1]||0);
  const providerStatus=Number(/Gemini\s+(\d+)/.exec(errorText)?.[1]||0);
  const message=error?.name==='AbortError'
   ?'تأخر رد Gemini عن المهلة المحددة. لم أتجاهل سؤالك؛ جرّب مرة ثانية بعد التأكد من الإنترنت.'
   :status===503?'خدمة Gemini غير مفعّلة على الخادم. يلزم فحص مفتاح الاتصال.'
   :status===502&&providerStatus===429?'Gemini رفض الطلب بسبب حد الاستخدام أو الضغط. حاول بعد قليل.'
   :status===502&&[401,403].includes(providerStatus)?'Gemini رفض مفتاح الاتصال أو صلاحياته. يلزم فحص إعداد المفتاح على الخادم.'
   :status===502&&providerStatus>=500?'Gemini يواجه عطلاً مؤقتاً. أعد المحاولة بعد قليل.'
   :status===502?'وصل السؤال إلى الخادم، لكن Gemini لم يُرجع جواباً صالحاً. تم تسجيل نوع الخطأ لفحصه.'
   :status===404?'رابط خدمة المساعد غير صحيح أو المسار غير موجود.'
   :error instanceof TypeError?'تعذر الاتصال بخدمة المساعد. افحص الإنترنت ثم أعد المحاولة.'
   :'تعذّر إكمال الرد حالياً. أعد المحاولة بعد قليل.';
  await speakVoiceAnswer(message);
 } finally {
  clearTimeout(timeout);
  if(requestGeneration===voiceRequestGeneration)activeVoiceAnswerController=null;
 }
}
function handleVoiceCageCommand(transcript){
 const t=normalizeVoiceText(transcript),match=t.match(/(?:انقل|حول|ودي|حط|خلي)\s+(?:لي\s+)?(?:الارنب\s+)?([a-z0-9_-]+)\s+(?:(?:الى|الي|على|علي|لـ|ل)\s+)?(?:(?:ال)?قفص\s+|بالقفص\s+|عالقفص\s+)?([a-z0-9_-]+)/i);
 if(!match||/(?:الارشيف|ارشيف)/.test(t))return false;
 const rabbit=findRabbitByInputId(match[1]),next=normalizeCageId(match[2]);
 if(!rabbit||rabbit.archived){speakVoiceAnswer('لم أجد أرنباً نشطاً مطابقاً للرقم؛ لم أنقل أي سجل.');return true;}
 if(String(rabbit.cage||'').toUpperCase()===next){speakVoiceAnswer('الأرنب موجود بالفعل في القفص '+next+'.');return true;}
 if(!confirmVoiceAction(transcript,'تأكيد نقل '+rabbit.id+' من القفص '+(rabbit.cage||'غير محدد')+' إلى القفص '+next+'؟'))return true;
 rabbit.cageHistory ||= [];rabbit.cageHistory.push({from:rabbit.cage||'',to:next,date:today()});rabbit.cage=next;
 if(save())speakVoiceAnswer('تم نقل '+rabbit.id+' إلى القفص '+next+' وحفظ سجل النقل.');
 return true;
}
function handleVoiceArchiveCommand(transcript){
 const t=normalizeVoiceText(transcript),archiveMatch=t.match(/(?:ارشف|انقل(?:ه)?\s+للارشيف|حول(?:ه)?\s+للارشيف)\s+(?:الارنب\s+)?([a-z0-9_-]+)/i),restoreMatch=t.match(/(?:استعد|استرجع|رجع(?:ه)?\s+لل(?:قطيع|مزرعه)|اعِد(?:ه)?\s+لل(?:قطيع|مزرعه))\s+(?:الارنب\s+)?([a-z0-9_-]+)/i);
 if(!archiveMatch&&!restoreMatch)return false;
 const key=(archiveMatch||restoreMatch)[1],rabbit=findRabbitByInputId(key);
 if(!rabbit){speakVoiceAnswer('لم أجد أرنباً واحداً مطابقاً لهذا الرقم؛ لم أغيّر أي سجل.');return true;}
 if(archiveMatch){
  if(rabbit.archived){speakVoiceAnswer('هذا الأرنب موجود في الأرشيف بالفعل.');return true;}
  if(/(?:مباع|بيع)/.test(t)){speakVoiceAnswer('لا أنقل المباع للأرشيف بهذا الأمر؛ استخدم تسجيل البيع حتى يرتبط الحساب بالأرنب.');return true;}
  const reason=/(?:نافق|ميت|مات)/.test(t)?'نافق':'';
  if(!reason){speakVoiceAnswer('حدد سبب الأرشفة: نافق. أما البيع فيجب تسجيله من قسم المال والإنتاج.');return true;}
  if(!confirmVoiceAction(transcript,'تأكيد أرشفة الأرنب '+rabbit.id+' بسبب النفوق؟ سيُزال من عدد الأرانب النشطة.'))return true;
  rabbit.archived=true;cancelPendingMatingsForRabbit(rabbit,'نافق',today());rabbit.archiveReason='نافق';rabbit.statusBeforeArchive=rabbit.status;rabbit.status='نافق';rabbit.archivedAt=today();rabbit.archiveDate=today();rabbit.cageBeforeArchive=rabbit.cage;rabbit.cage='';
  if(save())speakVoiceAnswer('تمت أرشفة '+rabbit.id+' بسبب النفوق.');
  return true;
 }
 if(!rabbit.archived){speakVoiceAnswer('هذا الأرنب موجود ضمن القطيع النشط بالفعل.');return true;}
 const sale=rabbit.archiveSaleId?db.sales.find(x=>x.id===rabbit.archiveSaleId):null;
 const ids=sale&&Array.isArray(sale.rabbitIds)&&sale.rabbitIds.length?sale.rabbitIds:[rabbit.id];
 const targets=ids.map(id=>db.rabbits.find(x=>x.id===id&&x.archived)).filter(Boolean);
 if(!targets.length){speakVoiceAnswer('تعذر العثور على سجلات الأرشيف المرتبطة؛ لم أغيّر شيئاً.');return true;}
 const message=sale?'هذا الأرنب جزء من عملية بيع جماعية. استعادة '+targets.length+' أرانب وإلغاء حركة البيع بقيمة '+sale.amount+'؟':'تأكيد استعادة '+rabbit.id+' من الأرشيف إلى القطيع؟';
 if(!confirmVoiceAction(transcript,message))return true;
 if(sale)db.sales=db.sales.filter(x=>x.id!==sale.id);
 targets.forEach(item=>{item.archived=false;item.archivedAt=null;item.archiveReason='';item.status=item.statusBeforeArchive||'سليم';delete item.statusBeforeArchive;if(!item.cage)item.cage=item.cageBeforeArchive||'';delete item.cageBeforeArchive;delete item.archiveSaleId;delete item.archiveDate});
 if(save())speakVoiceAnswer('تمت استعادة '+targets.length+' أرنباً إلى القطيع.');
 return true;
}
let lastVoiceRabbitId='';
function resolveVoiceRabbitContext(raw,t){
 const text=String(raw||''),normalized=normalizeVoiceText(text);
 const numberWords={'واحد':'1','واحدة':'1','اثنين':'2','اثنتين':'2','ثلاثة':'3','ثلاث':'3','اربعة':'4','أربعة':'4','اربع':'4','أربع':'4','خمسة':'5','خمس':'5','ستة':'6','ست':'6','سبعة':'7','سبع':'7','ثمانية':'8','ثمان':'8','تسعة':'9','تسع':'9','عشرة':'10','عشر':'10'};
 const idPattern=/(?:الانثى|الانثي|انثى|انثي|الذكر|ذكر|الارنب|ارنب)\s*(?:رقم\s*)?([a-z]?\s*[0-9٠-٩۰-۹]+|واحد|واحدة|اثنين|اثنتين|ثلاثة|ثلاث|اربعة|أربعة|اربع|أربع|خمسة|خمس|ستة|ست|سبعة|سبع|ثمانية|ثمان|تسعة|تسع|عشرة|عشر)/i;
 const explicit=normalized.match(idPattern)||normalized.match(/\b([mfb]\s*0*[0-9٠-٩۰-۹]+)\b/i);
 let rabbit=null;
 if(explicit){
  let token=String(explicit[1]||'').replace(/\s+/g,'').replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660));
  if(numberWords[token])token=numberWords[token];
  if(/^\d+$/.test(token)){
   const sexHint=/(?:الانثى|انثي)/.test(normalized)?'أنثى':/(?:الذكر|ذكر)/.test(normalized)?'ذكر':'';
   const matches=db.rabbits.filter(r=>(!sexHint||r.sex===sexHint)&&new RegExp('^[MFB]0*'+token+'$','i').test(String(r.id)));
   if(matches.length===1)rabbit=matches[0];
  }else rabbit=findRabbitByInputId(token);
 }
 if(!rabbit&&/(?:هي|ها|لها|عندها|الام نفسها)/.test(normalized)&&lastVoiceRabbitId)rabbit=findRabbitByInputId(lastVoiceRabbitId);
 if(!rabbit)return null;
 lastVoiceRabbitId=rabbit.id;
 const litters=db.litters.filter(l=>l.mother===rabbit.id).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const born=femaleBirthHistory(rabbit,db.litters).reduce((n,h)=>n+Number(h.count||0),0);
 const liveKits=db.rabbits.filter(kit=>!kit.archived&&isOffspringRecord(kit)&&(kit.parentIds?.mother===rabbit.id||db.litters.some(l=>l.id===kit.litterId&&l.mother===rabbit.id))).length;
 const matings=db.matings.filter(m=>m.female===rabbit.id).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
 const latestMating=matings[0]||null;
 let pregnancy='لا يوجد سجل تزاوج لهذه الأنثى.';
 if(latestMating){
  if(latestMating.outcome==='حامل')pregnancy='الحمل مسجل في التطبيق.';
  else if(latestMating.outcome==='لم يحدث حمل')pregnancy='آخر فحص مسجل: لم يحدث حمل.';
  else if(latestMating.outcome==='تمت الولادة')pregnancy='آخر تزاوج انتهى بولادة مسجلة.';
  else if(!latestMating.done)pregnancy='تم تسجيل التزاوج، لكن الحمل غير مؤكد بعد ويحتاج فحصاً.';
  else pregnancy='حالة آخر تزاوج: '+String(latestMating.outcome||'غير محددة')+'.';
 }
 const asksKits=/(?:خلف|الصغار|مواليد|كم.*ولد|كم.*خلف)/.test(normalized);
 const asksPregnancy=/(?:حامل|الحمل|تعشير|تزاوج|ترقيح|موعد الولاده|متى.*تولد|متى.*ولاد)/.test(normalized);
 let directAnswer='';
 if(asksKits||asksPregnancy){
  const parts=[rabbit.id+'.'];
  if(asksKits)parts.push('إجمالي الصغار المسجلين لها '+born+'، والصغار الموجودون حالياً في القطيع '+liveKits+'.');
  if(asksPregnancy){
   parts.push(pregnancy);
   if(latestMating){
    parts.push('آخر تعشير بتاريخ '+formatDate(latestMating.date)+'.');
    if(latestMating.due)parts.push('موعد الولادة المتوقع المسجل '+formatDate(latestMating.due)+'.');
   }
  }
  directAnswer=parts.join(' ');
 }
 return {rabbit,latestMating,litters,born,liveKits,matings,pregnancy,directAnswer};
}

function answerFemaleOffspringBreakdown(active){
 const females=active.filter(r=>r.sex==='أنثى');
 if(!females.length){speakVoiceAnswer('ما في إناث نشطات مسجلات حالياً.');return true;}
 const offspring=active.filter(isOffspringRecord);
 const linkedIds=new Set();
 const rows=females.map(female=>{
  const linked=offspring.filter(kit=>kit.parentIds?.mother===female.id||kit.mother===female.id||db.litters.some(l=>l.id===kit.litterId&&l.mother===female.id));
  linked.forEach(kit=>linkedIds.add(kit.id));
  const born=femaleBirthHistory(female,db.litters).reduce((sum,item)=>sum+Number(item.count||0),0);
  return female.id+': '+linked.length+' خلف نشط مرتبط بها، وإجمالي ولاداتها المسجلة '+born;
 });
 const unlinked=offspring.filter(kit=>!linkedIds.has(kit.id)).length;
 speakVoiceAnswer('توزيع الخلفة حسب الأم: '+rows.join('؛ ')+'. في '+unlinked+' من الصغار ما إلهم أم مرتبطة بالسجل، لذلك ما نسبتهم لأي أنثى.');
 return true;
}
function buildVoiceFinanceAnswer(transcript,totals){
 const t=normalizeVoiceText(transcript);
 const asksExpenses=/(?:المصروفات|المصاريف|مصروفات|مصاريف|الصرف)/.test(t);
 const asksSales=/(?:المبيعات|مبيعات|بعنا|بيعنا)/.test(t);
 const asksProfit=/(?:الربح|الارباح|الخساره|الخسائر|الصافي|صافي)/.test(t);
 const amount=value=>String(Number(Number(value||0).toFixed(2)));
 const parts=[];
 if(asksExpenses&&!asksSales&&!asksProfit){
  return Number(totals.expenses||0)>0?'إجمالي المصروفات '+amount(totals.expenses)+'.':'ما في مصروفات مسجلة.';
 }
 if(asksSales&&!asksExpenses&&!asksProfit){
  return Number(totals.sales||0)>0?'إجمالي المبيعات '+amount(totals.sales)+'.':'ما في مبيعات مسجلة.';
 }
 if(Number(totals.sales||0)>0)parts.push('المبيعات '+amount(totals.sales));
 if(Number(totals.expenses||0)>0)parts.push('المصروفات '+amount(totals.expenses));
 if(asksProfit&&Number(totals.sales||0)+Number(totals.expenses||0)>0)parts.push((Number(totals.net||0)>=0?'الربح ':'الخسارة ')+amount(Math.abs(Number(totals.net||0))));
 return parts.length?'إجمالي الحسابات: '+parts.join('، ')+'.':'ما في حركات مالية مسجلة.';
}
function buildVoiceMaleCageAnswer(active){
 const males=(Array.isArray(active)?active:[]).filter(r=>r&&r.sex==='ذكر');
 if(!males.length)return 'ما في ذكور نشطين مسجلين حالياً.';
 const rows=males.map(r=>String(r.id||'ذكر')+': '+(String(r.cage||'').trim()||'القفص غير محدد'));
 return 'توزيع الذكور على الأقفاص: '+rows.join('، ')+'.';
}
function answerVoiceQuestion(transcript){
 const confirmationText=normalizeVoiceText(String(transcript||'').trim());
 if(pendingVoiceConfirmation){
  if(/^(?:نعم|اه|اي|ايوه|أيوه|موافق|موافقة|تمام|أكد|اكد|نفذ|نفّذ)$/i.test(confirmationText)){
   const approved=pendingVoiceConfirmation.transcript;pendingVoiceConfirmation=null;approvedVoiceConfirmation=approved;
   answerVoiceQuestion(approved);return;
  }
  if(/^(?:لا|لأ|الغ|الغاء|إلغاء|مش موافق|غير موافق)$/i.test(confirmationText)){
   pendingVoiceConfirmation=null;approvedVoiceConfirmation=null;speakVoiceAnswer('ألغيت العملية، وما تغيّر أي سجل.');return;
  }
  speakVoiceAnswer('جاوبني بنعم للتنفيذ أو لا للإلغاء.');return;
 }

 const raw=String(transcript||'').trim(),t=normalizeVoiceText(raw),active=activeRabbits(),pending=db.matings.filter(m=>!m.done&&active.some(r=>r.id===m.female&&r.sex==='أنثى'));
 if(typeof veterinaryConsultationPending!=='undefined'&&veterinaryConsultationPending){
  if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;
  const rabbitContext=typeof resolveVoiceRabbitContext==='function'?resolveVoiceRabbitContext(raw,t):null;
  const vetContext={consultationMode:'veterinary',currentDate:today(),serial:{lastUsed:latestUsedSerial()},totals:{active:active.length,female:active.filter(r=>r.sex==='أنثى').length,male:active.filter(r=>r.sex==='ذكر').length,sick:active.filter(r=>r.status==='مريض').length},rabbits:active.slice(0,100).map(r=>({id:r.id,sex:r.sex,status:r.status,cage:r.cage||'',birth:r.birth||''})),selectedRabbit:rabbitContext?{id:rabbitContext.rabbit.id,sex:rabbitContext.rabbit.sex,status:rabbitContext.rabbit.status,healthHistory:(rabbitContext.rabbit.healthHistory||[]).slice(-8),weights:(rabbitContext.rabbit.weights||[]).slice(-8),matings:rabbitContext.matings.slice(0,8),litters:rabbitContext.litters.slice(0,8)}:null};
  void askMazraatiAI(raw,vetContext);return;
 }
 // A general serial question asks for one herd-wide numeric value, never sex-specific IDs.
 if(/(?:اخر|الاخير|الاخيره).{0,24}(?:رقم\s*)?(?:التسلسل|تسلسل|تسلسلي|الترقيم)|(?:رقم\s*)?(?:التسلسل|تسلسل|تسلسلي|الترقيم).{0,24}(?:اخر|الاخير|الاخيره)/.test(t)){
  speakVoiceAnswer(String(latestUsedSerial()));return;
 }
 const rabbitContext=typeof resolveVoiceRabbitContext==='function'?resolveVoiceRabbitContext(raw,t):null;
 // Never answer a lactating-mother query with the total female count: the current data model has no explicit nursing-status field.
 if(/(?:مرضعة|مرضعات|المرضعات|الامهات المرضعات|الامهات اللي بترضع)/.test(t)){speakVoiceAnswer('ما في سجلّ صريح بحالة الرضاعة حالياً، وسجل الولادة لحاله ما بأكد إن الأم لسه بترضع؛ ما بدي أعطيك رقم غلط.');return;}
 if(/(?:عدد|كم).{0,20}(?:الخلف|الخلفة|الصغار|المواليد).{0,45}(?:ربط|اربط|اربطها|اربطهم|الامهات|الاناث)|(?:ربط|اربط|اربطها|اربطهم|وزع|توزيع|حسب الامهات|حسب الاناث).{0,45}(?:الخلف|الخلفة|الصغار|المواليد)|(?:الخلف|الخلفة|الصغار|المواليد).{0,45}(?:حسب|لكل|على).{0,20}(?:الامهات|الاناث)|(?:كل انثى|كل انثي|لكل انثى|لكل انثي).{0,30}(?:كم|عدد).{0,15}(?:خلف|خلفة|صغار)/.test(t)){answerFemaleOffspringBreakdown(active);return;}
 if(rabbitContext?.directAnswer){speakVoiceAnswer(rabbitContext.directAnswer);return;}
 if(/(?:كم|عدد).{0,14}(?:الخلف|الخلفة|الصغار|المواليد)/.test(t)){speakVoiceAnswer('عدد الخلفة: '+active.filter(isKitRecord).length);return;}
 if(/^(?:السلام عليكم|سلام عليكم)$/.test(t)){speakVoiceAnswer('وعليكم السلام.');return;}
 if(/^(?:مرحبا|اهلا|اهلا وسهلا)$/.test(t)){speakVoiceAnswer('أهلاً، تفضل.');return;}
 if(/(?:الذكور|ذكور|الذكر|ذكر).{0,65}(?:الاقفاص|اقفاص|القفص|قفص|وين|اي قفص)|(?:الاقفاص|اقفاص|القفص|قفص).{0,65}(?:الذكور|ذكور|الذكر|ذكر)|(?:وزع|توزيع).{0,35}(?:الذكور|ذكور|ذكر)/.test(t)){speakVoiceAnswer(buildVoiceMaleCageAnswer(active));return;}
 // Explicit voice commands use guarded handlers; every write requires confirmation.
 if(parseVoiceBirthCommand(raw)){void handleVoiceBirthCommand(raw);return;}
 if(typeof handleVoiceRabbitEditCommand==='function'&&handleVoiceRabbitEditCommand(raw))return;
 if(handleVoiceArchiveCommand(raw))return;
 if(handleVoiceCageCommand(raw))return;
 if(parseVoiceRabbitCommand(raw)){void handleVoiceRabbitCommand(raw);return;}
 if(answerVoiceFinancePeriod(t))return;
 if(answerVoiceFinanceLifetime(raw))return;
 if(parseVoiceFinanceCommand(raw)){void handleVoiceFinance(raw);return;}
 if(/ابحث عن|دور على|فتش عن|فتشلي عن|دورلي على/.test(t)){
  const term=t.replace(/.*?(?:ابحث عن|دور على|فتش عن|فتشلي عن|دورلي على)\s*/,'').trim();
  if(!term||term===t){speakVoiceAnswer('احكي اسم الأرنب أو رقم القفص بعد كلمة ابحث عن.');return}
  $('searchInput').value=term;document.querySelector('[data-tab="rabbits"]')?.click();render();
  const found=active.filter(r=>[r.name,r.cage,r.id].some(v=>normalizeVoiceText(v).includes(normalizeVoiceText(term))));
  speakVoiceAnswer(found.length?`وجدت ${found.length} نتيجة: ${found.slice(0,5).map(r=>r.name).join('، ')}`:`لم أجد أرنباً يطابق ${term}`);return;
 }
 if(/(?:عدد|كم|اجمالي|الاجمالي|كمية).{0,20}(?:الاناث|اناث|انثي|انثى|الانثي)|(?:الاناث|اناث|انثي|انثى|الانثي).{0,20}(?:عدد|كم|اجمالي|الاجمالي|كمية)/.test(t)){speakVoiceAnswer(`عدد الإناث النشطات ${active.filter(r=>r.sex==='أنثى').length}`);return}
 if(/(?:الذكور|ذكور|ذكر)/.test(t)){speakVoiceAnswer(`عدد الذكور النشطين ${active.filter(r=>r.sex==='ذكر').length}`);return}
 if(/(?:مريض|مرضي|مرضى|المريضه|المريضه|المرضي)/.test(t)){speakVoiceAnswer(`عدد الأرانب المريضة ${active.filter(r=>r.status==='مريض').length}`);return}
 if(/(?:موعد الولاده|الولادات? المتوقعه|ولادات? متوقعه|الولادات? المتوقعة|ولادات? متوقعة|الحوامل|حامل|التزاوج|متي تولد)/.test(t)){
  const rows=pending.slice().sort((a,b)=>a.due.localeCompare(b.due)).map(m=>`${db.rabbits.find(r=>r.id===m.female)?.name||'أنثى'} موعدها ${formatDate(m.due)}`);
  speakVoiceAnswer(rows.length?`لديك ${rows.length} ولادة متوقعة. ${rows.slice(0,6).join('، ')}`:'لا توجد ولادات متوقعة مسجلة حالياً.');return;
 }
 if(/(?:الصغار|الخلف[هة]|الارانب الصغير[هة])/.test(t)){speakVoiceAnswer(`عدد الخلفة: ${active.filter(isKitRecord).length}`);return}
 if(/(?:الارشيف|المؤرشفه|المباع|المتوفي|النافق)/.test(t)){const archived=db.rabbits.filter(r=>r.archived),dead=archived.filter(r=>r.archiveReason==='نافق'),sold=archived.filter(r=>r.archiveReason==='تم بيعه'),wantsList=/(?:اعرض|اذكر|اسماء|مين|من هم)/.test(t);if(/(?:نافق|متوفي|ميت)/.test(t)){speakVoiceAnswer(`عدد الأرانب النافقة في الأرشيف ${dead.length}`);return}if(/(?:مباع|مبيوع|بيع)/.test(t)){speakVoiceAnswer(`عدد الأرانب المباعة في الأرشيف ${sold.length}`);return}if(wantsList){const rows=archived.slice(0,8).map(r=>`${r.id} ${r.archiveReason||'مؤرشف'}`);speakVoiceAnswer(archived.length?`الأرشيف يحتوي ${archived.length} سجلاً. ${rows.join('، ')}${archived.length>8?'، وهناك سجلات أخرى':''}`:'الأرشيف فارغ.');return}speakVoiceAnswer(`عدد الأرانب في الأرشيف ${archived.length}، منها ${sold.length} مباعة و${dead.length} نافقة.`);return}
 if(/(?:الاقفاص|القفص|عدد الاقفاص)/.test(t)){
  const cages=[...new Set(active.map(r=>String(r.cage||'').trim()).filter(Boolean))];speakVoiceAnswer(cages.length?`عدد الأقفاص المستخدمة ${cages.length}: ${cages.join('، ')}`:'لا توجد أرقام أقفاص مسجلة.');return;
 }
 if(/(?:المبيعات|المصروفات|المصاريف|الربح|الخساره|الحسابات)/.test(t)&&!/(?:اليوم|امس|امبارح|تاريخ|فتره|الفتره|بين|من\\s+\\d)/.test(t)){
  const totals=financeTotals(db.sales,db.expenses),audit=financeAudit(db.sales,db.expenses);
  const excluded=audit.sales.invalidDate+audit.sales.invalidAmount+audit.sales.future+audit.expenses.invalidDate+audit.expenses.invalidAmount+audit.expenses.future+audit.legacySales.invalidDate+audit.legacySales.invalidAmount+audit.legacySales.future;
  const warning=(excluded?' تنبيه: استبعدت '+excluded+' حركة غير صالحة.':'')+(audit.legacySaleRows?' تم احتساب حركات بيع قديمة ضمن المبيعات.':'');
  speakVoiceAnswer(buildVoiceFinanceAnswer(t,totals)+warning);return;
 }
 if(/(?:عدد الارانب|كم ارنب|اجمالي الارانب|المجموع|الارانب النشطه|ارانب نشطه|اجمع لي الارانب)/.test(t)){speakVoiceAnswer(`عدد الأرانب: ${active.length}`);return}
 const financeMonthKeys=[...new Set([...db.sales,...db.expenses].map(row=>normalizeDateInput(row?.date)).filter(validDate).map(date=>date.slice(0,7)))].sort();
 const financeMonths=Object.fromEntries(financeMonthKeys.map(key=>{const [year,month]=key.split('-').map(Number),from=key+'-01',to=key+'-'+String(new Date(Date.UTC(year,month,0)).getUTCDate()).padStart(2,'0');return [key,financeTotals(db.sales,db.expenses,from,to)];}));
 const aiContext={
  currentDate:today(),serial:{lastUsed:latestUsedSerial(),latestAssignedId:latestAssignedRabbitId(db.rabbits)},
  totals:{active:active.length,female:active.filter(r=>r.sex==='أنثى').length,male:active.filter(r=>r.sex==='ذكر').length,sick:active.filter(r=>r.status==='مريض').length,kits:active.filter(isKitRecord).length,archived:db.rabbits.filter(r=>r.archived).length,cages:[...new Set(active.map(r=>String(r.cage||'').trim()).filter(Boolean))].length},
  rabbits:active.slice(0,100).map(r=>({id:r.id,sex:r.sex,status:r.status,cage:r.cage||'',birth:r.birth||'',mother:r.parentIds?.mother||'',father:r.parentIds?.father||''})),
  selectedRabbit:rabbitContext?{id:rabbitContext.rabbit.id,sex:rabbitContext.rabbit.sex,status:rabbitContext.rabbit.status,birth:rabbitContext.rabbit.birth||'',cage:rabbitContext.rabbit.cage||'',healthHistory:(rabbitContext.rabbit.healthHistory||[]).slice(-8),weights:(rabbitContext.rabbit.weights||[]).slice(-8),birthHistory:rabbitContext.rabbit.birthHistory||[],offspring:{born:rabbitContext.born,currentlyActive:rabbitContext.liveKits},matings:rabbitContext.matings.slice(0,8).map(m=>({date:m.date,due:m.due,outcome:m.outcome,done:m.done,actualBirth:m.actualBirth||''})),litters:rabbitContext.litters.slice(0,8).map(l=>({date:l.date,count:l.count,father:l.father||''}))}:null,
  expectedBirths:pending.slice(0,50).map(m=>({female:db.rabbits.find(r=>r.id===m.female)?.id||m.female,due:m.due})),
  finance:{...financeTotals(db.sales,db.expenses),months:financeMonths}
 };
 const veterinaryMode=(typeof veterinaryConsultationPending!=='undefined'&&veterinaryConsultationPending)||/(?:طبيبي البيطري|الطبيب البيطري|استشارة بيطرية|استشارة طبيب|ارنب.*(?:مريض|تعبان|ما بياكل|لا ياكل|اسهال|انتفاخ|تنفس)|(?:مريض|تعبان|ما بياكل|لا ياكل|اسهال|انتفاخ|تنفس).*ارنب)/.test(t);
 if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;
 void askMazraatiAI(raw,{...aiContext,consultationMode:veterinaryMode?'veterinary':'general'});

}
let activeVoiceRecognition=null;
function acceptVoiceTranscript(transcript){const clean=String(transcript||'').trim();if(typeof voiceConversationHistory==='undefined')voiceConversationHistory=[];if(!clean){voiceConversationActive=false;voiceConversationRestartPending=false;if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;alert('لم ألتقط كلاماً واضحاً. اقترب من الهاتف وتحدث بوضوح ثم أعد المحاولة.');return}voiceConversationRestartPending=false;voiceConversationHistory.push({role:'user',text:clean});voiceConversationHistory=voiceConversationHistory.slice(-12);voiceResponsePending=true;try{answerVoiceQuestion(clean)}catch(error){voiceConversationActive=false;voiceResponsePending=false;console.error('voice-answer-dispatch',error);alert('تعذر تجهيز الرد. أعد المحاولة.')}}
async function voiceCallWithTimeout(operation,milliseconds,code){
 let timer;
 try{
  return await Promise.race([
   Promise.resolve().then(operation),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(code)),milliseconds)})
  ]);
 }finally{if(timer)clearTimeout(timer)}
}
// Prefer Syrian Arabic recognition; use Egyptian Arabic or generic Arabic only as fallbacks.
// Avoid a synchronous language-list round trip on every microphone tap.
async function preferredArabicSpeechLanguage(){return 'ar-SY';}
async function stopVoiceOutputBeforeListening(){
 const nativeTts=window.MazraatiTextToSpeech;
 if(typeof voiceOutputActive==='undefined'||!voiceOutputActive)return;
 try{if(typeof nativeTts?.stop==='function')await Promise.race([nativeTts.stop(),new Promise(resolve=>setTimeout(resolve,1500))])}catch(error){console.warn('voice-output-stop-before-listening',error)}
 try{if('speechSynthesis'in window)speechSynthesis.cancel()}catch(error){console.warn('browser-voice-output-stop-before-listening',error)}
 voiceOutputActive=false;
}
async function stopVoiceInputBeforePlayback(){
 const button=typeof $==='function'?$('voiceBtn'):null;
 if(!button||button.dataset.voiceListening!=='true')return;
 if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;
 button.dataset.voiceCancelled='true';
 const native=window.MazraatiSpeechRecognition;
 try{
  if(native&&window.Capacitor?.isNativePlatform?.())await Promise.race([native.stop(),new Promise(resolve=>setTimeout(resolve,1500))]);
  else if(activeVoiceRecognition){activeVoiceRecognition.__mazraatiSuppressTranscript=true;activeVoiceRecognition.stop();}
 }catch(error){console.warn('voice-input-stop-before-playback',error)}
 button.dataset.voiceListening='false';
 button.dataset.voiceStarting='false';
 const label=button.querySelector('.assistant-label');if(label)label.textContent='احكي معي';
}
async function stopVoicePlaybackAndReset(){
 const button=typeof $==='function'?$('voiceBtn'):null;
 voiceConversationActive=false;voiceConversationRestartPending=false;
 voicePlaybackGeneration++;voiceRequestGeneration++;voiceResponsePending=false;
 try{activeVoiceAnswerController?.abort()}catch(error){console.warn('voice-request-cancel',error)}
 activeVoiceAnswerController=null;
 const nativeTts=window.MazraatiTextToSpeech;
 try{await Promise.race([Promise.resolve(nativeTts?.stop?.()),new Promise(resolve=>setTimeout(resolve,1200))])}catch(error){console.warn('voice-output-manual-stop',error)}
 try{if('speechSynthesis'in window)speechSynthesis.cancel()}catch(error){console.warn('browser-voice-output-manual-stop',error)}
 voiceOutputActive=false;
 const native=window.MazraatiSpeechRecognition;
 if(button?.dataset.voiceListening==='true'){
  button.dataset.voiceCancelled='true';
  try{if(native&&window.Capacitor?.isNativePlatform?.())await Promise.race([native.stop(),new Promise(resolve=>setTimeout(resolve,900))]);else if(activeVoiceRecognition){activeVoiceRecognition.__mazraatiSuppressTranscript=true;activeVoiceRecognition.stop();}}catch(error){console.warn('voice-input-reset-after-stop',error)}
 }
 if(button){
  button.dataset.voiceListening='false';button.dataset.voiceStarting='false';button.dataset.voiceCancelled='false';button.dataset.voiceOutput='false';button.dataset.active='false';
  button.setAttribute?.('aria-label','بدء التحدث');
  const label=button.querySelector('.assistant-label');if(label)label.textContent='احكي معي';
 }
}
// dev87: collect separate Android speech segments across pauses until the user submits the turn.
async function handleVoiceButton(event){
 event?.preventDefault?.();
 const button=$('voiceBtn');button.dataset ||= {};const label=button.querySelector('.assistant-label'),original='احكي معي';
 if((typeof voiceResponsePending!=='undefined'&&voiceResponsePending)||(typeof voiceOutputActive!=='undefined'&&voiceOutputActive)||button.dataset.voiceOutput==='true'){
  await stopVoicePlaybackAndReset();
  return;
 }
 voiceConversationActive=true;
 button.dataset ||= {};
 const native=window.MazraatiSpeechRecognition;
 const isNative=Boolean(native&&window.Capacitor?.isNativePlatform?.());
 // Keep the button clickable while listening so a second tap can submit the complete spoken turn.
 if(button.dataset.voiceListening==='true'){
  voiceConversationRestartPending=false;
  label.textContent='بوقف التسجيل وبجهّز جوابك…';
  if(isNative){
   button.dataset.voiceStopRequested='true';
   try{await Promise.race([native.stop(),new Promise(resolve=>setTimeout(resolve,2500))]);}catch(error){console.warn('voice-manual-stop',error)}
  }else if(activeVoiceRecognition){try{activeVoiceRecognition.stop()}catch(error){console.warn('voice-manual-stop',error)}}
  return;
 }
 if(button.dataset.voiceStarting==='true')return;
 button.dataset.voiceStarting='true';
 button.dataset.voiceListening='true';
 button.dataset.voiceStopRequested='false';
 label.textContent='بجهّز الميكروفون…';button.dataset.active='true';
 try{
  await stopVoiceOutputBeforeListening();
  if(isNative){
   const available=await voiceCallWithTimeout(()=>native.available(),5000,'VOICE_AVAILABILITY_TIMEOUT');
   if(!available?.available)throw new Error('خدمة التعرف على الكلام غير متاحة على هذا الجهاز.');
   let permission=await voiceCallWithTimeout(()=>native.checkPermissions(),7000,'VOICE_PERMISSION_TIMEOUT');
   if(permission?.speechRecognition!=='granted')permission=await voiceCallWithTimeout(()=>native.requestPermissions(),10000,'VOICE_PERMISSION_TIMEOUT');
   if(permission?.speechRecognition!=='granted')throw new Error('يلزم السماح للتطبيق باستخدام الميكروفون والتعرف على الكلام.');
   const speechLanguage=await preferredArabicSpeechLanguage();
   label.textContent='أسمعك الآن… احكي براحتك، واضغط المايك مرة ثانية لما تخلص.';button.dataset.active='true';
   // Collect completed speech segments until the user taps the mic to submit the whole turn.
   const candidates=[speechLanguage,'ar-EG'];
   const transcripts=[];
   let candidateIndex=0,emptySegments=0,lastSpeechAt=Date.now();
   const idleLimit=25000;
   if(button.dataset.voiceStopRequested==='true')throw new Error('لم ألتقط كلاماً؛ أعد الضغط وتحدث براحتك.');
   while(button.dataset.voiceListening==='true'&&button.dataset.voiceStopRequested!=='true'){
    let timer;
    try{
     const result=await Promise.race([
      native.start({language:candidates[candidateIndex],maxResults:3,popup:false,prompt:'تحدث الآن بالعربية',partialResults:false}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('VOICE_RECOGNITION_TIMEOUT')),30000)})
     ]);
     if(button.dataset.voiceCancelled==='true'){if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;return;}
     const matches=Array.isArray(result?.matches)?result.matches:[];
     const segment=matches.find(value=>typeof value==='string'&&value.trim())?.trim()||'';
     if(segment){
      transcripts.push(segment);
      lastSpeechAt=Date.now();
      emptySegments=0;
      candidateIndex=0;
      label.textContent='سمعتك، كمل كلامك براحتك… اضغط المايك لما تخلص.';
     }else emptySegments++;
    }catch(error){
     if(button.dataset.voiceCancelled==='true'){if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;return;}
     if(button.dataset.voiceStopRequested==='true')break;
     const message=String(error?.message||error).toLowerCase();
     const retryable=message.includes('no match')||message.includes('speech timeout')||message.includes('no speech')||message.includes("didn't understand")||message.includes('did not understand')||message.includes('try again')||message.includes('server disconnected')||message.includes('network')||message.includes('unsupported')||message.includes('language')||Number(error?.code)===2||Number(error?.code)===7||Number(error?.code)===11;
     if(error?.message==='VOICE_RECOGNITION_TIMEOUT'){
      try{const stopping=native.stop();Promise.resolve(stopping).catch(stopError=>console.warn('speech-stop-after-timeout',stopError))}catch(stopError){console.warn('speech-stop-after-timeout',stopError)}
      if(transcripts.length)break;
      throw error;
     }
     if(!retryable){if(transcripts.length)break;throw error;}
     if((message.includes('unsupported')||message.includes('language')||message.includes('no match')||message.includes('no-speech')||message.includes('no speech')||message.includes("didn't understand")||message.includes('did not understand')||message.includes('try again'))&&candidateIndex<candidates.length-1)candidateIndex++;
     emptySegments++;
    }finally{if(timer)clearTimeout(timer)}
    if(button.dataset.voiceStopRequested==='true')break;
    if(Date.now()-lastSpeechAt>=idleLimit){if(transcripts.length)break;if(emptySegments>=3)throw new Error('لم ألتقط كلاماً واضحاً. اضغط الميكروفون وحاول مرة ثانية.');}
    if(emptySegments>=3&&!transcripts.length)throw new Error('لم ألتقط كلاماً واضحاً بعد عدة محاولات. جرّب مرة ثانية بهدوء.');
    await new Promise(resolve=>setTimeout(resolve,220));
   }
   if(button.dataset.voiceCancelled==='true'){if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;return;}
   const transcript=transcripts.join(' ').trim();
   if(!transcript)throw new Error('لم ألتقط كلاماً واضحاً. اضغط الميكروفون وتحدث مرة ثانية.');
   button.dataset.voiceListening='false';button.dataset.voiceStarting='false';button.dataset.active='false';
   label.textContent='وصل كلامك، بجهّز الجواب…';
   acceptVoiceTranscript(transcript);
   return;
  }
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR)throw new Error('التعرف على الكلام غير مدعوم هنا بعد. استخدم نسخة أندرويد الأصلية أو الكتابة مؤقتاً.');
  const rec=new SR();activeVoiceRecognition=rec;
  rec.lang='ar-SY';rec.continuous=true;rec.interimResults=false;rec.maxAlternatives=1;
  label.textContent='أسمعك الآن… اضغط المايك مرة ثانية لما تخلص كلامك.';button.dataset.active='true';
  let receivedResult=false,reportedError=false,transcripts=[];
  rec.onresult=e=>{if(activeVoiceRecognition!==rec)return;for(let i=Number.isInteger(e.resultIndex)?e.resultIndex:Math.max(0,e.results.length-1);i<e.results.length;i++){const result=e.results[i];if(result.isFinal){const phrase=String(result[0]?.transcript||'').trim();if(phrase)transcripts.push(phrase);}}receivedResult=transcripts.length>0;};
  rec.onerror=e=>{reportedError=true;if(e.error==='not-allowed'||e.error==='service-not-allowed')alert('الميكروفون غير مسموح. فعّل إذن الميكروفون للتطبيق من إعدادات الهاتف.');else if(e.error==='network')alert('خدمة تحويل الصوت إلى نص لم تستجب. هذا لا يعني أن سؤالك غير مفهوم؛ افحص الإنترنت وأعد المحاولة.');else if(e.error==='no-speech')alert('لم ألتقط كلاماً. اضغط الميكروفون وتحدث بوضوح.');else if(e.error!=='aborted')alert('تعذر تشغيل التعرف الصوتي: '+(e.error||'خطأ غير معروف'))};
  rec.onend=()=>{if(activeVoiceRecognition===rec)activeVoiceRecognition=null;button.dataset.voiceListening='false';button.dataset.voiceStarting='false';label.textContent=original;button.dataset.active='false';if(rec.__mazraatiSuppressTranscript){transcripts.length=0;}else if(transcripts.length)acceptVoiceTranscript(transcripts.join('، '));else{if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;if(!reportedError)alert('انتهى الاستماع دون التقاط كلام. أعد المحاولة.')}};
  rec.start();
  return;
 }catch(error){console.error('voice-input',error);voiceConversationActive=false;voiceConversationRestartPending=false;if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;
  const voiceErrorText=String(error?.message||'').toLowerCase();const message=/no match|didn't understand|did not understand|try again/.test(voiceErrorText)?'ما التقطت السؤال بوضوح بعد محاولتين. هذا مش معناه إن سؤالك غلط؛ جرّب تحكيه مرة ثانية بهدوء.':/network|server disconnected/.test(voiceErrorText)?'انقطع اتصال خدمة التعرّف على الصوت. افحص الإنترنت وحاول مرة ثانية.':error?.message==='VOICE_RECOGNITION_TIMEOUT'?'انتهت مهلة الاستماع بعد 30 ثانية. أُوقف الاستماع؛ اضغط الميكروفون وحاول مجدداً.':error?.message==='VOICE_AVAILABILITY_TIMEOUT'?'تأخر فحص خدمة الميكروفون. أعد المحاولة.':error?.message==='VOICE_PERMISSION_TIMEOUT'?'تأخر التحقق من إذن الميكروفون. أغلق التطبيق وافتحه ثم أعد المحاولة.':error?.message||'تعذر تشغيل الميكروفون. تحقق من الإذن ثم أعد المحاولة.';
  alert(message);
 }finally{
  button.dataset.voiceStarting='false';
  button.dataset.voiceListening='false';
  button.dataset.voiceCancelled='false';
  button.dataset.voiceStopRequested='false';
  if(isNative||!activeVoiceRecognition){label.textContent=original;button.dataset.active='false';}
 }
}
let veterinaryConsultationPending=false;
$('voiceBtn').addEventListener('click',handleVoiceButton);
$('vetConsultBtn')?.addEventListener('click',()=>{
 veterinaryConsultationPending=true;
 const mic=$('voiceBtn');
 if(mic?.dataset.voiceListening==='true'){const label=mic.querySelector('.assistant-label');if(label)label.textContent='أكمل سؤالك للمساعد الذكي…';return;}
 void handleVoiceButton();
});
$('speakerBtn')?.addEventListener('click',()=>{
 if(!lastVoiceAnswer){alert('لا يوجد رد سابق لتشغيله. استخدم الميكروفون واسأل أولاً.');return;}
 voiceConversationActive=false;voiceConversationRestartPending=false;
 const mic=$('voiceBtn');
 // Start TTS inside the actual tap whenever the microphone is already idle.
 // This preserves Android WebView's transient user activation for browser TTS fallback.
 if(mic?.dataset.voiceListening==='true'){
  void stopVoiceInputBeforePlayback().then(()=>speakVoiceAnswer(lastVoiceAnswer));
 }else{
  void speakVoiceAnswer(lastVoiceAnswer);
 }
});
if(cageMigrationBackup){try{makeBackup(JSON.parse(cageMigrationBackup),'نسخة قبل توحيد ترقيم الأقفاص');if(save())cageMigrationBackup=null;}catch(error){console.error('cage-id-migration-backup',error);}}
try{if(!storageLoadError&&localStorage.getItem(KEY)&&!readBackups().length)makeBackup(db,'نسخة أولية من البيانات الموجودة')}catch(e){}
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));

// dev31 calendar regression fix: tolerate Android WebView retargeting taps to the active dialog.
// Arabic Gregorian date picker: ISO values remain unchanged for application logic.
const AR_MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const AR_WEEKDAYS=['ح','ن','ث','ر','خ','ج','س'];
let activeDateInput=null,shownDateMonth=null;
function displayArabicDate(value){
 if(!validDate(value))return '';
 const parts=value.split('-').map(Number);
 return parts[2]+' '+AR_MONTHS[parts[1]-1]+' '+parts[0];
}
function dateEntryDisplay(value){
 if(!validDate(value))return '';
 const [year,month,day]=value.split('-');
 return day+'/'+month+'/'+year;
}
function setDateFieldValue(input,value){
 if(!input)return;
 input.value=String(value??'');
 const display=input.parentElement?.querySelector('.ar-date-display');
 if(display){display.value=dateEntryDisplay(input.value);display.setCustomValidity('')}
}
function commitArabicDateInput(display,input){
 const raw=String(display.value||'').trim();
 if(!raw){
  input.value='';
  display.setCustomValidity(display.required?'هذا التاريخ مطلوب.':'');
  if(!display.required){input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}
  return !display.required;
 }
 const date=normalizeDateInput(raw);
 if(!validDate(date)){display.setCustomValidity('صيغة التاريخ غير صحيحة. اكتب يوم/شهر/سنة أو اختر التاريخ من التقويم.');return false;}
 if((input.min&&date<input.min)||(input.max&&date>input.max)){display.setCustomValidity('التاريخ خارج النطاق المسموح.');return false;}
 input.value=date;
 display.value=dateEntryDisplay(date);
 display.setCustomValidity('');
 input.dispatchEvent(new Event('input',{bubbles:true}));
 input.dispatchEvent(new Event('change',{bubbles:true}));
 return true;
}
// Date fields added dynamically are enhanced even when the input itself is the inserted node.
function enhanceDateInputs(root=document){
 const inputs=[];
 if(root.nodeType===1&&root.matches?.('input[type="date"]'))inputs.push(root);
 inputs.push(...root.querySelectorAll('input[type="date"]'));
 inputs.filter(input=>!input.dataset.arDateReady).forEach(input=>{
  input.dataset.arDateReady='1';
  const wasRequired=input.required;
  const wrap=document.createElement('span');wrap.className='ar-date-field';
  input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);
  input.classList.add('ar-date-source');input.type='hidden';input.required=false;input.setAttribute('aria-hidden','true');input.tabIndex=-1;
  const display=document.createElement('input');display.type='text';display.inputMode='numeric';display.required=wasRequired;display.className='ar-date-display';display.placeholder='يوم/شهر/سنة أو اختر من التقويم';display.value=dateEntryDisplay(input.value);display.setAttribute('aria-label','التاريخ');
  const button=document.createElement('button');button.type='button';button.className='ar-date-open';button.textContent='▦';button.setAttribute('aria-label','فتح التقويم');
  wrap.append(display,button);
  // Bind directly: Android WebView can retarget delegated document clicks inside <dialog>.
  button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();activeDateInput=input;const base=validDate(input.value)?input.value:today();shownDateMonth=base.slice(0,7);renderArabicDatePicker()});
  display.addEventListener('input',()=>{
   display.setCustomValidity('');
   // Android numeric keyboards may omit '/' and '-'. Insert separators for DDMMYYYY.
   const digits=display.value.replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660)).replace(/\D/g,'').slice(0,8);
   if(digits.length===8)display.value=digits.slice(0,2)+'/'+digits.slice(2,4)+'/'+digits.slice(4);
  });
  display.addEventListener('blur',()=>commitArabicDateInput(display,input));
  input.addEventListener('change',()=>{display.value=dateEntryDisplay(input.value);display.setCustomValidity('')});
 });
}
function renderArabicDatePicker(){
 if(!activeDateInput)return;
 const parts=shownDateMonth.split('-').map(Number),year=parts[0],month=parts[1];
 const first=new Date(Date.UTC(year,month-1,1)).getUTCDay();
 const days=new Date(Date.UTC(year,month,0)).getUTCDate();
 const min=activeDateInput.min||'',max=activeDateInput.max||'';
 let cells=AR_WEEKDAYS.map(x=>'<span class="ar-date-weekday">'+x+'</span>').join('');
 for(let i=0;i<first;i++)cells+='<span class="ar-date-empty"></span>';
 for(let day=1;day<=days;day++){
  const iso=year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
  const disabled=(min&&iso<min)||(max&&iso>max);
  cells+='<button type="button" class="ar-date-day'+(iso===activeDateInput.value?' selected':'')+'" data-date-value="'+iso+'" '+(disabled?'disabled':'')+'>'+day+'</button>';
 }
 let panel=document.getElementById('arDatePicker');
 if(!panel){panel=document.createElement('section');panel.id='arDatePicker';panel.className='ar-date-picker';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','اختيار التاريخ');attachArabicDatePickerPanel(panel)}
 // A native modal dialog makes the rest of document.body inert. Keep the picker
 // inside the same dialog as its date input so Android WebView can receive taps.
 const host=activeDateInput.closest('dialog')||document.body;
 const inDialog=host instanceof HTMLDialogElement;
 panel.classList.toggle('ar-date-in-dialog',inDialog);
 if(panel.parentElement!==host)host.appendChild(panel);
 panel.innerHTML='<div class="ar-date-head"><button type="button" data-date-nav="-1" aria-label="الشهر السابق">‹</button><strong>'+AR_MONTHS[month-1]+' '+year+'</strong><button type="button" data-date-nav="1" aria-label="الشهر التالي">›</button><button type="button" data-date-close class="ar-date-close">×</button></div><div class="ar-date-grid">'+cells+'</div><div class="ar-date-foot"><button type="button" data-date-clear>مسح التاريخ</button><button type="button" data-date-today>اليوم</button></div>';
 panel.hidden=false;
 // Avoid scrolling/focusing the native dialog when the custom picker opens.
}
function closeArabicDatePicker(){const p=document.getElementById('arDatePicker');if(p)p.hidden=true;activeDateInput=null}
// Closing a form dialog must also dismiss its calendar and release the input reference.
document.addEventListener('close',event=>{if(event.target instanceof HTMLDialogElement&&activeDateInput&&event.target.contains(activeDateInput))closeArabicDatePicker()},true);
function handleArabicDatePickerPanelClick(event){
 event.stopPropagation();
 const target=event.composedPath?.()[0]||event.target;
 const nav=target.closest('[data-date-nav]');
 if(nav){const p=shownDateMonth.split('-').map(Number),d=new Date(Date.UTC(p[0],p[1]-1+Number(nav.dataset.dateNav),1));shownDateMonth=d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0');renderArabicDatePicker();return}
 if(target.closest('[data-date-close]')){closeArabicDatePicker();return}
 const day=target.closest('[data-date-value]');
 if(day&&activeDateInput){
  activeDateInput.value=day.dataset.dateValue;
  const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value=dateEntryDisplay(activeDateInput.value);
  activeDateInput.dispatchEvent(new Event('input',{bubbles:true}));activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));
  closeArabicDatePicker();return;
 }
 if(target.closest('[data-date-clear]')&&activeDateInput){
  activeDateInput.value='';const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value='';
  activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));closeArabicDatePicker();return;
 }
 if(target.closest('[data-date-today]')&&activeDateInput){
  const now=today();if((!activeDateInput.min||now>=activeDateInput.min)&&(!activeDateInput.max||now<=activeDateInput.max)){
   activeDateInput.value=now;const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value=dateEntryDisplay(now);
   activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));
  }closeArabicDatePicker();
 }
}
function attachArabicDatePickerPanel(panel){
 if(panel.dataset.eventsReady)return;
 panel.dataset.eventsReady='1';
 // Handle taps on the calendar itself before they can bubble to the document's
 // outside-click closer. Android WebView may retarget the first tap in dialogs.
 panel.addEventListener('click',handleArabicDatePickerPanelClick);
}
document.addEventListener('click',event=>{
 // Android WebView may retarget taps inside a native dialog. Inspect the
 // composed event path so a calendar tap is never mistaken for an outside tap.
 const path=event.composedPath?.()||[event.target];
 const opener=path.find(node=>node instanceof Element&&node.matches('.ar-date-open'));
 if(opener){
  event.preventDefault();
  activeDateInput=opener.parentElement.querySelector('input.ar-date-source');
  if(!activeDateInput)return;
  const base=validDate(activeDateInput.value)?activeDateInput.value:today();
  shownDateMonth=base.slice(0,7);renderArabicDatePicker();return;
 }
 const insidePicker=path.some(node=>node instanceof Element&&(node.id==='arDatePicker'||node.classList.contains('ar-date-field')));
 // Android WebView may retarget a calendar tap to the native dialog itself.
 // Treat the active dialog as inside the picker boundary so its first tap cannot close it.
 const activeDialog=activeDateInput?.closest('dialog');
 const insideActiveDialog=Boolean(activeDialog&&path.includes(activeDialog));
 if(activeDateInput&&!insidePicker&&!insideActiveDialog)closeArabicDatePicker();
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&activeDateInput)closeArabicDatePicker();
});

enhanceDateInputs();
new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)enhanceDateInputs(node)}))).observe(document.body,{childList:true,subtree:true});

migratePaddedRabbitIds();
void migrateSexIdentifiedKitIds();
render();
if(storageLoadError)alert('تحذير حماية البيانات: تعذرت قراءة السجل المحلي. أوقف التطبيق الحفظ والكتابة حتى لا تُمحى بياناتك. استعد نسخة احتياطية سليمة قبل متابعة الاستخدام.');

// dev56: rebuild after aligning Android workflow with this branch.

// dev78: voice test assertions synchronized with guarded dispatch and logged failures.
).exec(String(id||'').toUpperCase());if(match){const n=Number(match[1]);if(Number.isSafeInteger(n))d.rabbitIdCounters[prefixForRabbitId(id)]=Math.max(d.rabbitIdCounters[prefixForRabbitId(id)],n)}}}
  let cagesChanged=false;
  d.rabbits.forEach(r=>{if(!r||typeof r!=='object'||Array.isArray(r))throw Error('invalid rabbit');r.weights ||= [];r.cageHistory ||= [];r.healthHistory ||= [];r.statusHistory ||= [];r.parentIds ||= {};cagesChanged=normalizeRabbitCageFields(r)||cagesChanged;});
  if(cagesChanged)cageMigrationBackup=raw;
  return d;
 }catch(err){
  cageMigrationBackup=null;
  storageLoadError=err;
  if(raw!==null){try{if(localStorage.getItem(CORRUPT_KEY)===null)localStorage.setItem(CORRUPT_KEY,raw)}catch(_){} }
  return fresh();
 }
}
let db=load();
let summaryFilter='all';
let lastSavedDb=JSON.parse(JSON.stringify(db));
function readBackups(){try{const x=JSON.parse(localStorage.getItem(BACKUP_KEY)||'[]');return Array.isArray(x)?x.filter(b=>b&&typeof b.data==='string'&&b.id):[]}catch{return []}}
function makeBackup(data,reason='حفظ تلقائي'){
 const raw=JSON.stringify(data),list=readBackups();
 if(list.length&&list[list.length-1].data===raw)return;
 list.push({id:uid(),at:new Date().toISOString(),reason,data:raw});
 // إذا اقتربت مساحة التخزين من الامتلاء، نقلّل عدد النسخ تدريجياً مع إبقاء أحدث نسخة.
 for(let keep=Math.min(MAX_BACKUPS,list.length);keep>=1;keep--){
  try{localStorage.setItem(BACKUP_KEY,JSON.stringify(list.slice(-keep)));return}
  catch(err){if(keep===1)throw err}
 }
}
function save(){
 if(storageLoadError){alert('توقفت الكتابة لحماية بياناتك: تعذرت قراءة السجل المحفوظ. لم تُستبدل البيانات التالفة، ويمكنك استعادة نسخة احتياطية سليمة.');return false}
 db.rabbits.forEach(normalizeRabbitCageFields);
 const raw=JSON.stringify(db);
 try{
  // تُكتب نسخة الاسترداد أولاً؛ إذا فشل النسخ لا نستبدل سجل البيانات الأساسي بصمت.
  makeBackup(db);
  localStorage.setItem(KEY,raw);
  lastSavedDb=JSON.parse(raw);
 }catch(err){
  db=JSON.parse(JSON.stringify(lastSavedDb));
  alert('تعذّر إكمال الحفظ الآمن. أُعيدت البيانات في الذاكرة إلى آخر نسخة محفوظة بنجاح. صدّر نسخة JSON أو حرّر مساحة ثم حاول مجدداً.');
  render();
  return false;
 }
 render();if($('backupList'))renderBackups();if(!IS_DEMO_MODE)queueSharedSync(false);return true;
}
function backupStats(data){const rabbits=Array.isArray(data?.rabbits)?data.rabbits:[],active=rabbits.filter(r=>!r.archived).length,archived=rabbits.length-active,finance=financeTotals(data?.sales,data?.expenses);return {total:rabbits.length,active,archived,sales:finance.sales,expenses:finance.expenses,net:finance.net}}
function showBackupDetails(id){const item=readBackups().find(x=>x.id===id);if(!item)return;try{const data=JSON.parse(item.data),stats=backupStats(data);$('backupDetailTitle').textContent='تفاصيل النسخة';$('backupDetailContent').innerHTML='<p><b>التاريخ:</b> '+esc(formatDateTime(item.at))+'</p><p><b>سبب الحفظ:</b> '+esc(item.reason||'نسخة تلقائية')+'</p><p><b>إجمالي سجلات الأرانب:</b> '+stats.total+'</p><p><b>الأرانب النشطة:</b> '+stats.active+'</p><p><b>الأرانب في الأرشيف:</b> '+stats.archived+'</p><p><b>إجمالي المبيعات:</b> '+stats.sales.toFixed(2)+'</p><p><b>إجمالي المصاريف:</b> '+stats.expenses.toFixed(2)+'</p><p><b>الصافي:</b> '+stats.net.toFixed(2)+'</p>';}catch{$('backupDetailContent').textContent='تعذر قراءة بيانات هذه النسخة.';}showAppDialog($('backupDetailDialog'))}
function renderBackups(){const list=readBackups().slice().reverse();$('backupList').innerHTML=list.length?list.map(b=>{let stats={total:0,active:0,archived:0};try{stats=backupStats(JSON.parse(b.data))}catch{}return `<article class="rabbit-card"><div><h3>${esc(formatDateTime(b.at))}</h3><div class="muted">${esc(b.reason)} · نشط ${stats.active} · أرشيف ${stats.archived} · الإجمالي ${stats.total}</div></div><div class="rabbit-actions"><button class="small-btn" data-backup-details="${esc(b.id)}">تفاصيل</button><button class="small-btn" data-backup-restore="${esc(b.id)}">استعادة النسخة</button></div></article>`}).join(''):'<div class="empty">لا توجد نسخ محفوظة بعد.</div>'}
async function exportBackup(data=db){
 const filename=`نسخة-مزرعتي-${today()}.json`;
 const json=JSON.stringify(data,null,2);
 // Native Android: create a real JSON file and share its content URI.
 try{
  const nativeBackup=window.MazraatiBackup;
  if(window.Capacitor?.isNativePlatform?.()&&nativeBackup?.Filesystem&&nativeBackup?.Share){
   const path=`mazraati-backups/${filename}`;
   await nativeBackup.Filesystem.writeFile({path,data:json,directory:nativeBackup.Directory.Cache,encoding:nativeBackup.Encoding.UTF8,recursive:true});
   const saved=await nativeBackup.Filesystem.getUri({path,directory:nativeBackup.Directory.Cache});
   if(!saved?.uri)throw Error('تعذر الحصول على مسار ملف النسخة');
   await nativeBackup.Share.share({title:'نسخة احتياطية من مزرعتي للأرانب',text:'ملف النسخة الاحتياطية بصيغة JSON',url:saved.uri,dialogTitle:'حفظ أو مشاركة النسخة الاحتياطية'});
   return true;
  }
 }catch(error){
  if(error?.name==='AbortError')return false;
  console.error('native-backup-export-failed',error);
  alert('تعذر إنشاء أو مشاركة ملف النسخة الاحتياطية على الجهاز. لم تتغير بيانات القطيع.');
  return false;
 }
 // Browser fallback for non-native web use.
 try{
  const blob=new Blob([json],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=filename;link.style.display='none';document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  return true;
 }catch(error){
  console.error('backup-export-failed',error);
  alert('تعذر تصدير ملف JSON. لم تتغير بيانات القطيع؛ جرّب مرة أخرى.');
  return false;
 }
}
function normalizeImported(d){
 if(!d||typeof d!=='object'||Array.isArray(d)||!Array.isArray(d.rabbits)||!Array.isArray(d.matings))throw Error('invalid backup structure');
 for(const k of Object.keys(fresh()))if(d[k]===undefined){d[k]=k==='rabbitIdCounters'?{M:0,F:0,B:0}:[]}else if(k==='rabbitIdCounters'&&(!d[k]||typeof d[k]!=='object'||Array.isArray(d[k])))throw Error('invalid rabbit ID counters');else if(k!=='rabbitIdCounters'&&!Array.isArray(d[k]))throw Error('invalid backup collection');
 const ids=new Set();
 for(const r of d.rabbits){if(!r||typeof r!=='object'||Array.isArray(r)||typeof r.id!=='string'||!r.id.trim()||typeof r.name!=='string'||!r.name.trim()||!['ذكر','أنثى','غير محدد'].includes(r.sex))throw Error('invalid rabbit record');if(ids.has(r.id))throw Error('duplicate rabbit id');ids.add(r.id);if(r.birth&& !validDate(r.birth))throw Error('invalid rabbit birth date');r.weights ||= [];r.cageHistory ||= [];r.healthHistory ||= [];r.statusHistory ||= [];r.parentIds ||= {};if(typeof normalizeRabbitCageFields==='function')normalizeRabbitCageFields(r);if(!Array.isArray(r.weights)||!Array.isArray(r.cageHistory)||!Array.isArray(r.healthHistory)||!Array.isArray(r.statusHistory)||typeof r.parentIds!=='object'||Array.isArray(r.parentIds))throw Error('invalid rabbit history')}
 const matingIds=new Set();
 for(const m of d.matings){const cancelled=Boolean(m?.cancelledAt);const validCancellation=cancelled&&validDate(m.cancelledAt)&&validDate(m.cancelledDue)&&m.done===true&&(m.due===null||m.due===m.cancelledDue)&&['أُلغي بسبب بيع الأنثى','أُلغي بسبب نفوق الأنثى'].includes(m.outcome);if(!m||typeof m!=='object'||Array.isArray(m)||typeof m.id!=='string'||!m.id.trim()||matingIds.has(m.id)||typeof m.female!=='string'||!m.female.trim()||!validDate(m.date)||(!validCancellation&&(!validDate(m.due)||m.due!==dateAdd(m.date,30)))||typeof m.done!=='boolean'||(m.outcome!==undefined&&!['بانتظار الفحص','حامل','لم يحدث حمل','تمت الولادة','أُلغي بسبب بيع الأنثى','أُلغي بسبب نفوق الأنثى'].includes(m.outcome)))throw Error('invalid mating record');matingIds.add(m.id);const female=d.rabbits.find(r=>r.id===m.female);if(!female||female.sex!=='أنثى')throw Error('missing or invalid mating female');if(m.male){const male=d.rabbits.find(r=>r.id===m.male);if(!male||male.sex!=='ذكر')throw Error('missing or invalid mating male')}if(m.actualBirth&&(!validDate(m.actualBirth)||m.actualBirth<m.date||!m.done))throw Error('invalid actual birth date')}
 const checkHistoryDate=(item,key='date')=>item&&typeof item==='object'&&!Array.isArray(item)&&validDate(item[key]);
 for(const r of d.rabbits){
  if(r.previousIds!==undefined&&(!Array.isArray(r.previousIds)||new Set(r.previousIds).size!==r.previousIds.length||r.previousIds.some(id=>typeof id!=='string'||!id.trim())))throw Error('invalid previous rabbit identifiers');
  for(const w of r.weights)if(!checkHistoryDate(w)||!Number.isFinite(Number(w.value))||Number(w.value)<=0)throw Error('invalid weight history');
  for(const h of r.cageHistory)if(!checkHistoryDate(h)||typeof h.to!=='string')throw Error('invalid cage history');
  for(const h of r.healthHistory)if(!checkHistoryDate(h)||typeof h.symptoms!=='string'||!h.symptoms.trim()||(h.recovered&&!validDate(h.recovered)))throw Error('invalid health history');
  for(const h of r.statusHistory)if(!checkHistoryDate(h)||typeof h.to!=='string')throw Error('invalid status history');
  if(r.birthHistory!==undefined){if(!Array.isArray(r.birthHistory))throw Error('invalid birth history');for(const h of r.birthHistory)if(!checkHistoryDate(h)||!Number.isInteger(Number(h.count))||Number(h.count)<1)throw Error('invalid birth history item')}
  if(r.weaningDate!==undefined&&r.weaningDate!==null&&(!validDate(r.weaningDate)||!validDate(r.birth)||r.weaningDate<r.birth))throw Error('invalid weaning date');
  if(r.parentIds?.mother&&!ids.has(r.parentIds.mother))throw Error('missing kit mother');if(r.parentIds?.father&&!ids.has(r.parentIds.father))throw Error('missing kit father');
 }
 const usedRabbitAliases=new Set(ids);for(const r of d.rabbits)for(const alias of r.previousIds||[]){if(usedRabbitAliases.has(alias))throw Error('duplicate current or previous rabbit identifier');usedRabbitAliases.add(alias)}
 const litterIds=new Set();
 for(const l of d.litters){if(!l||typeof l!=='object'||Array.isArray(l)||typeof l.id!=='string'||!l.id.trim()||litterIds.has(l.id)||!validDate(l.date)||!Number.isInteger(Number(l.count))||Number(l.count)<1||Number(l.count)>30||!ids.has(l.mother))throw Error('invalid litter record');litterIds.add(l.id);const mother=d.rabbits.find(r=>r.id===l.mother);if(mother.sex!=='أنثى')throw Error('invalid litter mother');if(l.father&&!ids.has(l.father))throw Error('missing litter father');if(l.matingId&&!matingIds.has(l.matingId))throw Error('missing litter mating')}
 for(const r of d.rabbits)if(r.litterId&&!litterIds.has(r.litterId))throw Error('missing rabbit litter');
 for(const group of ['expenses','sales'])for(const item of d[group])if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.id!=='string'||!item.id.trim()||typeof item.item!=='string'||!item.item.trim()||!Number.isFinite(Number(item.amount))||Number(item.amount)<=0||!validDate(item.date))throw Error('invalid finance record');
 for(const sale of d.sales){if(sale.rabbitIds!==undefined){if(!Array.isArray(sale.rabbitIds)||!sale.rabbitIds.length||new Set(sale.rabbitIds).size!==sale.rabbitIds.length)throw Error('invalid sale rabbit links');for(const id of sale.rabbitIds){const rabbit=d.rabbits.find(r=>r.id===id);if(!rabbit||!rabbit.archived||rabbit.archiveSaleId!==sale.id||rabbit.archiveDate!==sale.date)throw Error('sale and archive link mismatch')}}}
 for(const purchase of d.expenses.filter(x=>x.kind==='purchase')){const ids=Array.isArray(purchase.rabbitIds)&&purchase.rabbitIds.length?purchase.rabbitIds:[purchase.rabbitId];if(!ids.length||new Set(ids).size!==ids.length)throw Error('invalid purchase rabbit links');for(const id of ids){const rabbit=d.rabbits.find(r=>r.id===id);if(!rabbit||rabbit.purchaseFinanceId!==purchase.id||rabbit.purchaseDate!==purchase.date)throw Error('purchase and rabbit link mismatch')}}
 const reminderIds=new Set();for(const item of d.reminders){if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.id!=='string'||!item.id.trim()||reminderIds.has(item.id)||typeof item.title!=='string'||!item.title.trim()||!validDateTime(item.at)||typeof item.seen!=='boolean')throw Error('invalid reminder record');reminderIds.add(item.id)}
 // Keep each independent ID sequence monotonic across JSON export/import, even if old records were deleted.
 const counters=d.rabbitIdCounters&&typeof d.rabbitIdCounters==='object'&&!Array.isArray(d.rabbitIdCounters)?d.rabbitIdCounters:{};
 d.rabbitIdCounters={M:0,F:0,B:0};
 for(const prefix of ['M','F','B']){const stored=Number(counters[prefix]);d.rabbitIdCounters[prefix]=Number.isSafeInteger(stored)&&stored>0?stored:0;}
 for(const rabbit of d.rabbits)for(const identifier of [rabbit.id,...(rabbit.previousIds||[])]){const match=/^([MFB])0*(\d+)$/i.exec(String(identifier||'').trim());if(!match)continue;const prefix=match[1].toUpperCase(),serial=Number(match[2]);if(Number.isSafeInteger(serial))d.rabbitIdCounters[prefix]=Math.max(d.rabbitIdCounters[prefix],serial)}
 return d
}
function ageAtDate(b,reference){if(!b||!validDate(b)||!reference||!validDate(reference)||b>reference)return '';const [by,bm,bd]=b.split('-').map(Number),[ny,nm,nd]=reference.split('-').map(Number);let years=ny-by,months=nm-bm,days=nd-bd;if(days<0){months--;days+=new Date(Date.UTC(ny,nm-1,0)).getUTCDate()}if(months<0){years--;months+=12}const parts=[];if(years)parts.push(`${years} سنة`);if(months)parts.push(`${months} شهر`);if(days||!parts.length)parts.push(`${days} يوم`);return parts.join(' و ')}
function age(b){if(!b)return 'غير مسجل';if(!validDate(b))return 'تاريخ غير صالح';const current=today();if(b>current)return 'لم يولد بعد';const [by,bm,bd]=b.split('-').map(Number),[ny,nm,nd]=current.split('-').map(Number);let years=ny-by,months=nm-bm,days=nd-bd;if(days<0){months--;const daysInPreviousMonth=new Date(Date.UTC(ny,nm-1,0)).getUTCDate();days+=daysInPreviousMonth}if(months<0){years--;months+=12}const parts=[];if(years)parts.push(`${years} سنة`);if(months)parts.push(`${months} شهر`);if(days||!parts.length)parts.push(`${days} يوم`);return parts.join(' و ')}
function activeRabbits(){return db.rabbits.filter(r=>!r.archived)}
function activePendingMatings(matings=db.matings,rabbits=db.rabbits){const activeFemales=new Set(rabbits.filter(r=>!r.archived&&r.sex==='أنثى').map(r=>r.id));const latestByFemale=new Map();for(const m of matings){if(m.done||m.cancelledAt||m.outcome==='لم يحدث حمل'||!activeFemales.has(m.female))continue;const previous=latestByFemale.get(m.female);if(!previous||String(m.date||'').localeCompare(String(previous.date||''))>0||(m.date===previous.date&&String(m.id||'').localeCompare(String(previous.id||''))>0))latestByFemale.set(m.female,m)}return [...latestByFemale.values()]}
function cancelPendingMatingsForRabbit(rabbit,reason,date,matings=db.matings){if(!rabbit?.id)return 0;let n=0;for(const m of matings){if(m.female!==rabbit.id||m.done||m.actualBirth||m.litterId)continue;m.cancelledAt=date||today();m.cancelReason=reason;m.cancelledDue=m.due||null;m.due=null;m.done=true;m.outcome=reason==='تم بيعه'?'أُلغي بسبب بيع الأنثى':'أُلغي بسبب نفوق الأنثى';n++}return n}
const idWasUsed=id=>{const key=String(id||'').trim().toUpperCase();return db.rabbits.some(r=>[r.id,...(r.previousIds||[])].some(value=>String(value||'').trim().toUpperCase()===key))};
const allRabbitIdentifiers=()=>db.rabbits.flatMap(r=>[r.id,...(r.previousIds||[])]).map(id=>String(id||'').trim().toUpperCase());
const latestUsedSerial=prefix=>Math.max(Number.isSafeInteger(Number(db.rabbitIdCounters?.[prefix]))?Number(db.rabbitIdCounters[prefix]):0,0,...allRabbitIdentifiers().map(id=>new RegExp('^'+(prefix||'[MFB]')+'(\\d+)$','i').exec(id)).filter(Boolean).map(m=>Number(m[1])));
function rememberRabbitIdHighWater(ids){
 db.rabbitIdCounters ||= {};
 for(const id of ids){const match=/^([MFB])(\d+)$/i.exec(String(id||'').trim());if(!match)continue;const prefix=match[1].toUpperCase(),number=Number(match[2]);if(Number.isSafeInteger(number))db.rabbitIdCounters[prefix]=Math.max(Number(db.rabbitIdCounters[prefix])||0,number)}
}
function nextLocalRabbitIds(prefix,count){
 if(!['M','F','B'].includes(prefix)||!Number.isInteger(count)||count<1||count>1000)throw Error('نوع أو عدد الأرقام المطلوبة غير صالح');
 let serial=latestUsedSerial(prefix)+1;const taken=new Set(allRabbitIdentifiers()),ids=[];
 while(ids.length<count){const id=prefix+serial++;if(!taken.has(id)){taken.add(id);ids.push(id)}}
 rememberRabbitIdHighWater(ids);
 return ids;
}
async function allocateRabbitIds(prefix,count=1){
 const cfg=sharedSyncClient.config(),hasAnySyncSetting=Boolean(cfg.url||cfg.anonKey||cfg.farmId);
 if(!hasAnySyncSetting)return nextLocalRabbitIds(prefix,count);
 if(!cfg.url||!cfg.anonKey||!cfg.farmId||!sharedSyncClient.session()?.access_token)throw Error('إعداد المزامنة غير مكتمل أو لم يتم تسجيل الدخول؛ أكمل إعداد الحساب قبل إنشاء أرقام مشتركة');
 const ids=await sharedSyncClient.allocateRabbitIds(prefix,count);
 rememberRabbitIdHighWater(ids);
 return ids;
}
const isKitRecord=r=>Boolean(r&&/^B\d+$/.test(String(r.id||'')));
 const isOffspringRecord=r=>Boolean(r&&(r.litterId||isKitRecord(r)));
const latestAssignedRabbitId=rabbits=>{
 if(!Array.isArray(rabbits)||!rabbits.length)return '—';
 const hasAssignmentDates=rabbits.some(r=>r.idAssignedAt||r.createdAt);
 const latest=hasAssignmentDates?rabbits.slice().sort((a,b)=>String(b.idAssignedAt||b.createdAt||'').localeCompare(String(a.idAssignedAt||a.createdAt||'')))[0]:rabbits[rabbits.length-1];
 return String(latest?.id||'—');
};
function replaceRabbitId(oldId,newId){if(oldId===newId)return;for(const r of db.rabbits){if(r.parentIds?.mother===oldId)r.parentIds.mother=newId;if(r.parentIds?.father===oldId)r.parentIds.father=newId}for(const m of db.matings){if(m.female===oldId)m.female=newId;if(m.male===oldId)m.male=newId}for(const l of db.litters){if(l.mother===oldId)l.mother=newId;if(l.father===oldId)l.father=newId}for(const sale of db.sales){if(sale.rabbitId===oldId)sale.rabbitId=newId;if(Array.isArray(sale.rabbitIds))sale.rabbitIds=sale.rabbitIds.map(id=>id===oldId?newId:id)}for(const expense of db.expenses){if(expense.rabbitId===oldId)expense.rabbitId=newId;if(Array.isArray(expense.rabbitIds))expense.rabbitIds=expense.rabbitIds.map(id=>id===oldId?newId:id)}}
function migratePaddedRabbitIds(){
 let changed=false;
 for(const r of db.rabbits.slice()){
  const match=/^([MFB])0+([1-9][0-9]*)$/i.exec(String(r.id||''));
  if(!match)continue;
  const oldId=r.id,nextId=match[1].toUpperCase()+String(Number(match[2]));
  if(idWasUsed(nextId))continue;
  replaceRabbitId(oldId,nextId);
  r.previousIds=[...(r.previousIds||[]),oldId];
  r.id=nextId;
  if(r.name===oldId)r.name=nextId;
  changed=true;
 }
 if(changed)save();
 return changed;
}
async function migrateSexIdentifiedKitIds(){
 const candidates=db.rabbits.filter(r=>!r.archived&&/^B\d+$/.test(String(r.id||''))&&(r.sex==='ذكر'||r.sex==='أنثى'));
 let changed=false;
 for(const rabbit of candidates){
  const oldId=rabbit.id,prefix=rabbit.sex==='ذكر'?'M':'F';
  let nextId;
  try{nextId=(await allocateRabbitIds(prefix,1))[0]}catch(error){console.error('kit-sex-id-migration',error);break}
  if(!nextId||idWasUsed(nextId)){console.error('kit-sex-id-migration-collision',nextId);break}
  rabbit.previousIds=[...(rabbit.previousIds||[]),oldId];
  replaceRabbitId(oldId,nextId);
  rabbit.id=nextId;
  if(rabbit.name===oldId)rabbit.name=nextId;
  rabbit.idAssignedAt=new Date().toISOString();
  changed=true;
 }
 if(changed)save();
 return changed;
}

const normalizeRabbitLookup=value=>String(value??'').replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660)).trim().replace(/[\u064B-\u065F\u0670]/g,'').toLocaleUpperCase().replace(/\s+/g,'').replace(/^([MFB])0+(\d+)$/,'$1$2');
const findRabbitByInputId=value=>{const key=normalizeRabbitLookup(value),matches=db.rabbits.filter(r=>normalizeRabbitLookup(r.id)===key);return matches.length===1?matches[0]:null};
const rabbitIdMatchesQuery=(id,query)=>{const q=normalizeRabbitLookup(query),candidate=normalizeRabbitLookup(id);if(!q)return true;if(candidate===q)return true;if(/^\d+$/.test(q))return /^[MFB]0*\d+$/i.test(candidate)&&Number(candidate.slice(1))===Number(q);return false};
function render(){const active=activeRabbits(),pending=activePendingMatings();$('totalCount').textContent=active.length;$('femaleCount').textContent=active.filter(r=>r.sex==='أنثى').length;$('maleCount').textContent=active.filter(r=>r.sex==='ذكر').length;$('kitCount').textContent=active.filter(isKitRecord).length;$('dueCount').textContent=pending.filter(m=>m.outcome!=='لم يحدث حمل').length;$('archivedCount').textContent=db.rabbits.filter(r=>r.archived).length;$('lastUsedId').textContent=latestAssignedRabbitId(db.rabbits);
 const q=$('searchInput').value.trim();const lookup=normalizeRabbitLookup(q);const list=active.filter(r=>(summaryFilter==='all'||(summaryFilter==='female'&&r.sex==='أنثى')||(summaryFilter==='male'&&r.sex==='ذكر')||(summaryFilter==='kits'&&isKitRecord(r)))&&(!q||rabbitIdMatchesQuery(r.id,q)||(r.previousIds||[]).some(id=>rabbitIdMatchesQuery(id,q))||String(r.cage||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()||String(r.name||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()));
 $('rabbitList').innerHTML=list.length?list.map(r=>{const latestWeight=latestRabbitWeight(r),litter=db.litters.find(x=>x.id===r.litterId),mother=db.rabbits.find(x=>x.id===(r.parentIds?.mother||litter?.mother)),father=db.rabbits.find(x=>x.id===(r.parentIds?.father||litter?.father));return `<article class="rabbit-card"><div><h3>${esc(r.id)} <span class="rabbit-id-cage">· القفص ${esc(r.cage||"غير محدد")}</span></h3><div class="muted">${esc(r.sex)} · ${esc(r.status)} · العمر ${age(r.birth)}</div><div class="rabbit-meta"><span class="rabbit-meta-weight">⚖️ الوزن: ${latestWeight?`${Number(latestWeight.value).toLocaleString('ar')} غ`:'غير مسجل'}</span><span class="rabbit-meta-cage">🏠 القفص: ${esc(r.cage||'غير محدد')}</span></div>${isOffspringRecord(r)?`<div class="muted">الأم: ${esc(mother?.id||'غير مسجلة')} · الأب: ${esc(father?.id||'غير مسجل')}</div>`:''}</div><div class="rabbit-actions"><button class="small-btn" data-detail="${r.id}">السجل</button><button class="small-btn" data-edit="${r.id}">تعديل</button></div></article>`}).join(''):'<div class="empty">لا توجد نتائج.</div>';
 const searchSummary=$('searchSummary');if(searchSummary){const exactCage=q?active.filter(r=>String(r.cage||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()):[];const rabbitMatches=q?active.filter(r=>rabbitIdMatchesQuery(r.id,q)||(r.previousIds||[]).some(id=>rabbitIdMatchesQuery(id,q))):[];if(exactCage.length){searchSummary.innerHTML=`<article class="search-result-summary"><h3>القفص ${esc(exactCage[0].cage)}</h3><p>عدد الأرانب الموجودة حالياً: <b>${exactCage.length}</b></p><p>${exactCage.map(r=>esc(r.id)).join('، ')}</p></article>`}else if(rabbitMatches.length){searchSummary.innerHTML=rabbitMatches.map(r=>{const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father),health=(r.healthHistory||[]).slice().reverse().find(x=>!x.recovered),mating=db.matings.filter(x=>x.female===r.id||x.male===r.id).slice().sort((a,b)=>b.date.localeCompare(a.date))[0],births=(r.birthHistory||[]).reduce((n,x)=>n+Number(x.count||0),0);return `<article class="search-result-summary"><h3>${esc(r.id)}</h3><p>${esc(r.sex)} · ${esc(r.status)} · العمر ${age(r.birth)} · القفص ${esc(r.cage||'—')}</p><p>النسب: الأم ${esc(mother?.id||'غير مسجلة')} · الأب ${esc(father?.id||'غير مسجل')}</p><p>الصحة: ${health?`مريض منذ ${esc(formatDate(health.date))} — ${esc(health.symptoms)}`:'لا توجد حالة مرضية مفتوحة'}</p><p>آخر تزاوج: ${mating?`${esc(formatDate(mating.date))} — ${esc(mating.outcome||'بانتظار الفحص')}`:'لا يوجد'} · المواليد المسجلون للأم: ${births}</p><button class="small-btn" type="button" data-search-detail="${esc(r.id)}">فتح السجل الكامل</button></article>`}).join('')}else searchSummary.innerHTML=''}
 const females=active.filter(r=>r.sex==='أنثى'),males=active.filter(r=>r.sex==='ذكر');
 const selectedMatingFemale=$('matingFemale').value,selectedMatingMale=$('matingMale').value;
 $('matingFemale').innerHTML='<option value="">اختر الأم</option>'+females.map(r=>`<option value="${r.id}">${esc(r.id)}</option>`).join('');$('matingFemale').disabled=!females.length;
 $('matingFemale').value=females.some(r=>r.id===selectedMatingFemale)?selectedMatingFemale:'';
 $('matingMale').innerHTML='<option value="">اختر الذكر</option>'+(males.length?males.map(r=>`<option value="${r.id}">${esc(r.id)}</option>`).join(''):'<option value="__none" disabled>لا توجد ذكور مسجلة بعد</option>');$('matingMale').disabled=false;
 $('matingMale').value=males.some(r=>r.id===selectedMatingMale)?selectedMatingMale:'';
  const currentMatings=activePendingMatings().filter(m=>m.outcome!=='لم يحدث حمل');
  const failedMatings=db.matings.filter(m=>m.outcome==='لم يحدث حمل');
  const activeHtml=currentMatings.slice().reverse().map(m=>{const f=db.rabbits.find(r=>r.id===m.female),male=db.rabbits.find(r=>r.id===m.male);const left=Math.ceil((new Date(m.due+'T12:00:00')-new Date(today()+'T12:00:00'))/86400000),previous=(m.history||[]).map(h=>formatDate(h.date)).join('، ');return `<article class="rabbit-card"><div><h3>${esc(f?.id||'أنثى غير موجودة')}</h3><div class="muted">تاريخ التزاوج: ${esc(formatDate(m.date))} · الذكر: ${esc(male?.id||'غير محدد')}</div><div class="muted">موعد الولادة المتوقع: ${esc(formatDate(m.due))} · ${left>=0?`باقي ${left} يوم`:'تجاوز الموعد ولم تُسجّل الولادة بعد'}</div>${previous?`<div class="muted">محاولات سابقة محفوظة: ${esc(previous)}</div>`:''}</div></article>`}).join('');
  const failedHtml=failedMatings.length?'<h3>محاولات سابقة لم يحدث فيها حمل</h3>'+failedMatings.slice().reverse().map(m=>{const f=db.rabbits.find(r=>r.id===m.female);return `<article class="rabbit-card"><div><h3>${esc(f?.id||'أنثى غير موجودة')}</h3><div class="muted">تاريخ المحاولة: ${esc(formatDate(m.date))} · النتيجة: لم يحدث حمل</div></div></article>`}).join(''):'';
  $('matingList').innerHTML=(activeHtml||'<div class="empty">لا توجد حالات تزاوج جارية حالياً.</div>')+failedHtml;
 renderAlerts();renderArchive();renderBirths();renderFinance();renderWeights();renderCages();renderStats();if($('backupList'))renderBackups();}

function renderWeights(){
  const active=activeRabbits();
  const selectedRabbit=$('farmWeightRabbit').value;
  $('farmWeightRabbit').innerHTML='<option value="">اختر الأرنب</option>'+active.map(r=>`<option value="${esc(r.id)}">${esc(r.id)} · ${esc(r.sex)}</option>`).join('');
  if(active.some(r=>r.id===selectedRabbit))$('farmWeightRabbit').value=selectedRabbit;
  const query=normalizeRabbitLookup($('farmWeightSearch')?.value||'');
  const all=db.rabbits;
  const searched=query?all.find(r=>normalizeRabbitLookup(r.id)===query||(r.previousIds||[]).some(id=>normalizeRabbitLookup(id)===query)):null;
  const shown=query?(searched?[searched]:[]):active;
  const rows=[];
  shown.forEach(r=>{const weights=(r.weights||[]).slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));weights.forEach((w,index)=>rows.push({rabbit:r,weight:w,index,change:index?calculateWeightChange(weights[index-1],w):null}))});
  rows.sort((a,b)=>String(b.weight.date||'').localeCompare(String(a.weight.date||''))||String(a.rabbit.id).localeCompare(String(b.rabbit.id)));
  $('farmWeightList').innerHTML=rows.length?rows.map(x=>{const changeText=x.change?`فرق الوزن: ${x.change.diff>0?'+':''}${x.change.diff.toLocaleString('ar')} غ · المعدل: ${x.change.gramsPerDay===null?'غير متاح لعدم وجود أيام بين القياسين':`${x.change.gramsPerDay>0?'+':''}${x.change.gramsPerDay.toFixed(1)} غ/اليوم`}`:'لا يوجد قياس سابق';return `<article class="rabbit-card"><div><h3>${esc(x.rabbit.id)} · ${Number(x.weight.value).toLocaleString('ar')} غ</h3><div class="muted">${esc(formatDate(x.weight.date))} · القفص وقت القياس: ${esc(x.weight.cage||'غير مسجل في القياسات القديمة')}</div><div class="muted">${changeText}</div></div><button class="small-btn" type="button" data-weight-rabbit="${esc(x.rabbit.id)}">فتح سجل الأرنب</button></article>`}).join(''):'<div class="empty">'+(query&&searched?'لا توجد قياسات أوزان مسجلة لهذا الأرنب بعد.':'لا توجد قياسات أوزان مسجلة.')+'</div>';
  const result=$('farmWeightSearchResult');
  if(result){
   if(!query)result.innerHTML='';
   else if(!searched)result.innerHTML='<div class="empty">لم يُعثر على أرنب بهذا الرقم.</div>';
   else{
    const moves=(searched.cageHistory||[]).slice().sort((x,y)=>String(x.date||'').localeCompare(String(y.date||''))),lastMove=moves.at(-1);
    const cage=searched.archived?(searched.cageBeforeArchive||searched.cage||'غير مسجل'):(searched.cage||'غير محدد');
    const place=searched.archived?'الأرشيف':`القفص ${cage}`;
    const moveText=lastMove?`آخر نقل: ${formatDate(lastMove.date)} · من ${lastMove.from||'—'} إلى ${lastMove.to||'—'}`:'لا يوجد نقل قفص مسجل';
    result.innerHTML=`<article class="search-result-summary"><h3>${esc(searched.id)}</h3><p>المكان الحالي: ${esc(place)} · الحالة: ${esc(searched.archived?'مؤرشف':searched.status||'نشط')}</p><p>${esc(moveText)}</p><p>عدد قياسات الوزن: ${(searched.weights||[]).length}</p></article>`;
   }
  }
 }
 function renderCages(){
 const groups=new Map();activeRabbits().forEach(r=>{const cage=String(r.cage||'بدون قفص');if(!groups.has(cage))groups.set(cage,[]);groups.get(cage).push(r)});
 const html=[...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0],'ar')).map(([cage,rows])=>`<article class="rabbit-card"><div><h3>القفص ${esc(cage)}</h3><div class="muted">${rows.length} أرنب · ${rows.map(r=>esc(r.name)).join('، ')}</div></div><strong>${rows.length}</strong></article>`).join('');
 $('cageSummary').innerHTML=html||'<div class="empty">لا توجد أرانب مسجلة لعرض الأقفاص.</div>';
 $('cageStats').innerHTML=html||'<div class="empty">لا توجد بيانات أقفاص.</div>';
}
function renderStats(){
 const a=activeRabbits(),pending=activePendingMatings(),pregnant=new Set(pending.map(m=>m.female)).size;
 const females=a.filter(r=>r.sex==='أنثى').map(r=>{const history=Array.isArray(r.birthHistory)?r.birthHistory:[];return {rabbit:r,births:history.length,kits:history.reduce((n,h)=>n+Number(h.count||0),0)}}).sort((x,y)=>y.births-x.births||y.kits-x.kits||String(x.rabbit.name).localeCompare(String(y.rabbit.name),'ar'));
 $('femaleProduction').innerHTML=females.length?females.map(x=>{const next=activePendingMatings().find(m=>m.female===x.rabbit.id)||null;return `<article class="rabbit-card female-production-card"><div><h3>${esc(x.rabbit.id)}</h3><div class="muted">${x.births} ولادة · ${x.kits} مولوداً مسجلاً · القادمة: ${esc(next?.due?formatDate(next.due):'غير محددة')}</div></div><button class="small-btn" type="button" data-female-detail="${esc(x.rabbit.id)}">سجل الأم</button></article>`}).join(''):'<div class="empty">لا توجد إناث نشطة للمقارنة.</div>';
 const values=[['الإجمالي',a.length],['الإناث',a.filter(r=>r.sex==='أنثى').length],['الذكور',a.filter(r=>r.sex==='ذكر').length],['حوامل/لديهن تزاوج غير منتهٍ',pregnant],['الولادات المتوقعة',pending.filter(m=>m.outcome!=='لم يحدث حمل').length],['الصغار',a.filter(isKitRecord).length],['إجمالي الولادات',db.litters.length]];
 $('statsSummary').innerHTML=values.map(([label,value])=>`<article class="summary"><span>${label}</span><strong>${value}</strong></article>`).join('');
 if(!$('statsFrom').value){const d=new Date();d.setDate(1);setDateFieldValue($('statsFrom'),`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`);}
 if(!$('statsTo').value)setDateFieldValue($('statsTo'),today());
}
function calculatePeriod(){const from=$('statsFrom').value,to=$('statsTo').value;if(!from||!to||from>to){$('periodStats').textContent='تحقق من تاريخ البداية والنهاية.';return}const litters=db.litters.filter(l=>l.date>=from&&l.date<=to);const kits=litters.reduce((n,l)=>n+Number(l.count||0),0);$('periodStats').textContent=`خلال الفترة من ${formatDate(from)} إلى ${formatDate(to)}: ${litters.length} ولادة، بإجمالي ${kits} صغير.`;}
function femaleBirthHistory(female,litters=[]){
 const records=new Map();
 for(const h of Array.isArray(female?.birthHistory)?female.birthHistory:[]){
  if(!h||!validDate(h.date))continue;
  const key=h.litterId?'litter:'+h.litterId:'legacy:'+h.date+':'+Number(h.count||0);
  records.set(key,{date:h.date,count:Number(h.count||0),litterId:h.litterId||''});
 }
 for(const l of (Array.isArray(litters)?litters:[]).filter(x=>x?.mother===female?.id)){
  if(!validDate(l.date))continue;
  const key=l.id?'litter:'+l.id:'legacy:'+l.date+':'+Number(l.count||0);
  if(!records.has(key))records.set(key,{date:l.date,count:Number(l.count||0),litterId:l.id||''});
 }
 return [...records.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
function searchFemaleBirthHistory(){
 const id=String($('femaleBirthSearchId').value||'').trim().toUpperCase();
 const from=$('femaleBirthFrom').value,to=$('femaleBirthTo').value,output=$('femaleBirthSearchResult');
 if(!id){output.textContent='أدخل رقم الأنثى للبحث.';return}
 if(Boolean(from)!==Boolean(to)||(from&&(!validDate(from)||!validDate(to)||from>to))){output.textContent='أدخل تاريخ البداية والنهاية معاً، وتأكد من صحة الفترة.';return}
 const female=db.rabbits.find(r=>r.sex==='أنثى'&&(String(r.id||'').toUpperCase()===id||(r.previousIds||[]).some(x=>String(x||'').toUpperCase()===id)));
 if(!female){output.textContent='لم يتم العثور على أنثى بهذا الرقم.';return}
 const all=femaleBirthHistory(female,db.litters),records=all.filter(x=>(!from||x.date>=from)&&(!to||x.date<=to));
 const kits=records.reduce((n,x)=>n+Number(x.count||0),0),range=from?`من ${formatDate(from)} إلى ${formatDate(to)}`:'من بداية السجل إلى اليوم';
 const rows=records.map((x,i)=>`<div class="detail-row">${i+1}. ${esc(formatDate(x.date))} · ${Number(x.count)||0} مولود</div>`).join('');
 output.innerHTML=`<article class="search-result-summary"><h3>سجل الأنثى ${esc(female.id)}</h3><p>الفترة: ${range}</p><p><b>${records.length}</b> ولادة · <b>${kits}</b> مولوداً مسجلاً</p>${rows||'<p>لا توجد ولادات مسجلة في هذه الفترة.</p>'}</article>`;
}

function calculateFinancePeriod(){
 const fromInput=$('financeFrom'),toInput=$('financeTo');
 for(const input of [fromInput,toInput]){
  const display=input.parentElement?.querySelector('.ar-date-display');
  if(display&&!commitArabicDateInput(display,input)){
   $('financeAudit').hidden=false;$('financeAudit').textContent='لم يتم الحصر: تحقق من كتابة التاريخين بصيغة يوم/شهر/سنة.';
   $('netTotal').textContent='تحقق من التاريخ';
   return false;
  }
 }
 const from=normalizeDateInput(fromInput.value),to=normalizeDateInput(toInput.value);
 if(!validDate(from)||!validDate(to)){
  $('financeAudit').hidden=false;$('financeAudit').textContent='لم يتم الحصر: أدخل تاريخ البداية وتاريخ النهاية بشكل صحيح.';
  $('netTotal').textContent='تحقق من التاريخ';
  return false;
 }
 if(from>to){
  $('financeAudit').hidden=false;$('financeAudit').textContent='لم يتم الحصر: تاريخ البداية يجب أن يكون قبل تاريخ النهاية أو مساوياً له.';
  $('netTotal').textContent='تحقق من ترتيب التاريخين';
  return false;
 }
 renderFinance();
 $('financeAudit').textContent='تم حصر الحسابات من '+formatDate(from)+' إلى '+formatDate(to)+'.\n'+$('financeAudit').textContent;
 return true;
}

function renderFinance(){
 if(!$('financeFrom').value){const d=new Date();d.setDate(1);setDateFieldValue($('financeFrom'),String(d.getFullYear())+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01');}
 if(!$('financeTo').value)setDateFieldValue($('financeTo'),today());
 const from=normalizeDateInput($('financeFrom').value),to=normalizeDateInput($('financeTo').value),valid=validDate(from)&&validDate(to)&&from<=to;
 const all=financeTotals(db.sales,db.expenses),period=valid?financeTotals(db.sales,db.expenses,from,to):{sales:0,expenses:0,net:0};
 const auditAll=financeAudit(db.sales,db.expenses),auditPeriod=valid?financeAudit(db.sales,db.expenses,from,to):null;
 const mergeStats=(a,b)=>Object.fromEntries(['total','included','invalidDate','invalidAmount','future','outside'].map(k=>[k,(a?.[k]||0)+(b?.[k]||0)]));
 const countText=x=>`الإجمالي ${x.total} · المحتسب ${x.included} · المستبعد ${x.total-x.included} (تاريخ غير صالح ${x.invalidDate}، مبلغ غير صالح ${x.invalidAmount}، مستقبلي ${x.future}، خارج الفترة ${x.outside})`;
 const auditSummary=a=>`المبيعات: ${countText(mergeStats(a.sales,a.legacySales))}. المصاريف: ${countText(a.expenses)}.`;
 $('financeAudit').hidden=true;
 $('financeAudit').textContent=`تدقيق السجل الكامل من البداية حتى اليوم — ${auditSummary(auditAll)}${auditPeriod?'\nتدقيق الفترة المختارة — '+auditSummary(auditPeriod):'\nالفترة المختارة غير صالحة؛ لم تُحتسب.'}${auditAll.duplicateCount?`\nتم منع احتساب ${auditAll.duplicateCount} حركة مكررة بالمعرّف نفسه.`:''}${auditAll.excluded.length?'\nحركات غير صالحة في السجل الكامل:\n'+auditAll.excluded.join('\n'):''}${auditPeriod?.excluded.length?'\nحركات مستبعدة من الفترة:\n'+auditPeriod.excluded.join('\n'):''}`;
 $('allSalesTotal').textContent=all.sales.toFixed(2);
 $('allExpensesTotal').textContent=all.expenses.toFixed(2);
 $('allNetTotal').textContent=all.net.toFixed(2);
 $('incomeTotal').textContent=period.sales.toFixed(2);
 $('expenseTotal').textContent=period.expenses.toFixed(2);
 $('netTotal').textContent=valid?period.net.toFixed(2):'تحقق من الفترة';
 const money=value=>{const n=Number(value);return Number.isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:0};
 const ledger=financeLedger(db.sales,db.expenses);
 const rows=[...ledger.salesRows.map(x=>({...x,kind:'sale',label:x._legacySale?'مبيعات قديمة':'مبيعات'})),...ledger.expenseRows.map(x=>({...x,kind:x.kind==='purchase'?'purchase':'expense',label:x.kind==='purchase'?'شراء أرنب':'مصروف'}))].sort((a,b)=>String(b._financeDate||b.date).localeCompare(String(a._financeDate||a.date)));
 $('financeList').innerHTML=rows.length?rows.map(x=>`<article class="rabbit-card"><div><h3>${esc(x.item||x.label)}</h3><div class="muted">${esc(formatDate(x._financeDate||x.date))} · ${x.label} · ${esc(x.notes||'—')}</div></div><div class="rabbit-actions"><strong>${x.kind==='sale'?'+':'−'}${money(x.amount).toFixed(2)}</strong><button class="small-btn" type="button" data-finance-edit="${esc(x.id)}" data-finance-kind="${x._legacySale?'legacy-sale':x.kind}">تعديل</button><button class="small-btn" type="button" data-finance-delete="${esc(x.id)}" data-finance-kind="${x._legacySale?'legacy-sale':x.kind}">حذف</button></div></article>`).join(''):'<div class="empty">لا توجد حركات مالية مسجلة.</div>';
}

function latestRabbitWeight(r){return (r?.weights||[]).slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))).at(-1)||null}
function rabbitWeightLabel(r){const w=latestRabbitWeight(r);return w?`${Number(w.value).toLocaleString('ar')} غ`:'غير مسجل'}
function renderBirths(){
 const selectedFemale=$('matingFemale').value;
 const eligible=activePendingMatings().filter(m=>m.female===selectedFemale);
 const selectedMating=eligible.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0]||null;
 $('birthMating').innerHTML=selectedMating?`<option value="${selectedMating.id}">${esc(selectedFemale)} · موعد متوقع ${esc(formatDate(selectedMating.due))}</option>`:'<option value="">اختر الأم أولاً وسجّل تزاوجاً جارياً</option>';
 $('birthMating').value=selectedMating?.id||'';
 $('birthMating').disabled=!selectedMating;
 $('birthSave').disabled=!selectedMating;
 $('litterList').innerHTML=db.litters.length?db.litters.slice().reverse().map(l=>{const f=db.rabbits.find(r=>r.id===l.mother),father=db.rabbits.find(r=>r.id===l.father),mating=db.matings.find(m=>m.id===l.matingId);const kits=db.rabbits.filter(r=>r.litterId===l.id);return `<article class="rabbit-card"><div><h3>${esc(f?.id||'أم غير موجودة')} · الولادة: ${esc(formatDate(l.date))}</h3><div class="muted">الموعد المتوقع: ${esc(mating?.due?formatDate(mating.due):'غير مسجل')} · الأب: ${esc(father?.id||'—')}</div><div class="muted">الخلفة: ${l.count} · السجلات الفردية: ${kits.length}</div></div><div class="rabbit-actions"><button class="small-btn" type="button" data-litter-date-edit="${esc(l.id)}">تعديل تاريخ الولادة</button><button class="small-btn" type="button" data-litter-edit="${esc(l.id)}">تعديل العدد</button></div></article>`}).join(''):'<div class="empty">لا توجد ولادات مسجلة بعد.</div>';
 const young=db.rabbits.filter(r=>isKitRecord(r)&&!r.archived).slice().sort((a,b)=>String(a.id).localeCompare(String(b.id),undefined,{numeric:true}));$('kitList').innerHTML=young.length?young.map(r=>{const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father);return `<article class="rabbit-card"><div><h3>${esc(r.id)} · ${esc(r.sex)}</h3><div class="muted">${esc(formatDate(r.birth))} · الأم ${esc(mother?.id||'—')} · الأب ${esc(father?.id||'—')} · القفص ${esc(r.cage||'—')} · الوزن ${esc(rabbitWeightLabel(r))}</div></div><button class="small-btn" type="button" data-kit-edit="${esc(r.id)}">تحديد الجنس / تعديل السجل</button></article>`}).join(''):'<div class="empty">لا توجد خلفة صغيرة مسجلة.</div>';
}
function renderAlerts(){const items=[];activePendingMatings().filter(m=>!m.seen).forEach(m=>{const f=db.rabbits.find(r=>r.id===m.female&&!r.archived);items.push({id:m.id,title:`موعد ولادة متوقع: ${f?.name||'أنثى'}`,at:m.due,kind:'mating',seen:false})});db.reminders.filter(r=>!r.seen).forEach(r=>items.push({...r,kind:'reminder'}));$('alertList').innerHTML=items.length?items.map(a=>`<article class="rabbit-card"><div><h3>${esc(a.title)}</h3><div class="muted">${esc(formatDateTime(a.at))} ${a.seen?'· تمت المشاهدة':'· لم تتم المشاهدة'}</div></div><button class="small-btn" data-seen="${a.id}" data-kind="${a.kind}">اطلعت</button></article>`).join(''):'<div class="empty">لا توجد تنبيهات غير مؤكدة حالياً.</div>'}
let alarmContext=null;let lastAlarmAt=0;let lastAlarmKeys='';
function unlockAlarmAudio(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!alarmContext)alarmContext=new AC();if(alarmContext.state==='suspended')alarmContext.resume()}catch(e){}}
function playAlarm(){try{if(!alarmContext||alarmContext.state!=='running')return;const start=alarmContext.currentTime;for(let i=0;i<3;i++){const osc=alarmContext.createOscillator(),gain=alarmContext.createGain();osc.type='sine';osc.frequency.value=880;gain.gain.setValueAtTime(0.0001,start+i*.32);gain.gain.exponentialRampToValueAtTime(.16,start+i*.32+.025);gain.gain.exponentialRampToValueAtTime(.0001,start+i*.32+.2);osc.connect(gain);gain.connect(alarmContext.destination);osc.start(start+i*.32);osc.stop(start+i*.32+.22)}}catch(e){}}
function checkDueAlarms(){const now=Date.now(),due=[];activePendingMatings().filter(m=>!m.seen&&validDate(m.due)&&m.due<=today()).forEach(m=>due.push(`m:${m.id}`));db.reminders.filter(r=>!r.seen&&validDateTime(r.at)&&new Date(r.at).getTime()<=now).forEach(r=>due.push(`r:${r.id}`));const keys=due.sort().join('|');if(keys&&keys!==lastAlarmKeys){lastAlarmKeys=keys;lastAlarmAt=0}if(keys&&now-lastAlarmAt>=60000){playAlarm();lastAlarmAt=now}}
document.addEventListener('pointerdown',unlockAlarmAudio,{passive:true});document.addEventListener('keydown',unlockAlarmAudio);setInterval(checkDueAlarms,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkDueAlarms();renderAlerts()}});
function renderArchive(){const q=normalizeRabbitLookup($('archiveSearch')?.value||'');const rows=db.rabbits.filter(r=>r.archived&&[r.name,r.id,...(r.previousIds||[]),r.cage,r.archiveReason,r.archiveDate,r.archiveSaleId].some(v=>normalizeRabbitLookup(v).includes(q)));$('archiveList').innerHTML=rows.length?rows.map(r=>{const sale=r.archiveSaleId?db.sales.find(s=>s.id===r.archiveSaleId):null;const saleInfo=sale?` · مبلغ البيع المسجل: ${esc(sale.amount)} · تاريخ البيع: ${esc(formatDate(sale.date))}`:'';const purchaseInfo=r.archiveReason==='تم إرجاعه للمورّد'?` · استرداد شراء: ${esc(r.returnedPurchaseAmount??'—')} · تاريخ الإرجاع: ${esc(formatDate(r.purchaseReturnDate||r.archiveDate))}`:'';const restore=r.archiveReason==='تم إرجاعه للمورّد'?'':`<button class="small-btn" data-restore="${r.id}">إرجاع للقطيع</button>`;return `<article class="rabbit-card"><div><h3>${esc(r.id)}</h3><div class="muted">${esc(r.archiveReason||'مؤرشف')} · ${esc(r.archivedAt||'')} · القفص السابق ${esc(r.cageBeforeArchive||r.cage||'—')}${saleInfo}${purchaseInfo}</div></div>${restore}</article>`}).join(''):'<div class="empty">الأرشيف فارغ.</div>'}
function updateRabbitAge(){const birth=normalizeDateInput($('rabbitBirth').value);$('rabbitAge').value=birth?ageAtDate(birth,today()):''}
$('rabbitBirth').addEventListener('change',updateRabbitAge);
function openRabbit(r){$('dialogTitle').textContent=r?'تعديل سجل الأرنب':'إضافة أرنب';$('rabbitId').value=r?.id||'';$('rabbitDisplayId').value=r?.id||'سيُنشأ تلقائياً عند الحفظ';$('rabbitName').value=r?.name||'';$('rabbitSex').value=r?.sex||'غير محدد';$('rabbitBreed').value=r?.breed||'';$('rabbitCage').value=r?.cage||'';setDateFieldValue($('rabbitBirth'),r?.birth||'');$('rabbitNotes').value=r?.notes||'';updateRabbitAge();showAppDialog($('rabbitDialog'))}
function calculateWeightChange(previous,current){if(!previous||!current)return null;const days=Math.round((new Date(current.date+'T12:00:00')-new Date(previous.date+'T12:00:00'))/86400000),diff=Number(current.value)-Number(previous.value);return {days,diff,gramsPerDay:days>0?diff/days:null}}
function detail(r){$('detailTitle').textContent=`سجل ${r.id}`;
 const linkedPurchase=r.purchaseFinanceId?db.expenses.find(x=>x.id===r.purchaseFinanceId&&x.kind==='purchase'):null;
 const cages=(r.cageHistory||[]).slice().reverse().map(x=>`<div class="detail-row">${esc(formatDate(x.date))}: من القفص ${esc(x.from||'—')} إلى ${esc(x.to||'—')}</div>`).join('')||'<p class="muted">لا توجد انتقالات أقفاص.</p>';

 const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father);
 const children=db.rabbits.filter(x=>x.parentIds?.mother===r.id||x.parentIds?.father===r.id);
 const family=`<div class="detail-row"><b>النسب:</b> الأم ${esc(mother?.id||'غير مسجلة')} · الأب ${esc(father?.id||'غير مسجل')}</div>`;
 const offspring=children.length?children.map(x=>`<div class="detail-row">${esc(x.id)} · ${esc(x.birth?formatDate(x.birth):'تاريخ الميلاد غير مسجل')}</div>`).join(''):'<p class="muted">لا توجد سجلات صغار مرتبطة بهذا الأرنب.</p>';
 const matingHistory=db.matings.filter(m=>m.female===r.id||m.male===r.id).slice().reverse().map(m=>{const partner=db.rabbits.find(x=>x.id===(m.female===r.id?m.male:m.female));return `<div class="detail-row">${esc(formatDate(m.date))} · الطرف الآخر: ${esc(partner?.id||'غير محدد')} · الموعد المتوقع: ${esc(formatDate(m.due))} · النتيجة: ${esc(m.outcome||(m.done?'مكتمل':'بانتظار الفحص'))}</div>`}).join('')||'<p class="muted">لا يوجد سجل تزاوج مرتبط.</p>';
 const birthHistory=(r.birthHistory||[]).slice().reverse().map(x=>`<div class="detail-row">${esc(formatDate(x.date))} · ${Number(x.count)||0} مولود</div>`).join('')||'<p class="muted">لا يوجد سجل ولادات مسجل لهذا الأرنب.</p>';
 $('detailContent').innerHTML=`<div class="detail-row"><b>المعرّف:</b> ${esc(r.id)}${r.previousIds?.length?` · المعرّفات السابقة: ${r.previousIds.map(esc).join('، ')}`:''} · <b>الجنس:</b> ${esc(r.sex)}</div><div class="detail-row"><b>السلالة:</b> ${esc(r.breed||'—')} · <b>القفص الحالي:</b> ${esc(r.cage||'—')}</div><div class="detail-row"><b>تاريخ الميلاد:</b> ${esc(r.birth?formatDate(r.birth):'—')} · <b>العمر:</b> ${age(r.birth)}</div><div class="detail-row"><b>ملاحظات:</b> ${esc(r.notes||'—')}</div>${family}<h3>سجل التزاوج</h3>${matingHistory}<h3>سجل الولادات</h3>${birthHistory}<h3>الصغار المرتبطون</h3>${offspring}${r.litterId?`<form id="weanForm" class="form-card"><label>تاريخ الفطام الفعلي<input id="weanDate" type="date" lang="ar-EG" value="${esc(r.weaningDate||'')}"></label><button class="small-btn">حفظ تاريخ الفطام</button></form>`:''}
 <h3>نقل القفص</h3><form id="cageForm" class="form-card"><label>رقم القفص الجديد<input id="newCage" required value="${esc(r.cage||'')}"></label><label>تاريخ النقل<input id="cageDate" type="date" lang="ar-EG" value="${today()}" required></label><button class="primary" type="submit">حفظ النقل</button></form>${cages}

  ${linkedPurchase&&!r.archived?`<button id="returnPurchasedRabbit" class="small-btn" type="button">إرجاع للمورّد واسترداد المبلغ</button>`:''}<button id="archiveRabbit" class="small-btn" type="button">أرشفة الأرنب</button>`;
 showAppDialog($('detailDialog'));
 if($('weanForm'))$('weanForm').onsubmit=e=>{e.preventDefault();const date=$('weanDate').value;if(date&&(!validDate(date)||date>today()||date<r.birth)){alert('تاريخ الفطام يجب أن يكون صحيحاً بين تاريخ الميلاد واليوم.');return}r.weaningDate=date||null;if(save())detail(r)};
 $('cageForm').onsubmit=e=>{e.preventDefault();const next=normalizeCageId($('newCage').value),date=normalizeDateInput($('cageDate').value);if(!next||!validDate(date)||date>today()){alert('أدخل رقم قفص وتاريخ نقل صحيحاً ليس في المستقبل.');return}if(next!==String(r.cage||'')){r.cageHistory ||= [];r.cageHistory.push({from:r.cage||'',to:next,date});r.cage=next;if(save())detail(r)}else detail(r)};
 if(linkedPurchase&&!r.archived)$('returnPurchasedRabbit').onclick=()=>{const ids=Array.isArray(linkedPurchase.rabbitIds)&&linkedPurchase.rabbitIds.length?linkedPurchase.rabbitIds:[linkedPurchase.rabbitId||r.id];const targets=ids.map(id=>db.rabbits.find(x=>x.id===id&&x.purchaseFinanceId===linkedPurchase.id&&!x.archived));if(targets.some(x=>!x)||targets.length!==ids.length){alert('تعذر التحقق من جميع الأرانب المرتبطة بالشراء؛ لم تُنفذ عملية الإرجاع.');return}if(!confirmVoiceAction(transcript,`إرجاع ${targets.length} أرنباً للمورّد واسترداد مبلغ الشراء ${Number(linkedPurchase.amount).toFixed(2)}؟ ستُحذف حركة الشراء من المصروفات وتُنقل السجلات إلى الأرشيف.`))return;targets.forEach(item=>{item.archived=true;item.archiveReason='تم إرجاعه للمورّد';item.statusBeforeArchive=item.status;item.status='تم إرجاعه للمورّد';item.archivedAt=today();item.archiveDate=today();item.cageBeforeArchive=item.cage;item.cage='';item.returnedPurchaseAmount=Number(linkedPurchase.amount);item.purchaseReturnDate=today();delete item.purchaseFinanceId;delete item.purchaseDate});db.expenses=db.expenses.filter(x=>x.id!==linkedPurchase.id);if(save())closeAppDialog($('detailDialog'))};
 $('archiveRabbit').onclick=()=>{const reason=prompt('اكتب سبب الأرشفة فقط: تم بيعه أو نافق','تم بيعه');if(reason===null)return;const value=reason.trim();if(!['تم بيعه','نافق'].includes(value)){alert('الأرشفة مسموحة فقط عند البيع أو النفوق.');return}r.archived=true;cancelPendingMatingsForRabbit(r,value,today());r.archiveReason=value;r.statusBeforeArchive=r.status;r.status=value;r.archivedAt=today();r.archiveDate=today();r.cageBeforeArchive=r.cage;r.cage='';if(save())closeAppDialog($('detailDialog'))}}
function activateTab(name){const isHome=String(name)==='home';const target=isHome?$('homePanel'):document.getElementById(String(name)+'Panel');if(!target){showRuntimeError('القسم المطلوب غير موجود: '+name);return false}document.querySelectorAll('.tab').forEach(button=>{const active=button.dataset.tab===String(name);button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active))});document.querySelectorAll('main .panel, #homePanel').forEach(panel=>panel.classList.toggle('hidden',panel!==target));target.classList.remove('hidden');target.scrollIntoView({behavior:'smooth',block:'start'});return true}
// Section navigation uses the existing main dashboard navigation.

function activateSummary(card){const kind=card.dataset.summary;if(kind==='due'){activateTab('breeding');return}summaryFilter=['all','female','male','kits'].includes(kind)?kind:'all';$('searchInput').value='';activateTab('rabbits');render()}
document.querySelector('.summary-grid[aria-label="ملخص المزرعة"]').addEventListener('click',e=>{const card=e.target.closest('[data-summary]');if(card)activateSummary(card)});
document.querySelector('.summary-grid[aria-label="ملخص المزرعة"]').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-summary]')){e.preventDefault();activateSummary(e.target)}});
$('searchSummary').onclick=e=>{const b=e.target.closest('[data-search-detail]');if(b){const rabbit=db.rabbits.find(r=>r.id===b.dataset.searchDetail);if(rabbit)detail(rabbit)}};
function updatePurchaseRabbitId(){$('purchaseRabbitIdPreview').value='سيُحجز الرقم الآمن عند تأكيد الشراء'} $('financeType').onchange=()=>{const type=$('financeType').value;$('purchaseFields').classList.toggle('hidden',type!=='purchase');$('saleFields').classList.toggle('hidden',type!=='sale');$('saleRabbitIds').required=type==='sale';if(type==='purchase'){updatePurchaseRabbitId();updatePurchaseRabbitAge()}};$('purchaseRabbitSex').onchange=updatePurchaseRabbitId;
function updatePurchaseRabbitAge(){const birth=normalizeDateInput($('purchaseRabbitBirth').value),purchase=normalizeDateInput($('financeDate').value);$('purchaseRabbitAge').value=birth&&purchase?ageAtDate(birth,purchase):''}
$('purchaseRabbitBirth').onchange=updatePurchaseRabbitAge;$('financeDate').addEventListener('change',updatePurchaseRabbitAge);$('addRabbitBtn').onclick=()=>openRabbit();$('closeDialog').onclick=()=>closeAppDialog($('rabbitDialog'));$('closeDetail').onclick=()=>closeAppDialog($('detailDialog'));$('searchInput').oninput=render;$('archiveSearch').oninput=renderArchive;
$('rabbitForm').onsubmit=async e=>{e.preventDefault();const rid=$('rabbitId').value;const data={name:'',sex:$('rabbitSex').value,breed:$('rabbitBreed').value.trim(),cage:normalizeCageId($('rabbitCage').value),birth:normalizeDateInput($('rabbitBirth').value),notes:$('rabbitNotes').value.trim()};if(data.birth&&(!validDate(data.birth)||data.birth>today())){alert('تاريخ الميلاد يجب أن يكون صحيحاً وليس في المستقبل.');return}if(rid){const r=db.rabbits.find(x=>x.id===rid);if(!r){alert('لم أجد سجل الأرنب المطلوب؛ لم يتم الحفظ.');return}if(String(r.cage||'')!==data.cage){r.cageHistory ||= [];r.cageHistory.push({from:r.cage||'',to:data.cage,date:today()})}const desiredPrefix=data.sex==='ذكر'?'M':data.sex==='أنثى'?'F':'B',currentPrefix=/^([MFB])/.exec(r.id)?.[1];if(data.sex!=='غير محدد'&&(currentPrefix==='B'||currentPrefix!==desiredPrefix)){let nextId;try{nextId=(await allocateRabbitIds(desiredPrefix,1))[0]}catch(error){alert('تعذر حجز رقم التحويل: '+(error.message||'خطأ غير معروف')+'. بقي سجل الأرنب كما هو.');return}if(idWasUsed(nextId)){alert('الرقم المحجوز مستخدم محلياً؛ لم يتغير سجل الأرنب.');return}r.previousIds=[...(r.previousIds||[]),r.id];replaceRabbitId(r.id,nextId);r.id=nextId;r.idAssignedAt=new Date().toISOString();data.name=nextId}else data.name=r.name||r.id;Object.assign(r,data)}else{const prefix=data.sex==='ذكر'?'M':data.sex==='أنثى'?'F':'B';let id;try{id=(await allocateRabbitIds(prefix,1))[0]}catch(error){alert('تعذر حجز رقم أرنب آمن: '+(error.message||'خطأ غير معروف')+'. لم يُحفظ السجل.');return}if(idWasUsed(id)){alert('الرقم المحجوز مستخدم في السجل المحلي؛ أوقفنا الإضافة دون حفظ.');return}data.name=id;const createdAt=new Date().toISOString();db.rabbits.push({id,syncId:MazraatiSharedSync.createRabbitSyncId(),...data,status:'سليم',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt,idAssignedAt:createdAt})}closeAppDialog($('rabbitDialog'));save()};
$('rabbitList').onclick=e=>{const edit=e.target.closest('[data-edit]'),det=e.target.closest('[data-detail]');if(edit)openRabbit(db.rabbits.find(r=>r.id===edit.dataset.edit));if(det)detail(db.rabbits.find(r=>r.id===det.dataset.detail))};
$('femaleProduction').onclick=e=>{const b=e.target.closest('[data-female-detail]');if(!b)return;const mother=db.rabbits.find(r=>r.id===b.dataset.femaleDetail&&!r.archived&&r.sex==='أنثى');if(mother)detail(mother)};
$('archiveList').onclick=e=>{const b=e.target.closest('[data-restore]');if(!b)return;const r=db.rabbits.find(x=>x.id===b.dataset.restore);if(!r||!r.archived)return;const sale=r.archiveSaleId?db.sales.find(x=>x.id===r.archiveSaleId):null;const ids=sale&&Array.isArray(sale.rabbitIds)&&sale.rabbitIds.length?sale.rabbitIds:[r.id];const targets=ids.map(id=>db.rabbits.find(x=>x.id===id&&x.archived)).filter(Boolean);const message=sale?`هذا الأرنب جزء من عملية بيع جماعية. استعادة ${targets.length} أرنباً وإلغاء حركة البيع بقيمة ${sale.amount}؟`:'استعادة السجل المؤرشف إلى الأرانب النشطة؟';if(!confirm(message))return;if(sale)db.sales=db.sales.filter(x=>x.id!==sale.id);targets.forEach(item=>{item.archived=false;item.archivedAt=null;item.archiveReason='';item.status=item.statusBeforeArchive||'سليم';delete item.statusBeforeArchive;if(!item.cage)item.cage=item.cageBeforeArchive||'';delete item.cageBeforeArchive;delete item.archiveSaleId;delete item.archiveDate});save()};
$('seedDemoBtn').onclick=async()=>{
 if(!confirm('سيتم فحص السجل الحالي. إذا كان هو سجل التجربة القديم (50 أرنباً)، سينقله التطبيق كما هو إلى مساحة التجربة، ثم يضع سجل المزرعة الحقيقي في مساحة مستقلة. لن تُحذف بيانات التجربة. هل تريد المتابعة؟'))return;
 try{
  const response=await fetch('data/loay-real-herd-2026.json',{cache:'no-store'});
  if(!response.ok)throw Error('تعذر الوصول إلى ملف سجل المزرعة');
  const imported=normalizeImported(await response.json());
  if(imported.rabbits.length!==28||imported.matings.length!==9||imported.litters.length!==7)throw Error('عدد سجل ملف المزرعة لا يطابق النسخة التي تمت مراجعتها');
  const currentRaw=localStorage.getItem(REAL_DATA_KEY);
  if(currentRaw){
   const current=JSON.parse(currentRaw);
   const legacyTrial=Array.isArray(current.rabbits)&&current.rabbits.length===50&&Array.isArray(current.matings)&&current.matings.length===11&&Array.isArray(current.litters)&&current.litters.length===6&&Array.isArray(current.expenses)&&current.expenses.length===8&&Array.isArray(current.sales)&&current.sales.length===9;
   if(legacyTrial){
    DATA_MODE.migrateLegacyDemo(localStorage,current,imported);
    location.reload();
    return;
   }
   if(IS_DEMO_MODE){
    if(localStorage.getItem(REAL_DATA_KEY)){DATA_MODE.setMode(localStorage,'real');location.reload();return;}
   }
   alert('السجل الحالي لا يطابق سجل التجربة القديم، لذلك لم أستبدله. لم تُمس أي بيانات.');
   return;
  }
  localStorage.setItem(REAL_DATA_KEY,JSON.stringify(imported));
  if(localStorage.getItem(REAL_DATA_KEY)!==JSON.stringify(imported))throw Error('تعذر التحقق من حفظ السجل الحقيقي');
  DATA_MODE.setMode(localStorage,'real');
  location.reload();
 }catch(error){console.error('real-herd-migration-failed',error);alert('تعذر فصل السجلين أو التحقق منهما. لم يُحذف أي سجل. '+(error.message||''));}
};
$('demoHerdBtn').textContent=IS_DEMO_MODE?'العودة إلى السجل الحقيقي':'التبديل إلى السجل التجريبي';
$('dataModeStatus').textContent=IS_DEMO_MODE?'السجل الحالي: تجريبي (50 أرنباً)':'السجل الحالي: حقيقي';
$('dataModeToggleTop').textContent=IS_DEMO_MODE?'العودة للسجل الحقيقي':'فتح السجل التجريبي';
$('dataModeToggleTop').setAttribute('aria-label',IS_DEMO_MODE?'العودة إلى السجل الحقيقي':'فتح السجل التجريبي الذي يحتوي 50 أرنباً');
$('dataModeToggleTop').onclick=()=>$('demoHerdBtn').click();
$('demoHerdBtn').onclick=async()=>{
 if(IS_DEMO_MODE){
  if(!confirm('ستعود إلى بيانات مزرعتك الحقيقية. ستبقى بيانات التجربة محفوظة في مساحة منفصلة ولن تُدمج معها. هل تريد المتابعة؟'))return;
  try{DATA_MODE.setMode(localStorage,'real');location.reload()}catch(error){alert('تعذر تبديل مساحة البيانات. لم تتغير السجلات.');console.error('data-mode-switch',error)}
  return;
 }
 if(!confirm('سيتم فتح بيئة تجريبية مستقلة تحتوي 50 أرنباً. بيانات مزرعتك الحقيقية ستبقى محفوظة كما هي ولن تختلط ببيانات التجربة. هل تريد المتابعة؟'))return;
 try{
  let imported;
  const savedDemo=localStorage.getItem(DEMO_DATA_KEY);
  if(savedDemo){
   imported=normalizeImported(JSON.parse(savedDemo));
  }else{
   const demoUrl=new URL('./test-data/herd-50-demo.json',document.baseURI).toString();
   const response=await fetch(demoUrl,{cache:'no-store'});
   if(!response.ok)throw Error('تعذر الوصول إلى ملف بيانات التجربة');
   imported=normalizeImported(await response.json());
  }
  if(imported.rabbits.length!==50||imported.matings.length!==11||imported.litters.length!==6||imported.expenses.length!==8||imported.sales.length!==9)throw Error('بيانات التجربة لا تطابق الأعداد المعتمدة');
  localStorage.setItem(DEMO_DATA_KEY,JSON.stringify(imported));
  DATA_MODE.setMode(localStorage,'demo');
  location.reload();
 }catch(error){console.error('demo-herd-load-failed',error);alert('تعذر تحميل بيانات التجربة أو التحقق منها: '+(error.message||'خطأ غير معروف')+'. بيانات مزرعتك الحقيقية لم تتغير.');}
};
setDateFieldValue($('farmWeightDate'),today());
$('farmWeightRabbit').onchange=()=>{const r=db.rabbits.find(x=>x.id===$('farmWeightRabbit').value&&!x.archived);$('farmWeightCage').value=r?String(r.cage||''):'';};
$('farmWeightSearch').oninput=renderWeights;
$('farmWeightForm').onsubmit=e=>{e.preventDefault();const r=db.rabbits.find(x=>x.id===$('farmWeightRabbit').value&&!x.archived),value=Number($('farmWeightValue').value),date=normalizeDateInput($('farmWeightDate').value),cage=normalizeCageId($('farmWeightCage').value);if(!r||!Number.isFinite(value)||value<=0||!validDate(date)||date>today()||!cage){alert('اختر أرنباً نشطاً، وأدخل الوزن ورقم القفص وتاريخاً صحيحاً ليس في المستقبل.');return}const oldCage=String(r.cage||'').trim();if(oldCage!==cage){r.cageHistory||=[];r.cageHistory.push({from:oldCage,to:cage,date});r.cage=cage;}r.weights||=[];r.weights.push({value,date,cage});r.weights.sort((a,b)=>a.date.localeCompare(b.date));if(save()){$('farmWeightValue').value='';$('farmWeightDate').value=today();$('farmWeightCage').value=r.cage||cage;alert(oldCage!==cage?'تم حفظ الوزن وتحديث القفص مع تسجيل حركة النقل.':'تم حفظ قياس الوزن في سجل الأرنب.')}};
$('farmWeightList').onclick=e=>{const b=e.target.closest('[data-weight-rabbit]');if(b){const r=db.rabbits.find(x=>x.id===b.dataset.weightRabbit);if(r)detail(r)}};
setDateFieldValue($('matingDate'),today());$('matingForm').onsubmit=e=>{e.preventDefault();const female=$('matingFemale').value,male=$('matingMale').value,date=normalizeDateInput($('matingDate').value),error=matingValidation(female,male,date,db.rabbits,db.matings);if(error){alert(error);return}const existing=findReplaceableMating(female,db.matings),due=dateAdd(date,30);if(existing){if(!confirm(`لدى هذه الأنثى سجل تزاوج سابق بتاريخ ${formatDate(existing.date)}. هل أنت متأكد من استبدال تاريخ التزاوج القديم بتاريخ ${formatDate(date)}؟`))return;existing.history||=[];existing.history.push({date:existing.date,due:existing.due,male:existing.male||'',outcome:existing.outcome||'بانتظار الفحص',done:Boolean(existing.done),changedAt:today(),reason:'استبدال بمحاولة تزاوج جديدة'});existing.date=date;existing.due=due;existing.male=male;existing.done=false;existing.outcome='بانتظار الفحص';existing.seen=false;delete existing.closedAt;delete existing.actualBirth;delete existing.litterId;if(save())alert('تم استبدال سجل التزاوج السابق وحساب موعد الولادة المتوقع الجديد.');return}db.matings.push({id:uid(),female,male,date,due,done:false,outcome:'بانتظار الفحص',history:[]});if(save())alert('تم حفظ التزاوج وحساب موعد الولادة المتوقع.')};
$('matingFemale').addEventListener('change',renderBirths);
$('kitList').addEventListener('click',e=>{const b=e.target.closest('[data-kit-edit]');if(b){const rabbit=db.rabbits.find(r=>r.id===b.dataset.kitEdit);if(rabbit)openRabbit(rabbit)}});
let dateEditTarget=null;
function openDateEditor(target){
 dateEditTarget=target;
 const isBirth=target.type==='birth';
 $('dateEditTitle').textContent=isBirth?'تعديل تاريخ الولادة':'تعديل تاريخ التزاوج';
 $('dateEditLabelText').textContent=isBirth?'تاريخ الولادة':'تاريخ التزاوج';
 setDateFieldValue($('dateEditInput'),target.date||today());
 showAppDialog($('dateEditDialog'));
}
function openMatingDateEditor(matingId){
 const m=db.matings.find(x=>x.id===matingId);if(!m)return;
 const l=db.litters.find(x=>x.matingId===m.id||x.id===m.litterId);
 openDateEditor(l?{type:'birth',matingId:m.id,litterId:l.id,date:m.actualBirth||l.date}:{type:'mating',matingId:m.id,date:m.date});
}
function openLitterDateEditor(litterId){
 const l=db.litters.find(x=>x.id===litterId);if(!l)return;
 const m=db.matings.find(x=>x.id===l.matingId||x.litterId===l.id);
 if(!m){alert('لم أجد سجل التزاوج المرتبط؛ لم يتم تعديل التاريخ.');return;}
 openDateEditor({type:'birth',matingId:m.id,litterId:l.id,date:m.actualBirth||l.date});
}
function applyLitterBirthDate(l,date){
 const mating=db.matings.find(m=>m.id===l.matingId||m.litterId===l.id);
 if(!mating){alert('سجل التزاوج المرتبط غير موجود؛ لم يتم تعديل التاريخ.');return false;}
 if(!validDate(date)||date>today()||date<mating.date){alert('تاريخ الولادة يجب أن يكون صحيحاً بين تاريخ التزاوج واليوم.');return false;}
 if(hasBirthInMonth(l.mother,date,db.litters,db.rabbits,l.id,l.date)){alert('يوجد سجل ولادة آخر لهذه الأنثى في الشهر نفسه؛ لم يتم تعديل التاريخ.');return false;}
 const oldDate=l.date,oldCount=l.count,mother=db.rabbits.find(r=>r.id===l.mother);
 l.date=date;
 db.rabbits.filter(r=>r.litterId===l.id).forEach(r=>r.birth=date);
 mating.actualBirth=date;mating.done=true;mating.litterId=l.id;mating.outcome='تمت الولادة';
 if(mother){
  mother.birthHistory||=[];
  const h=mother.birthHistory.find(x=>x.litterId===l.id)||mother.birthHistory.find(x=>!x.litterId&&x.date===oldDate&&Number(x.count)===Number(oldCount));
  if(h){h.date=date;h.count=oldCount;h.litterId=l.id}else mother.birthHistory.push({date,count:oldCount,litterId:l.id});
  mother.lastBirth=(mother.birthHistory||[]).map(x=>x.date).filter(validDate).sort().at(-1)||null;
 }
 return true;
}
$('dateEditForm').onsubmit=e=>{
 e.preventDefault();
 const target=dateEditTarget,entered=$('dateEditInput').value,date=normalizeDateInput(entered);
 if(!target){alert('لم يتم تحديد السجل المطلوب تعديله.');return;}
 if(!validDate(date)||date>today()){alert('أدخل تاريخاً صحيحاً ليس في المستقبل.');return;}
 if(target.type==='mating'){
  const m=db.matings.find(x=>x.id===target.matingId);if(!m)return;
  if(date===m.date){closeAppDialog($('dateEditDialog'));dateEditTarget=null;return;}
  try{const due=dateAdd(date,30);m.history||=[];m.history.push({date:m.date,due:m.due,changedAt:today()});m.date=date;m.due=due;m.seen=false;}
  catch{alert('تاريخ التزاوج غير صالح.');return;}
 }else{
  const l=db.litters.find(x=>x.id===target.litterId);if(!l)return;
  if(!applyLitterBirthDate(l,date))return;
 }
 if(save()){closeAppDialog($('dateEditDialog'));dateEditTarget=null;}
};
$('closeDateEdit').onclick=()=>{closeAppDialog($('dateEditDialog'));dateEditTarget=null};
$('matingList').onclick=e=>{const b=e.target.closest('[data-edit-mating]');if(!b)return;const m=db.matings.find(x=>x.id===b.dataset.editMating);if(m)openMatingDateEditor(m.id)};
$('litterList').addEventListener('click',async e=>{
 const dateEdit=e.target.closest('[data-litter-date-edit]');
 if(dateEdit){openLitterDateEditor(dateEdit.dataset.litterDateEdit);return;}
 const edit=e.target.closest('[data-litter-edit]');
 if(!edit)return;
 const l=db.litters.find(x=>x.id===edit.dataset.litterEdit);if(!l)return;
 const countText=prompt('عدد الخلفة الجديد:',String(l.count));if(countText===null)return;
 const count=Number(countText),kits=db.rabbits.filter(r=>r.litterId===l.id);
 if(!Number.isInteger(count)||count<1||count>30){alert('عدد الخلفة يجب أن يكون من 1 إلى 30. لم يتم التعديل.');return;}
 if(count<kits.length){alert(`لا يمكن تخفيض العدد إلى ${count}؛ يوجد بالفعل ${kits.length} سجلاً فردياً للصغار. لم تُحذف أي أرانب.`);return;}
 let kitIds=[];
 if(count>kits.length){try{kitIds=await allocateRabbitIds('B',count-kits.length)}catch(error){alert('تعذر حجز أرقام الصغار الإضافيين: '+(error.message||'خطأ غير معروف')+'. لم يتغير سجل الولادة.');return}if(kitIds.some(id=>idWasUsed(id))){alert('تعارض رقم محجوز مع سجل محلي؛ لم يتغير سجل الولادة.');return}}
 const oldDate=l.date,oldCount=l.count,mother=db.rabbits.find(r=>r.id===l.mother);
 for(let i=kits.length;i<count;i++){
  const kitId=kitIds[i-kits.length];
  db.rabbits.push({id:kitId,syncId:MazraatiSharedSync.createRabbitSyncId(),name:kitId,sex:'غير محدد',status:'سليم',breed:mother?.breed||'',cage:mother?.cage||'',birth:l.date,notes:'مولود جديد',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId:l.id,parentIds:{mother:l.mother,father:l.father},weaningDate:null});
 }
 l.count=count;
 if(mother){
  mother.birthHistory||=[];
  const h=mother.birthHistory.find(x=>x.litterId===l.id)||mother.birthHistory.find(x=>!x.litterId&&x.date===oldDate&&Number(x.count)===Number(oldCount));
  if(h){h.count=count;h.litterId=l.id}else mother.birthHistory.push({date:l.date,count,litterId:l.id});
 }
 if(save())alert('تم تحديث عدد الخلفة مع الحفاظ على سجلات الصغار الموجودة.');
});
setDateFieldValue($('birthDate'),today());setDateFieldValue($('financeDate'),today());
$('birthForm').onsubmit=async e=>{e.preventDefault();const mating=db.matings.find(m=>m.id===$('birthMating').value);if(!mating||mating.done||db.litters.some(l=>l.matingId===mating.id||l.id===mating.litterId)){alert('سجل التزاوج غير متاح أو سبق تسجيل ولادته؛ لم يُنشأ سجل مكرر.');renderBirths();return}const date=$('birthDate').value,count=Number($('birthCount').value);if(!validDate(date)||date>today()||date<mating.date||!Number.isInteger(count)||count<1||count>30){alert('أدخل تاريخ ولادة صحيحاً بين تاريخ التزاوج واليوم، وعدداً صحيحاً من 1 إلى 30.');return}const mother=db.rabbits.find(r=>r.id===mating.female),father=mating.male?db.rabbits.find(r=>r.id===mating.male):null;if(!mother||mother.archived||mother.sex!=='أنثى'||!mating.male||!father||father.archived||father.sex!=='ذكر'){alert('يجب ربط الولادة بأم نشطة وأب ذكر نشط؛ لم تُسجل الولادة.');return}if(hasBirthInMonth(mating.female,date,db.litters,db.rabbits)){alert('تم تسجيل ولادة لهذه الأنثى في هذا الشهر؛ لا يمكن تسجيل ولادة ثانية. راجع سجل الولادات قبل المتابعة.');return}let kitIds;try{kitIds=await allocateRabbitIds('B',count)}catch(error){alert('تعذر حجز أرقام الصغار: '+(error.message||'خطأ غير معروف')+'. لم تُسجل الولادة ولم تُنشأ سجلات.');return}if(kitIds.some(id=>idWasUsed(id))){alert('تعارض رقم محجوز مع سجل محلي؛ أوقفنا تسجيل الولادة دون حفظ.');return}const litterId=uid();const litter={id:litterId,matingId:mating.id,mother:mating.female,father:mating.male,date,count};db.litters.push(litter);for(let i=1;i<=count;i++){const kitId=kitIds[i-1];db.rabbits.push({id:kitId,syncId:MazraatiSharedSync.createRabbitSyncId(),name:kitId,sex:'غير محدد',status:'سليم',breed:mother.breed||'',cage:mother.cage||'',birth:date,notes:'مولود جديد',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId,parentIds:{mother:mating.female,father:mating.male},weaningDate:null})}mating.done=true;mating.outcome='تمت الولادة';mating.actualBirth=date;mating.litterId=litterId;mother.birthHistory ||= [];mother.birthHistory.push({date,count,litterId});mother.lastBirth=date;if(!save())return;alert(`تم تسجيل الولادة وإنشاء ${count} سجلاً فردياً للصغار.`);$('birthForm').reset();setDateFieldValue($('birthDate'),today());renderBirths()};
function parseFinanceRabbitIds(value){return String(value||'').split(/[,،;؛\s]+/).map(x=>x.trim().toUpperCase()).filter(Boolean)}
function restoreSaleRabbit(r){r.archived=false;r.archivedAt=null;r.archiveReason='';r.status=r.statusBeforeArchive||'سليم';delete r.statusBeforeArchive;if(!r.cage)r.cage=r.cageBeforeArchive||'';delete r.cageBeforeArchive;delete r.archiveSaleId;delete r.archiveDate}
function editFinanceRecord(item,kind){
  const isSale=kind==='sale'||kind==='legacy-sale',isLegacySale=kind==='legacy-sale',isPurchase=!isSale&&item.kind==='purchase';
  const linked=(isSale&&!isLegacySale)||isPurchase;
  const ids=isSale?(Array.isArray(item.rabbitIds)?item.rabbitIds:(item.rabbitId?[item.rabbitId]:[])):(isPurchase?(Array.isArray(item.rabbitIds)?item.rabbitIds:(item.rabbitId?[item.rabbitId]:[])):[]);
  $('financeEditId').value=item.id;
  $('financeEditKind').value=kind;
  $('financeEditAmount').value=String(item.amount??'');
  $('financeEditDate').value=normalizeDateInput(item.date)||'';
  $('financeEditNotes').value=item.notes||'';
  $('financeEditRabbitIds').value=ids.join('، ');
  $('financeEditRabbitIdsWrap').classList.toggle('hidden',!linked);
  $('financeEditRabbitIdsLabel').textContent=isSale?'أرقام الأرانب المباعة':'أرقام الأرانب المشتراة';
  showAppDialog($('financeEditDialog'));
 }
 $('financeEditForm').onsubmit=e=>{
  e.preventDefault();
  const kind=$('financeEditKind').value,isLegacySale=kind==='legacy-sale',list=kind==='sale'?db.sales:db.expenses,item=list.find(x=>x.id===$('financeEditId').value);
  if(!item){alert('لم أجد الحركة المالية المطلوبة؛ لم يتم الحفظ.');return}
  const isSale=kind==='sale'||isLegacySale,isPurchase=!isSale&&item.kind==='purchase',linked=(isSale&&!isLegacySale)||isPurchase;
  const n=Number($('financeEditAmount').value),d=normalizeDateInput($('financeEditDate').value),notes=$('financeEditNotes').value.trim();
  if(!Number.isFinite(n)||n<=0||!validFinanceDate(d)){alert('تحقق من المبلغ والتاريخ؛ لم يتم التعديل.');return}
  const oldIds=linked?(Array.isArray(item.rabbitIds)?item.rabbitIds:(item.rabbitId?[item.rabbitId]:[])):[];
  let nextIds=oldIds.slice();
  if(linked){
   nextIds=parseFinanceRabbitIds($('financeEditRabbitIds').value);
   if(!nextIds.length||new Set(nextIds).size!==nextIds.length){alert('أدخل أرقام أرانب صحيحة دون تكرار؛ لم يتم التعديل.');return}
   if(isPurchase){
    if(nextIds.some(id=>! /^[MFB]\d+$/.test(id))||nextIds.some(id=>!oldIds.includes(id)&&idWasUsed(id))){alert('رقم الشراء الجديد غير صالح أو مستخدم سابقاً. لم يتم التعديل.');return}
   }else{
    const selected=nextIds.map(findRabbitByInputId);
    if(selected.some((rabbit,i)=>!rabbit||selected.indexOf(rabbit)!==i||(!oldIds.includes(rabbit.id)&&rabbit.archived)||(oldIds.includes(rabbit.id)&&rabbit.archived&&rabbit.archiveSaleId!==item.id))){alert('يجب أن تكون الأرقام موجودة ونشطة، أو مرتبطة بعملية البيع الحالية فقط. لم يتم التعديل.');return}
    nextIds=selected.map(r=>r.id);
   }
  }
  const confirmText=isLegacySale?'تأكيد تعديل حركة المبيعات القديمة؟':isSale?'تأكيد تعديل البيع إلى '+nextIds.length+' أرنباً ('+nextIds.join('، ')+')؟ ستُحدّث حالة الأرشيف والتاريخ والمبلغ.':isPurchase?'تأكيد تعديل الشراء إلى '+nextIds.length+' أرنباً ('+nextIds.join('، ')+')؟ ستبقى السجلات التي أزلتها محفوظة في القطيع دون ربط بحركة الشراء.':'تأكيد تعديل الحركة المالية؟';
  if(!confirm(confirmText))return;
  if(isSale&&!isLegacySale){
   const nextSet=new Set(nextIds);
   oldIds.filter(id=>!nextSet.has(id)).forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id&&r.archived&&r.archiveSaleId===item.id);if(rabbit)restoreSaleRabbit(rabbit)});
   nextIds.forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id);if(!rabbit.archived){rabbit.archived=true;cancelPendingMatingsForRabbit(rabbit,'تم بيعه',d);rabbit.archiveReason='تم بيعه';rabbit.statusBeforeArchive=rabbit.status;rabbit.status='تم بيعه';rabbit.cageBeforeArchive=rabbit.cage;rabbit.cage='';rabbit.archiveSaleId=item.id}rabbit.archiveDate=d;rabbit.archivedAt=d});
   item.rabbitIds=nextIds;item.rabbitId=nextIds[0];item.item='بيع أرانب: '+nextIds.join('، ');
  }else if(isPurchase){
   const nextSet=new Set(nextIds);
   oldIds.filter(id=>!nextSet.has(id)).forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id&&r.purchaseFinanceId===item.id);if(rabbit){delete rabbit.purchaseFinanceId;delete rabbit.purchaseDate}});
   nextIds.filter(id=>!oldIds.includes(id)).forEach(id=>{const sex=id.startsWith('M')?'ذكر':id.startsWith('F')?'أنثى':'غير محدد';db.rabbits.push({id,syncId:MazraatiSharedSync.createRabbitSyncId(),name:id,sex,status:'سليم',breed:'',cage:'',birth:'',notes:'أُضيف عند تعديل حركة شراء',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),idAssignedAt:new Date().toISOString(),purchaseDate:d,purchaseFinanceId:item.id})});
   nextIds.forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id);if(rabbit){rabbit.purchaseDate=d;rabbit.purchaseFinanceId=item.id}});
   item.rabbitIds=nextIds;item.rabbitId=nextIds[0];item.item='شراء أرانب: '+nextIds.join('، ');
  }else if(isLegacySale)item.item=item.item||'مبيعات قديمة';
  else item.item='مصروف';
  Object.assign(item,{amount:n,date:d,notes});
  if(save())closeAppDialog($('financeEditDialog'));
 };

$('financeList').addEventListener('click',e=>{const edit=e.target.closest('[data-finance-edit]'),del=e.target.closest('[data-finance-delete]');if(del){const list=del.dataset.financeKind==='sale'?db.sales:db.expenses;const i=list.findIndex(x=>x.id===del.dataset.financeDelete);if(i>=0&&(list[i].rabbitIds?.length||list[i].rabbitId)){alert('لا يمكن حذف حركة مرتبطة بسجل أرنب حتى لا ينفصل المال عن الأرشيف أو القطيع. صحّح السجل المرتبط أولاً.');return}if(!confirm('هل تريد حذف هذه الحركة المالية؟'))return;if(i>=0){list.splice(i,1);save()}return}if(edit){const list=edit.dataset.financeKind==='sale'?db.sales:db.expenses;const item=list.find(x=>x.id===edit.dataset.financeEdit);if(!item)return;editFinanceRecord(item,edit.dataset.financeKind)}});
$('financeForm').noValidate=true;$('financeForm').onsubmit=async e=>{e.preventDefault();const type=$('financeType').value;const item={id:uid(),item:type==='sale'?'بيع أرانب':type==='purchase'?'شراء أرانب':'مصروف',amount:Number($('financeAmount').value),date:normalizeDateInput($('financeDate').value),notes:$('financeNotes').value.trim()};if(!Number.isFinite(item.amount)||item.amount<=0||!validFinanceDate(item.date)){alert('تحقق من المبلغ والتاريخ، وأدخل تاريخاً صحيحاً ليس في المستقبل.');return}if(type==='sale'&&!$('saleRabbitIds').value.trim()){alert('أدخل رقم أرنب واحداً على الأقل لإتمام البيع.');return}
 const parseIds=value=>String(value||'').split(/[,،;؛\s]+/).map(x=>x.trim().toUpperCase()).filter(Boolean);
 if(type==='purchase'){
  const sex=$('purchaseRabbitSex').value,birth=$('purchaseRabbitBirth').value,cage=$('purchaseRabbitCage').value.trim(),breed=$('purchaseRabbitBreed').value.trim();
  if(!['ذكر','أنثى','غير محدد'].includes(sex)||(birth&&(!validDate(birth)||birth>item.date))){alert('اختر جنس الأرنب وأدخل تاريخ ميلاد صحيحاً لا يتجاوز تاريخ الشراء.');return}
  const prefix=sex==='ذكر'?'M':sex==='أنثى'?'F':'B';let id;try{id=(await allocateRabbitIds(prefix,1))[0]}catch(error){alert('تعذر حجز رقم الأرنب المشترى: '+(error.message||'خطأ غير معروف')+'. لم يُسجل الشراء.');return}
  if(idWasUsed(id)){alert('الرقم المحجوز مستخدم محلياً؛ لم يُسجل الشراء.');return}
  const ids=[id],message=`تأكيد شراء الأرنب ${id} (${sex}) وإضافته إلى القطيع بسعر ${item.amount}؟`;
  if(!confirm(message))return;
  item.kind='purchase';item.rabbitIds=ids;item.rabbitId=id;item.item='شراء أرنب: '+id;
  db.rabbits.push({id,syncId:MazraatiSharedSync.createRabbitSyncId(),name:id,sex,status:'سليم',breed,cage,birth,notes:'أُضيف عبر عملية شراء',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),idAssignedAt:new Date().toISOString(),purchaseDate:item.date,purchaseFinanceId:item.id});
  db.expenses.push(item);
 }else if(type==='sale'){
  const ids=parseIds($('saleRabbitIds').value);
  if(!ids.length||new Set(ids).size!==ids.length){alert('أدخل رقم أرنب واحداً على الأقل دون تكرار.');return}
  const selected=ids.map(findRabbitByInputId);
  if(selected.some((r,i)=>!r||r.archived||selected.indexOf(r)!==i)){alert('يوجد رقم غير صحيح أو أرنب غير نشط/مؤرشف أو رقم مكرر بصيغة مختلفة. لم يُسجل أي بيع.');return}
  const canonicalIds=selected.map(r=>r.id);
  const message=canonicalIds.length===1?`تأكيد بيع الأرنب ${canonicalIds[0]} بمبلغ ${item.amount}؟ سيُنقل سجله إلى الأرشيف ويُخصم من العدد.`:`تأكيد بيع ${canonicalIds.length} أرانب (${canonicalIds.join('، ')}) بإجمالي ${item.amount}؟ ستُنقل سجلاتها إلى الأرشيف وتُخصم من العدد.`;
  if(!confirm(message))return;
  item.item='بيع أرانب: '+canonicalIds.join('، ');item.rabbitIds=canonicalIds;db.sales.push(item);
  selected.forEach(r=>{r.archived=true;cancelPendingMatingsForRabbit(r,'تم بيعه',item.date);r.archiveReason='تم بيعه';r.statusBeforeArchive=r.status;r.status='تم بيعه';r.archivedAt=item.date;r.archiveDate=item.date;r.archiveSaleId=item.id;r.cageBeforeArchive=r.cage;r.cage=''});
 }else if(type==='expense')db.expenses.push(item);
 if(save()){e.target.reset();setDateFieldValue($('financeDate'),today());$('purchaseFields').classList.add('hidden');$('saleFields').classList.remove('hidden');$('saleRabbitIds').required=true;$('purchaseRabbitSex').value='غير محدد';updatePurchaseRabbitId();$('saleRabbitIds').value='';setDateFieldValue($('purchaseRabbitBirth'),'');$('purchaseRabbitCage').value='';$('purchaseRabbitBreed').value='';}
};
$('reminderForm').onsubmit=e=>{e.preventDefault();const title=$('reminderTitle').value.trim(),at=$('reminderAt').value;if(!title||!validDateTime(at)){alert('أدخل عنواناً وموعداً صحيحاً للتذكير.');return}db.reminders.push({id:uid(),title,at,seen:false});if(save())e.target.reset()};
$('alertList').onclick=e=>{const b=e.target.closest('[data-seen]');if(!b)return;if(b.dataset.kind==='reminder'){const r=db.reminders.find(x=>x.id===b.dataset.seen);if(r)r.seen=true}else{const m=db.matings.find(x=>x.id===b.dataset.seen);if(m)m.seen=true}save()};
$('statsApply').onclick=calculatePeriod;$('femaleBirthSearchBtn').onclick=searchFemaleBirthHistory;$('femaleBirthSearchId').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();searchFemaleBirthHistory()}});$('financeApply').onclick=calculateFinancePeriod;$('backupBtn').onclick=()=>exportBackup();
$('manualBackupBtn').onclick=()=>exportBackup();
if(!IS_DEMO_MODE){$('resetDataBtn').disabled=true;$('resetDataBtn').textContent='المسح متاح داخل بيئة التجربة فقط'}
$('resetDataBtn').onclick=()=>{
 if(!IS_DEMO_MODE){alert('حماية البيانات: لا يمكن مسح بيانات مزرعتك الحقيقية من هذا الزر. افتح بيئة التجربة أولاً لمسح بياناتها فقط.');return}
 if(!confirm('سيتم مسح بيانات بيئة التجربة فقط. ستبقى بيانات مزرعتك الحقيقية والنسخ الاحتياطية دون تغيير. هل تريد المتابعة؟'))return;
 try{makeBackup(db,'نسخة أمان قبل إعادة ضبط بيانات التجربة المنفصلة')}catch(err){alert('لم يتم المسح لأن إنشاء نسخة الأمان فشل. بيانات التجربة لم تتغير.');return}
 db=fresh();
 if(save())alert('تم مسح بيانات التجربة فقط. بيانات مزرعتك الحقيقية محفوظة في مساحتها المنفصلة.');
};
$('importBackupBtn').onclick=()=>$('restoreInput').click();
async function readBackupFile(file){
 if(!file)throw Error('لم يتم اختيار ملف.');
 let textError=null;
 if(typeof file.text==='function'){
  try{const value=await file.text();if(typeof value==='string')return value;throw Error('قراءة الملف لم تُرجع نصاً.')}catch(error){textError=error}
 }
 if(typeof FileReader==='undefined')throw(textError||Error('ميزة قراءة الملفات غير متاحة على هذا الجهاز.'));
 return await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('تعذر قراءة محتوى الملف كنص.'));
  reader.onerror=()=>reject(reader.error||textError||Error('حدث خطأ أثناء قراءة الملف.'));
  reader.onabort=()=>reject(Error('أُلغيت قراءة الملف قبل اكتمالها.'));
  try{reader.readAsText(file,'UTF-8')}catch(error){reject(error)}
 });
}
$('restoreInput').onchange=async e=>{
 const file=e.target.files?.[0];if(!file)return;
 let stage='قراءة ملف JSON';
 try{
  const payload=JSON.parse(await readBackupFile(file));
  let imported,migrationNotice='';
  stage='فحص بنية النسخة';
  if(payload?.app==='mazraati-rabbits'&&payload?.schemaVersion===1){
   if(typeof window.convertFlootBackup!=='function')throw Error('تعذر تحميل أداة تحويل Floot.');
   imported=window.convertFlootBackup(payload);
   const warnings=imported.migration.warnings||[];
   migrationNotice=`\n\nهذا ملف Floot وسيحوّل إلى صيغة التطبيق المستقل.\nالأرانب: ${imported.rabbits.length} | التزاوج: ${imported.matings.length} | الولادات: ${imported.litters.length}\nملاحظات تحتاج مراجعة: ${warnings.length}${warnings.length?'\n\nأول الملاحظات:\n'+warnings.slice(0,5).join('\n'):''}\n\nستُحفظ النسخة المصدرية كاملة داخل سجل التحويل.`;
  }else imported=payload;
  imported=normalizeImported(imported);
  if(!Array.isArray(imported.rabbits)||!Array.isArray(imported.matings))throw Error('بنية النسخة لا تحتوي سجلات القطيع والتزاوج.');
  if(confirm((migrationNotice||'')+'\n\nسيتم حفظ نسخة أمان من بياناتك الحالية أولاً، ثم استبدالها بالبيانات المستوردة. هل توافق؟')){
   stage='إنشاء نسخة أمان للبيانات الحالية';
   makeBackup(db,'نسخة أمان قبل الاستعادة');
   stage='حفظ البيانات المستوردة';
   storageLoadError=null;db=imported;
   if(!save())throw Error('تعذر حفظ البيانات في مساحة التخزين؛ لم تكتمل الاستعادة.');
   alert('تمت الاستعادة بنجاح.'+(imported.migration?' راجع ملاحظات التحويل في ملف النسخة المصدرية.':''));
  }
 }catch(err){
  console.error('backup-import-failed',stage,err);
  const detail=err?.message||String(err)||'خطأ غير معروف';
  alert('فشل الاستيراد أثناء: '+stage+'.\nالتفصيل: '+detail+'\nلم يتم تأكيد الاستعادة.');
 }
 e.target.value='';
};
$('backupList').onclick=e=>{const details=e.target.closest('[data-backup-details]');if(details){showBackupDetails(details.dataset.backupDetails);return}const b=e.target.closest('[data-backup-restore]');if(!b)return;const item=readBackups().find(x=>x.id===b.dataset.backupRestore);if(!item)return;if(!confirm('استعادة هذه النسخة؟ سيتم إنشاء نسخة أمان من بياناتك الحالية قبل الاستعادة.'))return;try{const restored=normalizeImported(JSON.parse(item.data));if(!Array.isArray(restored.rabbits)||!Array.isArray(restored.matings))throw Error();makeBackup(db,'نسخة أمان قبل الاستعادة');storageLoadError=null;db=restored;if(save())alert('تمت استعادة النسخة المختارة.')}catch{alert('تعذر استعادة هذه النسخة؛ بياناتك الحالية لم تُستبدل.')}};
$('closeBackupDetail').onclick=()=>closeAppDialog($('backupDetailDialog'));
 $('closeFinanceEdit').onclick=()=>closeAppDialog($('financeEditDialog'));
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>activateTab(b.dataset.tab));
function installPanelCloseButtons(){document.querySelectorAll('main .panel').forEach(panel=>{const head=panel.querySelector('.section-head');if(!head||head.querySelector('.panel-close'))return;const button=document.createElement('button');button.type='button';button.className='panel-close';button.textContent='×';button.setAttribute('aria-label','العودة للرئيسية');button.addEventListener('click',()=>activateTab('home'));head.appendChild(button)})}
installPanelCloseButtons();
$('settingsQuickBtn').onclick=()=>activateTab('settings');
$('homeQuickBtn')?.addEventListener('click',()=>activateTab('home'));
// dev72: general questions always reach the AI service; the dedicated veterinary button forces a safe veterinary consultation context.
const MAZRAATI_APPROVED_AI_ENDPOINT='https://mazraati-gemini-ai.loayarandas62.workers.dev/api/voice';
const aiEndpointInput=$('aiEndpointInput');
aiEndpointInput.value=MAZRAATI_APPROVED_AI_ENDPOINT;
try{localStorage.setItem('mazraatiAiEndpoint',MAZRAATI_APPROVED_AI_ENDPOINT)}catch{}
$('aiEndpointStatus').textContent='رابط المساعد المعتمد مثبت تلقائياً.';
$('saveAiEndpointBtn').onclick=()=>{try{localStorage.setItem('mazraatiAiEndpoint',MAZRAATI_APPROVED_AI_ENDPOINT)}catch{}aiEndpointInput.value=MAZRAATI_APPROVED_AI_ENDPOINT;$('aiEndpointStatus').textContent='تم تثبيت رابط المساعد المعتمد.'};
 // dev105: sync is serialized, conflict-aware, and disabled for the isolated demo dataset.
 const sharedSyncClient=MazraatiSharedSync.create(localStorage);
 let sharedSyncQueue=Promise.resolve();
 function persistSharedSnapshot(state,reason){
  const imported=normalizeImported(JSON.parse(JSON.stringify(state)));
  const raw=JSON.stringify(imported);
  makeBackup(db,reason||'قبل تطبيق السجل المشترك');
  localStorage.setItem(KEY,raw);
  if(localStorage.getItem(KEY)!==raw)throw Error('تعذر التحقق من حفظ السجل المستلم محلياً');
  db=imported;lastSavedDb=JSON.parse(raw);render();if($('backupList'))renderBackups();
 }
 async function runSharedSync(manual=false){
  const status=$('sharedSyncStatus');
  if(IS_DEMO_MODE){if(manual)status.textContent='المزامنة متوقفة داخل السجل التجريبي؛ بيانات التجربة منفصلة تماماً.';return}
  const cfg=sharedSyncClient.config(),session=sharedSyncClient.session();
  if(!cfg.url||!cfg.anonKey||!cfg.farmId||!session?.access_token){if(manual)status.textContent='أدخل إعدادات المزرعة المشتركة وسجّل الدخول أولاً.';return}
  status.textContent='جارٍ فحص السجلين ومزامنة التغييرات الآمنة…';
  const before=JSON.stringify(db);
  const identity=await sharedSyncClient.ensureLegacyRabbitIdentities(db);
  if(identity.assigned){
   makeBackup(JSON.parse(before),'قبل إضافة الهويات الثابتة للأرانب القديمة');
   const raw=JSON.stringify(db);localStorage.setItem(KEY,raw);
   if(localStorage.getItem(KEY)!==raw)throw Error('تعذر حفظ الهويات الثابتة محلياً؛ أوقفت المزامنة');
   lastSavedDb=JSON.parse(raw);
  }
  const localSnapshot=JSON.stringify(db);
  const result=await sharedSyncClient.synchronize(JSON.parse(localSnapshot));
  if(JSON.stringify(db)!==localSnapshot){status.textContent='حُفظت التغييرات الجديدة محلياً؛ ستُعاد المزامنة بعد انتهائها دون استبدالها.';return}
  if(result.status==='download'||result.status==='synced'){
   if(JSON.stringify(result.state)!==localSnapshot)persistSharedSnapshot(result.state,'قبل تنزيل أو دمج السجل المشترك');
   status.textContent=result.status==='download'?'تم استلام السجل المشترك وحفظه محلياً.':'تمت مزامنة تغييرات الجهازين بنجاح. إصدار السجل: '+result.revision;
  }else if(result.status==='uploaded')status.textContent='تم رفع السجل المحلي إلى المزرعة المشتركة. إصدار السجل: '+result.revision;
  else if(result.status==='equal')status.textContent='السجلان متطابقان ولا توجد تغييرات جديدة. إصدار السجل: '+result.revision;
  else if(result.status==='needs-reconciliation')status.textContent='السجلان يحتويان بيانات مختلفة ولا توجد نقطة أساس مشتركة؛ أوقفنا النقل لحماية السجلات. يلزم توحيد النسختين أولاً.';
  else if(result.status==='conflict')status.textContent='تعارض في '+(result.conflicts?.length||0)+' سجل؛ لم ندمج السجلات المتعارضة ولم نحذف شيئاً.';
  else if(result.status==='identity-required')status.textContent='توجد هويات أرانب ناقصة أو مكررة؛ لم تُنقل البيانات.';
  else if(result.status==='revision-conflict')status.textContent='تغير السجل السحابي أثناء المزامنة؛ لم نستبدل أي بيانات. اضغط مزامنة الآن لإعادة المحاولة.';
  else status.textContent='حالة المزامنة: '+result.status;
 }
 function queueSharedSync(manual=false){
  if(IS_DEMO_MODE){if(manual)$('sharedSyncStatus').textContent='المزامنة متوقفة داخل السجل التجريبي؛ بيانات التجربة منفصلة تماماً.';return Promise.resolve()}
  sharedSyncQueue=sharedSyncQueue.catch(()=>{}).then(()=>runSharedSync(manual)).catch(error=>{$('sharedSyncStatus').textContent='تعذرت المزامنة الآمنة: '+(error.message||'خطأ غير معروف')+'؛ بقيت البيانات المحلية محفوظة.'});
  return sharedSyncQueue;
 }
 try{const cfg=sharedSyncClient.config();$('sharedSupabaseUrl').value=cfg.url||'';$('sharedSupabaseAnonKey').value=cfg.anonKey||'';$('sharedFarmId').value=cfg.farmId||'';const activeSession=sharedSyncClient.session();if(activeSession?.user?.email)$('sharedSyncEmail').value=activeSession.user.email;if(activeSession?.access_token)$('sharedSyncStatus').textContent='تم تسجيل الدخول؛ جارٍ فحص المزامنة الآمنة.';}catch(error){console.error('shared-sync-config-read',error)}
 $('sharedSyncTestBtn').onclick=async()=>{const button=$('sharedSyncTestBtn'),status=$('sharedSyncStatus');button.disabled=true;status.textContent='جارٍ اختبار صلاحية الحساب وقراءة السجل السحابي…';try{const result=await sharedSyncClient.getState();const state=result.state;const counts=['rabbits','matings','litters','reminders','alerts','expenses','sales'].map(key=>Array.isArray(state[key])?state[key].length:0);status.textContent='نجح الاتصال وقراءة السجل المشترك. رقم الإصدار: '+result.revision+'؛ الأرانب: '+counts[0]+'؛ التلقيحات: '+counts[1]+'؛ البطون: '+counts[2]+'. لم تُعدّل بيانات الهاتف أو السحابة.';}catch(error){status.textContent='فشل اختبار الاتصال: '+(error.message||'خطأ غير معروف');}finally{button.disabled=false;}};
 $('sharedSyncPreviewBtn').onclick=async()=>{const button=$('sharedSyncPreviewBtn'),status=$('sharedSyncStatus');button.disabled=true;status.textContent='جارٍ مقارنة السجلين للقراءة فقط…';try{const result=await sharedSyncClient.inspectSync(db);const names={equal:'السجل المحلي مطابق للسجل السحابي تماماً.', 'local-empty':'السجل المحلي فارغ والسجل السحابي يحتوي بيانات؛ لم يحدث نقل.', 'cloud-empty':'السجل السحابي فارغ والسجل المحلي يحتوي بيانات؛ لم يحدث رفع.', different:'السجلان مختلفان؛ أوقفنا النقل لتجنب استبدال أي بيانات.', 'identity-required':'لا يمكن مزامنة السجلين بأمان بعد: توجد سجلات أرانب بلا معرّف داخلي ثابت أو بمعرّفات مكررة. يلزم توحيد هوية السجلات القديمة أولاً.'};status.textContent=names[result.status]+' إصدار السحابة: '+result.revision+'؛ الأرانب محلي/سحابي: '+result.localCounts.rabbits+'/'+result.cloudCounts.rabbits+'. معرّفات ناقصة محلي/سحابي: '+(result.localIdentity?.missing||0)+'/'+(result.cloudIdentity?.missing||0)+'. لم تتغير بيانات أي طرف.';}catch(error){status.textContent='تعذرت المعاينة: '+(error.message||'خطأ غير معروف');}finally{button.disabled=false;}};
$('sharedSyncNowBtn').onclick=()=>queueSharedSync(true);
$('sharedSyncConnectBtn').onclick=async()=>{const button=$('sharedSyncConnectBtn'),status=$('sharedSyncStatus');button.disabled=true;status.textContent='جارٍ التحقق من الاتصال وتسجيل الدخول…';try{sharedSyncClient.saveConfig({url:$('sharedSupabaseUrl').value,anonKey:$('sharedSupabaseAnonKey').value,farmId:$('sharedFarmId').value});await sharedSyncClient.signIn($('sharedSyncEmail').value,$('sharedSyncPassword').value);$('sharedSyncPassword').value='';status.textContent='نجح تسجيل الدخول؛ جارٍ فحص السجل المشترك دون استبدال البيانات المتعارضة.';queueSharedSync(true);}catch(error){status.textContent='تعذر الاتصال: '+(error.message||'خطأ غير معروف');}finally{button.disabled=false;}};
if(IS_DEMO_MODE)$('sharedSyncStatus').textContent='السجل التجريبي مستقل؛ المزامنة مع السجل الحقيقي متوقفة.';
else if(sharedSyncClient.session()?.access_token)queueSharedSync(false);
if(typeof document!=='undefined'){
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!IS_DEMO_MODE&&sharedSyncClient.session()?.access_token)queueSharedSync(false)});
 if(typeof setInterval==='function')setInterval(()=>{if(!document.hidden&&!IS_DEMO_MODE&&sharedSyncClient.session()?.access_token)queueSharedSync(false)},30000);
}
const LAST_VOICE_ANSWER_STORAGE_KEY='mazraatiLastVoiceAnswer';
function readLastVoiceAnswer(){try{return String(localStorage.getItem(LAST_VOICE_ANSWER_STORAGE_KEY)||'')}catch{return ''}}
let lastVoiceAnswer=readLastVoiceAnswer();
let voiceOutputActive=false;
let voiceConversationActive=false;
let voiceConversationRestartPending=false;
let voiceResponsePending=false;
let voicePlaybackGeneration=0;
let voiceRequestGeneration=0;
let activeVoiceAnswerController=null;
let voiceConversationHistory=[];
let nativeTtsLanguage='ar-SY';let nativeTtsLanguagesPromise=null;
function storeLastVoiceAnswer(message){
 lastVoiceAnswer=String(message||'');
 try{if(lastVoiceAnswer)localStorage.setItem(LAST_VOICE_ANSWER_STORAGE_KEY,lastVoiceAnswer);else localStorage.removeItem(LAST_VOICE_ANSWER_STORAGE_KEY)}catch(error){console.warn('voice-answer-storage-unavailable',error)}
}
async function speakVoiceAnswer(message){
 const playbackGeneration=voicePlaybackGeneration;
 storeLastVoiceAnswer(message);if(!lastVoiceAnswer)return;
 if(typeof voiceResponsePending!=='undefined'&&voiceResponsePending&&typeof voiceConversationHistory!=='undefined'&&voiceConversationHistory.length&&voiceConversationHistory[voiceConversationHistory.length-1].role==='user'){
  voiceConversationHistory.push({role:'assistant',text:lastVoiceAnswer});
  voiceConversationHistory=voiceConversationHistory.slice(-12);
 }
 const nativeTts=window.MazraatiTextToSpeech;
 const withTimeout=(promise,ms,label)=>new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error(label)),ms);
  Promise.resolve(promise).then(value=>{clearTimeout(timer);resolve(value)},error=>{clearTimeout(timer);reject(error)});
 });
 if(nativeTts?.speak){
  try{
   // Prefer Palestinian Arabic for spoken replies; fall back immediately if the device lacks that locale.
   if(playbackGeneration!==voicePlaybackGeneration)return;
   const playbackTimeout=Math.min(180000,Math.max(45000,lastVoiceAnswer.length*300+30000));
   let nativeSpoken=false,lastNativeError=null;
   const languages=['ar-PS','ar-SY','ar-EG'];
   for(const language of languages){
    voiceOutputActive=true;
    try{
     await withTimeout(nativeTts.speak({text:lastVoiceAnswer,lang:language,rate:1.12,pitch:1,volume:1}),playbackTimeout,'TTS_PLAYBACK_TIMEOUT');
     nativeSpoken=true;break;
    }catch(error){
     lastNativeError=error;
     if(playbackGeneration!==voicePlaybackGeneration)return;
    }finally{voiceOutputActive=false;}
   }
   if(nativeSpoken)return;
   throw lastNativeError||new Error('NATIVE_TTS_UNAVAILABLE');
  }catch(error){
   voiceOutputActive=false;
   if(playbackGeneration!==voicePlaybackGeneration)return;
   console.warn('native-voice-output-failed',error);
   try{await withTimeout(nativeTts.stop?.(),500,'TTS_STOP_TIMEOUT')}catch(_){}
  }
 }
 if(playbackGeneration!==voicePlaybackGeneration)return;
 if(!('speechSynthesis'in window)||typeof SpeechSynthesisUtterance==='undefined'){alert('تعذر تشغيل الصوت على هذا الجهاز. سيبقى الرد مكتوباً: '+lastVoiceAnswer);return}
 try{
  speechSynthesis.cancel();
  const voices=speechSynthesis.getVoices?.()||[];
  const arabicVoice=['ar-PS','ar-SY','ar-EG'].map(code=>voices.find(v=>String(v.lang||'').toLowerCase()===code.toLowerCase())).find(Boolean);
  const utterance=new SpeechSynthesisUtterance(lastVoiceAnswer);utterance.lang=arabicVoice?.lang||'ar-PS';utterance.rate=1.12;
  if(arabicVoice)utterance.voice=arabicVoice;
  // Wait for actual playback completion before the listening loop restarts.
  await new Promise((resolve,reject)=>{
   let settled=false;
   const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);voiceOutputActive=false;if(error)reject(error);else resolve()};
   const timer=setTimeout(()=>finish(new Error('TTS_PLAYBACK_TIMEOUT')),Math.min(180000,Math.max(45000,lastVoiceAnswer.length*300+30000)));
   utterance.onstart=()=>{voiceOutputActive=true};
   utterance.onend=()=>finish();
   utterance.onerror=event=>finish(new Error(event?.error||'TTS_PLAYBACK_ERROR'));
   try{speechSynthesis.speak(utterance)}catch(error){finish(error)}
  });
 }catch(error){console.error('voice-output',error);alert('تعذر إخراج الصوت؛ الرد مكتوب: '+lastVoiceAnswer)}
}
// Each microphone activation is one user turn; do not reopen the microphone automatically.
const speakVoiceAnswerOnce=speakVoiceAnswer;
speakVoiceAnswer=async function(message){
 const playbackGeneration=++voicePlaybackGeneration;
 const button=typeof $==='function'?$('voiceBtn'):null,label=button?.querySelector('.assistant-label');
 if(button){button.dataset.voiceOutput='true';button.setAttribute?.('aria-label','إيقاف الرد الصوتي');}
 if(label)label.textContent='إيقاف الرد الصوتي';
 try{await speakVoiceAnswerOnce(message)}
 finally{
  if(playbackGeneration===voicePlaybackGeneration){
   voiceResponsePending=false;
   if(button){button.dataset.voiceOutput='false';button.setAttribute?.('aria-label','بدء التحدث');}
   if(label&&button?.dataset.voiceListening!=='true'&&button?.dataset.voiceStarting!=='true')label.textContent='احكي معي';
   resumeVoiceConversation();
  }
 }
};
function resumeVoiceConversation(){voiceConversationActive=false;voiceConversationRestartPending=false;}
function normalizeVoiceText(value){return String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar');}
function parseVoiceRabbitCommand(transcript){
 const raw=String(transcript||'').trim(),t=normalizeVoiceText(raw);
 const command=/(?:اضف|اضيف|ضيف|سجل|دخل|جبت|اشتريت|شريت|جابولي|اجاني|جاءني)\s+(?:لي\s+)?(?:ارنب(?:ة|ه)?)(?:\s+جديد(?:ة|ه)?)?|(?:ارنب(?:ة|ه)?)(?:\s+جديد(?:ة|ه)?)?\s+(?:اضف|اضيف|ضيف|سجل|دخل|جبت|اشتريت|شريت)/.exec(t);
 if(!command)return null;
 let body=t.replace(command[0],' ').replace(/\s+/g,' ').trim();
 const sexMatch=body.match(/(?:^|\s)(ذكر|انثي)(?=\s|$)/);
 const sex=sexMatch?(sexMatch[1]==='ذكر'?'ذكر':'أنثى'):'';
 const cageMatch=body.match(/(?:(?:في|ب)\s*)?القفص\s+(?:رقم\s+)?([a-z0-9٠-٩۰-۹_-]+)/i);
 const cage=cageMatch?cageMatch[1].replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)>=0x06f0?d.charCodeAt(0)-0x06f0:d.charCodeAt(0)-0x0660)).toUpperCase():'';
 const stopWords=new Set(['اسمها','اسمه','اسم','جديد','جديده','بدي','بدّي','تسجله','تسجلها','سجله','سجلها','تسجل','سجل','لي','عندي','اياه','اياها','انا','اريد','عايز','ضيف','اضف','اضيف']);
 const name=body.replace(/(?:(?:في|ب)\s*)?القفص\s+(?:رقم\s+)?[a-z0-9٠-٩۰-۹_-]+/ig,' ').split(/\s+/).filter(word=>word&&!stopWords.has(word)&&!['ذكر','انثي'].includes(word)).join(' ').trim();
 if(name.length>50)return {error:'اسم الأرنب طويل جداً؛ اختصر الاسم ثم أعد المحاولة.'};
 return {name,sex,cage};
}
let pendingVoiceConfirmation=null;
let approvedVoiceConfirmation=null;
function confirmVoiceAction(transcript,legacyQuestion){
 const key=String(transcript||'').trim();
 // Keep direct handler tests and non-conversational callers compatible; the live voice session uses spoken confirmation.
 if(typeof voiceConversationHistory==='undefined'||!Array.isArray(voiceConversationHistory)){if(!confirm(legacyQuestion||'هل أنت متأكد؟')){speakVoiceAnswer('ألغيت العملية، وما تغيّر أي سجل.');return false;}return true;}
 if(approvedVoiceConfirmation===key){approvedVoiceConfirmation=null;return true;}
 pendingVoiceConfirmation={transcript:key};
 speakVoiceAnswer('هل أنت متأكد؟');
 return false;
}
function handleVoiceRabbitEditCommand(transcript){
 const raw=String(transcript||'').trim(),t=normalizeVoiceText(raw);
 if(!/(?:عدل|غير|بدل|خلي)/.test(t)||!/(?:الارنب|ارنب)/.test(t))return false;
 const idMatch=raw.match(/\b([MFB]\s*0*\d{1,5})\b/i);
 if(!idMatch){speakVoiceAnswer('اذكر رقم الأرنب أولاً، مثل F001، حتى ما أعدّل سجلّاً غلط.');return true;}
 const rabbit=findRabbitByInputId(idMatch[1].replace(/\s+/g,''));
 if(!rabbit||rabbit.archived){speakVoiceAnswer('ما لقيت أرنباً نشطاً بهذا الرقم؛ ما تغيّر أي سجل.');return true;}
 const changes=[];
 const cageMatch=raw.match(/(?:القفص|قفص)\s*(?:رقم\s*)?([A-Za-z]\s*[0-9٠-٩۰-۹]{1,5}|[0-9٠-٩۰-۹]{1,5})/i);
 const statusMatch=t.match(/(?:حالته|حالتها|الحالة|خليه|خليها)?\s*(مريض|سليم)/);
 const breedMatch=raw.match(/(?:السلالة|السلاله)\s+(.+?)(?=\s+(?:القفص|الحالة|حالته|تاريخ الميلاد|الاسم)(?:\s|$)|$)/i);
 const nameMatch=raw.match(/(?:الاسم|اسمه|اسمها)\s+(.+?)(?=\s+(?:القفص|الحالة|حالته|السلالة|تاريخ الميلاد)(?:\s|$)|$)/i);
 const birthMatch=raw.match(/(?:تاريخ الميلاد|ميلاده|ميلادها)\s+([0-9٠-٩۰-۹]{4}[-/.][0-9٠-٩۰-۹]{1,2}[-/.][0-9٠-٩۰-۹]{1,2}|[0-9٠-٩۰-۹]{1,2}[-/.][0-9٠-٩۰-۹]{1,2}[-/.][0-9٠-٩۰-۹]{2,4})/);
 if(cageMatch){const value=cageMatch[1].replace(/\s+/g,'').toUpperCase();if(!/^[A-Z]?\d{1,5}$/.test(value))return true;if(value!==String(rabbit.cage||'').toUpperCase())changes.push({key:'cage',label:'القفص',value});}
 if(statusMatch&&statusMatch[1]!==normalizeVoiceText(rabbit.status||''))changes.push({key:'status',label:'الحالة',value:statusMatch[1]==='مريض'?'مريض':'سليم'});
 if(breedMatch){const value=breedMatch[1].trim();if(!value||value.length>60){speakVoiceAnswer('اسم السلالة غير واضح أو طويل؛ ما غيّرت السجل.');return true;}if(value!==String(rabbit.breed||''))changes.push({key:'breed',label:'السلالة',value});}
 if(nameMatch){const value=nameMatch[1].trim();if(!value||value.length>50){speakVoiceAnswer('اسم الأرنب غير واضح أو طويل؛ ما غيّرت السجل.');return true;}if(value!==String(rabbit.name||''))changes.push({key:'name',label:'الاسم',value});}
 if(birthMatch){const value=normalizeDateInput(birthMatch[1]);if(!validDate(value)||value>today()){speakVoiceAnswer('تاريخ الميلاد غير صحيح أو بالمستقبل؛ ما غيّرت السجل.');return true;}if(value!==rabbit.birth)changes.push({key:'birth',label:'تاريخ الميلاد',value});}
 if(!changes.length){speakVoiceAnswer('حدّد شو بدك أعدّل: القفص أو الحالة أو السلالة أو الاسم أو تاريخ الميلاد. وما رح أغيّر أي شيء قبل موافقتك.');return true;}
 const summary=changes.map(change=>change.label+': '+(change.key==='cage'?(rabbit.cage||'غير محدد')+' ← '+change.value:change.value)).join('، ');
 if(!confirmVoiceAction(transcript,'تأكيد تعديل الأرنب '+rabbit.id+'؟ '+summary+'. هل توافق على الحفظ؟'))return true;
 for(const change of changes){
  if(change.key==='cage'){rabbit.cageHistory ||= [];rabbit.cageHistory.push({from:rabbit.cage||'',to:change.value,date:today()});}
  if(change.key==='status'){rabbit.statusHistory ||= [];rabbit.statusHistory.push({from:rabbit.status||'',to:change.value,date:today()});}
  rabbit[change.key]=change.value;
 }
 if(save())speakVoiceAnswer('تم تعديل سجل '+rabbit.id+' بعد موافقتك.');
 return true;
}
async function handleVoiceRabbitCommand(transcript){
 const parsed=parseVoiceRabbitCommand(transcript);if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 let name=parsed.name,sex=parsed.sex,cage=normalizeCageId(parsed.cage);
 if(!name){name=prompt('ما اسم الأرنب الجديد كما تريد تسجيله؟');if(name===null||!String(name).trim()){speakVoiceAnswer('لم أضف الأرنب؛ الاسم مطلوب.');return true}name=String(name).trim();}
 if(!sex){const answer=prompt('ما جنس الأرنب؟ اكتب ذكر أو أنثى.');if(answer===null){speakVoiceAnswer('ألغيت الإضافة.');return true}sex=/^(?:ذكر|دكر)$/i.test(String(answer).trim())?'ذكر':/^(?:أنثى|انثى)$/i.test(String(answer).trim())?'أنثى':'';if(!sex){speakVoiceAnswer('لم أضف الأرنب؛ الجنس غير واضح.');return true}}
 if(!cage){const answer=prompt('ما رقم القفص؟ اتركه فارغاً إذا لم تحدده الآن.');if(answer===null){speakVoiceAnswer('ألغيت الإضافة.');return true}cage=String(answer).trim();}
 if(db.rabbits.some(r=>!r.archived&&String(r.name||'').trim().toLocaleLowerCase()===name.toLocaleLowerCase())){speakVoiceAnswer('هذا الاسم مسجل بالفعل. لم أنشئ سجلاً مكرراً.');return true;}
 const question=`سأضيف أرنباً جديداً: ${name}، الجنس ${sex}، القفص ${cage||'غير محدد'}. هل تؤكد؟`;
 if(!confirmVoiceAction(transcript,question))return true;
 let rabbitId;try{rabbitId=(await allocateRabbitIds(sex==='ذكر'?'M':'F',1))[0]}catch(error){speakVoiceAnswer('تعذر حجز رقم آمن للأرنب؛ لم أضف أي سجل. '+(error.message||''));return true}
 if(idWasUsed(rabbitId)){speakVoiceAnswer('الرقم المحجوز مستخدم في السجل؛ لم أضف الأرنب.');return true}
 const createdAt=new Date().toISOString();
 db.rabbits.push({id:rabbitId,syncId:MazraatiSharedSync.createRabbitSyncId(),name,sex,status:'سليم',breed:'',cage,birth:'',notes:'أُضيف بالصوت',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt,idAssignedAt:createdAt});
 if(save()){render();speakVoiceAnswer('تمت إضافة الأرنب بنجاح.');}
 return true;
}
function parseVoiceBirthCommand(transcript){
 const raw=String(transcript||'').trim();
 if(!/(?:ولدت|جابت|أنجبت|انجبت|خلفت)/.test(raw)||!/(?:أرنبة|أرنبه|أرنب|الأم|الام)/.test(raw))return null;
 const t=raw.replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660));
 const numberWords={'واحد':1,'واحدة':1,'اثنين':2,'اثنتين':2,'ثلاثة':3,'ثلاث':3,'تلاتة':3,'تلات':3,'أربعة':4,'اربعة':4,'أربع':4,'اربع':4,'خمسة':5,'خمس':5,'ستة':6,'ست':6,'سبعة':7,'سبع':7,'ثمانية':8,'ثمان':8,'تمانية':8,'تمنية':8,'تسعة':9,'تسع':9,'عشرة':10,'عشر':10};
 const countMatch=t.match(/(?:جابت|ولدت|أنجبت|انجبت|خلفت)\s*(\d{1,2}|واحد|واحدة|اثنين|اثنتين|ثلاثة|ثلاث|تلاتة|تلات|أربعة|اربعة|أربع|اربع|خمسة|خمس|ستة|ست|سبعة|سبع|ثمانية|ثمان|تمانية|تمنية|تسعة|تسع|عشرة|عشر)/);
 if(!countMatch)return {error:'لم أفهم عدد الصغار. أعد الجملة واذكر العدد بوضوح.'};
 const count=Number(countMatch[1])||numberWords[countMatch[1]];
 if(!Number.isInteger(count)||count<1||count>30)return {error:'عدد الصغار يجب أن يكون من 1 إلى 30.'};
 const cageMatch=t.match(/(?:في\s+)?القفص\s+(?:رقم\s+)?([A-Za-z0-9_-]+)/i);
 const motherMatch=t.match(/(?:الأم|الام|الأرنبة|الارنبة)\s+(?:رقم\s+)?([A-Za-z0-9_-]+)/i);
 return {count,cage:cageMatch?cageMatch[1]:'',mother:motherMatch?motherMatch[1]:''};
}
async function handleVoiceBirthCommand(transcript){
 const parsed=parseVoiceBirthCommand(transcript);if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 let motherKey=parsed.mother;
 if(!motherKey)motherKey=prompt('لم تذكر رقم الأم. اكتب رقم الأرنب أو اسمه كما هو مسجل، ولن أحفظ قبل التأكيد.');
 if(motherKey===null||!String(motherKey||'').trim()){speakVoiceAnswer('لم أسجل الولادة؛ لم يتم تحديد الأم.');return true;}
 const mother=db.rabbits.find(r=>!r.archived&&r.sex==='أنثى'&&(String(r.id)===String(motherKey).trim()||String(r.name||'').trim().toLocaleLowerCase()===String(motherKey).trim().toLocaleLowerCase()));
 if(!mother){speakVoiceAnswer('لم أجد أنثى مطابقة لهذا الرقم أو الاسم. لم أحفظ شيئاً.');return true;}
 const date=today();
 if(db.litters.some(x=>x.mother===mother.id&&x.date===date)){speakVoiceAnswer('يوجد سجل ولادة لهذه الأم اليوم بالفعل. لن أكرر السجل.');return true;}
 const candidates=db.matings.filter(m=>m.female===mother.id&&!m.done&&validDate(m.date)&&m.date<=date);
 if(candidates.length!==1){speakVoiceAnswer(candidates.length?'للأم أكثر من سجل تزاوج مفتوح. لن أخمّن أي سجل؛ سجّل الولادة من النموذج بعد تحديد التزاوج الصحيح.':'لم أجد سجل تزاوج مفتوحاً لهذه الأم بتاريخ لا يتجاوز اليوم. لم أحفظ الولادة.');return true;}
 const mating=candidates[0],father=db.rabbits.find(r=>r.id===mating.male);if(!father||father.archived||father.sex!=='ذكر'){speakVoiceAnswer('سجل التزاوج لا يحتوي أباً صالحاً ونشطاً. لم أحفظ الولادة؛ صحح سجل التزاوج أولاً.');return true;}const cage=parsed.cage||mother.cage||'';
 const question=`سأسجل ولادة اليوم ${date}: الأم ${mother.name}، العدد ${parsed.count}، قفص الصغار ${cage||'غير محدد'}، وسجل التزاوج بتاريخ ${mating.date}. هل تؤكد الحفظ؟`;
 if(!confirmVoiceAction(transcript,question))return true;
 let kitIds;try{kitIds=await allocateRabbitIds('B',parsed.count)}catch(error){speakVoiceAnswer('تعذر حجز أرقام الصغار؛ لم أسجل الولادة. '+(error.message||''));return true}
 if(kitIds.some(id=>idWasUsed(id))){speakVoiceAnswer('تعارض رقم محجوز مع السجل المحلي؛ لم أسجل الولادة.');return true}
 const litterId=uid();db.litters.push({id:litterId,matingId:mating.id,mother:mother.id,father:mating.male,date,count:parsed.count});
 for(let i=1;i<=parsed.count;i++){const kitId=kitIds[i-1];db.rabbits.push({id:kitId,syncId:MazraatiSharedSync.createRabbitSyncId(),name:kitId,sex:'غير محدد',status:'سليم',breed:mother.breed||'',cage,birth:date,notes:'مولود جديد أُدخل بالصوت',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId,parentIds:{mother:mother.id,father:mating.male},weaningDate:null})}
 mating.done=true;mating.outcome='تمت الولادة';mating.actualBirth=date;mating.litterId=litterId;
 mother.birthHistory ||= [];mother.birthHistory.push({date,count:parsed.count,litterId});mother.lastBirth=date;
 if(save())speakVoiceAnswer(`تم تسجيل الولادة وإنشاء ${parsed.count} سجلات للصغار في القفص ${cage||'غير المحدد'}.`);
 return true;
}
function parseVoiceFinanceCommand(transcript){
 const raw=String(transcript||'').trim(),t=raw.normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').toLocaleLowerCase('ar');
 if(!/(?:سجل|اضف|ضيف|ادخل|دخل|دون|اشتريت|شريت|بعت|صرف)/.test(t)||!/(?:مصروف|مصاريف|شراء|علف|ايراد|مبيعات|بيع|ارنب)/.test(t))return null;
 const normalized=raw.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٫]/g,'.');
 const amountMatch=normalized.match(/(?:بمبلغ|مبلغ|بقيمة)\s*(\d+(?:[.,]\d{1,2})?)|(?<![A-Za-z])((?:\d+(?:[.,]\d{1,2})?))\s*(?:شيكل|شواكل|دولار|دولارات)/) || normalized.match(/(?:^|\s)(\d+(?:[.,]\d{1,2})?)\s*$/);
 if(!amountMatch)return {error:'لم ألتقط المبلغ بوضوح. أعد الجملة واذكر المبلغ بالأرقام.'};
 const amountText=amountMatch[1]||amountMatch[2],amount=Number(amountText.replace(',','.'));
 if(!Number.isFinite(amount)||amount<=0)return {error:'المبلغ غير صحيح. أعد المحاولة بمبلغ أكبر من صفر.'};
 const kind=/(?:ايراد|مبيعات|بيع|بعت)/.test(t)?'sale':/(?:شراء|اشتريت|شريت)/.test(t)&&/(?:ارنب)/.test(t)?'purchase':'expense';
 const cleanItem=value=>String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar');
 let item=cleanItem(normalized.replace(amountMatch[0],' '))
  .replace(/^(?:يا\s*)?(?:سجل|اضف|ضيف|ادخل|دخل|دون|اشتريت|شريت|بعت)(?:\s+لي)?\s*/,'')
  .replace(/(?:مصروف|مصاريف|ايراد|مبيعات|بيع|شراء|بمبلغ|مبلغ|بقيمة|شيكل|شواكل|دولار|دولارات|ارنب|ذكر|انثي)/g,' ')
  .replace(/\s+/g,' ').trim();
 if(/^m\s*0*\d+$/i.test(item))item=item.replace(/\s+/g,'').toUpperCase();
 if(!item)item=kind==='sale'?'مبيعات':kind==='purchase'?'شراء أرنب':'مصروف';
 return {kind,item,amount};
}
async function handleVoiceFinance(transcript){
 const parsed=parseVoiceFinanceCommand(transcript);
 if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 if(parsed.kind==='sale'){
  const ids=[...String(transcript||'').matchAll(/(?:^|[\s،,;])([MFB]\s*0*\d+)(?=$|[\s،,;])/gi)].map(match=>match[1].replace(/\s+/g,'').toUpperCase());
  if(!ids.length){speakVoiceAnswer('اذكر رقم الأرنب أو الأرانب مع أمر البيع؛ لم أسجل أي حركة.');return true;}
  const selected=ids.map(findRabbitByInputId);
  if(selected.some((rabbit,index)=>!rabbit||rabbit.archived||selected.indexOf(rabbit)!==index)){
   speakVoiceAnswer('يوجد رقم غير صحيح أو أرنب مؤرشف أو رقم مكرر؛ لم أسجل البيع.');return true;
  }
  const canonicalIds=selected.map(rabbit=>rabbit.id);
  const record={id:uid(),item:'بيع أرانب: '+canonicalIds.join('، '),amount:parsed.amount,date:today(),notes:'أُدخل بالصوت',rabbitIds:canonicalIds};
  const question=canonicalIds.length===1?'تأكيد بيع الأرنب '+canonicalIds[0]+' بمبلغ '+parsed.amount+'؟ سينتقل سجله إلى الأرشيف.':'تأكيد بيع '+canonicalIds.length+' أرانب ('+canonicalIds.join('، ')+') بإجمالي '+parsed.amount+'؟ ستنتقل سجلاتها إلى الأرشيف.';
  if(!confirmVoiceAction(transcript,question))return true;
  db.sales.push(record);
  selected.forEach(rabbit=>{rabbit.archived=true;cancelPendingMatingsForRabbit(rabbit,'تم بيعه',record.date);rabbit.archiveReason='تم بيعه';rabbit.statusBeforeArchive=rabbit.status;rabbit.status='تم بيعه';rabbit.archivedAt=record.date;rabbit.archiveDate=record.date;rabbit.archiveSaleId=record.id;rabbit.cageBeforeArchive=rabbit.cage;rabbit.cage='';});
  if(save())speakVoiceAnswer('تم تسجيل البيع وأرشفة '+canonicalIds.length+' أرنباً.');
  return true;
 }
 if(parsed.kind==='purchase'){
  let sex=/انثي/.test(normalizeVoiceText(transcript))?'أنثى':/(?:^|\s)ذكر(?:\s|$)/.test(normalizeVoiceText(transcript))?'ذكر':'';
  if(!sex){const answer=prompt('ما جنس الأرنب المشترى؟ اكتب ذكر أو أنثى أو غير محدد.');if(answer===null){speakVoiceAnswer('ألغيت الشراء.');return true;}sex=/^(?:ذكر|دكر)$/i.test(String(answer).trim())?'ذكر':/^(?:أنثى|انثى)$/i.test(String(answer).trim())?'أنثى':/^غير محدد$/.test(String(answer).trim())?'غير محدد':'';}
  if(!sex){speakVoiceAnswer('الجنس غير واضح؛ لم أسجل الشراء.');return true;}
  let cage=prompt('ما رقم قفص الأرنب المشترى؟ اتركه فارغاً إذا لم تحدده.');
  if(cage===null){speakVoiceAnswer('ألغيت الشراء.');return true;}
  cage=normalizeCageId(cage);
  const prefix=sex==='ذكر'?'M':sex==='أنثى'?'F':'B';let id;try{id=(await allocateRabbitIds(prefix,1))[0]}catch(error){speakVoiceAnswer('تعذر حجز رقم آمن للأرنب المشترى؛ لم أسجل الشراء. '+(error.message||''));return true}
  if(idWasUsed(id)){speakVoiceAnswer('الرقم المحجوز مستخدم في السجل؛ لم أسجل الشراء.');return true}
  const record={id:uid(),item:'شراء أرنب: '+id,amount:parsed.amount,date:today(),notes:'أُدخل بالصوت',kind:'purchase',rabbitIds:[id],rabbitId:id};
  if(!confirmVoiceAction(transcript,'تأكيد شراء الأرنب '+id+' ('+sex+') بمبلغ '+parsed.amount+'؟'))return true;
  db.rabbits.push({id,syncId:MazraatiSharedSync.createRabbitSyncId(),name:id,sex,status:'سليم',breed:'',cage,birth:'',notes:'أُضيف عبر شراء صوتي',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),idAssignedAt:new Date().toISOString(),purchaseDate:record.date,purchaseFinanceId:record.id});
  db.expenses.push(record);
  if(save())speakVoiceAnswer('تم تسجيل شراء الأرنب '+id+' وربط المبلغ بسجل مصروفاته.');
  return true;
 }
 const question='سأسجل مصروف '+parsed.item+' بمبلغ '+parsed.amount+'. هل تؤكد الحفظ؟';
 if(!confirmVoiceAction(transcript,question))return true;
 db.expenses.push({id:uid(),item:parsed.item||'مصروف',amount:parsed.amount,date:today(),notes:'أُدخل بالصوت'});
 if(save())speakVoiceAnswer('تم حفظ المصروف.');
 return true;
}
function resolveVoiceFinanceMonth(transcript){
 const t=normalizeVoiceText(transcript).replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)>=0x06f0?d.charCodeAt(0)-0x06f0:d.charCodeAt(0)-0x0660));
 const monthAliases=[
  ['يناير','كانون الثاني'],['فبراير','شباط'],['مارس','اذار'],['ابريل'],['مايو','ايار'],['يونيو','حزيران'],
  ['يوليو','تموز'],['اغسطس','اب'],['سبتمبر','ايلول'],['اكتوبر','تشرين الاول'],['نوفمبر','تشرين الثاني'],['ديسمبر','كانون الاول']
 ];
 let month=0;
 for(let i=0;i<monthAliases.length;i++){
  if(monthAliases[i].some(name=>new RegExp('(?:^|\\s)'+name+'(?=\\s|$)').test(t))){month=i+1;break;}
 }
 const now=today().split('-').map(Number);
 const yearMatch=t.match(/(?:^|\s)((?:19|20)\d{2})(?=\s|$)/);
 let year=yearMatch?Number(yearMatch[1]):now[0];
 if(/(?:السنه الماضيه|العام الماضي|السنه السابقه|العام السابق)/.test(t)&&!yearMatch)year--;
 if(!month){
  const previous=/(?:الشهر الماضي|الشهر السابق|الشهر الفائت|الشهر اللي فات|الشهر الي فات|الشهر اللي راح|الشهر المنصرم)/.test(t);
  const current=/(?:هذا الشهر|هالشهر|الشهر الحالي|الشهر الجاري)/.test(t);
  if(!previous&&!current)return null;
  month=now[1];
  if(previous){month--;if(month===0){month=12;year--;}}
 }
 return {year,month};
}
// Month-scoped voice finance answers use the same validated date-filtered totals as the finance screen.
function formatVoiceFinanceAmount(value){const amount=Number(value||0);return Number.isFinite(amount)?amount.toFixed(2).replace(/\.?0+$/,''):'0';}
function answerVoiceFinanceLifetime(transcript){
 const t=normalizeVoiceText(transcript);
 const financeIntent=/(?:مبيعات|المبيعات|بعنا|بيعنا|بيع|المبيع|مصروفات|المصروفات|مصاريف|صرفنا|الصرف|الارباح|ارباح|الربح|الخسائر|الخساره|الخسارة|صافي|دخل|ايراد|ايرادات|اجمالي|الاجمالي|المجموع|الحسابات المالية|حسابات المال|حساب المال)/.test(t);
 const lifetimeIntent=/(?:من\s*(?:البداي(?:ة|ه)|اول|بداي(?:ة|ه))|من\s*بداي(?:ة|ه)\s*(?:السجل|النشاط|المزرعة|المزرعه)|من\s*اول\s*يوم|حتى\s*اليوم|لحد\s*اليوم|لغاية\s*اليوم|لحد\s*هسا|لليوم|من\s*اول\s*ما\s*بلشنا)/.test(t);
 if(!financeIntent||!lifetimeIntent)return false;
 const totals=financeTotals(db.sales,db.expenses),audit=financeAudit(db.sales,db.expenses);
 const expenseOnly=/(?:مصاريف|المصاريف|مصروفات|المصروفات|صرفنا|الصرف)/.test(t)&&!/(?:مبيعات|المبيعات|بعنا|بيعنا|الربح|الارباح|صافي|دخل|ايراد|ايرادات)/.test(t);
 const salesOnly=/(?:مبيعات|المبيعات|بعنا|بيعنا)/.test(t)&&!/(?:مصاريف|المصاريف|مصروفات|المصروفات|الربح|الارباح|صافي)/.test(t);
 const excludedSales=audit.sales.invalidDate+audit.sales.invalidAmount+audit.sales.future+audit.legacySales.invalidDate+audit.legacySales.invalidAmount+audit.legacySales.future;
 const excludedExpenses=audit.expenses.invalidDate+audit.expenses.invalidAmount+audit.expenses.future;
 const warning=expenseOnly&&excludedExpenses?' تنبيه: استبعدت '+excludedExpenses+' مصروفات غير صالحة.':salesOnly&&excludedSales?' تنبيه: استبعدت '+excludedSales+' مبيعات غير صالحة.':!expenseOnly&&!salesOnly&&(excludedSales+excludedExpenses)?' تنبيه: استبعدت '+(excludedSales+excludedExpenses)+' حركات غير صالحة.':'';
 const duplicateWarning=audit.duplicateCount?' تم تجاهل '+audit.duplicateCount+' حركة مكررة بالمعرّف نفسه.':'';
 if(expenseOnly)speakVoiceAnswer(totals.expenseCount===0&&Number(totals.expenses||0)===0?'ما في مصاريف مسجلة من بداية السجل حتى اليوم.':'إجمالي المصاريف من بداية السجل حتى اليوم: '+formatVoiceFinanceAmount(totals.expenses)+' من '+totals.expenseCount+' حركة.'+warning+duplicateWarning);
 else if(salesOnly)speakVoiceAnswer(totals.salesCount===0&&Number(totals.sales||0)===0?'ما في مبيعات مسجلة من بداية السجل حتى اليوم.':'إجمالي المبيعات من بداية السجل حتى اليوم: '+formatVoiceFinanceAmount(totals.sales)+' من '+totals.salesCount+' عملية.'+warning+duplicateWarning);
 else if(totals.salesCount===0&&totals.expenseCount===0)speakVoiceAnswer('ما في حركات مالية مسجلة من بداية السجل حتى اليوم.');
 else {const parts=[];if(totals.salesCount>0)parts.push('المبيعات '+formatVoiceFinanceAmount(totals.sales)+' من '+totals.salesCount+' عملية');if(totals.expenseCount>0)parts.push('المصاريف '+formatVoiceFinanceAmount(totals.expenses)+' من '+totals.expenseCount+' حركة');parts.push((totals.net>=0?'الصافي ربح ':'الصافي خسارة ')+formatVoiceFinanceAmount(Math.abs(totals.net)));speakVoiceAnswer('الحساب من بداية السجل حتى اليوم: '+parts.join('، ')+'.'+warning+duplicateWarning);}
 renderFinance();document.querySelector('[data-tab="finance"]')?.click();
 return true;
}
function answerVoiceFinancePeriod(transcript){
 const t=normalizeVoiceText(transcript);
 const period=resolveVoiceFinanceMonth(transcript);
 const financeIntent=/(?:مبيعات|المبيعات|بعنا|بيعنا|بيع|المبيع|مصروفات|المصروفات|مصاريف|صرفنا|الصرف|الارباح|ارباح|الربح|الخسائر|الخساره|الخسارة|صافي|دخل|ايراد|ايرادات|الحسابات المالية|حسابات المال|حساب المال)/.test(t);
 if(!period||!financeIntent)return false;
 const year=period.year,month=period.month;
 const from=String(year)+'-'+String(month).padStart(2,'0')+'-01';
 const lastDay=new Date(Date.UTC(year,month,0)).getUTCDate();
 const to=String(year)+'-'+String(month).padStart(2,'0')+'-'+String(lastDay).padStart(2,'0');
 setDateFieldValue($('financeFrom'),from);setDateFieldValue($('financeTo'),to);renderFinance();document.querySelector('[data-tab="finance"]')?.click();
 const totals=financeTotals(db.sales,db.expenses,from,to);
 const audit=financeAudit(db.sales,db.expenses,from,to);
 const monthNames=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
 const expenseOnly=/(?:مصاريف|المصاريف|مصروفات|المصروفات|صرفنا|الصرف)/.test(t)&&!/(?:مبيعات|المبيعات|بعنا|بيعنا|الربح|الارباح|صافي|دخل|ايراد|ايرادات)/.test(t);
 const salesOnly=/(?:مبيعات|المبيعات|بعنا|بيعنا)/.test(t)&&!/(?:مصاريف|المصاريف|مصروفات|المصروفات|الربح|الارباح|صافي)/.test(t);
 const excludedSales=audit.sales.invalidDate+audit.sales.invalidAmount+audit.sales.future+audit.legacySales.invalidDate+audit.legacySales.invalidAmount+audit.legacySales.future;
 const excludedExpenses=audit.expenses.invalidDate+audit.expenses.invalidAmount+audit.expenses.future;
 const warning=(expenseOnly&&excludedExpenses?' تنبيه: استبعدت '+excludedExpenses+' مصروفات غير صالحة.':salesOnly&&excludedSales?' تنبيه: استبعدت '+excludedSales+' مبيعات غير صالحة.':!expenseOnly&&!salesOnly&&(excludedSales+excludedExpenses)?' تنبيه: استبعدت '+(excludedSales+excludedExpenses)+' حركات غير صالحة.':'');
 const duplicateWarning=audit.duplicateCount?' تم تجاهل '+audit.duplicateCount+' حركة مكررة بالمعرّف نفسه.':'';
 const monthLabel=monthNames[month-1]+' '+year;
 if(expenseOnly)speakVoiceAnswer(totals.expenseCount===0&&Number(totals.expenses||0)===0?'ما في مصاريف مسجلة في '+monthLabel+'.':'مصاريف '+monthLabel+': '+formatVoiceFinanceAmount(totals.expenses)+' من '+totals.expenseCount+' حركة.'+warning+duplicateWarning);
 else if(salesOnly)speakVoiceAnswer(totals.salesCount===0&&Number(totals.sales||0)===0?'ما في مبيعات مسجلة في '+monthLabel+'.':'مبيعات '+monthLabel+': '+formatVoiceFinanceAmount(totals.sales)+' من '+totals.salesCount+' عملية.'+warning+duplicateWarning);
 else if(totals.salesCount===0&&totals.expenseCount===0)speakVoiceAnswer('ما في حركات مالية مسجلة في '+monthLabel+'.');
 else {const parts=[];if(totals.salesCount>0)parts.push('المبيعات '+formatVoiceFinanceAmount(totals.sales)+' من '+totals.salesCount+' عملية');if(totals.expenseCount>0)parts.push('المصاريف '+formatVoiceFinanceAmount(totals.expenses)+' من '+totals.expenseCount+' حركة');parts.push((totals.net>=0?'الصافي ربح ':'الصافي خسارة ')+formatVoiceFinanceAmount(Math.abs(totals.net)));speakVoiceAnswer('حساب '+monthLabel+': '+parts.join('، ')+'.'+warning+duplicateWarning);}
 return true;
}
async function askMazraatiAI(raw,context){
 const endpoint=MAZRAATI_APPROVED_AI_ENDPOINT;
 const veterinaryMode=context?.consultationMode==='veterinary';
 const generalScope='أنت مساعد ذكي. الحوار المفتوح في مواضيع متعددة، ولست محصوراً بموضوع واحد أو بتربية الأرانب. ناقش الموضوع الذي يختاره المستخدم، مثل العلوم والتاريخ والثقافة والأخبار والتقنية والتعليم والحياة اليومية والتخطيط والهوايات والأفكار، ولا تحوّل السؤال العام إلى موضوع المزرعة. تابع الحديث وافهم أسئلة المتابعة والضمائر من سياق المحادثة، ويمكنك اقتراح موضوع جديد عندما يطلب المستخدم ذلك أو يبدو مناسباً دون فرضه. كن محايداً ودقيقاً، واطلب توضيحاً واحداً عند الغموض. أجب باختصار. تحدث بالعربية الفصحى المعاصرة السليمة والواضحة، بجمل قصيرة مكتملة وطبيعية وسهلة النطق. تجنّب اللهجات العامية والمكسّرة وخلط اللهجات والتراكيب الركيكة. عند السؤال عن آخر رقم تسلسلي استخدم context.serial.lastUsed كما هو ولا تعدّ السجلات. عند السؤال عن مصاريف أو مبيعات شهر محدد استخدم context.finance.months بالمفتاح YYYY-MM. إذا ذكر المستخدم الشهر دون سنة فاعتمد سنة context.currentDate، وافحص المفتاح المطابق قبل الإجابة؛ لا تقل إن البيانات غير متوفرة قبل فحصه، ولا تطلب السنة ما دامت سنة التاريخ الحالي واضحة. لا تستنتج نتيجة الشهر من الإجمالي التراكمي.';
 const veterinaryGuidance=' إذا كان السؤال عن الأرانب فاستفد من خبرتك في تربيتها، وفي المسائل الصحية قدّم إرشادات آمنة، ولا تجزم بتشخيص عن بُعد أو تقترح أدوية أو جرعات، ووضّح علامات الخطر ومتى يلزم الطبيب البيطري.';
 const message=generalScope+(veterinaryMode?veterinaryGuidance:'')+' سؤال المستخدم: '+raw;
 const controller=new AbortController();
 const requestGeneration=++voiceRequestGeneration;
 activeVoiceAnswerController=controller;
 const timeout=setTimeout(()=>controller.abort(),42000);
 try {
  const response=await fetch(endpoint,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({message,context:{...context,operationExecution:{performed:false},recentConversation:voiceConversationHistory.slice(-12)}}),
   signal:controller.signal,
   cache:'no-store'
  });
  const payload=await response.json().catch(()=>({}));
  if(!response.ok){
   const providerStatus=Number(payload.provider_status||0);
   const providerCode=String(payload.provider_code||'');
   const detail=providerStatus?' · Gemini '+providerStatus+' '+providerCode:'';
   throw new Error('HTTP '+response.status+': '+String(payload.error||'provider_error')+detail);
  }
  const answer=String(payload.answer||'').trim();
  if(!answer)throw new Error('وصل رد فارغ من المساعد الذكي');
  await speakVoiceAnswer(answer);
 } catch(error) {
  if(requestGeneration!==voiceRequestGeneration)return;
  console.error('mazraati-ai',error);
  const errorText=String(error?.message||'');
  const status=Number(/^HTTP\s+(\d+)/.exec(errorText)?.[1]||0);
  const providerStatus=Number(/Gemini\s+(\d+)/.exec(errorText)?.[1]||0);
  const message=error?.name==='AbortError'
   ?'تأخر رد Gemini عن المهلة المحددة. لم أتجاهل سؤالك؛ جرّب مرة ثانية بعد التأكد من الإنترنت.'
   :status===503?'خدمة Gemini غير مفعّلة على الخادم. يلزم فحص مفتاح الاتصال.'
   :status===502&&providerStatus===429?'Gemini رفض الطلب بسبب حد الاستخدام أو الضغط. حاول بعد قليل.'
   :status===502&&[401,403].includes(providerStatus)?'Gemini رفض مفتاح الاتصال أو صلاحياته. يلزم فحص إعداد المفتاح على الخادم.'
   :status===502&&providerStatus>=500?'Gemini يواجه عطلاً مؤقتاً. أعد المحاولة بعد قليل.'
   :status===502?'وصل السؤال إلى الخادم، لكن Gemini لم يُرجع جواباً صالحاً. تم تسجيل نوع الخطأ لفحصه.'
   :status===404?'رابط خدمة المساعد غير صحيح أو المسار غير موجود.'
   :error instanceof TypeError?'تعذر الاتصال بخدمة المساعد. افحص الإنترنت ثم أعد المحاولة.'
   :'تعذّر إكمال الرد حالياً. أعد المحاولة بعد قليل.';
  await speakVoiceAnswer(message);
 } finally {
  clearTimeout(timeout);
  if(requestGeneration===voiceRequestGeneration)activeVoiceAnswerController=null;
 }
}
function handleVoiceCageCommand(transcript){
 const t=normalizeVoiceText(transcript),match=t.match(/(?:انقل|حول|ودي|حط|خلي)\s+(?:لي\s+)?(?:الارنب\s+)?([a-z0-9_-]+)\s+(?:(?:الى|الي|على|علي|لـ|ل)\s+)?(?:(?:ال)?قفص\s+|بالقفص\s+|عالقفص\s+)?([a-z0-9_-]+)/i);
 if(!match||/(?:الارشيف|ارشيف)/.test(t))return false;
 const rabbit=findRabbitByInputId(match[1]),next=normalizeCageId(match[2]);
 if(!rabbit||rabbit.archived){speakVoiceAnswer('لم أجد أرنباً نشطاً مطابقاً للرقم؛ لم أنقل أي سجل.');return true;}
 if(String(rabbit.cage||'').toUpperCase()===next){speakVoiceAnswer('الأرنب موجود بالفعل في القفص '+next+'.');return true;}
 if(!confirmVoiceAction(transcript,'تأكيد نقل '+rabbit.id+' من القفص '+(rabbit.cage||'غير محدد')+' إلى القفص '+next+'؟'))return true;
 rabbit.cageHistory ||= [];rabbit.cageHistory.push({from:rabbit.cage||'',to:next,date:today()});rabbit.cage=next;
 if(save())speakVoiceAnswer('تم نقل '+rabbit.id+' إلى القفص '+next+' وحفظ سجل النقل.');
 return true;
}
function handleVoiceArchiveCommand(transcript){
 const t=normalizeVoiceText(transcript),archiveMatch=t.match(/(?:ارشف|انقل(?:ه)?\s+للارشيف|حول(?:ه)?\s+للارشيف)\s+(?:الارنب\s+)?([a-z0-9_-]+)/i),restoreMatch=t.match(/(?:استعد|استرجع|رجع(?:ه)?\s+لل(?:قطيع|مزرعه)|اعِد(?:ه)?\s+لل(?:قطيع|مزرعه))\s+(?:الارنب\s+)?([a-z0-9_-]+)/i);
 if(!archiveMatch&&!restoreMatch)return false;
 const key=(archiveMatch||restoreMatch)[1],rabbit=findRabbitByInputId(key);
 if(!rabbit){speakVoiceAnswer('لم أجد أرنباً واحداً مطابقاً لهذا الرقم؛ لم أغيّر أي سجل.');return true;}
 if(archiveMatch){
  if(rabbit.archived){speakVoiceAnswer('هذا الأرنب موجود في الأرشيف بالفعل.');return true;}
  if(/(?:مباع|بيع)/.test(t)){speakVoiceAnswer('لا أنقل المباع للأرشيف بهذا الأمر؛ استخدم تسجيل البيع حتى يرتبط الحساب بالأرنب.');return true;}
  const reason=/(?:نافق|ميت|مات)/.test(t)?'نافق':'';
  if(!reason){speakVoiceAnswer('حدد سبب الأرشفة: نافق. أما البيع فيجب تسجيله من قسم المال والإنتاج.');return true;}
  if(!confirmVoiceAction(transcript,'تأكيد أرشفة الأرنب '+rabbit.id+' بسبب النفوق؟ سيُزال من عدد الأرانب النشطة.'))return true;
  rabbit.archived=true;cancelPendingMatingsForRabbit(rabbit,'نافق',today());rabbit.archiveReason='نافق';rabbit.statusBeforeArchive=rabbit.status;rabbit.status='نافق';rabbit.archivedAt=today();rabbit.archiveDate=today();rabbit.cageBeforeArchive=rabbit.cage;rabbit.cage='';
  if(save())speakVoiceAnswer('تمت أرشفة '+rabbit.id+' بسبب النفوق.');
  return true;
 }
 if(!rabbit.archived){speakVoiceAnswer('هذا الأرنب موجود ضمن القطيع النشط بالفعل.');return true;}
 const sale=rabbit.archiveSaleId?db.sales.find(x=>x.id===rabbit.archiveSaleId):null;
 const ids=sale&&Array.isArray(sale.rabbitIds)&&sale.rabbitIds.length?sale.rabbitIds:[rabbit.id];
 const targets=ids.map(id=>db.rabbits.find(x=>x.id===id&&x.archived)).filter(Boolean);
 if(!targets.length){speakVoiceAnswer('تعذر العثور على سجلات الأرشيف المرتبطة؛ لم أغيّر شيئاً.');return true;}
 const message=sale?'هذا الأرنب جزء من عملية بيع جماعية. استعادة '+targets.length+' أرانب وإلغاء حركة البيع بقيمة '+sale.amount+'؟':'تأكيد استعادة '+rabbit.id+' من الأرشيف إلى القطيع؟';
 if(!confirmVoiceAction(transcript,message))return true;
 if(sale)db.sales=db.sales.filter(x=>x.id!==sale.id);
 targets.forEach(item=>{item.archived=false;item.archivedAt=null;item.archiveReason='';item.status=item.statusBeforeArchive||'سليم';delete item.statusBeforeArchive;if(!item.cage)item.cage=item.cageBeforeArchive||'';delete item.cageBeforeArchive;delete item.archiveSaleId;delete item.archiveDate});
 if(save())speakVoiceAnswer('تمت استعادة '+targets.length+' أرنباً إلى القطيع.');
 return true;
}
let lastVoiceRabbitId='';
function resolveVoiceRabbitContext(raw,t){
 const text=String(raw||''),normalized=normalizeVoiceText(text);
 const numberWords={'واحد':'1','واحدة':'1','اثنين':'2','اثنتين':'2','ثلاثة':'3','ثلاث':'3','اربعة':'4','أربعة':'4','اربع':'4','أربع':'4','خمسة':'5','خمس':'5','ستة':'6','ست':'6','سبعة':'7','سبع':'7','ثمانية':'8','ثمان':'8','تسعة':'9','تسع':'9','عشرة':'10','عشر':'10'};
 const idPattern=/(?:الانثى|الانثي|انثى|انثي|الذكر|ذكر|الارنب|ارنب)\s*(?:رقم\s*)?([a-z]?\s*[0-9٠-٩۰-۹]+|واحد|واحدة|اثنين|اثنتين|ثلاثة|ثلاث|اربعة|أربعة|اربع|أربع|خمسة|خمس|ستة|ست|سبعة|سبع|ثمانية|ثمان|تسعة|تسع|عشرة|عشر)/i;
 const explicit=normalized.match(idPattern)||normalized.match(/\b([mfb]\s*0*[0-9٠-٩۰-۹]+)\b/i);
 let rabbit=null;
 if(explicit){
  let token=String(explicit[1]||'').replace(/\s+/g,'').replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660));
  if(numberWords[token])token=numberWords[token];
  if(/^\d+$/.test(token)){
   const sexHint=/(?:الانثى|انثي)/.test(normalized)?'أنثى':/(?:الذكر|ذكر)/.test(normalized)?'ذكر':'';
   const matches=db.rabbits.filter(r=>(!sexHint||r.sex===sexHint)&&new RegExp('^[MFB]0*'+token+'$','i').test(String(r.id)));
   if(matches.length===1)rabbit=matches[0];
  }else rabbit=findRabbitByInputId(token);
 }
 if(!rabbit&&/(?:هي|ها|لها|عندها|الام نفسها)/.test(normalized)&&lastVoiceRabbitId)rabbit=findRabbitByInputId(lastVoiceRabbitId);
 if(!rabbit)return null;
 lastVoiceRabbitId=rabbit.id;
 const litters=db.litters.filter(l=>l.mother===rabbit.id).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const born=femaleBirthHistory(rabbit,db.litters).reduce((n,h)=>n+Number(h.count||0),0);
 const liveKits=db.rabbits.filter(kit=>!kit.archived&&isOffspringRecord(kit)&&(kit.parentIds?.mother===rabbit.id||db.litters.some(l=>l.id===kit.litterId&&l.mother===rabbit.id))).length;
 const matings=db.matings.filter(m=>m.female===rabbit.id).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
 const latestMating=matings[0]||null;
 let pregnancy='لا يوجد سجل تزاوج لهذه الأنثى.';
 if(latestMating){
  if(latestMating.outcome==='حامل')pregnancy='الحمل مسجل في التطبيق.';
  else if(latestMating.outcome==='لم يحدث حمل')pregnancy='آخر فحص مسجل: لم يحدث حمل.';
  else if(latestMating.outcome==='تمت الولادة')pregnancy='آخر تزاوج انتهى بولادة مسجلة.';
  else if(!latestMating.done)pregnancy='تم تسجيل التزاوج، لكن الحمل غير مؤكد بعد ويحتاج فحصاً.';
  else pregnancy='حالة آخر تزاوج: '+String(latestMating.outcome||'غير محددة')+'.';
 }
 const asksKits=/(?:خلف|الصغار|مواليد|كم.*ولد|كم.*خلف)/.test(normalized);
 const asksPregnancy=/(?:حامل|الحمل|تعشير|تزاوج|ترقيح|موعد الولاده|متى.*تولد|متى.*ولاد)/.test(normalized);
 let directAnswer='';
 if(asksKits||asksPregnancy){
  const parts=[rabbit.id+'.'];
  if(asksKits)parts.push('إجمالي الصغار المسجلين لها '+born+'، والصغار الموجودون حالياً في القطيع '+liveKits+'.');
  if(asksPregnancy){
   parts.push(pregnancy);
   if(latestMating){
    parts.push('آخر تعشير بتاريخ '+formatDate(latestMating.date)+'.');
    if(latestMating.due)parts.push('موعد الولادة المتوقع المسجل '+formatDate(latestMating.due)+'.');
   }
  }
  directAnswer=parts.join(' ');
 }
 return {rabbit,latestMating,litters,born,liveKits,matings,pregnancy,directAnswer};
}

function answerFemaleOffspringBreakdown(active){
 const females=active.filter(r=>r.sex==='أنثى');
 if(!females.length){speakVoiceAnswer('ما في إناث نشطات مسجلات حالياً.');return true;}
 const offspring=active.filter(isOffspringRecord);
 const linkedIds=new Set();
 const rows=females.map(female=>{
  const linked=offspring.filter(kit=>kit.parentIds?.mother===female.id||kit.mother===female.id||db.litters.some(l=>l.id===kit.litterId&&l.mother===female.id));
  linked.forEach(kit=>linkedIds.add(kit.id));
  const born=femaleBirthHistory(female,db.litters).reduce((sum,item)=>sum+Number(item.count||0),0);
  return female.id+': '+linked.length+' خلف نشط مرتبط بها، وإجمالي ولاداتها المسجلة '+born;
 });
 const unlinked=offspring.filter(kit=>!linkedIds.has(kit.id)).length;
 speakVoiceAnswer('توزيع الخلفة حسب الأم: '+rows.join('؛ ')+'. في '+unlinked+' من الصغار ما إلهم أم مرتبطة بالسجل، لذلك ما نسبتهم لأي أنثى.');
 return true;
}
function buildVoiceFinanceAnswer(transcript,totals){
 const t=normalizeVoiceText(transcript);
 const asksExpenses=/(?:المصروفات|المصاريف|مصروفات|مصاريف|الصرف)/.test(t);
 const asksSales=/(?:المبيعات|مبيعات|بعنا|بيعنا)/.test(t);
 const asksProfit=/(?:الربح|الارباح|الخساره|الخسائر|الصافي|صافي)/.test(t);
 const amount=value=>String(Number(Number(value||0).toFixed(2)));
 const parts=[];
 if(asksExpenses&&!asksSales&&!asksProfit){
  return Number(totals.expenses||0)>0?'إجمالي المصروفات '+amount(totals.expenses)+'.':'ما في مصروفات مسجلة.';
 }
 if(asksSales&&!asksExpenses&&!asksProfit){
  return Number(totals.sales||0)>0?'إجمالي المبيعات '+amount(totals.sales)+'.':'ما في مبيعات مسجلة.';
 }
 if(Number(totals.sales||0)>0)parts.push('المبيعات '+amount(totals.sales));
 if(Number(totals.expenses||0)>0)parts.push('المصروفات '+amount(totals.expenses));
 if(asksProfit&&Number(totals.sales||0)+Number(totals.expenses||0)>0)parts.push((Number(totals.net||0)>=0?'الربح ':'الخسارة ')+amount(Math.abs(Number(totals.net||0))));
 return parts.length?'إجمالي الحسابات: '+parts.join('، ')+'.':'ما في حركات مالية مسجلة.';
}
function buildVoiceMaleCageAnswer(active){
 const males=(Array.isArray(active)?active:[]).filter(r=>r&&r.sex==='ذكر');
 if(!males.length)return 'ما في ذكور نشطين مسجلين حالياً.';
 const rows=males.map(r=>String(r.id||'ذكر')+': '+(String(r.cage||'').trim()||'القفص غير محدد'));
 return 'توزيع الذكور على الأقفاص: '+rows.join('، ')+'.';
}
function answerVoiceQuestion(transcript){
 const confirmationText=normalizeVoiceText(String(transcript||'').trim());
 if(pendingVoiceConfirmation){
  if(/^(?:نعم|اه|اي|ايوه|أيوه|موافق|موافقة|تمام|أكد|اكد|نفذ|نفّذ)$/i.test(confirmationText)){
   const approved=pendingVoiceConfirmation.transcript;pendingVoiceConfirmation=null;approvedVoiceConfirmation=approved;
   answerVoiceQuestion(approved);return;
  }
  if(/^(?:لا|لأ|الغ|الغاء|إلغاء|مش موافق|غير موافق)$/i.test(confirmationText)){
   pendingVoiceConfirmation=null;approvedVoiceConfirmation=null;speakVoiceAnswer('ألغيت العملية، وما تغيّر أي سجل.');return;
  }
  speakVoiceAnswer('جاوبني بنعم للتنفيذ أو لا للإلغاء.');return;
 }

 const raw=String(transcript||'').trim(),t=normalizeVoiceText(raw),active=activeRabbits(),pending=db.matings.filter(m=>!m.done&&active.some(r=>r.id===m.female&&r.sex==='أنثى'));
 if(typeof veterinaryConsultationPending!=='undefined'&&veterinaryConsultationPending){
  if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;
  const rabbitContext=typeof resolveVoiceRabbitContext==='function'?resolveVoiceRabbitContext(raw,t):null;
  const vetContext={consultationMode:'veterinary',currentDate:today(),serial:{lastUsed:latestUsedSerial()},totals:{active:active.length,female:active.filter(r=>r.sex==='أنثى').length,male:active.filter(r=>r.sex==='ذكر').length,sick:active.filter(r=>r.status==='مريض').length},rabbits:active.slice(0,100).map(r=>({id:r.id,sex:r.sex,status:r.status,cage:r.cage||'',birth:r.birth||''})),selectedRabbit:rabbitContext?{id:rabbitContext.rabbit.id,sex:rabbitContext.rabbit.sex,status:rabbitContext.rabbit.status,healthHistory:(rabbitContext.rabbit.healthHistory||[]).slice(-8),weights:(rabbitContext.rabbit.weights||[]).slice(-8),matings:rabbitContext.matings.slice(0,8),litters:rabbitContext.litters.slice(0,8)}:null};
  void askMazraatiAI(raw,vetContext);return;
 }
 // A general serial question asks for one herd-wide numeric value, never sex-specific IDs.
 if(/(?:اخر|الاخير|الاخيره).{0,24}(?:رقم\s*)?(?:التسلسل|تسلسل|تسلسلي|الترقيم)|(?:رقم\s*)?(?:التسلسل|تسلسل|تسلسلي|الترقيم).{0,24}(?:اخر|الاخير|الاخيره)/.test(t)){
  speakVoiceAnswer(String(latestUsedSerial()));return;
 }
 const rabbitContext=typeof resolveVoiceRabbitContext==='function'?resolveVoiceRabbitContext(raw,t):null;
 // Never answer a lactating-mother query with the total female count: the current data model has no explicit nursing-status field.
 if(/(?:مرضعة|مرضعات|المرضعات|الامهات المرضعات|الامهات اللي بترضع)/.test(t)){speakVoiceAnswer('ما في سجلّ صريح بحالة الرضاعة حالياً، وسجل الولادة لحاله ما بأكد إن الأم لسه بترضع؛ ما بدي أعطيك رقم غلط.');return;}
 if(/(?:عدد|كم).{0,20}(?:الخلف|الخلفة|الصغار|المواليد).{0,45}(?:ربط|اربط|اربطها|اربطهم|الامهات|الاناث)|(?:ربط|اربط|اربطها|اربطهم|وزع|توزيع|حسب الامهات|حسب الاناث).{0,45}(?:الخلف|الخلفة|الصغار|المواليد)|(?:الخلف|الخلفة|الصغار|المواليد).{0,45}(?:حسب|لكل|على).{0,20}(?:الامهات|الاناث)|(?:كل انثى|كل انثي|لكل انثى|لكل انثي).{0,30}(?:كم|عدد).{0,15}(?:خلف|خلفة|صغار)/.test(t)){answerFemaleOffspringBreakdown(active);return;}
 if(rabbitContext?.directAnswer){speakVoiceAnswer(rabbitContext.directAnswer);return;}
 if(/(?:كم|عدد).{0,14}(?:الخلف|الخلفة|الصغار|المواليد)/.test(t)){speakVoiceAnswer('عدد الخلفة: '+active.filter(isKitRecord).length);return;}
 if(/^(?:السلام عليكم|سلام عليكم)$/.test(t)){speakVoiceAnswer('وعليكم السلام.');return;}
 if(/^(?:مرحبا|اهلا|اهلا وسهلا)$/.test(t)){speakVoiceAnswer('أهلاً، تفضل.');return;}
 if(/(?:الذكور|ذكور|الذكر|ذكر).{0,65}(?:الاقفاص|اقفاص|القفص|قفص|وين|اي قفص)|(?:الاقفاص|اقفاص|القفص|قفص).{0,65}(?:الذكور|ذكور|الذكر|ذكر)|(?:وزع|توزيع).{0,35}(?:الذكور|ذكور|ذكر)/.test(t)){speakVoiceAnswer(buildVoiceMaleCageAnswer(active));return;}
 // Explicit voice commands use guarded handlers; every write requires confirmation.
 if(parseVoiceBirthCommand(raw)){void handleVoiceBirthCommand(raw);return;}
 if(typeof handleVoiceRabbitEditCommand==='function'&&handleVoiceRabbitEditCommand(raw))return;
 if(handleVoiceArchiveCommand(raw))return;
 if(handleVoiceCageCommand(raw))return;
 if(parseVoiceRabbitCommand(raw)){void handleVoiceRabbitCommand(raw);return;}
 if(answerVoiceFinancePeriod(t))return;
 if(answerVoiceFinanceLifetime(raw))return;
 if(parseVoiceFinanceCommand(raw)){void handleVoiceFinance(raw);return;}
 if(/ابحث عن|دور على|فتش عن|فتشلي عن|دورلي على/.test(t)){
  const term=t.replace(/.*?(?:ابحث عن|دور على|فتش عن|فتشلي عن|دورلي على)\s*/,'').trim();
  if(!term||term===t){speakVoiceAnswer('احكي اسم الأرنب أو رقم القفص بعد كلمة ابحث عن.');return}
  $('searchInput').value=term;document.querySelector('[data-tab="rabbits"]')?.click();render();
  const found=active.filter(r=>[r.name,r.cage,r.id].some(v=>normalizeVoiceText(v).includes(normalizeVoiceText(term))));
  speakVoiceAnswer(found.length?`وجدت ${found.length} نتيجة: ${found.slice(0,5).map(r=>r.name).join('، ')}`:`لم أجد أرنباً يطابق ${term}`);return;
 }
 if(/(?:عدد|كم|اجمالي|الاجمالي|كمية).{0,20}(?:الاناث|اناث|انثي|انثى|الانثي)|(?:الاناث|اناث|انثي|انثى|الانثي).{0,20}(?:عدد|كم|اجمالي|الاجمالي|كمية)/.test(t)){speakVoiceAnswer(`عدد الإناث النشطات ${active.filter(r=>r.sex==='أنثى').length}`);return}
 if(/(?:الذكور|ذكور|ذكر)/.test(t)){speakVoiceAnswer(`عدد الذكور النشطين ${active.filter(r=>r.sex==='ذكر').length}`);return}
 if(/(?:مريض|مرضي|مرضى|المريضه|المريضه|المرضي)/.test(t)){speakVoiceAnswer(`عدد الأرانب المريضة ${active.filter(r=>r.status==='مريض').length}`);return}
 if(/(?:موعد الولاده|الولادات? المتوقعه|ولادات? متوقعه|الولادات? المتوقعة|ولادات? متوقعة|الحوامل|حامل|التزاوج|متي تولد)/.test(t)){
  const rows=pending.slice().sort((a,b)=>a.due.localeCompare(b.due)).map(m=>`${db.rabbits.find(r=>r.id===m.female)?.name||'أنثى'} موعدها ${formatDate(m.due)}`);
  speakVoiceAnswer(rows.length?`لديك ${rows.length} ولادة متوقعة. ${rows.slice(0,6).join('، ')}`:'لا توجد ولادات متوقعة مسجلة حالياً.');return;
 }
 if(/(?:الصغار|الخلف[هة]|الارانب الصغير[هة])/.test(t)){speakVoiceAnswer(`عدد الخلفة: ${active.filter(isKitRecord).length}`);return}
 if(/(?:الارشيف|المؤرشفه|المباع|المتوفي|النافق)/.test(t)){const archived=db.rabbits.filter(r=>r.archived),dead=archived.filter(r=>r.archiveReason==='نافق'),sold=archived.filter(r=>r.archiveReason==='تم بيعه'),wantsList=/(?:اعرض|اذكر|اسماء|مين|من هم)/.test(t);if(/(?:نافق|متوفي|ميت)/.test(t)){speakVoiceAnswer(`عدد الأرانب النافقة في الأرشيف ${dead.length}`);return}if(/(?:مباع|مبيوع|بيع)/.test(t)){speakVoiceAnswer(`عدد الأرانب المباعة في الأرشيف ${sold.length}`);return}if(wantsList){const rows=archived.slice(0,8).map(r=>`${r.id} ${r.archiveReason||'مؤرشف'}`);speakVoiceAnswer(archived.length?`الأرشيف يحتوي ${archived.length} سجلاً. ${rows.join('، ')}${archived.length>8?'، وهناك سجلات أخرى':''}`:'الأرشيف فارغ.');return}speakVoiceAnswer(`عدد الأرانب في الأرشيف ${archived.length}، منها ${sold.length} مباعة و${dead.length} نافقة.`);return}
 if(/(?:الاقفاص|القفص|عدد الاقفاص)/.test(t)){
  const cages=[...new Set(active.map(r=>String(r.cage||'').trim()).filter(Boolean))];speakVoiceAnswer(cages.length?`عدد الأقفاص المستخدمة ${cages.length}: ${cages.join('، ')}`:'لا توجد أرقام أقفاص مسجلة.');return;
 }
 if(/(?:المبيعات|المصروفات|المصاريف|الربح|الخساره|الحسابات)/.test(t)&&!/(?:اليوم|امس|امبارح|تاريخ|فتره|الفتره|بين|من\\s+\\d)/.test(t)){
  const totals=financeTotals(db.sales,db.expenses),audit=financeAudit(db.sales,db.expenses);
  const excluded=audit.sales.invalidDate+audit.sales.invalidAmount+audit.sales.future+audit.expenses.invalidDate+audit.expenses.invalidAmount+audit.expenses.future+audit.legacySales.invalidDate+audit.legacySales.invalidAmount+audit.legacySales.future;
  const warning=(excluded?' تنبيه: استبعدت '+excluded+' حركة غير صالحة.':'')+(audit.legacySaleRows?' تم احتساب حركات بيع قديمة ضمن المبيعات.':'');
  speakVoiceAnswer(buildVoiceFinanceAnswer(t,totals)+warning);return;
 }
 if(/(?:عدد الارانب|كم ارنب|اجمالي الارانب|المجموع|الارانب النشطه|ارانب نشطه|اجمع لي الارانب)/.test(t)){speakVoiceAnswer(`عدد الأرانب: ${active.length}`);return}
 const financeMonthKeys=[...new Set([...db.sales,...db.expenses].map(row=>normalizeDateInput(row?.date)).filter(validDate).map(date=>date.slice(0,7)))].sort();
 const financeMonths=Object.fromEntries(financeMonthKeys.map(key=>{const [year,month]=key.split('-').map(Number),from=key+'-01',to=key+'-'+String(new Date(Date.UTC(year,month,0)).getUTCDate()).padStart(2,'0');return [key,financeTotals(db.sales,db.expenses,from,to)];}));
 const aiContext={
  currentDate:today(),serial:{lastUsed:latestUsedSerial(),latestAssignedId:latestAssignedRabbitId(db.rabbits)},
  totals:{active:active.length,female:active.filter(r=>r.sex==='أنثى').length,male:active.filter(r=>r.sex==='ذكر').length,sick:active.filter(r=>r.status==='مريض').length,kits:active.filter(isKitRecord).length,archived:db.rabbits.filter(r=>r.archived).length,cages:[...new Set(active.map(r=>String(r.cage||'').trim()).filter(Boolean))].length},
  rabbits:active.slice(0,100).map(r=>({id:r.id,sex:r.sex,status:r.status,cage:r.cage||'',birth:r.birth||'',mother:r.parentIds?.mother||'',father:r.parentIds?.father||''})),
  selectedRabbit:rabbitContext?{id:rabbitContext.rabbit.id,sex:rabbitContext.rabbit.sex,status:rabbitContext.rabbit.status,birth:rabbitContext.rabbit.birth||'',cage:rabbitContext.rabbit.cage||'',healthHistory:(rabbitContext.rabbit.healthHistory||[]).slice(-8),weights:(rabbitContext.rabbit.weights||[]).slice(-8),birthHistory:rabbitContext.rabbit.birthHistory||[],offspring:{born:rabbitContext.born,currentlyActive:rabbitContext.liveKits},matings:rabbitContext.matings.slice(0,8).map(m=>({date:m.date,due:m.due,outcome:m.outcome,done:m.done,actualBirth:m.actualBirth||''})),litters:rabbitContext.litters.slice(0,8).map(l=>({date:l.date,count:l.count,father:l.father||''}))}:null,
  expectedBirths:pending.slice(0,50).map(m=>({female:db.rabbits.find(r=>r.id===m.female)?.id||m.female,due:m.due})),
  finance:{...financeTotals(db.sales,db.expenses),months:financeMonths}
 };
 const veterinaryMode=(typeof veterinaryConsultationPending!=='undefined'&&veterinaryConsultationPending)||/(?:طبيبي البيطري|الطبيب البيطري|استشارة بيطرية|استشارة طبيب|ارنب.*(?:مريض|تعبان|ما بياكل|لا ياكل|اسهال|انتفاخ|تنفس)|(?:مريض|تعبان|ما بياكل|لا ياكل|اسهال|انتفاخ|تنفس).*ارنب)/.test(t);
 if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;
 void askMazraatiAI(raw,{...aiContext,consultationMode:veterinaryMode?'veterinary':'general'});

}
let activeVoiceRecognition=null;
function acceptVoiceTranscript(transcript){const clean=String(transcript||'').trim();if(typeof voiceConversationHistory==='undefined')voiceConversationHistory=[];if(!clean){voiceConversationActive=false;voiceConversationRestartPending=false;if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;alert('لم ألتقط كلاماً واضحاً. اقترب من الهاتف وتحدث بوضوح ثم أعد المحاولة.');return}voiceConversationRestartPending=false;voiceConversationHistory.push({role:'user',text:clean});voiceConversationHistory=voiceConversationHistory.slice(-12);voiceResponsePending=true;try{answerVoiceQuestion(clean)}catch(error){voiceConversationActive=false;voiceResponsePending=false;console.error('voice-answer-dispatch',error);alert('تعذر تجهيز الرد. أعد المحاولة.')}}
async function voiceCallWithTimeout(operation,milliseconds,code){
 let timer;
 try{
  return await Promise.race([
   Promise.resolve().then(operation),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(code)),milliseconds)})
  ]);
 }finally{if(timer)clearTimeout(timer)}
}
// Prefer Syrian Arabic recognition; use Egyptian Arabic or generic Arabic only as fallbacks.
// Avoid a synchronous language-list round trip on every microphone tap.
async function preferredArabicSpeechLanguage(){return 'ar-SY';}
async function stopVoiceOutputBeforeListening(){
 const nativeTts=window.MazraatiTextToSpeech;
 if(typeof voiceOutputActive==='undefined'||!voiceOutputActive)return;
 try{if(typeof nativeTts?.stop==='function')await Promise.race([nativeTts.stop(),new Promise(resolve=>setTimeout(resolve,1500))])}catch(error){console.warn('voice-output-stop-before-listening',error)}
 try{if('speechSynthesis'in window)speechSynthesis.cancel()}catch(error){console.warn('browser-voice-output-stop-before-listening',error)}
 voiceOutputActive=false;
}
async function stopVoiceInputBeforePlayback(){
 const button=typeof $==='function'?$('voiceBtn'):null;
 if(!button||button.dataset.voiceListening!=='true')return;
 if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;
 button.dataset.voiceCancelled='true';
 const native=window.MazraatiSpeechRecognition;
 try{
  if(native&&window.Capacitor?.isNativePlatform?.())await Promise.race([native.stop(),new Promise(resolve=>setTimeout(resolve,1500))]);
  else if(activeVoiceRecognition){activeVoiceRecognition.__mazraatiSuppressTranscript=true;activeVoiceRecognition.stop();}
 }catch(error){console.warn('voice-input-stop-before-playback',error)}
 button.dataset.voiceListening='false';
 button.dataset.voiceStarting='false';
 const label=button.querySelector('.assistant-label');if(label)label.textContent='احكي معي';
}
async function stopVoicePlaybackAndReset(){
 const button=typeof $==='function'?$('voiceBtn'):null;
 voiceConversationActive=false;voiceConversationRestartPending=false;
 voicePlaybackGeneration++;voiceRequestGeneration++;voiceResponsePending=false;
 try{activeVoiceAnswerController?.abort()}catch(error){console.warn('voice-request-cancel',error)}
 activeVoiceAnswerController=null;
 const nativeTts=window.MazraatiTextToSpeech;
 try{await Promise.race([Promise.resolve(nativeTts?.stop?.()),new Promise(resolve=>setTimeout(resolve,1200))])}catch(error){console.warn('voice-output-manual-stop',error)}
 try{if('speechSynthesis'in window)speechSynthesis.cancel()}catch(error){console.warn('browser-voice-output-manual-stop',error)}
 voiceOutputActive=false;
 const native=window.MazraatiSpeechRecognition;
 if(button?.dataset.voiceListening==='true'){
  button.dataset.voiceCancelled='true';
  try{if(native&&window.Capacitor?.isNativePlatform?.())await Promise.race([native.stop(),new Promise(resolve=>setTimeout(resolve,900))]);else if(activeVoiceRecognition){activeVoiceRecognition.__mazraatiSuppressTranscript=true;activeVoiceRecognition.stop();}}catch(error){console.warn('voice-input-reset-after-stop',error)}
 }
 if(button){
  button.dataset.voiceListening='false';button.dataset.voiceStarting='false';button.dataset.voiceCancelled='false';button.dataset.voiceOutput='false';button.dataset.active='false';
  button.setAttribute?.('aria-label','بدء التحدث');
  const label=button.querySelector('.assistant-label');if(label)label.textContent='احكي معي';
 }
}
// dev87: collect separate Android speech segments across pauses until the user submits the turn.
async function handleVoiceButton(event){
 event?.preventDefault?.();
 const button=$('voiceBtn');button.dataset ||= {};const label=button.querySelector('.assistant-label'),original='احكي معي';
 if((typeof voiceResponsePending!=='undefined'&&voiceResponsePending)||(typeof voiceOutputActive!=='undefined'&&voiceOutputActive)||button.dataset.voiceOutput==='true'){
  await stopVoicePlaybackAndReset();
  return;
 }
 voiceConversationActive=true;
 button.dataset ||= {};
 const native=window.MazraatiSpeechRecognition;
 const isNative=Boolean(native&&window.Capacitor?.isNativePlatform?.());
 // Keep the button clickable while listening so a second tap can submit the complete spoken turn.
 if(button.dataset.voiceListening==='true'){
  voiceConversationRestartPending=false;
  label.textContent='بوقف التسجيل وبجهّز جوابك…';
  if(isNative){
   button.dataset.voiceStopRequested='true';
   try{await Promise.race([native.stop(),new Promise(resolve=>setTimeout(resolve,2500))]);}catch(error){console.warn('voice-manual-stop',error)}
  }else if(activeVoiceRecognition){try{activeVoiceRecognition.stop()}catch(error){console.warn('voice-manual-stop',error)}}
  return;
 }
 if(button.dataset.voiceStarting==='true')return;
 button.dataset.voiceStarting='true';
 button.dataset.voiceListening='true';
 button.dataset.voiceStopRequested='false';
 label.textContent='بجهّز الميكروفون…';button.dataset.active='true';
 try{
  await stopVoiceOutputBeforeListening();
  if(isNative){
   const available=await voiceCallWithTimeout(()=>native.available(),5000,'VOICE_AVAILABILITY_TIMEOUT');
   if(!available?.available)throw new Error('خدمة التعرف على الكلام غير متاحة على هذا الجهاز.');
   let permission=await voiceCallWithTimeout(()=>native.checkPermissions(),7000,'VOICE_PERMISSION_TIMEOUT');
   if(permission?.speechRecognition!=='granted')permission=await voiceCallWithTimeout(()=>native.requestPermissions(),10000,'VOICE_PERMISSION_TIMEOUT');
   if(permission?.speechRecognition!=='granted')throw new Error('يلزم السماح للتطبيق باستخدام الميكروفون والتعرف على الكلام.');
   const speechLanguage=await preferredArabicSpeechLanguage();
   label.textContent='أسمعك الآن… احكي براحتك، واضغط المايك مرة ثانية لما تخلص.';button.dataset.active='true';
   // Collect completed speech segments until the user taps the mic to submit the whole turn.
   const candidates=[speechLanguage,'ar-EG'];
   const transcripts=[];
   let candidateIndex=0,emptySegments=0,lastSpeechAt=Date.now();
   const idleLimit=25000;
   if(button.dataset.voiceStopRequested==='true')throw new Error('لم ألتقط كلاماً؛ أعد الضغط وتحدث براحتك.');
   while(button.dataset.voiceListening==='true'&&button.dataset.voiceStopRequested!=='true'){
    let timer;
    try{
     const result=await Promise.race([
      native.start({language:candidates[candidateIndex],maxResults:3,popup:false,prompt:'تحدث الآن بالعربية',partialResults:false}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('VOICE_RECOGNITION_TIMEOUT')),30000)})
     ]);
     if(button.dataset.voiceCancelled==='true'){if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;return;}
     const matches=Array.isArray(result?.matches)?result.matches:[];
     const segment=matches.find(value=>typeof value==='string'&&value.trim())?.trim()||'';
     if(segment){
      transcripts.push(segment);
      lastSpeechAt=Date.now();
      emptySegments=0;
      candidateIndex=0;
      label.textContent='سمعتك، كمل كلامك براحتك… اضغط المايك لما تخلص.';
     }else emptySegments++;
    }catch(error){
     if(button.dataset.voiceCancelled==='true'){if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;return;}
     if(button.dataset.voiceStopRequested==='true')break;
     const message=String(error?.message||error).toLowerCase();
     const retryable=message.includes('no match')||message.includes('speech timeout')||message.includes('no speech')||message.includes("didn't understand")||message.includes('did not understand')||message.includes('try again')||message.includes('server disconnected')||message.includes('network')||message.includes('unsupported')||message.includes('language')||Number(error?.code)===2||Number(error?.code)===7||Number(error?.code)===11;
     if(error?.message==='VOICE_RECOGNITION_TIMEOUT'){
      try{const stopping=native.stop();Promise.resolve(stopping).catch(stopError=>console.warn('speech-stop-after-timeout',stopError))}catch(stopError){console.warn('speech-stop-after-timeout',stopError)}
      if(transcripts.length)break;
      throw error;
     }
     if(!retryable){if(transcripts.length)break;throw error;}
     if((message.includes('unsupported')||message.includes('language')||message.includes('no match')||message.includes('no-speech')||message.includes('no speech')||message.includes("didn't understand")||message.includes('did not understand')||message.includes('try again'))&&candidateIndex<candidates.length-1)candidateIndex++;
     emptySegments++;
    }finally{if(timer)clearTimeout(timer)}
    if(button.dataset.voiceStopRequested==='true')break;
    if(Date.now()-lastSpeechAt>=idleLimit){if(transcripts.length)break;if(emptySegments>=3)throw new Error('لم ألتقط كلاماً واضحاً. اضغط الميكروفون وحاول مرة ثانية.');}
    if(emptySegments>=3&&!transcripts.length)throw new Error('لم ألتقط كلاماً واضحاً بعد عدة محاولات. جرّب مرة ثانية بهدوء.');
    await new Promise(resolve=>setTimeout(resolve,220));
   }
   if(button.dataset.voiceCancelled==='true'){if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;return;}
   const transcript=transcripts.join(' ').trim();
   if(!transcript)throw new Error('لم ألتقط كلاماً واضحاً. اضغط الميكروفون وتحدث مرة ثانية.');
   button.dataset.voiceListening='false';button.dataset.voiceStarting='false';button.dataset.active='false';
   label.textContent='وصل كلامك، بجهّز الجواب…';
   acceptVoiceTranscript(transcript);
   return;
  }
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR)throw new Error('التعرف على الكلام غير مدعوم هنا بعد. استخدم نسخة أندرويد الأصلية أو الكتابة مؤقتاً.');
  const rec=new SR();activeVoiceRecognition=rec;
  rec.lang='ar-SY';rec.continuous=true;rec.interimResults=false;rec.maxAlternatives=1;
  label.textContent='أسمعك الآن… اضغط المايك مرة ثانية لما تخلص كلامك.';button.dataset.active='true';
  let receivedResult=false,reportedError=false,transcripts=[];
  rec.onresult=e=>{if(activeVoiceRecognition!==rec)return;for(let i=Number.isInteger(e.resultIndex)?e.resultIndex:Math.max(0,e.results.length-1);i<e.results.length;i++){const result=e.results[i];if(result.isFinal){const phrase=String(result[0]?.transcript||'').trim();if(phrase)transcripts.push(phrase);}}receivedResult=transcripts.length>0;};
  rec.onerror=e=>{reportedError=true;if(e.error==='not-allowed'||e.error==='service-not-allowed')alert('الميكروفون غير مسموح. فعّل إذن الميكروفون للتطبيق من إعدادات الهاتف.');else if(e.error==='network')alert('خدمة تحويل الصوت إلى نص لم تستجب. هذا لا يعني أن سؤالك غير مفهوم؛ افحص الإنترنت وأعد المحاولة.');else if(e.error==='no-speech')alert('لم ألتقط كلاماً. اضغط الميكروفون وتحدث بوضوح.');else if(e.error!=='aborted')alert('تعذر تشغيل التعرف الصوتي: '+(e.error||'خطأ غير معروف'))};
  rec.onend=()=>{if(activeVoiceRecognition===rec)activeVoiceRecognition=null;button.dataset.voiceListening='false';button.dataset.voiceStarting='false';label.textContent=original;button.dataset.active='false';if(rec.__mazraatiSuppressTranscript){transcripts.length=0;}else if(transcripts.length)acceptVoiceTranscript(transcripts.join('، '));else{if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;if(!reportedError)alert('انتهى الاستماع دون التقاط كلام. أعد المحاولة.')}};
  rec.start();
  return;
 }catch(error){console.error('voice-input',error);voiceConversationActive=false;voiceConversationRestartPending=false;if(typeof veterinaryConsultationPending!=='undefined')veterinaryConsultationPending=false;
  const voiceErrorText=String(error?.message||'').toLowerCase();const message=/no match|didn't understand|did not understand|try again/.test(voiceErrorText)?'ما التقطت السؤال بوضوح بعد محاولتين. هذا مش معناه إن سؤالك غلط؛ جرّب تحكيه مرة ثانية بهدوء.':/network|server disconnected/.test(voiceErrorText)?'انقطع اتصال خدمة التعرّف على الصوت. افحص الإنترنت وحاول مرة ثانية.':error?.message==='VOICE_RECOGNITION_TIMEOUT'?'انتهت مهلة الاستماع بعد 30 ثانية. أُوقف الاستماع؛ اضغط الميكروفون وحاول مجدداً.':error?.message==='VOICE_AVAILABILITY_TIMEOUT'?'تأخر فحص خدمة الميكروفون. أعد المحاولة.':error?.message==='VOICE_PERMISSION_TIMEOUT'?'تأخر التحقق من إذن الميكروفون. أغلق التطبيق وافتحه ثم أعد المحاولة.':error?.message||'تعذر تشغيل الميكروفون. تحقق من الإذن ثم أعد المحاولة.';
  alert(message);
 }finally{
  button.dataset.voiceStarting='false';
  button.dataset.voiceListening='false';
  button.dataset.voiceCancelled='false';
  button.dataset.voiceStopRequested='false';
  if(isNative||!activeVoiceRecognition){label.textContent=original;button.dataset.active='false';}
 }
}
let veterinaryConsultationPending=false;
$('voiceBtn').addEventListener('click',handleVoiceButton);
$('vetConsultBtn')?.addEventListener('click',()=>{
 veterinaryConsultationPending=true;
 const mic=$('voiceBtn');
 if(mic?.dataset.voiceListening==='true'){const label=mic.querySelector('.assistant-label');if(label)label.textContent='أكمل سؤالك للمساعد الذكي…';return;}
 void handleVoiceButton();
});
$('speakerBtn')?.addEventListener('click',()=>{
 if(!lastVoiceAnswer){alert('لا يوجد رد سابق لتشغيله. استخدم الميكروفون واسأل أولاً.');return;}
 voiceConversationActive=false;voiceConversationRestartPending=false;
 const mic=$('voiceBtn');
 // Start TTS inside the actual tap whenever the microphone is already idle.
 // This preserves Android WebView's transient user activation for browser TTS fallback.
 if(mic?.dataset.voiceListening==='true'){
  void stopVoiceInputBeforePlayback().then(()=>speakVoiceAnswer(lastVoiceAnswer));
 }else{
  void speakVoiceAnswer(lastVoiceAnswer);
 }
});
if(cageMigrationBackup){try{makeBackup(JSON.parse(cageMigrationBackup),'نسخة قبل توحيد ترقيم الأقفاص');if(save())cageMigrationBackup=null;}catch(error){console.error('cage-id-migration-backup',error);}}
try{if(!storageLoadError&&localStorage.getItem(KEY)&&!readBackups().length)makeBackup(db,'نسخة أولية من البيانات الموجودة')}catch(e){}
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));

// dev31 calendar regression fix: tolerate Android WebView retargeting taps to the active dialog.
// Arabic Gregorian date picker: ISO values remain unchanged for application logic.
const AR_MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const AR_WEEKDAYS=['ح','ن','ث','ر','خ','ج','س'];
let activeDateInput=null,shownDateMonth=null;
function displayArabicDate(value){
 if(!validDate(value))return '';
 const parts=value.split('-').map(Number);
 return parts[2]+' '+AR_MONTHS[parts[1]-1]+' '+parts[0];
}
function dateEntryDisplay(value){
 if(!validDate(value))return '';
 const [year,month,day]=value.split('-');
 return day+'/'+month+'/'+year;
}
function setDateFieldValue(input,value){
 if(!input)return;
 input.value=String(value??'');
 const display=input.parentElement?.querySelector('.ar-date-display');
 if(display){display.value=dateEntryDisplay(input.value);display.setCustomValidity('')}
}
function commitArabicDateInput(display,input){
 const raw=String(display.value||'').trim();
 if(!raw){
  input.value='';
  display.setCustomValidity(display.required?'هذا التاريخ مطلوب.':'');
  if(!display.required){input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}
  return !display.required;
 }
 const date=normalizeDateInput(raw);
 if(!validDate(date)){display.setCustomValidity('صيغة التاريخ غير صحيحة. اكتب يوم/شهر/سنة أو اختر التاريخ من التقويم.');return false;}
 if((input.min&&date<input.min)||(input.max&&date>input.max)){display.setCustomValidity('التاريخ خارج النطاق المسموح.');return false;}
 input.value=date;
 display.value=dateEntryDisplay(date);
 display.setCustomValidity('');
 input.dispatchEvent(new Event('input',{bubbles:true}));
 input.dispatchEvent(new Event('change',{bubbles:true}));
 return true;
}
// Date fields added dynamically are enhanced even when the input itself is the inserted node.
function enhanceDateInputs(root=document){
 const inputs=[];
 if(root.nodeType===1&&root.matches?.('input[type="date"]'))inputs.push(root);
 inputs.push(...root.querySelectorAll('input[type="date"]'));
 inputs.filter(input=>!input.dataset.arDateReady).forEach(input=>{
  input.dataset.arDateReady='1';
  const wasRequired=input.required;
  const wrap=document.createElement('span');wrap.className='ar-date-field';
  input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);
  input.classList.add('ar-date-source');input.type='hidden';input.required=false;input.setAttribute('aria-hidden','true');input.tabIndex=-1;
  const display=document.createElement('input');display.type='text';display.inputMode='numeric';display.required=wasRequired;display.className='ar-date-display';display.placeholder='يوم/شهر/سنة أو اختر من التقويم';display.value=dateEntryDisplay(input.value);display.setAttribute('aria-label','التاريخ');
  const button=document.createElement('button');button.type='button';button.className='ar-date-open';button.textContent='▦';button.setAttribute('aria-label','فتح التقويم');
  wrap.append(display,button);
  // Bind directly: Android WebView can retarget delegated document clicks inside <dialog>.
  button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();activeDateInput=input;const base=validDate(input.value)?input.value:today();shownDateMonth=base.slice(0,7);renderArabicDatePicker()});
  display.addEventListener('input',()=>{
   display.setCustomValidity('');
   // Android numeric keyboards may omit '/' and '-'. Insert separators for DDMMYYYY.
   const digits=display.value.replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660)).replace(/\D/g,'').slice(0,8);
   if(digits.length===8)display.value=digits.slice(0,2)+'/'+digits.slice(2,4)+'/'+digits.slice(4);
  });
  display.addEventListener('blur',()=>commitArabicDateInput(display,input));
  input.addEventListener('change',()=>{display.value=dateEntryDisplay(input.value);display.setCustomValidity('')});
 });
}
function renderArabicDatePicker(){
 if(!activeDateInput)return;
 const parts=shownDateMonth.split('-').map(Number),year=parts[0],month=parts[1];
 const first=new Date(Date.UTC(year,month-1,1)).getUTCDay();
 const days=new Date(Date.UTC(year,month,0)).getUTCDate();
 const min=activeDateInput.min||'',max=activeDateInput.max||'';
 let cells=AR_WEEKDAYS.map(x=>'<span class="ar-date-weekday">'+x+'</span>').join('');
 for(let i=0;i<first;i++)cells+='<span class="ar-date-empty"></span>';
 for(let day=1;day<=days;day++){
  const iso=year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
  const disabled=(min&&iso<min)||(max&&iso>max);
  cells+='<button type="button" class="ar-date-day'+(iso===activeDateInput.value?' selected':'')+'" data-date-value="'+iso+'" '+(disabled?'disabled':'')+'>'+day+'</button>';
 }
 let panel=document.getElementById('arDatePicker');
 if(!panel){panel=document.createElement('section');panel.id='arDatePicker';panel.className='ar-date-picker';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','اختيار التاريخ');attachArabicDatePickerPanel(panel)}
 // A native modal dialog makes the rest of document.body inert. Keep the picker
 // inside the same dialog as its date input so Android WebView can receive taps.
 const host=activeDateInput.closest('dialog')||document.body;
 const inDialog=host instanceof HTMLDialogElement;
 panel.classList.toggle('ar-date-in-dialog',inDialog);
 if(panel.parentElement!==host)host.appendChild(panel);
 panel.innerHTML='<div class="ar-date-head"><button type="button" data-date-nav="-1" aria-label="الشهر السابق">‹</button><strong>'+AR_MONTHS[month-1]+' '+year+'</strong><button type="button" data-date-nav="1" aria-label="الشهر التالي">›</button><button type="button" data-date-close class="ar-date-close">×</button></div><div class="ar-date-grid">'+cells+'</div><div class="ar-date-foot"><button type="button" data-date-clear>مسح التاريخ</button><button type="button" data-date-today>اليوم</button></div>';
 panel.hidden=false;
 // Avoid scrolling/focusing the native dialog when the custom picker opens.
}
function closeArabicDatePicker(){const p=document.getElementById('arDatePicker');if(p)p.hidden=true;activeDateInput=null}
// Closing a form dialog must also dismiss its calendar and release the input reference.
document.addEventListener('close',event=>{if(event.target instanceof HTMLDialogElement&&activeDateInput&&event.target.contains(activeDateInput))closeArabicDatePicker()},true);
function handleArabicDatePickerPanelClick(event){
 event.stopPropagation();
 const target=event.composedPath?.()[0]||event.target;
 const nav=target.closest('[data-date-nav]');
 if(nav){const p=shownDateMonth.split('-').map(Number),d=new Date(Date.UTC(p[0],p[1]-1+Number(nav.dataset.dateNav),1));shownDateMonth=d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0');renderArabicDatePicker();return}
 if(target.closest('[data-date-close]')){closeArabicDatePicker();return}
 const day=target.closest('[data-date-value]');
 if(day&&activeDateInput){
  activeDateInput.value=day.dataset.dateValue;
  const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value=dateEntryDisplay(activeDateInput.value);
  activeDateInput.dispatchEvent(new Event('input',{bubbles:true}));activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));
  closeArabicDatePicker();return;
 }
 if(target.closest('[data-date-clear]')&&activeDateInput){
  activeDateInput.value='';const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value='';
  activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));closeArabicDatePicker();return;
 }
 if(target.closest('[data-date-today]')&&activeDateInput){
  const now=today();if((!activeDateInput.min||now>=activeDateInput.min)&&(!activeDateInput.max||now<=activeDateInput.max)){
   activeDateInput.value=now;const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value=dateEntryDisplay(now);
   activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));
  }closeArabicDatePicker();
 }
}
function attachArabicDatePickerPanel(panel){
 if(panel.dataset.eventsReady)return;
 panel.dataset.eventsReady='1';
 // Handle taps on the calendar itself before they can bubble to the document's
 // outside-click closer. Android WebView may retarget the first tap in dialogs.
 panel.addEventListener('click',handleArabicDatePickerPanelClick);
}
document.addEventListener('click',event=>{
 // Android WebView may retarget taps inside a native dialog. Inspect the
 // composed event path so a calendar tap is never mistaken for an outside tap.
 const path=event.composedPath?.()||[event.target];
 const opener=path.find(node=>node instanceof Element&&node.matches('.ar-date-open'));
 if(opener){
  event.preventDefault();
  activeDateInput=opener.parentElement.querySelector('input.ar-date-source');
  if(!activeDateInput)return;
  const base=validDate(activeDateInput.value)?activeDateInput.value:today();
  shownDateMonth=base.slice(0,7);renderArabicDatePicker();return;
 }
 const insidePicker=path.some(node=>node instanceof Element&&(node.id==='arDatePicker'||node.classList.contains('ar-date-field')));
 // Android WebView may retarget a calendar tap to the native dialog itself.
 // Treat the active dialog as inside the picker boundary so its first tap cannot close it.
 const activeDialog=activeDateInput?.closest('dialog');
 const insideActiveDialog=Boolean(activeDialog&&path.includes(activeDialog));
 if(activeDateInput&&!insidePicker&&!insideActiveDialog)closeArabicDatePicker();
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&activeDateInput)closeArabicDatePicker();
});

enhanceDateInputs();
new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)enhanceDateInputs(node)}))).observe(document.body,{childList:true,subtree:true});

migratePaddedRabbitIds();
void migrateSexIdentifiedKitIds();
render();
if(storageLoadError)alert('تحذير حماية البيانات: تعذرت قراءة السجل المحلي. أوقف التطبيق الحفظ والكتابة حتى لا تُمحى بياناتك. استعد نسخة احتياطية سليمة قبل متابعة الاستخدام.');

// dev56: rebuild after aligning Android workflow with this branch.

// dev78: voice test assertions synchronized with guarded dispatch and logged failures.
