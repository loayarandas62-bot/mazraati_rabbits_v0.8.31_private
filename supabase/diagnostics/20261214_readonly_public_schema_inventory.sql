-- READ-ONLY inventory of existing public tables and their columns.
-- This does not read row data and performs no writes or schema changes.
select
  c.table_name,
  jsonb_agg(
    jsonb_build_object(
      'column', c.column_name,
      'type', c.data_type,
      'nullable', c.is_nullable
    )
    order by c.ordinal_position
  ) as columns
from information_schema.columns c
join information_schema.tables t
  on t.table_schema = c.table_schema
 and t.table_name = c.table_name
where c.table_schema = 'public'
  and t.table_type = 'BASE TABLE'
group by c.table_name
order by c.table_name;
