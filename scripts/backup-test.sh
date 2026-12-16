#!/usr/bin/env bash
# Ensaio completo de backup + restauro em PostgreSQL local (correr como o
# utilizador `postgres`): cria uma BD com os dados de demonstração e uma conta
# com 2FA, faz o backup com o utilizador só de leitura, restaura numa BD nova e
# compara todas as tabelas registo a registo.
set -euo pipefail
cd "$(dirname "$0")/.."
ORIG="go_backup_orig_$$"
NOVA="go_backup_nova_$$"
TMP="$(mktemp -d)"
SENHA_BD="ensaio-$(openssl rand -hex 16)"
SENHA_7Z="ensaio-$(openssl rand -hex 16)"
PSQL=(psql -X -q -v ON_ERROR_STOP=1)

cleanup() {
  psql -X -q -c "alter role backup_leitura nologin password null" >/dev/null 2>&1 || true
  dropdb --if-exists "$ORIG" >/dev/null 2>&1 || true
  dropdb --if-exists "$NOVA" >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

preparar() {
  createdb "$1"
  "${PSQL[@]}" -d "$1" -f supabase/tests/00_shim_supabase.sql >/dev/null
  for f in supabase/migrations/*.sql; do "${PSQL[@]}" -d "$1" -f "$f" >/dev/null; done
}

preparar "$ORIG"
"${PSQL[@]}" -d "$ORIG" >/dev/null <<'SQL'
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000aa', 'admin@ensaio.local');
insert into auth.identities (id, user_id) values ('00000000-0000-0000-0000-0000000000ab', '00000000-0000-0000-0000-0000000000aa');
insert into auth.mfa_factors (id, user_id, secret) values ('00000000-0000-0000-0000-0000000000ac', '00000000-0000-0000-0000-0000000000aa', 'SEGREDO-TOTP');
insert into private.utilizadores_autorizados (user_id, nome) values ('00000000-0000-0000-0000-0000000000aa', 'Administrador');
SQL
"${PSQL[@]}" -d "$ORIG" -f supabase/demo/demo.sql >/dev/null

"${PSQL[@]}" -c "alter role backup_leitura login password '$SENHA_BD'" >/dev/null

echo "1. Backup com o utilizador só de leitura"
BACKUP_DB_URL="postgresql://backup_leitura:$SENHA_BD@127.0.0.1:5432/$ORIG" \
BACKUP_PASSWORD="$SENHA_7Z" BACKUP_DESTINO="$TMP" PGSSLMODE=disable \
  bash scripts/backup.sh
ARQ="$(ls "$TMP"/*.7z)"

echo "2. O ficheiro está cifrado (sem palavra-passe não se lê nem a lista de ficheiros)"
if 7z l -p"errada-$SENHA_7Z" "$ARQ" >/dev/null 2>&1; then echo "FALHA: abriu com a palavra-passe errada"; exit 1; fi
if grep -a -q 'SEGREDO-TOTP\|COPY public' "$ARQ"; then echo "FALHA: conteúdo legível"; exit 1; fi
echo "   OK"

echo "3. Restauro numa base de dados nova"
preparar "$NOVA"
RESTORE_DB_URL="postgresql:///$NOVA" BACKUP_PASSWORD="$SENHA_7Z" PGSSLMODE=disable \
  bash scripts/restaurar.sh "$ARQ"

echo "4. Restaurar por cima de dados existentes é recusado"
if RESTORE_DB_URL="postgresql:///$NOVA" BACKUP_PASSWORD="$SENHA_7Z" PGSSLMODE=disable \
  bash scripts/restaurar.sh "$ARQ" >/dev/null 2>&1; then echo "FALHA: restaurou por cima"; exit 1; fi
echo "   OK"

echo "5. Comparação registo a registo (tabelas e lucro por obra)"
assinatura() {
  "${PSQL[@]}" -d "$1" -A -t <<'SQL'
select string_agg(format('%s.%s', table_schema, table_name), ',' order by 1)
from information_schema.tables
where table_type = 'BASE TABLE' and table_schema in ('public', 'private');
SQL
}
TABELAS="$(assinatura "$ORIG")"
[ "$TABELAS" = "$(assinatura "$NOVA")" ] || { echo "FALHA: tabelas diferentes"; exit 1; }
IFS=',' read -r -a LISTA <<< "$TABELAS,auth.users,auth.identities,auth.mfa_factors"
for t in "${LISTA[@]}" public.v_obras_resumo public.v_materiais public.v_stock; do
  q="select count(*) || ':' || coalesce(md5(string_agg(x::text, '|' order by x::text)), '-') from $t x"
  a="$("${PSQL[@]}" -d "$ORIG" -A -t -c "$q")"
  b="$("${PSQL[@]}" -d "$NOVA" -A -t -c "$q")"
  if [ "$a" != "$b" ]; then echo "FALHA: $t difere ($a vs $b)"; exit 1; fi
  printf '   OK  %-36s %s registos\n' "$t" "${a%%:*}"
done

echo "6. Códigos automáticos continuam a seguir a numeração"
a="$("${PSQL[@]}" -d "$ORIG" -A -t -c "select string_agg(chave || '=' || valor, ',' order by chave) from private.contadores")"
b="$("${PSQL[@]}" -d "$NOVA" -A -t -c "select string_agg(chave || '=' || valor, ',' order by chave) from private.contadores")"
[ "$a" = "$b" ] || { echo "FALHA: contadores diferentes"; exit 1; }
echo "   OK"
echo "7. Depois do restauro a aplicação continua a criar registos (auditoria e códigos)"
"${PSQL[@]}" -d "$NOVA" -A -t >/dev/null <<'SQL'
insert into public.clientes (nome) values ('Cliente criado após restauro');
insert into public.fornecedores (nome) values ('Fornecedor criado após restauro');
insert into public.artigos (familia_id, descricao, unidade)
select id, 'Artigo criado após restauro', 'un' from public.familias where prefixo is not null order by nome limit 1;
SQL
echo "   OK"
echo "ENSAIO DE BACKUP E RESTAURO PASSOU"
