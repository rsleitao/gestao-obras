#!/usr/bin/env bash
# Restaura um backup (.7z criado por scripts/backup.sh) numa base de dados VAZIA
# que já tenha as migrações aplicadas (supabase/migrations, por ordem).
#
# Uso:
#   RESTORE_DB_URL='postgresql://postgres.<ref>:<senha>@...pooler.supabase.com:5432/postgres' \
#   BACKUP_PASSWORD='...' bash scripts/restaurar.sh gestao-obras-AAAA-MM-DD.7z
#
# Tudo corre numa única transação: ou fica tudo restaurado, ou nada muda.
# No fim compara o número de registos com o resumo guardado no backup.
set -euo pipefail
umask 077

ARQUIVO="${1:?Uso: restaurar.sh <ficheiro.7z>}"
: "${RESTORE_DB_URL:?Falta RESTORE_DB_URL}"
: "${BACKUP_PASSWORD:?Falta BACKUP_PASSWORD}"
export PGSSLMODE="${PGSSLMODE:-require}"
PSQL=("${PG_BIN:+$PG_BIN/}psql" --dbname="$RESTORE_DB_URL" -X -q -v ON_ERROR_STOP=1)

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
7z x -p"$BACKUP_PASSWORD" -o"$TMP" "$ARQUIVO" >/dev/null

existentes="$("${PSQL[@]}" -A -t -c \
  "select (select count(*) from public.obras) + (select count(*) from public.artigos) + (select count(*) from private.utilizadores_autorizados)")"
if [ "$existentes" != "0" ]; then
  echo "A base de dados de destino já tem dados. Restaure só numa base de dados nova, com as migrações aplicadas." >&2
  exit 1
fi

# Tabelas que as próprias migrações preenchem (definições por omissão, concelhos,
# contador dos códigos de fornecedor):
# se o backup as tiver, as linhas do backup substituem as das migrações; se for
# um backup anterior a essa migração, ficam as das migrações.
SEMEADAS=(public.definicoes public.concelhos private.contadores)
LIMPAR=()
for t in "${SEMEADAS[@]}"; do
  if grep -q "^COPY $t " "$TMP/dados.sql"; then LIMPAR+=(-c "delete from $t"); fi
done

# session_replication_role = replica: não dispara triggers (auditoria, códigos
# automáticos, recálculos) nem valida chaves estrangeiras durante a carga,
# para os dados ficarem exatamente iguais ao original.
"${PSQL[@]}" --single-transaction \
  -c "set session_replication_role = replica" \
  "${LIMPAR[@]}" \
  -f "$TMP/dados.sql" \
  -c "insert into public.definicoes (unica) select true where not exists (select 1 from public.definicoes)" >/dev/null

falhas=0
while IFS='|' read -r tabela esperado; do
  [ -n "$esperado" ] || continue
  obtido="$("${PSQL[@]}" -A -t -c "select count(*) from $tabela")"
  if [ "$obtido" = "$esperado" ]; then
    printf '  OK     %-36s %s\n' "$tabela" "$obtido"
  else
    printf '  FALHA  %-36s %s (esperado %s)\n' "$tabela" "$obtido" "$esperado"
    falhas=1
  fi
done < <(tail -n +2 "$TMP/resumo.txt")

head -n 1 "$TMP/resumo.txt"
if [ "$falhas" -ne 0 ]; then
  echo "Restauro com diferenças nas contagens." >&2
  exit 1
fi
echo "Restauro concluído e verificado."
