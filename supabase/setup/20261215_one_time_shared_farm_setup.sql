-- ONE-TIME SETUP: shared Supabase schema + single farm provisioning.
-- Review the comments. This creates schema objects and the shared farm,
-- but does NOT import/overwrite any local rabbit data.
-- Both Auth users must already exist.

-- Mazraati Rabbits: shared single-farm state (Supabase/PostgreSQL)
-- Apply only after creating a Supabase project and identifying both auth.users UUIDs.
-- Never put the service_role key in either Android APK.

begin;

create table if not exists public.farms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.farm_members (
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  primary key (farm_id, user_id)
);

create table if not exists public.farm_state (
  farm_id uuid primary key references public.farms(id) on delete cascade,
  state_json jsonb not null default
    '{"rabbits":[],"matings":[],"litters":[],"reminders":[],"alerts":[],"expenses":[],"sales":[]}'::jsonb,
  revision bigint not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

create table if not exists public.farm_sync_operations (
  farm_id uuid not null references public.farms(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid not null references auth.users(id),
  payload_fingerprint text not null,
  resulting_revision bigint not null,
  created_at timestamptz not null default now(),
  primary key (farm_id, operation_id)
);

alter table public.farms enable row level security;
alter table public.farm_members enable row level security;
alter table public.farm_state enable row level security;
alter table public.farm_sync_operations enable row level security;

-- All reads/writes go through the membership-checked RPCs below.
revoke all on public.farms, public.farm_members, public.farm_state,
  public.farm_sync_operations from anon, authenticated;

create or replace function public.mazraati_get_shared_state(p_farm_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.farm_members m
    where m.farm_id = p_farm_id and m.user_id = auth.uid()
  ) then
    raise exception 'not a member of this farm' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'farm_id', s.farm_id,
    'revision', s.revision,
    'updated_at', s.updated_at,
    'state', s.state_json
  )
  into result
  from public.farm_state s
  where s.farm_id = p_farm_id;

  if result is null then
    raise exception 'shared farm state not initialized' using errcode = 'P0002';
  end if;
  return result;
end;
$$;

create or replace function public.mazraati_put_shared_state(
  p_farm_id uuid,
  p_expected_revision bigint,
  p_operation_id uuid,
  p_state jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  new_revision bigint;
  prior_revision bigint;
  prior_actor uuid;
  prior_fingerprint text;
begin
  if actor is null or not exists (
    select 1 from public.farm_members m
    where m.farm_id = p_farm_id and m.user_id = actor
  ) then
    raise exception 'not a member of this farm' using errcode = '42501';
  end if;

  if p_operation_id is null or p_expected_revision is null
     or p_state is null or jsonb_typeof(p_state) <> 'object'
     or pg_column_size(p_state) > 1048576
     or jsonb_typeof(p_state->'rabbits') is distinct from 'array'
     or jsonb_typeof(p_state->'matings') is distinct from 'array'
     or jsonb_typeof(p_state->'litters') is distinct from 'array'
     or jsonb_typeof(p_state->'reminders') is distinct from 'array'
     or jsonb_typeof(p_state->'alerts') is distinct from 'array'
     or jsonb_typeof(p_state->'expenses') is distinct from 'array'
     or jsonb_typeof(p_state->'sales') is distinct from 'array' then
    raise exception 'invalid sync payload' using errcode = '22023';
  end if;

  -- Serialize retries of the same operation ID to avoid duplicate-key races.
  perform pg_advisory_xact_lock(
    hashtextextended(p_farm_id::text || ':' || p_operation_id::text, 0)
  );

  -- Idempotent retry: the same operation ID never applies twice.
  select o.resulting_revision, o.actor_id, o.payload_fingerprint
    into prior_revision, prior_actor, prior_fingerprint
  from public.farm_sync_operations o
  where o.farm_id = p_farm_id and o.operation_id = p_operation_id;

  if found then
    if prior_actor <> actor or prior_fingerprint <> md5(p_state::text) then
      raise exception 'operation ID reused with different actor or payload'
        using errcode = '22023';
    end if;
    return jsonb_build_object(
      'ok', true, 'duplicate', true, 'revision', prior_revision
    );
  end if;

  update public.farm_state s
  set state_json = p_state,
      revision = s.revision + 1,
      updated_at = now(),
      updated_by = actor
  where s.farm_id = p_farm_id
    and s.revision = p_expected_revision
  returning s.revision into new_revision;

  if new_revision is null then
    return jsonb_build_object(
      'ok', false, 'conflict', true,
      'current', public.mazraati_get_shared_state(p_farm_id)
    );
  end if;

  insert into public.farm_sync_operations
    (farm_id, operation_id, actor_id, payload_fingerprint, resulting_revision)
  values (p_farm_id, p_operation_id, actor, md5(p_state::text), new_revision);

  return jsonb_build_object(
    'ok', true, 'duplicate', false, 'revision', new_revision
  );
end;
$$;

revoke all on function public.mazraati_get_shared_state(uuid) from public;
revoke all on function public.mazraati_put_shared_state(uuid,bigint,uuid,jsonb) from public;
grant execute on function public.mazraati_get_shared_state(uuid) to authenticated;
grant execute on function public.mazraati_put_shared_state(uuid,bigint,uuid,jsonb) to authenticated;

commit;

-- Provisioning is intentionally manual after both people authenticate:
-- 1) Create ONE row in public.farms and retain its UUID as the shared farm ID.
-- 2) Insert BOTH authenticated user UUIDs into public.farm_members for that same farm_id.
-- 3) Insert ONE initial farm_state row for that farm_id.
-- 4) Do not import the real-herd JSON until its contents and dates are reviewed.


-- Shared rabbit display-number reservations.
-- Apply only after 202612100001_shared_farm_state.sql and farm provisioning.
-- Reservations are atomic and retry-safe; unused numbers are intentionally skipped.

begin;

create table if not exists public.farm_rabbit_id_counters (
  farm_id uuid not null references public.farms(id) on delete cascade,
  prefix text not null check (prefix in ('M','F','B')),
  next_number bigint not null check (next_number > 0),
  updated_at timestamptz not null default now(),
  primary key (farm_id, prefix)
);

create table if not exists public.farm_rabbit_id_reservations (
  farm_id uuid not null references public.farms(id) on delete cascade,
  reservation_id uuid not null,
  actor_id uuid not null references auth.users(id),
  device_id uuid not null,
  prefix text not null check (prefix in ('M','F','B')),
  requested_count integer not null check (requested_count between 1 and 1000),
  first_number bigint not null check (first_number > 0),
  last_number bigint not null check (last_number >= first_number),
  check (last_number - first_number + 1 = requested_count),
  created_at timestamptz not null default now(),
  primary key (farm_id, reservation_id),
  foreign key (farm_id, prefix)
    references public.farm_rabbit_id_counters(farm_id, prefix)
    deferrable initially deferred
);

alter table public.farm_rabbit_id_counters enable row level security;
alter table public.farm_rabbit_id_reservations enable row level security;
revoke all on public.farm_rabbit_id_counters,
  public.farm_rabbit_id_reservations from anon, authenticated;

create or replace function public.mazraati_reserve_rabbit_ids(
  p_farm_id uuid,
  p_prefix text,
  p_count integer,
  p_device_id uuid,
  p_reservation_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  existing public.farm_rabbit_id_reservations%rowtype;
  first_id bigint;
  last_id bigint;
  initial_next bigint;
begin
  if actor is null or not exists (
    select 1 from public.farm_members m
    where m.farm_id = p_farm_id and m.user_id = actor
  ) then
    raise exception 'not a member of this farm' using errcode = '42501';
  end if;

  if p_prefix is null or p_prefix not in ('M','F','B')
     or p_count is null or p_count < 1 or p_count > 1000
     or p_device_id is null or p_reservation_id is null then
    raise exception 'invalid rabbit ID reservation request' using errcode = '22023';
  end if;

  -- Lock the single farm-state row to serialize all reservations for this farm.
  perform 1 from public.farm_state s
  where s.farm_id = p_farm_id
  for update;
  if not found then
    raise exception 'shared farm state not initialized' using errcode = 'P0002';
  end if;

  -- A retry with the same reservation UUID returns the original range only
  -- when every request attribute and the authenticated actor match.
  select * into existing
  from public.farm_rabbit_id_reservations r
  where r.farm_id = p_farm_id and r.reservation_id = p_reservation_id;

  if found then
    if existing.actor_id <> actor
       or existing.device_id <> p_device_id
       or existing.prefix <> p_prefix
       or existing.requested_count <> p_count then
      raise exception 'reservation ID reused with different request' using errcode = '22023';
    end if;
    return jsonb_build_object(
      'ok', true, 'duplicate', true, 'prefix', existing.prefix,
      'first_number', existing.first_number, 'last_number', existing.last_number
    );
  end if;

  -- On first use, start after the highest existing visible ID in this category.
  select coalesce(max(substring(r->>'id' from length(p_prefix)+1)::bigint), 0) + 1
    into initial_next
  from public.farm_state s
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(s.state_json->'rabbits') = 'array'
      then s.state_json->'rabbits' else '[]'::jsonb end
  ) r
  where s.farm_id = p_farm_id
    and (r->>'id') ~ ('^'||p_prefix||'[0-9]+$');

  insert into public.farm_rabbit_id_counters(farm_id,prefix,next_number)
  values(p_farm_id,p_prefix,initial_next)
  on conflict(farm_id,prefix) do update
    set next_number=greatest(public.farm_rabbit_id_counters.next_number,excluded.next_number),
        updated_at=now();

  select c.next_number into first_id
  from public.farm_rabbit_id_counters c
  where c.farm_id=p_farm_id and c.prefix=p_prefix
  for update;

  last_id := first_id + p_count - 1;
  update public.farm_rabbit_id_counters
  set next_number=last_id+1,updated_at=now()
  where farm_id=p_farm_id and prefix=p_prefix;

  insert into public.farm_rabbit_id_reservations
    (farm_id,reservation_id,actor_id,device_id,prefix,requested_count,first_number,last_number)
  values
    (p_farm_id,p_reservation_id,actor,p_device_id,p_prefix,p_count,first_id,last_id);

  return jsonb_build_object(
    'ok', true, 'duplicate', false, 'prefix', p_prefix,
    'first_number', first_id, 'last_number', last_id
  );
end;
$$;

revoke all on function public.mazraati_reserve_rabbit_ids(uuid,text,integer,uuid,uuid) from public;
grant execute on function public.mazraati_reserve_rabbit_ids(uuid,text,integer,uuid,uuid) to authenticated;

commit;



-- Provision the ONE shared farm for Loay + Mohammad.
-- Safe to rerun: preserves existing farm_state and existing rows.
-- Requires both Auth users to exist before running.
do $$
begin
  if not exists (select 1 from auth.users where id='e24cdf01-ca45-46a4-80c9-eb4396c58942'::uuid) then
    raise exception 'Loay Auth user is missing; create/verify that Auth account first';
  end if;
  if not exists (select 1 from auth.users where id='726fd21d-331c-4542-944f-b75005308581'::uuid) then
    raise exception 'Mohammad Auth user is missing; create/verify that Auth account first';
  end if;
end $$;

insert into public.farms(id,name)
values ('b6e2f4c1-9a73-4d85-8c21-6f0a3b7d5e91'::uuid,'مزرعة لؤي ومحمد')
on conflict (id) do nothing;

insert into public.farm_members(farm_id,user_id,role)
values
 ('b6e2f4c1-9a73-4d85-8c21-6f0a3b7d5e91'::uuid,'e24cdf01-ca45-46a4-80c9-eb4396c58942'::uuid,'owner'),
 ('b6e2f4c1-9a73-4d85-8c21-6f0a3b7d5e91'::uuid,'726fd21d-331c-4542-944f-b75005308581'::uuid,'member')
on conflict (farm_id,user_id) do nothing;

insert into public.farm_state(farm_id,state_json,revision)
values (
 'b6e2f4c1-9a73-4d85-8c21-6f0a3b7d5e91'::uuid,
 '{"rabbits":[],"matings":[],"litters":[],"reminders":[],"alerts":[],"expenses":[],"sales":[]}'::jsonb,
 0
)
on conflict (farm_id) do nothing;

select
  f.id as shared_farm_id,
  f.name,
  (select count(*) from public.farm_members m where m.farm_id=f.id) as member_count,
  (select revision from public.farm_state s where s.farm_id=f.id) as current_revision
from public.farms f
where f.id='b6e2f4c1-9a73-4d85-8c21-6f0a3b7d5e91'::uuid;
