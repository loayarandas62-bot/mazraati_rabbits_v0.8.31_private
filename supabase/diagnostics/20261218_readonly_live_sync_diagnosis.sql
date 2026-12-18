-- READ-ONLY live Supabase diagnosis for Mazraati Rabbits.
-- Run in Supabase SQL Editor as a project administrator.
-- No writes, no schema changes, and no emails or raw UUIDs are returned.
with farm_report as (
  select
    f.name as farm_name,
    left(md5(f.id::text), 8) as farm_fingerprint,
    count(distinct m.user_id)::integer as member_count,
    count(distinct m.user_id) filter (
      where exists (select 1 from auth.users u where u.id = m.user_id)
    )::integer as auth_member_matches,
    max(s.revision) as revision,
    max(s.updated_at) as state_updated_at,
    coalesce(max(jsonb_array_length(case
      when jsonb_typeof(s.state_json->'rabbits') = 'array' then s.state_json->'rabbits'
      else '[]'::jsonb end)), 0) as rabbits,
    coalesce(max(jsonb_array_length(case
      when jsonb_typeof(s.state_json->'matings') = 'array' then s.state_json->'matings'
      else '[]'::jsonb end)), 0) as matings,
    coalesce(max(jsonb_array_length(case
      when jsonb_typeof(s.state_json->'litters') = 'array' then s.state_json->'litters'
      else '[]'::jsonb end)), 0) as litters,
    coalesce(max(jsonb_array_length(case
      when jsonb_typeof(s.state_json->'expenses') = 'array' then s.state_json->'expenses'
      else '[]'::jsonb end)), 0) as expenses,
    coalesce(max(jsonb_array_length(case
      when jsonb_typeof(s.state_json->'sales') = 'array' then s.state_json->'sales'
      else '[]'::jsonb end)), 0) as sales,
    (select c.relrowsecurity from pg_class c
      join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname='farms') as farms_rls,
    (select c.relrowsecurity from pg_class c
      join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname='farm_members') as members_rls,
    (select c.relrowsecurity from pg_class c
      join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname='farm_state') as state_rls
  from public.farms f
  left join public.farm_members m on m.farm_id=f.id
  left join public.farm_state s on s.farm_id=f.id
  group by f.id, f.name
),
function_report as (
  select
    p.proname as function_name,
    pg_get_function_identity_arguments(p.oid) as arguments,
    has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute
  from pg_proc p
  join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public'
    and p.proname in (
      'mazraati_get_shared_state',
      'mazraati_put_shared_state',
      'mazraati_reserve_rabbit_ids'
    )
),
table_report as (
  select
    x.table_name,
    to_regclass('public.' || x.table_name) is not null as exists_in_public,
    coalesce((
      select count(*)::integer from pg_policies p
      where p.schemaname='public' and p.tablename=x.table_name
    ), 0) as policy_count
  from (values
    ('farms'), ('farm_members'), ('farm_state'),
    ('farm_sync_operations'), ('farm_rabbit_id_counters'),
    ('farm_rabbit_id_reservations')
  ) as x(table_name)
)
select jsonb_pretty(jsonb_build_object(
  'checked_at', now(),
  'farms', coalesce((select jsonb_agg(to_jsonb(f) order by f.farm_name) from farm_report f), '[]'::jsonb),
  'tables', (select jsonb_agg(to_jsonb(t) order by t.table_name) from table_report t),
  'functions', coalesce((select jsonb_agg(to_jsonb(f) order by f.function_name, f.arguments) from function_report f), '[]'::jsonb)
)) as mazraati_live_readonly_diagnosis;
