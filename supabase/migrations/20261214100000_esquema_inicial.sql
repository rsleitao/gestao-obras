-- =============================================================================
-- Gestão de Obras — esquema inicial
--
-- Princípios:
--   * Todas as tabelas expostas têm RLS ativo. Só utilizadores autorizados e
--     autenticados com 2FA (aal2) acedem a dados.
--   * Valores monetários sem IVA. Quantidades numeric(14,3), preços numeric(14,4).
--   * Integridade garantida na base de dados (constraints + triggers), não só
--     na aplicação.
--   * Todas as alterações ficam registadas em public.auditoria.
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Autorização
-- -----------------------------------------------------------------------------

-- Lista de utilizadores com acesso. Gerida apenas via SQL (dashboard Supabase).
create table private.utilizadores_autorizados (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  nome      text not null,
  criado_em timestamptz not null default now()
);
revoke all on private.utilizadores_autorizados from public, anon, authenticated;

-- Verdadeiro só para utilizador autorizado com sessão 2FA (aal2).
create or replace function private.autorizado()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
     and exists (
       select 1
       from private.utilizadores_autorizados u
       where u.user_id = (select auth.uid())
     );
$$;
revoke all on function private.autorizado() from public, anon;
grant execute on function private.autorizado() to authenticated;

-- -----------------------------------------------------------------------------
-- Utilitários
-- -----------------------------------------------------------------------------

create table private.contadores (
  chave text primary key,
  valor bigint not null
);
revoke all on private.contadores from public, anon, authenticated;

create or replace function private.proximo_numero(p_chave text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v bigint;
begin
  insert into private.contadores as c (chave, valor)
  values (p_chave, 1)
  on conflict (chave) do update set valor = c.valor + 1
  returning c.valor into v;
  return v;
end;
$$;
revoke all on function private.proximo_numero(text) from public, anon, authenticated;

create or replace function private.tg_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- NIF português (9 dígitos + dígito de controlo) ou NIF estrangeiro com
-- prefixo de país (ex.: ES B12345678).
create or replace function private.nif_valido(p_nif text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  soma int := 0;
  controlo int;
begin
  if p_nif is null then
    return true;
  end if;
  if p_nif ~ '^[0-9]{9}$' then
    for i in 1..8 loop
      soma := soma + substr(p_nif, i, 1)::int * (10 - i);
    end loop;
    controlo := 11 - (soma % 11);
    if controlo >= 10 then
      controlo := 0;
    end if;
    return controlo = substr(p_nif, 9, 1)::int;
  end if;
  return p_nif ~ '^[A-Z]{2}[A-Z0-9]{2,13}$' and p_nif !~ '^PT';
end;
$$;
grant execute on function private.nif_valido(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------

create type public.obra_estado as enum ('orcamento', 'em_curso', 'concluida', 'cancelada');
create type public.custo_tipo as enum ('mao_obra', 'deslocacao', 'subempreitada', 'outro');

-- -----------------------------------------------------------------------------
-- Fornecedores e clientes
-- -----------------------------------------------------------------------------

create table public.fornecedores (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null check (length(btrim(nome)) between 1 and 200),
  nif           text unique check (private.nif_valido(nif)),
  email         text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  telefone      text check (telefone is null or telefone ~ '^[0-9 +()-]{6,20}$'),
  morada        text check (morada is null or length(morada) <= 300),
  codigo_postal text check (codigo_postal is null or codigo_postal ~ '^[0-9]{4}-[0-9]{3}$'),
  localidade    text check (localidade is null or length(localidade) <= 100),
  notas         text check (notas is null or length(notas) <= 2000),
  arquivado     boolean not null default false,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.clientes (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null check (length(btrim(nome)) between 1 and 200),
  nif           text unique check (private.nif_valido(nif)),
  email         text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  telefone      text check (telefone is null or telefone ~ '^[0-9 +()-]{6,20}$'),
  morada        text check (morada is null or length(morada) <= 300),
  codigo_postal text check (codigo_postal is null or codigo_postal ~ '^[0-9]{4}-[0-9]{3}$'),
  localidade    text check (localidade is null or length(localidade) <= 100),
  notas         text check (notas is null or length(notas) <= 2000),
  arquivado     boolean not null default false,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Famílias (hierarquia) e artigos
-- -----------------------------------------------------------------------------

create table public.familias (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null check (length(btrim(nome)) between 1 and 100),
  prefixo         text check (prefixo is null or prefixo ~ '^[A-Z]{2,5}$'),
  familia_pai_id  uuid references public.familias (id) on delete restrict,
  arquivado       boolean not null default false,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  constraint familias_nome_unico unique nulls not distinct (familia_pai_id, nome),
  constraint familias_nao_auto_pai check (familia_pai_id is distinct from id)
);
create index on public.familias (familia_pai_id);

-- Impede ciclos na hierarquia.
create or replace function private.tg_familias_sem_ciclos()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  atual uuid := new.familia_pai_id;
  passos int := 0;
begin
  while atual is not null loop
    if atual = new.id then
      raise exception 'A família não pode ser descendente de si própria.'
        using errcode = 'check_violation';
    end if;
    passos := passos + 1;
    if passos > 50 then
      raise exception 'Hierarquia de famílias demasiado profunda.'
        using errcode = 'check_violation';
    end if;
    select f.familia_pai_id into atual from public.familias f where f.id = atual;
  end loop;
  return new;
end;
$$;

create trigger familias_sem_ciclos
  before insert or update of familia_pai_id on public.familias
  for each row execute function private.tg_familias_sem_ciclos();

create table public.artigos (
  id                    uuid primary key default gen_random_uuid(),
  codigo                text not null default '' unique check (codigo ~ '^[A-Z0-9][A-Z0-9._-]{1,29}$'),  -- '' => gerado
  descricao             text not null check (length(btrim(descricao)) between 1 and 300),
  familia_id            uuid references public.familias (id) on delete restrict,
  unidade               text not null default 'un'
                          check (unidade in ('un', 'm', 'm2', 'm3', 'kg', 'l', 'cx', 'rolo', 'par', 'conj')),
  iva_taxa              numeric(5, 2) not null default 23 check (iva_taxa between 0 and 100),
  preco_venda_habitual  numeric(14, 4) check (preco_venda_habitual >= 0),
  notas                 text check (notas is null or length(notas) <= 2000),
  arquivado             boolean not null default false,
  criado_em             timestamptz not null default now(),
  atualizado_em         timestamptz not null default now()
);
create index on public.artigos (familia_id);

-- Gera o código interno: <PREFIXO>-0001. O prefixo vem da família (ou da
-- família ascendente mais próxima com prefixo); por omissão "ART".
create or replace function private.tg_artigos_codigo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefixo text;
  v_familia uuid := new.familia_id;
  v_codigo  text;
  passos int := 0;
begin
  if new.codigo is not null and btrim(new.codigo) <> '' then
    new.codigo := upper(btrim(new.codigo));
    return new;
  end if;

  while v_familia is not null and v_prefixo is null and passos < 50 loop
    select f.prefixo, f.familia_pai_id into v_prefixo, v_familia
    from public.familias f where f.id = v_familia;
    passos := passos + 1;
  end loop;
  v_prefixo := coalesce(v_prefixo, 'ART');

  loop
    v_codigo := v_prefixo || '-' || lpad(private.proximo_numero('artigo:' || v_prefixo)::text, 4, '0');
    exit when not exists (select 1 from public.artigos a where a.codigo = v_codigo);
  end loop;
  new.codigo := v_codigo;
  return new;
end;
$$;

create trigger artigos_codigo
  before insert on public.artigos
  for each row execute function private.tg_artigos_codigo();

-- Referência que cada fornecedor usa para o nosso artigo.
create table public.artigo_referencias (
  id            uuid primary key default gen_random_uuid(),
  artigo_id     uuid not null references public.artigos (id) on delete cascade,
  fornecedor_id uuid not null references public.fornecedores (id) on delete restrict,
  referencia    text not null check (length(btrim(referencia)) between 1 and 60),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint artigo_referencias_unica unique (fornecedor_id, referencia)
);
create index on public.artigo_referencias (artigo_id);

-- -----------------------------------------------------------------------------
-- Obras
-- -----------------------------------------------------------------------------

create table public.obras (
  id            uuid primary key default gen_random_uuid(),
  codigo        text not null default '' unique,  -- '' => gerado (AAAA-NNN)
  nome          text not null check (length(btrim(nome)) between 1 and 200),
  cliente_id    uuid not null references public.clientes (id) on delete restrict,
  morada        text check (morada is null or length(morada) <= 300),
  localidade    text check (localidade is null or length(localidade) <= 100),
  estado        public.obra_estado not null default 'em_curso',
  data_inicio   date,
  data_fim      date,
  notas         text check (notas is null or length(notas) <= 4000),
  arquivado     boolean not null default false,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint obras_datas check (data_fim is null or data_inicio is null or data_fim >= data_inicio)
);
create index on public.obras (cliente_id);
create index on public.obras (estado);

-- Código da obra: AAAA-NNN (sequência anual).
create or replace function private.tg_obras_codigo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ano text := to_char(coalesce(new.data_inicio, current_date), 'YYYY');
  v_codigo text;
begin
  if new.codigo is not null and btrim(new.codigo) <> '' then
    new.codigo := upper(btrim(new.codigo));
    return new;
  end if;
  loop
    v_codigo := v_ano || '-' || lpad(private.proximo_numero('obra:' || v_ano)::text, 3, '0');
    exit when not exists (select 1 from public.obras o where o.codigo = v_codigo);
  end loop;
  new.codigo := v_codigo;
  return new;
end;
$$;

create trigger obras_codigo
  before insert on public.obras
  for each row execute function private.tg_obras_codigo();

-- -----------------------------------------------------------------------------
-- Compras (cabeçalho) e materiais (linhas afetas a uma obra)
-- -----------------------------------------------------------------------------

create table public.compras (
  id            uuid primary key default gen_random_uuid(),
  fornecedor_id uuid not null references public.fornecedores (id) on delete restrict,
  data          date not null default current_date,
  documento     text check (documento is null or length(btrim(documento)) between 1 and 60),
  notas         text check (notas is null or length(notas) <= 2000),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint compras_documento_unico unique (fornecedor_id, documento)
);
create index on public.compras (data);

-- Cada linha é um lote de material numa obra. Tem origem numa compra
-- (compra_id) OU numa sobra transferida de outra obra (origem_material_id).
create table public.materiais (
  id                    uuid primary key default gen_random_uuid(),
  obra_id               uuid not null references public.obras (id) on delete restrict,
  artigo_id             uuid not null references public.artigos (id) on delete restrict,
  compra_id             uuid references public.compras (id) on delete cascade,
  origem_material_id    uuid references public.materiais (id) on delete restrict,
  raiz_material_id      uuid references public.materiais (id) on delete restrict,
  quantidade            numeric(14, 3) not null check (quantidade > 0),
  custo_unitario        numeric(14, 4) not null check (custo_unitario >= 0),
  desconto_pct          numeric(5, 2) not null default 0 check (desconto_pct between 0 and 100),
  preco_venda_unitario  numeric(14, 4) check (preco_venda_unitario >= 0),
  notas                 text check (notas is null or length(notas) <= 1000),
  criado_em             timestamptz not null default now(),
  atualizado_em         timestamptz not null default now(),
  constraint materiais_origem_unica check ((compra_id is null) <> (origem_material_id is null))
);
create index on public.materiais (obra_id);
create index on public.materiais (artigo_id);
create index on public.materiais (compra_id);
create index on public.materiais (origem_material_id);
create index on public.materiais (raiz_material_id);

-- Sobras: parte de um lote que não foi usada na obra. Ou passa para outra
-- obra (destino_obra_id) ou é uma "outra saída" (destino nulo). Interno.
create table public.sobras (
  id                         uuid primary key default gen_random_uuid(),
  material_origem_id         uuid not null references public.materiais (id) on delete restrict,
  quantidade                 numeric(14, 3) not null check (quantidade > 0),
  data                       date not null default current_date,
  destino_obra_id            uuid references public.obras (id) on delete restrict,
  material_destino_id        uuid unique references public.materiais (id) on delete restrict,
  valor_recuperado_unitario  numeric(14, 4) check (valor_recuperado_unitario >= 0),
  motivo                     text check (motivo is null or length(motivo) <= 500),
  criado_em                  timestamptz not null default now(),
  atualizado_em              timestamptz not null default now(),
  constraint sobras_destino_coerente check ((destino_obra_id is null) = (material_destino_id is null)),
  constraint sobras_valor_so_outra_saida check (destino_obra_id is null or valor_recuperado_unitario is null)
);
create index on public.sobras (material_origem_id);
create index on public.sobras (destino_obra_id);

-- Regras dos materiais.
create or replace function private.tg_materiais_regras()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_origem public.materiais%rowtype;
  v_total_sobras numeric;
  v_obra_arquivada boolean;
  v_interno boolean := pg_trigger_depth() > 1;  -- chamado a partir de outro trigger
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.sobras s where s.material_destino_id = old.id) then
      raise exception 'Este material veio de uma sobra. Anule a sobra na obra de origem.'
        using errcode = 'check_violation';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if new.origem_material_id is not null then
      if not v_interno then
        raise exception 'Materiais transferidos só podem ser criados através de uma sobra.'
          using errcode = 'insufficient_privilege';
      end if;
      select * into v_origem from public.materiais m where m.id = new.origem_material_id;
      new.raiz_material_id := coalesce(v_origem.raiz_material_id, v_origem.id);
      new.artigo_id := v_origem.artigo_id;
    else
      new.raiz_material_id := null;
    end if;
  end if;

  if tg_op = 'UPDATE' then
    if new.compra_id is distinct from old.compra_id
       or new.origem_material_id is distinct from old.origem_material_id
       or new.raiz_material_id is distinct from old.raiz_material_id then
      raise exception 'A origem de um material não pode ser alterada.'
        using errcode = 'check_violation';
    end if;

    if old.origem_material_id is not null and not v_interno
       and (new.obra_id <> old.obra_id
            or new.artigo_id <> old.artigo_id
            or new.quantidade <> old.quantidade
            or new.custo_unitario <> old.custo_unitario
            or new.desconto_pct <> old.desconto_pct) then
      raise exception 'Material transferido: só o preço de venda e as notas podem ser alterados aqui.'
        using errcode = 'check_violation';
    end if;

    if exists (select 1 from public.sobras s where s.material_origem_id = old.id) then
      if new.obra_id <> old.obra_id or new.artigo_id <> old.artigo_id then
        raise exception 'Este material tem sobras registadas: anule-as antes de mudar a obra ou o artigo.'
          using errcode = 'check_violation';
      end if;
      select coalesce(sum(s.quantidade), 0) into v_total_sobras
      from public.sobras s where s.material_origem_id = old.id;
      if new.quantidade < v_total_sobras then
        raise exception 'A quantidade (%) não pode ser inferior às sobras já registadas (%).',
          new.quantidade, v_total_sobras
          using errcode = 'check_violation';
      end if;
    end if;
  end if;

  if tg_op = 'INSERT' or new.obra_id <> old.obra_id then
    select o.arquivado into v_obra_arquivada from public.obras o where o.id = new.obra_id;
    if v_obra_arquivada then
      raise exception 'Não é possível adicionar material a uma obra arquivada.'
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

create trigger materiais_regras
  before insert or update or delete on public.materiais
  for each row execute function private.tg_materiais_regras();

-- Se o custo de um lote muda, os lotes transferidos a partir dele herdam o
-- novo custo efetivo.
create or replace function private.tg_materiais_propagar_custo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.custo_unitario <> old.custo_unitario or new.desconto_pct <> old.desconto_pct then
    update public.materiais m
       set custo_unitario = round(new.custo_unitario * (1 - new.desconto_pct / 100), 4),
           desconto_pct = 0
     where m.origem_material_id = new.id;
  end if;
  return null;
end;
$$;

create trigger materiais_propagar_custo
  after update of custo_unitario, desconto_pct on public.materiais
  for each row execute function private.tg_materiais_propagar_custo();

-- Regras das sobras: valida quantidades e cria/atualiza/remove o lote de
-- destino quando a sobra passa para outra obra.
create or replace function private.tg_sobras_antes()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_origem public.materiais%rowtype;
  v_ja_registado numeric;
  v_destino_arquivada boolean;
begin
  if tg_op = 'UPDATE' then
    if new.material_origem_id <> old.material_origem_id
       or new.destino_obra_id is distinct from old.destino_obra_id
       or new.material_destino_id is distinct from old.material_destino_id then
      raise exception 'Para mudar a origem ou o destino de uma sobra, anule-a e registe-a de novo.'
        using errcode = 'check_violation';
    end if;
  end if;

  -- Bloqueia o lote de origem para evitar registos concorrentes.
  select * into v_origem from public.materiais m where m.id = new.material_origem_id for update;
  if not found then
    raise exception 'Material de origem inexistente.' using errcode = 'foreign_key_violation';
  end if;

  select coalesce(sum(s.quantidade), 0) into v_ja_registado
  from public.sobras s
  where s.material_origem_id = new.material_origem_id
    and (tg_op = 'INSERT' or s.id <> old.id);

  if v_ja_registado + new.quantidade > v_origem.quantidade then
    raise exception 'Quantidade de sobra (%) superior à disponível (%).',
      new.quantidade, v_origem.quantidade - v_ja_registado
      using errcode = 'check_violation';
  end if;

  if new.destino_obra_id is not null then
    if new.destino_obra_id = v_origem.obra_id then
      raise exception 'A obra de destino tem de ser diferente da obra de origem.'
        using errcode = 'check_violation';
    end if;
    select o.arquivado into v_destino_arquivada from public.obras o where o.id = new.destino_obra_id;
    if v_destino_arquivada then
      raise exception 'A obra de destino está arquivada.' using errcode = 'check_violation';
    end if;

    if tg_op = 'INSERT' then
      insert into public.materiais (
        obra_id, artigo_id, origem_material_id, quantidade, custo_unitario, desconto_pct,
        preco_venda_unitario, notas
      ) values (
        new.destino_obra_id, v_origem.artigo_id, v_origem.id, new.quantidade,
        round(v_origem.custo_unitario * (1 - v_origem.desconto_pct / 100), 4), 0,
        null, 'Sobra transferida'
      )
      returning id into new.material_destino_id;
    elsif new.quantidade <> old.quantidade then
      update public.materiais m set quantidade = new.quantidade where m.id = new.material_destino_id;
    end if;
  else
    new.material_destino_id := null;
  end if;

  return new;
end;
$$;

create trigger sobras_antes
  before insert or update on public.sobras
  for each row execute function private.tg_sobras_antes();

create or replace function private.tg_sobras_depois_apagar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.material_destino_id is not null then
    delete from public.materiais m where m.id = old.material_destino_id;
  end if;
  return null;
end;
$$;

create trigger sobras_depois_apagar
  after delete on public.sobras
  for each row execute function private.tg_sobras_depois_apagar();

-- -----------------------------------------------------------------------------
-- Outros custos da obra (mão de obra, deslocações, subempreitadas, ...)
-- -----------------------------------------------------------------------------

create table public.obra_custos (
  id                    uuid primary key default gen_random_uuid(),
  obra_id               uuid not null references public.obras (id) on delete restrict,
  tipo                  public.custo_tipo not null,
  descricao             text not null check (length(btrim(descricao)) between 1 and 300),
  data                  date not null default current_date,
  quantidade            numeric(14, 3) not null default 1 check (quantidade > 0),
  unidade               text not null default 'un'
                          check (unidade in ('un', 'h', 'dia', 'km', 'viagem', 'servico')),
  custo_unitario        numeric(14, 4) not null check (custo_unitario >= 0),
  preco_venda_unitario  numeric(14, 4) check (preco_venda_unitario >= 0),
  fornecedor_id         uuid references public.fornecedores (id) on delete restrict,
  notas                 text check (notas is null or length(notas) <= 1000),
  criado_em             timestamptz not null default now(),
  atualizado_em         timestamptz not null default now()
);
create index on public.obra_custos (obra_id);
create index on public.obra_custos (fornecedor_id);

-- -----------------------------------------------------------------------------
-- Auditoria
-- -----------------------------------------------------------------------------

create table public.auditoria (
  id            bigint generated always as identity primary key,
  tabela        text not null,
  registo_id    uuid,
  operacao      text not null check (operacao in ('INSERT', 'UPDATE', 'DELETE')),
  dados_antigos jsonb,
  dados_novos   jsonb,
  utilizador_id uuid,
  em            timestamptz not null default now()
);
create index on public.auditoria (tabela, registo_id);
create index on public.auditoria (em);

create or replace function private.tg_auditoria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.auditoria (tabela, registo_id, operacao, dados_antigos, dados_novos, utilizador_id)
  values (
    tg_table_name,
    case when tg_op = 'DELETE' then old.id else new.id end,
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    (select auth.uid())
  );
  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- Triggers comuns (atualizado_em + auditoria)
-- -----------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'fornecedores', 'clientes', 'familias', 'artigos', 'artigo_referencias',
    'obras', 'compras', 'materiais', 'sobras', 'obra_custos'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.tg_atualizado_em()',
      t || '_atualizado_em', t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function private.tg_auditoria()',
      t || '_auditoria', t);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Vistas de cálculo (security_invoker: respeitam o RLS de quem consulta)
-- -----------------------------------------------------------------------------

create view public.v_materiais
with (security_invoker = true)
as
select
  m.id,
  m.obra_id,
  m.artigo_id,
  a.codigo                                              as artigo_codigo,
  a.descricao                                           as artigo_descricao,
  a.unidade                                             as artigo_unidade,
  m.compra_id,
  coalesce(m.compra_id, raiz.compra_id)                 as compra_raiz_id,
  c.data                                                as compra_data,
  c.documento                                           as compra_documento,
  f.id                                                  as fornecedor_id,
  f.nome                                                as fornecedor_nome,
  m.origem_material_id,
  origem_obra.id                                        as origem_obra_id,
  origem_obra.codigo                                    as origem_obra_codigo,
  m.quantidade,
  m.custo_unitario,
  m.desconto_pct,
  round(m.custo_unitario * (1 - m.desconto_pct / 100), 4)                        as custo_efetivo_unitario,
  m.preco_venda_unitario,
  coalesce(s.qtd_sobras, 0)                                                      as quantidade_sobras,
  m.quantidade - coalesce(s.qtd_sobras, 0)                                       as quantidade_usada,
  round((m.quantidade - coalesce(s.qtd_sobras, 0))
        * m.custo_unitario * (1 - m.desconto_pct / 100), 2)                       as custo_total,
  round((m.quantidade - coalesce(s.qtd_sobras, 0))
        * coalesce(m.preco_venda_unitario, 0), 2)                                 as venda_total,
  m.notas,
  m.criado_em,
  m.atualizado_em
from public.materiais m
join public.artigos a on a.id = m.artigo_id
left join public.materiais raiz on raiz.id = m.raiz_material_id
left join public.compras c on c.id = coalesce(m.compra_id, raiz.compra_id)
left join public.fornecedores f on f.id = c.fornecedor_id
left join public.materiais origem on origem.id = m.origem_material_id
left join public.obras origem_obra on origem_obra.id = origem.obra_id
left join lateral (
  select sum(x.quantidade) as qtd_sobras
  from public.sobras x
  where x.material_origem_id = m.id
) s on true;

create view public.v_sobras
with (security_invoker = true)
as
select
  s.id,
  s.material_origem_id,
  mo.obra_id                                          as origem_obra_id,
  oo.codigo                                           as origem_obra_codigo,
  oo.nome                                             as origem_obra_nome,
  mo.artigo_id,
  a.codigo                                            as artigo_codigo,
  a.descricao                                         as artigo_descricao,
  a.unidade                                           as artigo_unidade,
  s.quantidade,
  round(mo.custo_unitario * (1 - mo.desconto_pct / 100), 4)                     as custo_efetivo_unitario,
  round(s.quantidade * mo.custo_unitario * (1 - mo.desconto_pct / 100), 2)      as custo_total,
  s.data,
  s.destino_obra_id,
  od.codigo                                           as destino_obra_codigo,
  od.nome                                             as destino_obra_nome,
  s.material_destino_id,
  s.valor_recuperado_unitario,
  round(s.quantidade * coalesce(s.valor_recuperado_unitario, 0), 2)              as valor_recuperado_total,
  s.motivo,
  s.criado_em
from public.sobras s
join public.materiais mo on mo.id = s.material_origem_id
join public.obras oo on oo.id = mo.obra_id
join public.artigos a on a.id = mo.artigo_id
left join public.obras od on od.id = s.destino_obra_id;

create view public.v_obras_resumo
with (security_invoker = true)
as
with mat as (
  select
    vm.obra_id,
    sum(vm.custo_total)                                                          as custo,
    sum(vm.venda_total)                                                          as venda,
    count(*) filter (where vm.preco_venda_unitario is null and vm.quantidade_usada > 0) as sem_preco
  from public.v_materiais vm
  group by vm.obra_id
),
oc as (
  select
    c.obra_id,
    sum(round(c.quantidade * c.custo_unitario, 2))                               as custo,
    sum(round(c.quantidade * coalesce(c.preco_venda_unitario, 0), 2))            as venda,
    count(*) filter (where c.preco_venda_unitario is null)                       as sem_preco
  from public.obra_custos c
  group by c.obra_id
),
saidas as (
  select
    vs.origem_obra_id                                                           as obra_id,
    sum(vs.custo_total)                                                          as custo,
    sum(vs.valor_recuperado_total)                                               as recuperado
  from public.v_sobras vs
  where vs.destino_obra_id is null
  group by vs.origem_obra_id
)
select
  o.id,
  o.codigo,
  o.nome,
  o.cliente_id,
  cl.nome                                                   as cliente_nome,
  o.estado,
  o.data_inicio,
  o.data_fim,
  o.arquivado,
  coalesce(mat.custo, 0)                                    as custo_materiais,
  coalesce(mat.venda, 0)                                    as venda_materiais,
  coalesce(oc.custo, 0)                                     as custo_outros,
  coalesce(oc.venda, 0)                                     as venda_outros,
  coalesce(mat.custo, 0) + coalesce(oc.custo, 0)            as custo_total,
  coalesce(mat.venda, 0) + coalesce(oc.venda, 0)            as venda_total,
  (coalesce(mat.venda, 0) + coalesce(oc.venda, 0))
    - (coalesce(mat.custo, 0) + coalesce(oc.custo, 0))      as lucro,
  case
    when coalesce(mat.venda, 0) + coalesce(oc.venda, 0) > 0 then
      round(((coalesce(mat.venda, 0) + coalesce(oc.venda, 0))
             - (coalesce(mat.custo, 0) + coalesce(oc.custo, 0)))
            / (coalesce(mat.venda, 0) + coalesce(oc.venda, 0)) * 100, 1)
  end                                                       as margem_pct,
  coalesce(saidas.custo, 0)                                 as custo_outras_saidas,
  coalesce(saidas.recuperado, 0)                            as valor_recuperado_outras_saidas,
  coalesce(mat.sem_preco, 0) + coalesce(oc.sem_preco, 0)    as linhas_sem_preco
from public.obras o
join public.clientes cl on cl.id = o.cliente_id
left join mat on mat.obra_id = o.id
left join oc on oc.obra_id = o.id
left join saidas on saidas.obra_id = o.id;

-- -----------------------------------------------------------------------------
-- Permissões e RLS
-- -----------------------------------------------------------------------------

-- Ninguém anónimo acede a nada.
revoke all on all tables in schema public from anon, public;
revoke all on all sequences in schema public from anon, public;
revoke all on all functions in schema public from anon, public;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon;

do $$
declare
  t text;
begin
  foreach t in array array[
    'fornecedores', 'clientes', 'familias', 'artigos', 'artigo_referencias',
    'obras', 'compras', 'materiais', 'sobras', 'obra_custos'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select private.autorizado())) with check ((select private.autorizado()))',
      t || '_acesso_autorizado', t);
  end loop;
end;
$$;

-- Auditoria: só leitura.
alter table public.auditoria enable row level security;
revoke all on public.auditoria from authenticated;
grant select on public.auditoria to authenticated;
create policy auditoria_leitura on public.auditoria
  for select to authenticated using ((select private.autorizado()));

revoke all on public.v_materiais, public.v_sobras, public.v_obras_resumo from authenticated;
grant select on public.v_materiais, public.v_sobras, public.v_obras_resumo to authenticated;
