'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const guard=fs.readFileSync(path.join(__dirname,'..','sync-ui-guard.js'),'utf8');
test('dev164 sync compatibility guard is inert and local-only',()=>{
  assert.match(guard,/MazraatiSyncGuardDisabled=true/);
  assert.doesNotMatch(guard,/fetch\s*\(|XMLHttpRequest|supabase|localStorage/);
});
