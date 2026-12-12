-- Shared rabbit display-number reservations.
-- Apply after 202612100001_shared_farm_state.sql.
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

  -- Lock the shared farm row so two devices cannot reserve overlapping ranges.
  perform 1 from public.farm_state s
  where s.farm_id = p_farm_id
  for update;
  if not found then
    raise exception 'shared farm state not initialized' using errcode = 'P0002';
  end if;

  -- Reusing a reservation UUID returns the same range only for the same request.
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

  -- Bootstrap from both visible IDs and the persisted high-water counter.
  -- The latter prevents reuse after the highest-numbered rabbit was deleted.
  select greatest(
    coalesce((
      select max((substring(r.value->>'id' from length(p_prefix)+1))::bigint)
      from public.farm_state s
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(s.state_json->'rabbits') = 'array'
          then s.state_json->'rabbits' else '[]'::jsonb end
      ) as r(value)
      cross join lateral (
        select r.value->>'id' as identifier
        union all
        select previous_id.value #>> '{}' as identifier
        from jsonb_array_elements(
          case when jsonb_typeof(r.value->'previousIds') = 'array'
            then r.value->'previousIds' else '[]'::jsonb end
        ) as previous_id(value)
      ) as identifiers
      where s.farm_id = p_farm_id
        and identifiers.identifier ~ ('^'||p_prefix||'[0-9]+    ), 0),
    coalesce((
      select max((s.state_json->'rabbitIdCounters'->>p_prefix)::bigint)
      from public.farm_state s
      where s.farm_id = p_farm_id
        and (s.state_json->'rabbitIdCounters'->>p_prefix) ~ '^[0-9]+$'
    ), 0)
  ) + 1
  into initial_next;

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
)
    ), 0),
    coalesce((
      select max((s.state_json->'rabbitIdCounters'->>p_prefix)::bigint)
      from public.farm_state s
      where s.farm_id = p_farm_id
        and (s.state_json->'rabbitIdCounters'->>p_prefix) ~ '^[0-9]+$'
    ), 0)
  ) + 1
  into initial_next;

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
)
    ), 0),
    coalesce((
      select max((s.state_json->'rabbitIdCounters'->>p_prefix)::bigint)
      from public.farm_state s
      where s.farm_id = p_farm_id
        and (s.state_json->'rabbitIdCounters'->>p_prefix) ~ '^[0-9]+$'
    ), 0)
  ) + 1
  into initial_next;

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
)
    ), 0),
    coalesce((
      select max((s.state_json->'rabbitIdCounters'->>p_prefix)::bigint)
      from public.farm_state s
      where s.farm_id = p_farm_id
        and (s.state_json->'rabbitIdCounters'->>p_prefix) ~ '^[0-9]+$'
    ), 0)
  ) + 1
  into initial_next;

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
