'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const sql=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','202612110001_shared_rabbit_id_reservations.sql'),'utf8');

test('shared rabbit ID reservations are member-checked and restricted to M/F/B blocks',()=>{
 assert.match(sql,/actor uuid := auth\.uid\(\)[\s\S]*actor is null or not exists[\s\S]*farm_members/);
 assert.match(sql,/p_prefix not in \('M','F','B'\)/);
 assert.match(sql,/p_count < 1 or p_count > 1000/);
 assert.match(sql,/p_device_id is null or p_reservation_id is null/);
});

test('reservation RPC serializes each farm and starts after existing rabbit numbers',()=>{
 assert.match(sql,/from public\.farm_state s[\s\S]*for update/);
 assert.match(sql,/jsonb_array_elements\([\s\S]*?case when jsonb_typeof\(s\.state_json->'rabbits'\) = 'array'[\s\S]*?else '\[\]'::jsonb end[\s\S]*?\)/);
 assert.match(sql,/check \(last_number - first_number \+ 1 = requested_count\)/);
 assert.match(sql,/greatest\(public\.farm_rabbit_id_counters\.next_number,excluded\.next_number\)/);
 assert.match(sql,/for update;/);
});

test('reservation retries return the same range and reject changed request details',()=>{
 assert.match(sql,/where r\.farm_id = p_farm_id and r\.reservation_id = p_reservation_id/);
 assert.match(sql,/existing\.actor_id <> actor/);
 assert.match(sql,/existing\.device_id <> p_device_id/);
 assert.match(sql,/existing\.prefix <> p_prefix/);
 assert.match(sql,/existing\.requested_count <> p_count/);
 assert.match(sql,/existing\.first_number, 'last_number', existing\.last_number/);
});

test('reservation tables are protected by RLS and direct access is revoked',()=>{
 assert.match(sql,/alter table public\.farm_rabbit_id_counters enable row level security/);
 assert.match(sql,/alter table public\.farm_rabbit_id_reservations enable row level security/);
 assert.match(sql,/revoke all on public\.farm_rabbit_id_counters,[\s\S]*from anon, authenticated/);
 assert.match(sql,/grant execute on function public\.mazraati_reserve_rabbit_ids[\s\S]*to authenticated/);
});


test('repaired reservation migration is one complete transaction with a closed ID pattern',()=>{
 assert.equal((sql.match(/^begin;$/gmi)||[]).length,1,'exactly one BEGIN');
 assert.equal((sql.match(/^commit;$/gmi)||[]).length,1,'exactly one COMMIT');
 assert.match(sql,/\(r->>'id'\) ~ \('\^'\|\|p_prefix\|\|'\[0-9\]\+\$'\)/);
 assert.doesNotMatch(sql,/\[0-9\]\+\s*\n\s*insert into public\.farm_rabbit_id_counters/i);
 assert.doesNotMatch(sql,/commit;[\s\S]*insert into public\.farm_rabbit_id_counters/i);
});

test('reservation migration uses only the shared farm state and authenticated membership',()=>{
 assert.match(sql,/references public\.farms\(id\) on delete cascade/i);
 assert.match(sql,/references auth\.users\(id\)/i);
 assert.match(sql,/where m\.farm_id = p_farm_id and m\.user_id = actor/i);
 assert.match(sql,/where s\.farm_id = p_farm_id\s+for update/i);
 assert.match(sql,/revoke all on function public\.mazraati_reserve_rabbit_ids\(uuid,text,integer,uuid,uuid\) from public/i);
 assert.match(sql,/grant execute on function public\.mazraati_reserve_rabbit_ids\(uuid,text,integer,uuid,uuid\) to authenticated/i);
});
