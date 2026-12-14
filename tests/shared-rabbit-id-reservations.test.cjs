'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const sql=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','202612110001_shared_rabbit_id_reservations.sql'),'utf8');

test('shared rabbit ID reservation migration is a single complete transaction',()=>{
 assert.equal((sql.match(/^begin;$/gmi)||[]).length,1);
 assert.equal((sql.match(/^commit;$/gmi)||[]).length,1);
 assert.match(sql,/create table if not exists public\.farm_rabbit_id_counters/i);
 assert.match(sql,/create table if not exists public\.farm_rabbit_id_reservations/i);
});

test('reservation RPC validates farm membership, prefixes, count, and request identity',()=>{
 assert.match(sql,/actor uuid := auth\.uid\(\)/);
 assert.match(sql,/where m\.farm_id = p_farm_id and m\.user_id = actor/i);
 assert.match(sql,/p_prefix not in \('M','F','B'\)/);
 assert.match(sql,/p_count < 1 or p_count > 1000/);
 assert.match(sql,/p_device_id is null or p_reservation_id is null/);
 assert.match(sql,/existing\.actor_id <> actor/);
 assert.match(sql,/existing\.device_id <> p_device_id/);
 assert.match(sql,/existing\.prefix <> p_prefix/);
 assert.match(sql,/existing\.requested_count <> p_count/);
 assert.match(sql,/p_farm_id,p_reservation_id,actor,p_device_id,p_prefix/);
});

test('reservation allocation is serialized per farm and retries return the original range',()=>{
 assert.match(sql,/from public\.farm_state s\s+where s\.farm_id = p_farm_id\s+for update/i);
 assert.match(sql,/where r\.farm_id = p_farm_id and r\.reservation_id = p_reservation_id/i);
 assert.match(sql,/'duplicate', true[\s\S]*?'first_number', existing\.first_number/);
 assert.match(sql,/greatest\(public\.farm_rabbit_id_counters\.next_number,excluded\.next_number\)/);
 assert.match(sql,/check \(last_number - first_number \+ 1 = requested_count\)/);
});

test('legacy ID extraction bounds numeric casts and ignores malformed or overflowing IDs',()=>{
 assert.ok(sql.includes("when (r->>'id') ~ ('^'||p_prefix||'[0-9]+
 assert.match(sql,/length\(substring\(r->>'id' from length\(p_prefix\)\+1\)\) <= 19/);
 assert.match(sql,/substring\(r->>'id' from length\(p_prefix\)\+1\)::numeric\s+<= 9223372036854775807/);
 assert.match(sql,/then substring\(r->>'id' from length\(p_prefix\)\+1\)::numeric/);
 assert.match(sql,/else null\s+end\s+else null\s+end\s+else null\s+end/is);
 assert.match(sql,/initial_next numeric/);\n assert.match(sql,/initial_next > 9223372036854775807 - p_count/);\n assert.match(sql,/first_id > 9223372036854775807 - p_count/);
});

test('reservation tables and RPC are not directly exposed to anonymous or authenticated table access',()=>{
 assert.match(sql,/alter table public\.farm_rabbit_id_counters enable row level security/i);
 assert.match(sql,/alter table public\.farm_rabbit_id_reservations enable row level security/i);
 assert.match(sql,/revoke all on public\.farm_rabbit_id_counters,[\s\S]*from anon, authenticated/i);
 assert.match(sql,/revoke all on function public\.mazraati_reserve_rabbit_ids\(uuid,text,integer,uuid,uuid\) from public/i);
 assert.match(sql,/grant execute on function public\.mazraati_reserve_rabbit_ids\(uuid,text,integer,uuid,uuid\) to authenticated/i);
});
) then"));
 assert.match(sql,/length\(substring\(r->>'id' from length\(p_prefix\)\+1\)\) <= 19/);
 assert.match(sql,/substring\(r->>'id' from length\(p_prefix\)\+1\)::numeric\s+<= 9223372036854775807/);
 assert.match(sql,/then substring\(r->>'id' from length\(p_prefix\)\+1\)::bigint/);
 assert.match(sql,/else null\s+end\s+else null\s+end\s+else null\s+end/is);
 assert.doesNotMatch(sql,/max\(substring\(r->>'id' from length\(p_prefix\)\+1\)::bigint\)/i);
});

test('reservation tables and RPC are not directly exposed to anonymous or authenticated table access',()=>{
 assert.match(sql,/alter table public\.farm_rabbit_id_counters enable row level security/i);
 assert.match(sql,/alter table public\.farm_rabbit_id_reservations enable row level security/i);
 assert.match(sql,/revoke all on public\.farm_rabbit_id_counters,[\s\S]*from anon, authenticated/i);
 assert.match(sql,/revoke all on function public\.mazraati_reserve_rabbit_ids\(uuid,text,integer,uuid,uuid\) from public/i);
 assert.match(sql,/grant execute on function public\.mazraati_reserve_rabbit_ids\(uuid,text,integer,uuid,uuid\) to authenticated/i);
});
