\set ON_ERROR_STOP on
create extension if not exists pgcrypto;
create schema if not exists auth;
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
end $$;
create table auth.users(id uuid primary key);
create or replace function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;

\i supabase/migrations/202612100001_shared_farm_state.sql
\i supabase/migrations/202612110001_shared_rabbit_id_reservations.sql
\i supabase/migrations/202612120001_repair_rabbit_id_reservations.sql

insert into auth.users(id) values
 ('11111111-1111-4111-8111-111111111111'),
 ('22222222-2222-4222-8222-222222222222');
insert into public.farms(id,name) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','CI test farm');
insert into public.farm_members(farm_id,user_id,role) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','owner');
insert into public.farm_state(farm_id,state_json) values (
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
 '{"rabbits":[
   {"id":"F001"},
   {"id":"F3","previousIds":["F008"]},
   {"id":"F-legacy","previousIds":["F-old"]},
   {"id":"F6","archived":true},
   {"id":"M2"},
   {"id":"B4"}
 ],"matings":[],"litters":[],"reminders":[],"alerts":[],"expenses":[],"sales":[]}'::jsonb
);

set request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
set role authenticated;
do $$
declare r jsonb;
begin
  r := public.mazraati_reserve_rabbit_ids(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','F',1,
    '33333333-3333-4333-8333-333333333333',
    '44444444-4444-4444-8444-444444444444');
  if r->>'first_number' <> '9' or r->>'last_number' <> '9' or r->>'duplicate' <> 'false' then
    raise exception 'F reservation did not continue after archived/previous F008: %',r;
  end if;

  r := public.mazraati_reserve_rabbit_ids(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','F',1,
    '33333333-3333-4333-8333-333333333333',
    '44444444-4444-4444-8444-444444444444');
  if r->>'first_number' <> '9' or r->>'duplicate' <> 'true' then
    raise exception 'idempotent retry did not return original F range: %',r;
  end if;

  r := public.mazraati_reserve_rabbit_ids(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','F',2,
    '33333333-3333-4333-8333-333333333333',
    '55555555-5555-4555-8555-555555555555');
  if r->>'first_number' <> '10' or r->>'last_number' <> '11' then
    raise exception 'next F range was not monotonic: %',r;
  end if;

  r := public.mazraati_reserve_rabbit_ids(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','M',1,
    '33333333-3333-4333-8333-333333333333',
    '66666666-6666-4666-8666-666666666666');
  if r->>'first_number' <> '3' then
    raise exception 'M numbering was not independent or did not honor M2: %',r;
  end if;

  r := public.mazraati_reserve_rabbit_ids(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','B',1,
    '33333333-3333-4333-8333-333333333333',
    '77777777-7777-4777-8777-777777777777');
  if r->>'first_number' <> '5' then
    raise exception 'B numbering was not independent or did not honor B4: %',r;
  end if;
end $$;

set role postgres;
set request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
set role authenticated;
do $$
begin
  perform public.mazraati_reserve_rabbit_ids(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','F',1,
    '88888888-8888-4888-8888-888888888888',
    '99999999-9999-4999-8999-999999999999');
  raise exception 'non-member was incorrectly allowed to reserve IDs';
exception when insufficient_privilege then
  null;
end $$;
reset role;
select 'SQL reservation integration tests passed' as result;
