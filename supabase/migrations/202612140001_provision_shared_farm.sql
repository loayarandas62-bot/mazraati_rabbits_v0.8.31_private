-- Provision the one shared Mazraati farm for Loay and Mohammad.
-- Safe to re-run. This creates membership only; it does NOT import local trial or real-herd data.
-- Apply after 202612100001_shared_farm_state.sql and before the ID reservation migration.
begin;

insert into public.farms (id, name)
values ('b8f7a4d2-6c91-4e35-9a20-71d4c8e5b603'::uuid, 'مزرعتي للأرانب')
on conflict (id) do nothing;

insert into public.farm_members (farm_id, user_id, role)
values
  ('b8f7a4d2-6c91-4e35-9a20-71d4c8e5b603'::uuid, 'e24cdf01-ca45-46a4-80c9-eb4396c58942'::uuid, 'owner'),
  ('b8f7a4d2-6c91-4e35-9a20-71d4c8e5b603'::uuid, '726fd21d-331c-4542-944f-b75005308581'::uuid, 'member')
on conflict (farm_id, user_id) do update
set role = excluded.role;

insert into public.farm_state (farm_id, state_json, revision)
values (
  'b8f7a4d2-6c91-4e35-9a20-71d4c8e5b603'::uuid,
  '{"rabbits":[],"matings":[],"litters":[],"reminders":[],"alerts":[],"expenses":[],"sales":[]}'::jsonb,
  0
)
on conflict (farm_id) do nothing;

insert into public.farm_rabbit_id_counters (farm_id, prefix, next_number)
values
  ('b8f7a4d2-6c91-4e35-9a20-71d4c8e5b603'::uuid, 'M', 1),
  ('b8f7a4d2-6c91-4e35-9a20-71d4c8e5b603'::uuid, 'F', 1),
  ('b8f7a4d2-6c91-4e35-9a20-71d4c8e5b603'::uuid, 'B', 1)
on conflict (farm_id, prefix) do nothing;

commit;
