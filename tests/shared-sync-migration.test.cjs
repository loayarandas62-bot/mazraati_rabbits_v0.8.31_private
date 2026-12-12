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

test('shared rabbit ID reservation migration is complete, atomic, and retry-safe',()=>{
  const reservationPath=path.join(__dirname,'..','supabase','migrations','202612110001_shared_rabbit_id_reservations.sql');
  const reservation=fs.readFileSync(reservationPath,'utf8');
  for(const fragment of [
    'create table if not exists public.farm_rabbit_id_counters',
    'create table if not exists public.farm_rabbit_id_reservations',
    'create or replace function public.mazraati_reserve_rabbit_ids',
    'for update',
    'where r.farm_id = p_farm_id and r.reservation_id = p_reservation_id',
    'existing.requested_count <> p_count',
    "state_json->'rabbitIdCounters'->>p_prefix",
    "r.value->>'id'",
    "previous_id.value #>>",
    "identifiers.identifier ~ ('^'||p_prefix||'[0-9]+
    'grant execute on function public.mazraati_reserve_rabbit_ids',
    'enable row level security',
    "||'[0-9]+$')"
  ]) assert.ok(reservation.toLowerCase().includes(fragment.toLowerCase()),'missing SQL fragment: '+fragment);
  assert.equal((reservation.match(/\bcommit;/gi)||[]).length,1,'migration has exactly one transaction terminator');
  assert.ok(!reservation.includes("[0-9]+\n\n  insert into public.farm_rabbit_id_counters"),'ID prefix expression must not be truncated');
});
)",
    'grant execute on function public.mazraati_reserve_rabbit_ids',
    'enable row level security',
    "||'[0-9]+$')"
  ]) assert.ok(reservation.toLowerCase().includes(fragment.toLowerCase()),'missing SQL fragment: '+fragment);
  assert.equal((reservation.match(/\bcommit;/gi)||[]).length,1,'migration has exactly one transaction terminator');
  assert.ok(!reservation.includes("[0-9]+\n\n  insert into public.farm_rabbit_id_counters"),'ID prefix expression must not be truncated');
});
