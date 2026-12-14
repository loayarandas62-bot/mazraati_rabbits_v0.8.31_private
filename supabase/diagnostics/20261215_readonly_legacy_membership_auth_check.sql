-- READ-ONLY check before provisioning the shared Mazraati farm.
-- Does not reveal UUIDs, emails, or user metadata and performs no writes.
with legacy as (
  select
    iduser_id as user_id,
    lower(trim("Farm_role"::text)) as legacy_role
  from public."Farm_members"
  where iduser_id is not null
),
summary as (
  select
    count(*)::integer as membership_rows,
    count(distinct user_id)::integer as distinct_user_ids,
    count(*) filter (where exists (
      select 1 from auth.users u where u.id = legacy.user_id
    ))::integer as auth_user_matches,
    count(*) filter (where not exists (
      select 1 from auth.users u where u.id = legacy.user_id
    ))::integer as unmatched_auth_users,
    count(*) filter (where legacy_role = 'loay')::integer as loay_role_rows,
    count(*) filter (where legacy_role = 'mohammad')::integer as mohammad_role_rows,
    count(*) filter (where legacy_role not in ('loay','mohammad') or legacy_role is null)::integer as unexpected_role_rows
  from legacy
)
select jsonb_pretty(jsonb_build_object(
  'membership_rows', membership_rows,
  'distinct_user_ids', distinct_user_ids,
  'auth_user_matches', auth_user_matches,
  'unmatched_auth_users', unmatched_auth_users,
  'loay_role_rows', loay_role_rows,
  'mohammad_role_rows', mohammad_role_rows,
  'unexpected_role_rows', unexpected_role_rows,
  'safe_to_provision', (
    membership_rows = 2
    and distinct_user_ids = 2
    and auth_user_matches = 2
    and unmatched_auth_users = 0
    and loay_role_rows = 1
    and mohammad_role_rows = 1
    and unexpected_role_rows = 0
  )
)) as legacy_membership_auth_check
from summary;
