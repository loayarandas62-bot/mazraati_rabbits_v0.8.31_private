const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const pkg = require('../package.json');

test('dev96 keeps unique active-rabbit total and counts only unsexed offspring', () => {
  assert.equal(pkg.version, '0.8.32-dev.96');
  assert.match(app, /\$('totalCount'\)\.textContent=active\.length/);
  assert.match(app, /\$('kitCount'\)\.textContent=active\.filter\(isUnsexedOffspringRecord\)\.length/);
});

test('sold and archived does are removed from due births while active does remain', () => {
  const start=app.indexOf('const isArchivedRabbitRecord=');
  const end=app.indexOf('const latestAssignedRabbitId=',start);
  const context={db:{rabbits:[
    {id:'F1',sex:'أنثى',archived:true,archiveReason:'تم بيعه'},
    {id:'F2',sex:'أنثى',archived:false},
    {id:'F3',sex:'أنثى',status:'تم بيعه'}
  ]}};
  require('node:vm').runInNewContext(app.slice(start,end)+';this.isActiveFemaleMating=isActiveFemaleMating;',context);
  const active=context.isActiveFemaleMating;
  const matings=[{female:'F1'},{female:'F2'},{female:'F3'}];
  assert.deepEqual(matings.filter(active).map(m=>m.female),['F2']);
  context.db.rabbits[1].archived=true;
  context.db.rabbits[1].archiveDate='2026-12-10';
  assert.equal(matings.filter(active).length,0);
});

test('archive state recognizes sale, death, supplier return, and archived timestamps', () => {
  const start=app.indexOf('const isArchivedRabbitRecord=');
  const end=app.indexOf('const isActiveFemaleMating=',start);
  const context={};
  require('node:vm').runInNewContext(app.slice(start,end)+';this.isArchivedRabbitRecord=isArchivedRabbitRecord;',context);
  const archived=context.isArchivedRabbitRecord;
  assert.equal(archived({status:'تم بيعه'}),true);
  assert.equal(archived({archiveReason:'نافق'}),true);
  assert.equal(archived({archiveDate:'2026-12-10'}),true);
  assert.equal(archived({status:'سليم',archived:false}),false);
});

test('dev96 widens maternal birth date filters and both weight-entry fields', () => {
  assert.match(html,/id="femaleBirthFrom" type="date"/);
  assert.match(html,/id="femaleBirthTo" type="date"/);
  assert.match(css,/#statsPanel #femaleBirthFrom/);
  assert.match(css,/#statsPanel #femaleBirthTo/);
  assert.match(css,/#weightsPanel #farmWeightDate/);
  assert.match(css,/#weightsPanel #farmWeightValue/);
});

test('dev96 advances cache and does not claim cloud synchronization', () => {
  assert.match(sw,/v141-dev96-mohammed/);
  assert.doesNotMatch(app,/supabase\.from\(|sharedFarmSync/);
});
