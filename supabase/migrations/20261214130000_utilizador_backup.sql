-- =============================================================================
-- Utilizador só de leitura para o backup semanal (GitHub Actions).
--
-- * Criado SEM login e SEM palavra-passe: fica inativo até o administrador o
--   ativar no SQL Editor do Supabase (ver README, secção "Backup semanal").
--   A palavra-passe nunca passa por migrações, código ou conversas.
-- * Só tem SELECT: se a credencial for comprometida, não permite alterar nem
--   apagar dados.
-- * BYPASSRLS é necessário porque o pg_dump recusa ler tabelas com RLS ativo
--   quando as políticas filtrariam linhas (e estas exigem sessão 2FA).
-- * Não é concedido ao `authenticator`, logo a API (PostgREST) nunca o usa.
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'backup_leitura') then
    create role backup_leitura nologin bypassrls noinherit;
  end if;
end;
$$;

alter role backup_leitura set default_transaction_read_only = on;
alter role backup_leitura set statement_timeout = '10min';

grant usage on schema public, private, auth to backup_leitura;
grant select on all tables in schema public to backup_leitura;
grant select on all tables in schema private to backup_leitura;
grant select on all sequences in schema public, private to backup_leitura;
alter default privileges in schema public grant select on tables to backup_leitura;
alter default privileges in schema private grant select on tables to backup_leitura;
alter default privileges in schema public, private grant select on sequences to backup_leitura;

-- Conta de acesso (com 2FA): permite restaurar o mesmo utilizador, com a
-- mesma palavra-passe e o mesmo código de autenticação, num projeto novo.
grant select on auth.users, auth.identities, auth.mfa_factors to backup_leitura;
