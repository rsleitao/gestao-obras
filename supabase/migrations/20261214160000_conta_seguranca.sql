-- =============================================================================
-- Segurança da conta
--
-- * Revogação imediata: uma sessão terminada (noutro dispositivo, ou por
--   "terminar sessões") deixa logo de aceder aos dados, mesmo que o token de
--   acesso ainda não tenha expirado. private.autorizado() passa a exigir que a
--   sessão do pedido ainda exista em auth.sessions, com nível aal2.
-- * public.eventos_seguranca: registo só de acrescentar (entradas, códigos 2FA
--   errados, mudança de palavra-passe, autenticadores, sessões terminadas),
--   com o IP e o navegador do pedido. Não pode ser alterado nem apagado pela
--   aplicação, por isso não tem atualizado_em.
-- * public.sessoes_ativas() / public.terminar_sessao(): ver e terminar as
--   sessões do próprio utilizador.
-- * Correção: o trigger de auditoria assumia uma coluna "id" uuid; passa a
--   aceitar a chave como argumento (concelhos usa "dico").
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Auditoria genérica (chave configurável)
-- -----------------------------------------------------------------------------
alter table public.auditoria add column registo_chave text;

create or replace function private.tg_auditoria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coluna text := coalesce(tg_argv[0], 'id');
  v_linha  jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_chave  text := v_linha ->> v_coluna;
begin
  insert into public.auditoria (tabela, registo_id, registo_chave, operacao, dados_antigos, dados_novos, utilizador_id)
  values (
    tg_table_name,
    case when v_chave ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v_chave::uuid end,
    v_chave,
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    (select auth.uid())
  );
  return null;
end;
$$;

drop trigger concelhos_auditoria on public.concelhos;
create trigger concelhos_auditoria after insert or update or delete on public.concelhos
  for each row execute function private.tg_auditoria('dico');

-- -----------------------------------------------------------------------------
-- Sessão do pedido
-- -----------------------------------------------------------------------------

-- Id da sessão do pedido (claim session_id do JWT).
create or replace function private.sessao_atual()
returns uuid
language sql
stable
set search_path = ''
as $$
  select case
    when (select auth.jwt()) ->> 'session_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then ((select auth.jwt()) ->> 'session_id')::uuid
  end;
$$;
revoke all on function private.sessao_atual() from public, anon;
grant execute on function private.sessao_atual() to authenticated;

-- Nível da sessão do pedido segundo o servidor de autenticação ('aal1' ou
-- 'aal2'); null se a sessão já não existir (terminada) ou tiver expirado.
-- O Supabase baixa a sessão para aal1 quando se remove o autenticador com que
-- ela foi confirmada; o token só reflete isso quando for renovado.
create or replace function private.nivel_sessao()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.aal::text
  from auth.sessions s
  where s.id = (select private.sessao_atual())
    and s.user_id = (select auth.uid())
    and (s.not_after is null or s.not_after > now());
$$;
revoke all on function private.nivel_sessao() from public, anon;
grant execute on function private.nivel_sessao() to authenticated;

-- A sessão do pedido ainda existe (qualquer nível).
create or replace function private.sessao_existe()
returns boolean
language sql
stable
set search_path = ''
as $$
  select (select private.nivel_sessao()) is not null;
$$;
revoke all on function private.sessao_existe() from public, anon;
grant execute on function private.sessao_existe() to authenticated;

-- Utilizador autorizado, qualquer que seja o nível da sessão (aal1 ou aal2).
create or replace function private.utilizador_autorizado()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.utilizadores_autorizados u where u.user_id = (select auth.uid())
  );
$$;
revoke all on function private.utilizador_autorizado() from public, anon;
grant execute on function private.utilizador_autorizado() to authenticated;

-- Verdadeiro só para utilizador autorizado, com 2FA (aal2) no token E na
-- sessão guardada no servidor (que ainda tem de existir).
create or replace function private.autorizado()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
     and (select private.utilizador_autorizado())
     and (select private.nivel_sessao()) = 'aal2';
$$;

-- Para a aplicação confirmar, em cada pedido, o estado real da sessão.
create or replace function public.nivel_sessao()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.nivel_sessao());
$$;
revoke all on function public.nivel_sessao() from public, anon;
grant execute on function public.nivel_sessao() to authenticated;

-- -----------------------------------------------------------------------------
-- Registo de segurança
-- -----------------------------------------------------------------------------
create table public.eventos_seguranca (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo       text not null check (tipo in (
               'palavra_passe_aceite',   -- 1.º passo do início de sessão
               'codigo_errado',          -- código 2FA errado
               'entrada',                -- início de sessão completo (2FA)
               'palavra_passe_alterada',
               'fator_adicionado',
               'fator_removido',
               'sessao_terminada',
               'outras_sessoes_terminadas'
             )),
  session_id uuid,
  ip         inet,
  navegador  text check (navegador is null or length(navegador) <= 400),
  detalhe    text check (detalhe is null or length(detalhe) <= 200),
  criado_em  timestamptz not null default now()
);
create index on public.eventos_seguranca (user_id, criado_em desc);
create index on public.eventos_seguranca (session_id);

-- Utilizador, sessão e data vêm sempre do servidor (não podem ser forjados).
-- Limita os eventos dos passos sem 2FA, para não deixar encher a tabela.
create or replace function private.tg_eventos_seguranca()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.user_id    := (select auth.uid());
  new.session_id := (select private.sessao_atual());
  new.criado_em  := now();
  if new.tipo in ('palavra_passe_aceite', 'codigo_errado') and (
    select count(*) from public.eventos_seguranca e
    where e.user_id = new.user_id
      and e.tipo in ('palavra_passe_aceite', 'codigo_errado')
      and e.criado_em > now() - interval '1 hour'
  ) >= 60 then
    return null;
  end if;
  return new;
end;
$$;

create trigger eventos_seguranca_servidor before insert on public.eventos_seguranca
  for each row execute function private.tg_eventos_seguranca();
create trigger eventos_seguranca_auditoria after insert or update or delete on public.eventos_seguranca
  for each row execute function private.tg_auditoria();

alter table public.eventos_seguranca enable row level security;
revoke all on public.eventos_seguranca from anon, public, authenticated;
grant select on public.eventos_seguranca to authenticated;
grant insert (tipo, ip, navegador, detalhe) on public.eventos_seguranca to authenticated;

create policy eventos_seguranca_leitura on public.eventos_seguranca
  for select to authenticated
  using ((select private.autorizado()) and user_id = (select auth.uid()));

-- Com 2FA: qualquer evento. Antes do 2FA (aal1): só os dois passos de entrada.
create policy eventos_seguranca_registo on public.eventos_seguranca
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (select private.autorizado())
      or (
        tipo in ('palavra_passe_aceite', 'codigo_errado')
        and (select private.utilizador_autorizado())
        and (select private.sessao_existe())
      )
    )
  );

-- -----------------------------------------------------------------------------
-- Sessões do próprio utilizador
-- -----------------------------------------------------------------------------
create or replace function public.sessoes_ativas()
returns table (
  id               uuid,
  criada_em        timestamptz,
  ultima_atividade timestamptz,
  nivel            text,
  atual            boolean,
  navegador        text,
  ip               text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id,
    s.created_at,
    greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'UTC'),
    s.aal::text,
    s.id = (select private.sessao_atual()),
    e.navegador,
    host(e.ip)
  from auth.sessions s
  left join lateral (
    select ev.navegador, ev.ip
    from public.eventos_seguranca ev
    where ev.session_id = s.id and ev.user_id = s.user_id
    order by ev.criado_em
    limit 1
  ) e on true
  where (select private.autorizado())
    and s.user_id = (select auth.uid())
    and (s.not_after is null or s.not_after > now())
  order by 3 desc;
$$;
revoke all on function public.sessoes_ativas() from public, anon;
grant execute on function public.sessoes_ativas() to authenticated;

-- Termina outra sessão do próprio utilizador (a atual termina-se com "Sair").
create or replace function public.terminar_sessao(p_sessao uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if p_sessao = (select private.sessao_atual()) then
    raise exception 'Para terminar esta sessão use "Terminar sessão".' using errcode = 'P0001';
  end if;
  delete from auth.sessions s where s.id = p_sessao and s.user_id = (select auth.uid());
  return found;
end;
$$;
revoke all on function public.terminar_sessao(uuid) from public, anon;
grant execute on function public.terminar_sessao(uuid) to authenticated;
