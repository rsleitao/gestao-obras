-- APENAS PARA TESTES LOCAIS em PostgreSQL simples.
-- Reproduz o mínimo do Supabase (roles, schema auth, auth.uid(), auth.jwt())
-- para validar as migrações sem o stack completo. Nunca aplicar em produção.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  -- Role com que o serviço de autenticação (GoTrue) escreve em auth.users.
  if not exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    create role supabase_auth_admin nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end;
$$;

create schema if not exists auth;
grant usage on schema auth to anon, authenticated, service_role, supabase_auth_admin;

create table if not exists auth.users (
  id                 uuid primary key,
  email              text,
  raw_user_meta_data jsonb,
  created_at         timestamptz default now(),
  last_sign_in_at    timestamptz
);

create table if not exists auth.identities (
  id            uuid primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  identity_data jsonb
);

create table if not exists auth.mfa_factors (
  id      uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  secret  text
);

create table if not exists auth.sessions (
  id           uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz,
  refreshed_at timestamp,
  aal          text,
  not_after    timestamptz
);

create or replace function auth.jwt()
returns jsonb
language sql
stable
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(auth.jwt() ->> 'sub', '')::uuid;
$$;

grant execute on function auth.jwt(), auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- Simula os privilégios por omissão do Supabase (que a migração depois revoga).
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
