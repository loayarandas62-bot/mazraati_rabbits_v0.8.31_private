-- READ-ONLY structural check before shared-farm provisioning.
-- Does not reveal UUIDs, emails, or user metadata and performs no writes.
-- This verifies two distinct legacy members map to valid Supabase Auth users.
-- It intentionally does NOT guess what the legacy role labels mean or prove
-- which human account is Loay/Mohammad; confirm those two accounts in the
-- Supabase dashboard before provisioning the shared farm.
with legacy as (
  select
    iduser_id as user_id,
    nullif(trim("Farm_role"::text), '') as legacy_role
  from public."Farm_members"
),
summary as (
  select
    count(*)::integer as membership_rows,
    count(distinct user_id)::integer as distinct_user_ids,
    count(*) filter (where legacy.user_id is not null and exists (
      select 1 from auth.users u where u.id = legacy.user_id
    ))::integer as auth_user_matches,
    count(*) filter (where legacy.user_id is not null and not exists (
      select 1 from auth.users u where u.id = legacy.user_id
    ))::integer as unmatched_auth_users,
    count(*) filter (where legacy.user_id is null)::integer as missing_user_id_rows,
    count(*) filter (where legacy_role is null)::integer as missing_role_rows,
    coalesce((
      select jsonb_agg(jsonb_build_object('role', roles.legacy_role, 'rows', roles.row_count)
                       order by roles.legacy_role)
      from (
        select legacy_role, count(*)::integer as row_count
        from legacy
        group by legacy_role
      ) roles
    ), '[]'::jsonb) as role_summary
  from legacy
)
select jsonb_pretty(jsonb_build_object(
  'membership_rows', membership_rows,
  'distinct_user_ids', distinct_user_ids,
  'auth_user_matches', auth_user_matches,
  'unmatched_auth_users', unmatched_auth_users,
  'missing_user_id_rows', missing_user_id_rows,
  'missing_role_rows', missing_role_rows,
  'role_summary', role_summary,
  'structurally_safe_to_provision', (
    membership_rows = 2
    and distinct_user_ids = 2
    and auth_user_matches = 2
    and unmatched_auth_users = 0
    and missing_user_id_rows = 0
    and missing_role_rows = 0
  ),
  'identity_confirmation_required', true
)) as legacy_membership_auth_check
from summary;
