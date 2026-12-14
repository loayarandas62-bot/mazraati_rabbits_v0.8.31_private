-- READ-ONLY Supabase preflight for Mazraati Rabbits.
-- Run in Supabase SQL Editor. This script performs no INSERT/UPDATE/DELETE/DDL.
with expected(table_name) as (
  values
    ('farms'),
    ('farm_members'),
    ('farm_state'),
    ('farm_sync_operations'),
    ('farm_rabbit_id_counters'),
    ('farm_rabbit_id_reservations')
),
table_report as (
  select e.table_name,
         exists (
           select 1 from information_schema.tables t
           where t.table_schema='public' and t.table_name=e.table_name
             and t.table_type='BASE TABLE'
         ) as exists_in_public,
         coalesce((
           select jsonb_agg(c.column_name order by c.ordinal_position)
           from information_schema.columns c
           where c.table_schema='public' and c.table_name=e.table_name
         ), '[]'::jsonb) as columns
  from expected e
),
function_report as (
  select f.proname as function_name,
         pg_get_function_identity_arguments(f.oid) as arguments
  from pg_proc f
  join pg_namespace n on n.oid=f.pronamespace
  where n.nspname='public'
    and f.proname in (
      'mazraati_get_shared_state',
      'mazraati_put_shared_state',
      'mazraati_reserve_rabbit_ids'
    )
)
select jsonb_pretty(jsonb_build_object(
  'checked_at', now(),
  'tables', (select jsonb_agg(to_jsonb(t) order by t.table_name) from table_report t),
  'functions', coalesce(
    (select jsonb_agg(to_jsonb(f) order by f.function_name, f.arguments) from function_report f),
    '[]'::jsonb
  ),
  'auth_users_total', (select count(*) from auth.users),
  'farm_members_rows', case
    when exists (
      select 1 from information_schema.tables
      where table_schema='public' and table_name='farm_members'
    ) then (select count(*) from public.farm_members)
    else null
  end,
  'farms_rows', case
    when exists (
      select 1 from information_schema.tables
      where table_schema='public' and table_name='farms'
    ) then (select count(*) from public.farms)
    else null
  end,
  'farm_state_rows', case
    when exists (
      select 1 from information_schema.tables
      where table_schema='public' and table_name='farm_state'
    ) then (select count(*) from public.farm_state)
    else null
  end
)) as mazraati_supabase_preflight;
