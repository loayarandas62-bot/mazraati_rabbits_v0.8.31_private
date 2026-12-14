-- CONTROLLED shared-farm provisioning for Mazraati Rabbits.
-- Review first. This script creates ONE new shared farm and copies ONLY the
-- two legacy auth user IDs into the new membership table. It does not alter,
-- rename, delete, or migrate any legacy rabbit/finance records.
-- Run only after both account identities have been verified in Supabase.
-- It refuses to proceed unless there are exactly two distinct, valid legacy
-- members and the new shared-farm tables/RPCs exist.

begin;

do $$
declare
  member_rows integer;
  distinct_members integer;
  missing_user_ids integer;
  auth_matches integer;
  missing_roles integer;
begin
  if to_regclass('public.farms') is null
     or to_regclass('public.farm_members') is null
     or to_regclass('public.farm_state') is null
     or to_regclass('public.farm_sync_operations') is null
     or to_regprocedure('public.mazraati_get_shared_state(uuid)') is null
     or to_regprocedure('public.mazraati_put_shared_state(uuid,bigint,uuid,jsonb)') is null then
    raise exception 'Shared-farm migrations are not fully applied; no rows were created.';
  end if;

  select
    count(*)::integer,
    count(distinct iduser_id)::integer,
    count(*) filter (where iduser_id is null)::integer,
    count(*) filter (where iduser_id is not null and exists (
      select 1 from auth.users u where u.id = legacy.iduser_id
    ))::integer,
    count(*) filter (where nullif(trim("Farm_role"::text), '') is null)::integer
  into member_rows, distinct_members, missing_user_ids, auth_matches, missing_roles
  from public."Farm_members" legacy;

  if member_rows <> 2
     or distinct_members <> 2
     or missing_user_ids <> 0
     or auth_matches <> 2
     or missing_roles <> 0 then
    raise exception 'Legacy membership preflight failed (rows %, distinct %, missing IDs %, auth matches %, missing roles %). No shared farm was created.',
      member_rows, distinct_members, missing_user_ids, auth_matches, missing_roles;
  end if;

  if exists (select 1 from public.farms)
     or exists (select 1 from public.farm_members)
     or exists (select 1 from public.farm_state)
     or exists (select 1 from public.farm_sync_operations) then
    raise exception 'Shared-farm tables already contain data. Stop and inspect existing farm state; no new farm was created.';
  end if;
end;
$$;

with new_farm as (
  insert into public.farms(name)
  values ('مزرعة لؤي ومحمد')
  returning id
),
new_members as (
  insert into public.farm_members(farm_id, user_id, role)
  select new_farm.id, legacy.iduser_id, 'member'
  from new_farm
  cross join public."Farm_members" legacy
  returning farm_id, user_id
)
insert into public.farm_state(farm_id, state_json)
select
  new_farm.id,
  '{"rabbits":[],"matings":[],"litters":[],"reminders":[],"alerts":[],"expenses":[],"sales":[]}'::jsonb
from new_farm
returning farm_id;

-- The result above is the shared farm UUID required in both APK settings.
-- Both memberships are role=member; authorization is enforced by RPC membership checks.
-- Real data is intentionally not imported here. The first device sync must be
-- previewed and reviewed before any upload/download is allowed.

commit;
