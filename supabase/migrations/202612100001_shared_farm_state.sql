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
