'use strict';
const fs=require('node:fs'),path=require('node:path');
const VERSION='0.8.32-partner.1',APP_ID='com.mazraati.rabbits.partner',APP_NAME='مزرعتي للأرانب - الشريك';
function replaceExactly(s,a,b,label){const n=s.split(a).length-1;if(n!==1)throw Error(label+': expected one match, found '+n);return s.replace(a,b)}
function transform(files){
 const o={...files};let a=o['app.js'];
 a=replaceExactly(a,"const KEY='mazraati_rabbits_v1';","const KEY='mazraati_rabbits_partner_v1';",'storage key');
 a=replaceExactly(a,"const BACKUP_KEY='mazraati_rabbits_backups_v1';","const BACKUP_KEY='mazraati_rabbits_partner_backups_v1';",'backup key');
 a=replaceExactly(a,"const CORRUPT_KEY='mazraati_rabbits_corrupt_recovery_v1';","const CORRUPT_KEY='mazraati_rabbits_partner_corrupt_recovery_v1';",'recovery key');
 a=replaceExactly(a,"const json=JSON.stringify(data,null,2);","const json=JSON.stringify({...data,_mazraatiEdition:'partner'},null,2);",'backup edition marker');
 a=replaceExactly(a,"const payload=JSON.parse(await readBackupFile(file));","const payload=JSON.parse(await readBackupFile(file));\n  if(payload?._mazraatiEdition!=='partner')throw Error('هذا الملف ليس نسخة احتياطية صادرة عن تطبيق الشريك؛ لم تتغير البيانات.');",'import edition guard');
 o['app.js']=a;
 o['index.html']=o['index.html'].replaceAll('مزرعتي للأرانب',APP_NAME).replaceAll('0.8.32-dev.47',VERSION);
 const m=JSON.parse(o['manifest.webmanifest']);m.name=APP_NAME;m.short_name='مزرعتي شريك';m.description='نسخة الشريك المستقلة لإدارة مزرعة الأرانب دون إنترنت';m.icons=[{src:'partner-icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}];o['manifest.webmanifest']=JSON.stringify(m,null,2)+'\n';
 let sw=o['sw.js'];sw=replaceExactly(sw,"const CACHE_PREFIX = 'mazraati-rabbits-';","const CACHE_PREFIX = 'mazraati-rabbits-partner-';",'cache prefix');
 const marker='$'+'{CACHE_PREFIX}';
 sw=replaceExactly(sw,'const CACHE_NAME = '+String.fromCharCode(96)+marker+'v92-dev47'+String.fromCharCode(96)+';','const CACHE_NAME = '+String.fromCharCode(96)+marker+'v1'+String.fromCharCode(96)+';','cache version');o['sw.js']=sw;
 const c=JSON.parse(o['capacitor.config.json']);c.appId=APP_ID;c.appName=APP_NAME;o['capacitor.config.json']=JSON.stringify(c,null,2)+'\n';
 const p=JSON.parse(o['package.json']);p.name='mazraati-rabbits-partner';p.version=VERSION;p.description='نسخة الشريك المستقلة من تطبيق مزرعتي للأرانب';o['package.json']=JSON.stringify(p,null,2)+'\n';
 return o;
}
function prepare(root=path.resolve(__dirname,'..')){const names=['app.js','index.html','manifest.webmanifest','sw.js','capacitor.config.json','package.json'];const f=Object.fromEntries(names.map(n=>[n,fs.readFileSync(path.join(root,n),'utf8')]));const out=transform(f);for(const n of names)fs.writeFileSync(path.join(root,n),out[n]);console.log('Prepared partner '+VERSION+' ('+APP_ID+').')}
if(require.main===module)prepare();module.exports={transform,prepare,VERSION,APP_ID,APP_NAME};
