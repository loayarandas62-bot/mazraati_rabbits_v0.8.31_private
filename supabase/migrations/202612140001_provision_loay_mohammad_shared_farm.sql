-- Provision the one shared Mazraati farm for Loay and Mohammad.
-- Safe to re-run: fixed farm UUID and idempotent membership/state inserts.
-- Does not import, clear, or modify any rabbit/farm records.

do $$
begin
  if not exists (select 1 from auth.users where id = '726fd21d-331c-4542-944f-b75005308581'::uuid) then
    raise exception 'Loay auth user UUID not found: 726fd21d-331c-4542-944f-b75005308581';
  end if;
  if not exists (select 1 from auth.users where id = 'e24cdf01-ca45-46a4-80c9-eb4396c58942'::uuid) then
    raise exception 'Mohammad auth user UUID not found: e24cdf01-ca45-46a4-80c9-eb4396c58942';
  end if;
end;
$$;

insert into public.farms (id, name)
values ('7b81adb1-3ea2-5795-bfbd-7a1e6d2649d4'::uuid, 'مزرعة لؤي ومحمد')
on conflict (id) do nothing;

insert into public.farm_members (farm_id, user_id, role)
values
  ('7b81adb1-3ea2-5795-bfbd-7a1e6d2649d4'::uuid, '726fd21d-331c-4542-944f-b75005308581'::uuid, 'owner'),
  ('7b81adb1-3ea2-5795-bfbd-7a1e6d2649d4'::uuid, 'e24cdf01-ca45-46a4-80c9-eb4396c58942'::uuid, 'member')
on conflict (farm_id, user_id) do update
set role = excluded.role;

insert into public.farm_state (farm_id)
values ('7b81adb1-3ea2-5795-bfbd-7a1e6d2649d4'::uuid)
on conflict (farm_id) do nothing;
