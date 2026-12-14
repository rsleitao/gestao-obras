#!/usr/bin/env bash
# Backup da base de dados num ficheiro .7z cifrado (AES-256, nomes incluídos).
#
# Variáveis obrigatórias:
#   BACKUP_DB_URL    ligação do utilizador só de leitura `backup_leitura`
#                    (Supabase › Connect › Session pooler), ex.:
#                    postgresql://backup_leitura.<ref>:<senha>@aws-0-<região>.pooler.supabase.com:5432/postgres
#   BACKUP_PASSWORD  palavra-passe do ficheiro .7z (guardar num gestor de palavras-passe)
# Opcionais:
#   PG_BIN           pasta do pg_dump (versão >= à do servidor)
#   BACKUP_DESTINO   pasta de saída (por omissão: ./backups)
#
# O ficheiro contém:
#   dados.sql       dados de public, private e da conta de acesso (auth, com 2FA)
#   estrutura.sql   estrutura de public e private (referência; restaurar com as migrações)
#   resumo.txt      número de registos por tabela, para validar o restauro
# Nada de sensível é escrito no output.
set -euo pipefail
umask 077

: "${BACKUP_DB_URL:?Falta BACKUP_DB_URL}"
: "${BACKUP_PASSWORD:?Falta BACKUP_PASSWORD}"
if [ "${#BACKUP_PASSWORD}" -lt 20 ]; then
  echo "BACKUP_PASSWORD tem de ter pelo menos 20 caracteres." >&2
  exit 1
fi
export PGSSLMODE="${PGSSLMODE:-require}"
export PGAPPNAME="backup-gestao-obras"

PG_DUMP="${PG_BIN:+$PG_BIN/}pg_dump"
PSQL="${PG_BIN:+$PG_BIN/}psql"
DESTINO="${BACKUP_DESTINO:-backups}"
DATA="$(date -u +%Y-%m-%d)"
ARQUIVO="$DESTINO/gestao-obras-$DATA.7z"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$DESTINO"

TABELAS=(-t 'public.*' -t 'private.*' -t auth.users -t auth.identities -t auth.mfa_factors)

# Os avisos de "circular foreign-key" (familias e materiais referem-se a si
# próprias) são esperados: o restauro desliga essas verificações durante a carga.
sem_avisos_esperados() {
  grep -v -e 'circular foreign-key' -e 'detail: familias$' -e 'detail: materiais$' \
          -e 'without using --disable-triggers' -e 'instead of a --data-only dump' >&2 || true
}

"$PG_DUMP" --dbname="$BACKUP_DB_URL" --data-only --no-owner --no-privileges \
  "${TABELAS[@]}" --file="$TMP/dados.sql" 2> >(sem_avisos_esperados)
"$PG_DUMP" --dbname="$BACKUP_DB_URL" --schema-only --no-owner \
  --schema=public --schema=private --file="$TMP/estrutura.sql"

# Contagens tiradas da própria base de dados, para validar o restauro.
"$PSQL" --dbname="$BACKUP_DB_URL" -X -q -A -t -v ON_ERROR_STOP=1 > "$TMP/resumo.txt" <<'SQL'
select 'Backup de ' || to_char(now() at time zone 'Europe/Lisbon', 'YYYY-MM-DD HH24:MI') || ' (hora de Lisboa)';
select format('%s.%s|%s', schemaname, relname,
  (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', schemaname, relname), false, true, '')))[1]::text)
from pg_stat_user_tables
where schemaname in ('public', 'private')
   or (schemaname, relname) in (('auth', 'users'), ('auth', 'identities'), ('auth', 'mfa_factors'))
order by 1;
SQL

# Verificações mínimas: o dump tem de conter as tabelas principais.
for t in public.obras public.materiais private.utilizadores_autorizados auth.users; do
  grep -q "^COPY $t " "$TMP/dados.sql" || { echo "Backup incompleto: falta $t" >&2; exit 1; }
done

rm -f "$ARQUIVO"
# -mhe=on cifra também os nomes; a palavra-passe vai por variável, não aparece no log.
7z a -t7z -mx=9 -mhe=on -p"$BACKUP_PASSWORD" "$ARQUIVO" \
  "$TMP/dados.sql" "$TMP/estrutura.sql" "$TMP/resumo.txt" >/dev/null
7z t -p"$BACKUP_PASSWORD" "$ARQUIVO" >/dev/null

echo "Backup criado: $ARQUIVO ($(du -h "$ARQUIVO" | cut -f1))"
