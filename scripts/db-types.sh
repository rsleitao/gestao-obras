#!/usr/bin/env bash
# Aplica as migrações numa BD temporária e gera os tipos TypeScript.
set -euo pipefail
cd "$(dirname "$0")/.."
DB="gestao_obras_tipos_$$"
PSQL=(psql -v ON_ERROR_STOP=1 -q -X -t -A)
cleanup() { dropdb --if-exists "$DB" >/dev/null 2>&1 || true; }
trap cleanup EXIT
createdb "$DB"
"${PSQL[@]}" -d "$DB" -f supabase/tests/00_shim_supabase.sql >/dev/null
for f in supabase/migrations/*.sql; do "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null; done
"${PSQL[@]}" -d "$DB" -c "
select json_build_object(
  'columns', (
    select json_agg(json_build_object(
      'table_name', c.relname,
      'kind', c.relkind,
      'column_name', a.attname,
      'udt_name', t.typname,
      'is_nullable', not a.attnotnull,
      'has_default', a.atthasdef or a.attidentity <> '',
      'is_generated', a.attidentity = 'a'
    ) order by c.relname, a.attnum)
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_type t on t.oid = a.atttypid
    where n.nspname = 'public' and c.relkind in ('r', 'v') and a.attnum > 0 and not a.attisdropped
  ),
  'functions', (
    select coalesce(json_agg(json_build_object(
      'name', p.proname,
      'args', (select coalesce(json_agg(json_build_object('name', a.n, 'type', t.typname) order by a.o), '[]'::json)
               from unnest(p.proargnames, coalesce(p.proallargtypes, p.proargtypes::oid[]),
                           coalesce(p.proargmodes, array_fill('i'::\"char\", array[cardinality(p.proargtypes::oid[])])))
                    with ordinality as a(n, tid, modo, o)
               join pg_type t on t.oid = a.tid
               where a.modo in ('i', 'b')),
      'returns', (select typname from pg_type where oid = p.prorettype),
      'returns_table', (select json_agg(json_build_object('column_name', a.n, 'udt_name', t.typname, 'is_nullable', true) order by a.o)
               from unnest(p.proargnames, p.proallargtypes, p.proargmodes) with ordinality as a(n, tid, modo, o)
               join pg_type t on t.oid = a.tid
               where a.modo = 't')
    ) order by p.proname), '[]'::json)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
  ),
  'enums', (
    select json_object_agg(typname, labels) from (
      select t.typname, json_agg(e.enumlabel order by e.enumsortorder) as labels
      from pg_type t join pg_enum e on e.enumtypid = t.oid
      join pg_namespace n on n.oid = t.typnamespace
      where n.nspname = 'public' group by t.typname
    ) x
  )
);" | node scripts/gen-types.mjs src/lib/database.types.ts
