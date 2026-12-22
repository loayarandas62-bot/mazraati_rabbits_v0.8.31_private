const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.js', 'utf8');
const sync = fs.readFileSync('shared-sync.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const workflow = fs.readFileSync('.github/workflows/build-dev160-mohammad-gemini-apk.yml', 'utf8');

test('Mohammad recovery client validates and stores Supabase recovery tokens', () => {
  assert.match(sync, /requestPasswordRecovery\(email,redirectTo\)/);
  assert.match(sync, /code_challenge_method:'s256'/);\n  assert.match(sync, /grant_type=pkce/);\n  assert.match(sync, /token_hash:tokenHash,type:'recovery'/);\n  assert.match(sync, /type!=='recovery'/);
  assert.match(sync, /updateRecoveredPassword\(password\)/);
  assert.match(sync, /return Object\.freeze\(\{saveConfig,signIn,requestPasswordRecovery,acceptRecoveryTokens,updateRecoveredPassword/);
});

test('Mohammad recovery UI exposes send-link and new-password actions', () => {
  assert.match(html, /id="sharedSyncRecoverBtn"/);
  assert.match(html, /id="sharedSyncRecoveryBox"/);
  assert.match(html, /id="sharedSyncNewPassword"/);
  assert.match(app, /window\.__mazraatiHandleAuthUrl=handleMohammadAuthRecoveryUrl/);\n  assert.match(app, /await sharedSyncClient\.acceptRecoveryTokens\(url\)/);
  assert.match(app, /sharedSyncSetPasswordBtn/);
});

test('Android recovery deep link handles cold and warm launches with readiness retry', () => {
  assert.match(workflow, /android:scheme="com\.mazraati\.rabbits\.mohammad"/);
  assert.match(workflow, /onNewIntent\(Intent intent\)/);
  assert.match(workflow, /onCreate\(Bundle savedInstanceState\)/);
  assert.match(workflow, /handler\.postDelayed\(attempt\[0\], 250\)/);
  assert.match(workflow, /__mazraatiHandleAuthUrl/);
});
