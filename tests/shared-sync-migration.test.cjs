'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migrationPath = path.join(__dirname, '..', 'supabase', 'migrations', '202612100001_shared_farm_state.sql');
const sql = fs.readFileSync(migrationPath, 'utf8');
const reservationMigrationPath = path.join(__dirname, '..', 'supabase', 'migrations', '202612110001_shared_rabbit_id_reservations.sql');
const reservationSql = fs.readFileSync(reservationMigrationPath, 'utf8');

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


test('shared rabbit ID reservation migration is complete and has one transaction boundary', () => {
  assert.equal((reservationSql.match(/\\bbegin;/gi) || []).length, 1);
  assert.equal((reservationSql.match(/\\bcommit;/gi) || []).length, 1);
  assert.equal((reservationSql.match(/create or replace function public\\.mazraati_reserve_rabbit_ids/gi) || []).length, 1);
  assert.match(reservationSql, /and \\(r->>'id'\\) ~ \\('\^'\\|\\|p_prefix\\|\\|'\\[0-9\\]\\+\\$'\\);/);
  assert.doesNotMatch(reservationSql, /\\[0-9\\]\+\\s*$/m);
  assert.doesNotMatch(reservationSql, /commit;\\s*\\);/i);
});

test('shared rabbit ID reservation protects all three serial prefixes and retries', () => {
  for (const prefix of ['M','F','B']) {
    assert.match(reservationSql, new RegExp("'" + prefix + "'"));
  }
  assert.match(reservationSql, /perform 1 from public\\.farm_state[\\s\\S]*for update/i);
  assert.match(reservationSql, /reservation ID reused with different request/i);
  assert.match(reservationSql, /existing\\.reservation_id|where r\\.farm_id = p_farm_id and r\\.reservation_id = p_reservation_id/i);
  assert.match(reservationSql, /alter table public\\.farm_rabbit_id_counters enable row level security/i);
  assert.match(reservationSql, /alter table public\\.farm_rabbit_id_reservations enable row level security/i);
  assert.match(reservationSql, /grant execute on function public\\.mazraati_reserve_rabbit_ids\\(uuid,text,integer,uuid,uuid\\) to authenticated/i);
});
