'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migrationPath = path.join(__dirname, '..', 'supabase', 'migrations', '202612100001_shared_farm_state.sql');
const sql = fs.readFileSync(migrationPath, 'utf8');

test('shared farm schema keeps both installs on one farm state', () => {
  assert.match(sql, /create table if not exists public\.farms/i);
  assert.match(sql, /create table if not exists public\.farm_members/i);
  assert.match(sql, /create table if not exists public\.farm_state/i);
  assert.match(sql, /farm_id uuid primary key references public\.farms/i);
});

test('all shared tables enable RLS and direct table access is revoked', () => {
  for (const table of ['farms', 'farm_members', 'farm_state', 'farm_sync_operations']) {
    assert.match(sql, new RegExp('alter table public\\.' + table + ' enable row level security', 'i'));
  }
  assert.match(sql, /revoke all on public\.farms, public\.farm_members, public\.farm_state/i);
  assert.match(sql, /grant execute on function public\.mazraati_get_shared_state\(uuid\) to authenticated/i);
  assert.match(sql, /grant execute on function public\.mazraati_put_shared_state\(uuid,bigint,uuid,jsonb\) to authenticated/i);
});

test('RPCs enforce membership and optimistic revision checks', () => {
  assert.match(sql, /not a member of this farm/i);
  assert.match(sql, /s\.revision = p_expected_revision/i);
  assert.match(sql, /'conflict', true/i);
  assert.match(sql, /pg_advisory_xact_lock/i);
});

test('writes validate every app collection and cap payload size', () => {
  for (const key of ['rabbits', 'matings', 'litters', 'reminders', 'alerts', 'expenses', 'sales']) {
    assert.match(sql, new RegExp("jsonb_typeof\\(p_state->'" + key + "'\\) is distinct from 'array'"));
  }
  assert.match(sql, /pg_column_size\(p_state\) > 1048576/i);
});

test('operation IDs are persisted for idempotent retry protection', () => {
  assert.match(sql, /primary key \(farm_id, operation_id\)/i);
  assert.match(sql, /where o\.farm_id = p_farm_id and o\.operation_id = p_operation_id/i);
  assert.match(sql, /payload_fingerprint text not null/i);
  assert.match(sql, /md5\(p_state::text\)/i);
  assert.match(sql, /prior_actor <> actor or prior_fingerprint <> md5\(p_state::text\)/i);
  assert.match(sql, /'duplicate', true/i);
});

test('migration never embeds a service-role secret', () => {
  assert.doesNotMatch(sql, /service_role\s*[:=]\s*['"][^'"]+['"]/i);
});

const provisioningPath = path.join(__dirname, '..', 'supabase', 'migrations', '202612100002_provision_shared_farm.sql');
const provisioningSql = fs.readFileSync(provisioningPath, 'utf8');

test('shared farm provisioning assigns both known accounts to the same farm', () => {
  const farmInsert = provisioningSql.match(/insert into public\.farms \(id, name\)[\s\S]*?values \('([0-9a-f-]{36})'::uuid/i);
  assert.ok(farmInsert, 'shared farm row must be provisioned');
  const uniqueFarmIds = [farmInsert[1]];
  assert.deepEqual(uniqueFarmIds, ['b8f7a4d2-6c91-4e35-9a20-71d4c8e5b603']);
  assert.match(provisioningSql, /e24cdf01-ca45-46a4-80c9-eb4396c58942/);
  assert.match(provisioningSql, /726fd21d-331c-4542-944f-b75005308581/);
  assert.match(provisioningSql, /'owner'/);
  assert.match(provisioningSql, /'member'/);
});

test('provisioning creates only an empty initial state and never imports herd data', () => {
  assert.match(provisioningSql, /\"rabbits\":\[\]/);
  assert.match(provisioningSql, /\"matings\":\[\]/);
  assert.match(provisioningSql, /\"litters\":\[\]/);
  assert.doesNotMatch(provisioningSql, /insert into public\.farm_state[\s\S]*?data\/loay-real-herd/i);
  assert.match(provisioningSql, /on conflict \(farm_id\) do nothing/i);
});

test('provisioning is transactional and safely repeatable', () => {
  assert.match(provisioningSql, /^begin;/im);
  assert.match(provisioningSql.trim(), /commit;$/i);
  assert.match(provisioningSql, /on conflict \(farm_id, user_id\) do update/i);
});
