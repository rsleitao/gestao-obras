-- Contas por convite, geridas na própria app (Definições › Utilizadores).
--
-- * Um utilizador autorizado cria um convite (nome + email) e recebe um link
--   de uso único, válido 7 dias. Na BD fica só o hash SHA-256 do token.
-- * O registo no Supabase Auth só é aceite com um convite válido para esse
--   email (trigger em auth.users). A conta fica logo autorizada; o acesso aos
--   dados continua a exigir 2FA (private.autorizado()).
-- * Inserções diretas por SQL (administração, testes) não são afetadas: o
--   controlo aplica-se ao serviço de autenticação (role supabase_auth_admin),
--   que é por onde passam os registos da app e do painel do Supabase.

-- -----------------------------------------------------------------------------
-- Convites
-- -----------------------------------------------------------------------------
create table private.convites (
  id           uuid primary key default gen_random_uuid(),
  email        text not null check (email = lower(btrim(email)) and length(email) <= 254
                                    and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  nome         text not null check (length(btrim(nome)) between 1 and 100),
  token_hash   text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  criado_por   uuid references auth.users (id) on delete set null,
  criado_em    timestamptz not null default now(),
  expira_em    timestamptz not null,
  usado_em     timestamptz,
  user_id      uuid,
  cancelado_em timestamptz
);
-- No máximo um convite em aberto por email (um novo substitui o anterior).
create unique index convites_email_em_aberto on private.convites (email) where usado_em is null and cancelado_em is null;
revoke all on private.convites from public, anon, authenticated;

create trigger convites_auditoria after insert or update or delete on private.convites
  for each row execute function private.tg_auditoria();

create or replace function private.hash_token(p_token text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;
revoke all on function private.hash_token(text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Registo de segurança: novos tipos
-- -----------------------------------------------------------------------------
alter table public.eventos_seguranca drop constraint eventos_seguranca_tipo_check;
alter table public.eventos_seguranca add constraint eventos_seguranca_tipo_check check (tipo in (
  'palavra_passe_aceite', 'codigo_errado', 'entrada', 'palavra_passe_alterada', 'fator_adicionado',
  'fator_removido', 'sessao_terminada', 'outras_sessoes_terminadas',
  'convite_criado', 'convite_cancelado', 'acesso_retirado', 'acesso_reposto'
));

-- -----------------------------------------------------------------------------
-- Gestão (só utilizadores autorizados com 2FA)
-- -----------------------------------------------------------------------------

-- Cria o convite e devolve o token (mostrado uma única vez).
create or replace function public.criar_convite(p_email text, p_nome text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise exception 'Já existe uma conta com este email. Se lhe foi retirado o acesso, use "Repor acesso".' using errcode = 'P0001';
  end if;
  update private.convites c set cancelado_em = now()
   where c.email = v_email and c.usado_em is null and c.cancelado_em is null;
  insert into private.convites (email, nome, token_hash, criado_por, expira_em)
  values (v_email, btrim(coalesce(p_nome, '')), private.hash_token(v_token), (select auth.uid()), now() + interval '7 days');
  return v_token;
end;
$$;

create or replace function public.convites_em_aberto()
returns table (id uuid, email text, nome text, criado_em timestamptz, expira_em timestamptz, expirado boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  return query
    select c.id, c.email, c.nome, c.criado_em, c.expira_em, c.expira_em <= now()
      from private.convites c
     where c.usado_em is null and c.cancelado_em is null
     order by c.criado_em desc;
end;
$$;

create or replace function public.cancelar_convite(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  update private.convites c set cancelado_em = now()
   where c.id = p_id and c.usado_em is null and c.cancelado_em is null;
  return found;
end;
$$;

-- Todas as contas, com o estado do acesso.
create or replace function public.utilizadores()
returns table (user_id uuid, nome text, email text, com_acesso boolean, criado_em timestamptz,
               ultimo_acesso timestamptz, eu boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  return query
    select u.id,
           coalesce(a.nome, nullif(u.raw_user_meta_data ->> 'nome', ''), split_part(u.email, '@', 1))::text,
           u.email::text,
           a.user_id is not null,
           u.created_at,
           u.last_sign_in_at,
           u.id = (select auth.uid())
      from auth.users u
      left join private.utilizadores_autorizados a on a.user_id = u.id
     order by a.user_id is null, 2;
end;
$$;

-- Retira o acesso e termina já todas as sessões dessa pessoa.
create or replace function public.retirar_acesso(p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'Não pode retirar o seu próprio acesso.' using errcode = 'P0001';
  end if;
  delete from private.utilizadores_autorizados a where a.user_id = p_user;
  if not found then
    return false;
  end if;
  delete from auth.sessions s where s.user_id = p_user;
  return true;
end;
$$;

create or replace function public.repor_acesso(p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  insert into private.utilizadores_autorizados (user_id, nome)
  select u.id, left(coalesce(nullif(u.raw_user_meta_data ->> 'nome', ''), split_part(u.email, '@', 1)), 100)
    from auth.users u where u.id = p_user
  on conflict (user_id) do nothing;
  return found;
end;
$$;

-- -----------------------------------------------------------------------------
-- Aceitar convite (página pública /convite/<token>)
-- -----------------------------------------------------------------------------

-- Dados do convite, se for válido; nada caso contrário.
create or replace function public.ver_convite(p_token text)
returns table (email text, nome text, expira_em timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.email, c.nome, c.expira_em
    from private.convites c
   where p_token ~ '^[0-9a-f]{64}$'
     and c.token_hash = private.hash_token(p_token)
     and c.usado_em is null and c.cancelado_em is null and c.expira_em > now();
$$;

-- Gasta o convite (chamado pelo trigger de auth.users). Devolve o nome.
create or replace function private.consumir_convite(p_token text, p_email text, p_user uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_nome text;
begin
  select c.id, c.nome into v_id, v_nome
    from private.convites c
   where coalesce(p_token, '') ~ '^[0-9a-f]{64}$'
     and c.token_hash = private.hash_token(p_token)
     and c.email = lower(btrim(coalesce(p_email, '')))
     and c.usado_em is null and c.cancelado_em is null and c.expira_em > now()
   for update;
  if v_id is null then
    raise exception 'Registo só por convite válido.' using errcode = '42501';
  end if;
  update private.convites set usado_em = now(), user_id = p_user where id = v_id;
  return v_nome;
end;
$$;

-- BEFORE INSERT: valida o convite e tira o token dos metadados da conta.
-- security invoker de propósito: current_user identifica quem cria a conta.
create or replace function private.tg_auth_users_convite()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_nome text;
begin
  if current_user <> 'supabase_auth_admin' then
    return new;
  end if;
  v_nome := private.consumir_convite(new.raw_user_meta_data ->> 'convite', new.email, new.id);
  new.raw_user_meta_data := (coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'convite') || jsonb_build_object('nome', v_nome);
  return new;
end;
$$;

-- AFTER INSERT: a conta criada por convite fica autorizada.
create or replace function private.tg_auth_users_autorizar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.utilizadores_autorizados (user_id, nome)
  select new.id, c.nome from private.convites c where c.user_id = new.id
  on conflict (user_id) do nothing;
  return null;
end;
$$;

-- O serviço de autenticação volta a copiar os metadados do registo (com o
-- token, já gasto) para a conta e para auth.identities: nunca o guardar.
create or replace function private.tg_sem_token_convite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'identities' then
    if new.identity_data ? 'convite' then
      new.identity_data := new.identity_data - 'convite';
    end if;
  elsif new.raw_user_meta_data ? 'convite' then
    new.raw_user_meta_data := new.raw_user_meta_data - 'convite';
  end if;
  return new;
end;
$$;

create trigger convite_obrigatorio before insert on auth.users
  for each row execute function private.tg_auth_users_convite();
create trigger convite_autorizar after insert on auth.users
  for each row execute function private.tg_auth_users_autorizar();
create trigger convite_sem_token before update on auth.users
  for each row execute function private.tg_sem_token_convite();
create trigger convite_sem_token before insert or update on auth.identities
  for each row execute function private.tg_sem_token_convite();

-- -----------------------------------------------------------------------------
-- Permissões
-- -----------------------------------------------------------------------------
revoke all on function private.consumir_convite(text, text, uuid) from public, anon, authenticated;
revoke all on function private.tg_auth_users_convite() from public, anon, authenticated;
revoke all on function private.tg_auth_users_autorizar() from public, anon, authenticated;
revoke all on function private.tg_sem_token_convite() from public, anon, authenticated;
grant execute on function private.tg_sem_token_convite() to supabase_auth_admin;
grant usage on schema private to supabase_auth_admin;
grant execute on function private.consumir_convite(text, text, uuid) to supabase_auth_admin;
grant execute on function private.tg_auth_users_convite() to supabase_auth_admin;

revoke all on function public.criar_convite(text, text) from public, anon;
revoke all on function public.convites_em_aberto() from public, anon;
revoke all on function public.cancelar_convite(uuid) from public, anon;
revoke all on function public.utilizadores() from public, anon;
revoke all on function public.retirar_acesso(uuid) from public, anon;
revoke all on function public.repor_acesso(uuid) from public, anon;
grant execute on function public.criar_convite(text, text) to authenticated;
grant execute on function public.convites_em_aberto() to authenticated;
grant execute on function public.cancelar_convite(uuid) to authenticated;
grant execute on function public.utilizadores() to authenticated;
grant execute on function public.retirar_acesso(uuid) to authenticated;
grant execute on function public.repor_acesso(uuid) to authenticated;

revoke all on function public.ver_convite(text) from public;
grant execute on function public.ver_convite(text) to anon, authenticated;
