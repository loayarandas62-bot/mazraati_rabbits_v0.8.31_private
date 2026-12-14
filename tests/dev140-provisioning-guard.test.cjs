'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('shared-farm provisioning is guarded, additive, and never mutates legacy records', () => {
  const sql = fs.readFileSync('supabase/provision/20261215_create_shared_farm_from_legacy_members.sql', 'utf8');
  assert.match(sql, /\bbegin;/i);
  assert.match(sql, /commit;\s*$/i);
  assert.match(sql, /member_rows <> 2/);
  assert.match(sql, /distinct_members <> 2/);
  assert.match(sql, /auth_matches <> 2/);
  assert.match(sql, /missing_user_ids <> 0/);
  assert.match(sql, /missing_roles <> 0/);
  assert.match(sql, /from public\."Farm_members"/);
  assert.match(sql, /insert into public\.farms/);
  assert.match(sql, /insert into public\.farm_members/);
  assert.match(sql, /insert into public\.farm_state/);
  assert.match(sql, /mazraati_get_shared_state/);
  assert.match(sql, /mazraati_put_shared_state/);
  assert.doesNotMatch(sql, /\b(update|delete|drop|alter)\s+(?:public\.)?"?Farm_members"?/i);
  assert.doesNotMatch(sql, /service_role/i);
  assert.doesNotMatch(sql, /insert into public\.farm_state[\s\S]*?'rabbits':\s*\[[^\]]+\]/i);
});
