#!/usr/bin/env bash
# Cria uma base de dados descartável, aplica as migrações e corre os testes.
set -euo pipefail
DB="gestao_obras_teste_$$"
PSQL=(psql -v ON_ERROR_STOP=1 -q -X -t)
cd "$(dirname "$0")/.."
cleanup() { dropdb --if-exists "$DB" >/dev/null 2>&1 || true; }
trap cleanup EXIT
createdb "$DB"
"${PSQL[@]}" -d "$DB" -f supabase/tests/00_shim_supabase.sql >/dev/null
for f in supabase/migrations/*.sql; do
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null
done
"${PSQL[@]}" -d "$DB" -f supabase/tests/10_testes.sql
