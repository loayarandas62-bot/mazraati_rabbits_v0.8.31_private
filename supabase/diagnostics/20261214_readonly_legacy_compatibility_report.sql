-- READ-ONLY compatibility report for the existing Project 1 schema.
-- This query does not read row contents, mutate data, or change schema.
-- It groups columns by table and highlights likely legacy membership/herd tables.

with table_columns as (
  select
    c.table_name,
    jsonb_agg(
      jsonb_build_object(
        'column', c.column_name,
        'type', c.data_type,
        'nullable', c.is_nullable
      ) order by c.ordinal_position
    ) as columns,
    bool_or(lower(c.column_name) in ('user_id','iduser_id','userid')) as has_user_id,
    bool_or(lower(c.column_name) in ('farm_id','farmid')) as has_farm_id,
    bool_or(lower(c.column_name) in ('role','farm_role','farmrole')) as has_role,
    bool_or(lower(c.column_name) in ('rabbit_number','rabbitnumber','rabbit_no')) as has_rabbit_number,
    bool_or(lower(c.column_name) in ('birth_date','birthdate')) as has_birth_date,
    bool_or(lower(c.column_name) in ('mother_number','mothernumber')) as has_mother_number
  from information_schema.columns c
  join information_schema.tables t
    on t.table_schema = c.table_schema
   and t.table_name = c.table_name
  where c.table_schema = 'public'
    and t.table_type = 'BASE TABLE'
  group by c.table_name
)
select
  table_name,
  case
    when has_rabbit_number and has_birth_date then 'legacy_rabbit_records_candidate'
    when has_user_id and has_role then 'legacy_membership_candidate'
    when has_user_id then 'user_mapping_candidate'
    else 'other'
  end as detected_purpose,
  has_user_id,
  has_farm_id,
  has_role,
  has_rabbit_number,
  has_birth_date,
  has_mother_number,
  columns
from table_columns
order by
  case
    when has_user_id and has_role then 1
    when has_rabbit_number and has_birth_date then 2
    else 3
  end,
  table_name;
