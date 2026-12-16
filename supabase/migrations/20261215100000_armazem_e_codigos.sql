-- =============================================================================
-- Feedback do cliente (dez/2026):
--   1. Fornecedores com "Código Fornecedor" numérico e único.
--   2. Artigos com fornecedor principal, código do fornecedor e preço de compra.
--      O código do produto gera-se como <código do fornecedor>-<código do
--      fornecedor para o artigo> (ex.: 50-efap16A) e não muda depois de criado.
--   3. Armazém: uma linha de compra pode ir para uma obra OU para o armazém
--      (materiais.obra_id nulo). O stock atribui-se depois às obras ao custo de
--      cada lote, por ordem de entrada (FIFO), reaproveitando o mecanismo das
--      sobras (que transfere quantidade de um lote para outro ao mesmo custo).
--      As sobras de uma obra também podem voltar ao armazém.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Código do fornecedor
-- -----------------------------------------------------------------------------
alter table public.fornecedores add column codigo integer;

-- Numera os fornecedores existentes pela ordem de criação.
-- A regra do NIF ficou mais exigente depois de haver dados: há linhas antigas
-- que já não a cumprem e o UPDATE abaixo voltaria a verificá-las. Recria-se a
-- regra como NOT VALID: continua a aplicar-se a todas as gravações (inserir e
-- editar), mas não bloqueia esta numeração. Corrigido o NIF dessas linhas,
-- pode fazer-se "validate constraint".
alter table public.fornecedores drop constraint fornecedores_nif_check;
with n as (
  select id, row_number() over (order by criado_em, id) as numero
  from public.fornecedores
)
update public.fornecedores f set codigo = n.numero from n where n.id = f.id;
alter table public.fornecedores
  add constraint fornecedores_nif_check check (private.nif_valido(nif)) not valid;

-- 0 (por omissão) = atribuir o número seguinte automaticamente.
alter table public.fornecedores
  alter column codigo set default 0,
  alter column codigo set not null,
  add constraint fornecedores_codigo_valido check (codigo between 1 and 999999),
  add constraint fornecedores_codigo_unico unique (codigo);

insert into private.contadores (chave, valor)
select 'fornecedor', coalesce(max(codigo), 0) from public.fornecedores
on conflict (chave) do update set valor = greatest(private.contadores.valor, excluded.valor);

-- Código vazio (0 ou nulo) => número seguinte livre.
create or replace function private.tg_fornecedores_codigo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v integer;
begin
  if new.codigo is not null and new.codigo <> 0 then
    return new;
  end if;
  loop
    v := private.proximo_numero('fornecedor')::integer;
    exit when not exists (select 1 from public.fornecedores f where f.codigo = v);
  end loop;
  new.codigo := v;
  return new;
end;
$$;

create trigger fornecedores_codigo
  before insert on public.fornecedores
  for each row execute function private.tg_fornecedores_codigo();

-- -----------------------------------------------------------------------------
-- 2. Artigos: fornecedor principal, código do fornecedor, preço de compra
-- -----------------------------------------------------------------------------
alter table public.artigos
  add column fornecedor_id uuid references public.fornecedores (id) on delete restrict,
  add column referencia_fornecedor text
    check (referencia_fornecedor is null
           or (length(referencia_fornecedor) between 1 and 60
               and referencia_fornecedor = btrim(referencia_fornecedor))),
  add column preco_compra numeric(14, 4) check (preco_compra >= 0),
  add constraint artigos_referencia_com_fornecedor check (referencia_fornecedor is null or fornecedor_id is not null);
create index on public.artigos (fornecedor_id);

-- O código do produto passa a aceitar o código do fornecedor tal como vem
-- (maiúsculas/minúsculas, espaços internos, barras...). A unicidade ignora
-- maiúsculas/minúsculas para não haver "50-EFAP16A" e "50-efap16A".
alter table public.artigos drop constraint artigos_codigo_check;
alter table public.artigos add constraint artigos_codigo_check
  check (char_length(codigo) between 2 and 70 and codigo = btrim(codigo) and codigo !~ '[[:cntrl:]]');
create unique index artigos_codigo_maiusculas on public.artigos (upper(codigo));

-- Geração do código:
--   * código indicado          => usa-o (sem espaços nas pontas);
--   * fornecedor + código dele => <nº fornecedor>-<código do fornecedor>;
--   * caso contrário           => <PREFIXO da família>-0001 (como antes).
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
  v_numero  integer;
  passos int := 0;
begin
  if new.codigo is not null and btrim(new.codigo) <> '' then
    new.codigo := btrim(new.codigo);
    return new;
  end if;

  if new.fornecedor_id is not null and new.referencia_fornecedor is not null then
    select f.codigo into v_numero from public.fornecedores f where f.id = new.fornecedor_id;
    if v_numero is not null then
      new.codigo := v_numero::text || '-' || btrim(new.referencia_fornecedor);
      return new;
    end if;
  end if;

  while v_familia is not null and v_prefixo is null and passos < 50 loop
    select f.prefixo, f.familia_pai_id into v_prefixo, v_familia
    from public.familias f where f.id = v_familia;
    passos := passos + 1;
  end loop;
  v_prefixo := coalesce(v_prefixo, 'ART');

  loop
    v_codigo := v_prefixo || '-' || lpad(private.proximo_numero('artigo:' || v_prefixo)::text, 4, '0');
    exit when not exists (select 1 from public.artigos a where upper(a.codigo) = upper(v_codigo));
  end loop;
  new.codigo := v_codigo;
  return new;
end;
$$;

-- O código do fornecedor principal fica também em artigo_referencias (é aí
-- que as compras procuram o artigo pela referência do fornecedor).
create or replace function private.tg_artigos_referencia_principal()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_outro uuid;
  v_outro_codigo text;
begin
  if tg_op = 'UPDATE'
     and old.referencia_fornecedor is not null
     and (old.fornecedor_id, old.referencia_fornecedor) is distinct from (new.fornecedor_id, new.referencia_fornecedor) then
    delete from public.artigo_referencias r
    where r.artigo_id = new.id and r.fornecedor_id = old.fornecedor_id and r.referencia = old.referencia_fornecedor;
  end if;

  if new.referencia_fornecedor is not null then
    select r.artigo_id into v_outro
    from public.artigo_referencias r
    where r.fornecedor_id = new.fornecedor_id and r.referencia = new.referencia_fornecedor;
    if v_outro is null then
      insert into public.artigo_referencias (artigo_id, fornecedor_id, referencia)
      values (new.id, new.fornecedor_id, new.referencia_fornecedor);
    elsif v_outro <> new.id then
      select a.codigo into v_outro_codigo from public.artigos a where a.id = v_outro;
      raise exception 'Este fornecedor já usa o código % para o artigo %.', new.referencia_fornecedor, v_outro_codigo
        using errcode = 'check_violation';
    end if;
  end if;
  return null;
end;
$$;

create trigger artigos_referencia_principal
  after insert or update of fornecedor_id, referencia_fornecedor on public.artigos
  for each row execute function private.tg_artigos_referencia_principal();

-- A referência principal só se muda nos dados do artigo.
create or replace function private.tg_referencias_proteger_principal()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.artigos a
    where a.id = old.artigo_id
      and a.fornecedor_id = old.fornecedor_id
      and a.referencia_fornecedor = old.referencia
  ) then
    raise exception 'É o código do fornecedor principal: altere-o nos dados do artigo.'
      using errcode = 'check_violation';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger referencias_proteger_principal
  before update or delete on public.artigo_referencias
  for each row execute function private.tg_referencias_proteger_principal();

-- Preenche o fornecedor principal dos artigos existentes com a referência
-- mais antiga (o código do artigo NÃO muda).
update public.artigos a
set fornecedor_id = r.fornecedor_id, referencia_fornecedor = r.referencia
from (
  select distinct on (artigo_id) artigo_id, fornecedor_id, referencia
  from public.artigo_referencias
  order by artigo_id, criado_em, id
) r
where r.artigo_id = a.id and a.fornecedor_id is null;

-- Preço de compra: custo efetivo da compra mais recente de cada artigo.
update public.artigos a
set preco_compra = u.custo
from (
  select distinct on (m.artigo_id) m.artigo_id, round(m.custo_unitario * (1 - m.desconto_pct / 100), 4) as custo
  from public.materiais m
  join public.compras c on c.id = m.compra_id
  order by m.artigo_id, c.data desc, m.criado_em desc, m.id desc
) u
where u.artigo_id = a.id;

-- Mantém o preço de compra atualizado com a compra mais recente (editável à
-- mão; compras antigas lançadas depois não o sobrepõem).
create or replace function private.tg_materiais_preco_compra()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_custo numeric;
begin
  if new.compra_id is null then
    return null;
  end if;
  select m.id, round(m.custo_unitario * (1 - m.desconto_pct / 100), 4)
    into v_id, v_custo
  from public.materiais m
  join public.compras c on c.id = m.compra_id
  where m.artigo_id = new.artigo_id
  order by c.data desc, m.criado_em desc, m.id desc
  limit 1;
  if v_id = new.id then
    update public.artigos a set preco_compra = v_custo
    where a.id = new.artigo_id and a.preco_compra is distinct from v_custo;
  end if;
  return null;
end;
$$;

create trigger materiais_preco_compra
  after insert or update of artigo_id, custo_unitario, desconto_pct on public.materiais
  for each row execute function private.tg_materiais_preco_compra();

-- -----------------------------------------------------------------------------
-- 3. Armazém
-- -----------------------------------------------------------------------------

-- obra_id nulo = lote em armazém.
alter table public.materiais alter column obra_id drop not null;

-- Sobras/saídas de um lote: para outra obra, para o armazém ou outra saída.
alter table public.sobras add column para_armazem boolean not null default false;
alter table public.sobras drop constraint sobras_destino_coerente;
alter table public.sobras drop constraint sobras_valor_so_outra_saida;
alter table public.sobras
  add constraint sobras_um_destino check (not (para_armazem and destino_obra_id is not null)),
  add constraint sobras_destino_coerente check ((material_destino_id is not null) = (destino_obra_id is not null or para_armazem)),
  add constraint sobras_valor_so_outra_saida check ((destino_obra_id is null and not para_armazem) or valor_recuperado_unitario is null);

-- Regras dos materiais (comparações de obra seguras com nulos = armazém).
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
      raise exception 'Este material veio de uma transferência. Anule-a na origem (obra ou armazém).'
        using errcode = 'check_violation';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if new.origem_material_id is not null then
      if not v_interno then
        raise exception 'Materiais transferidos só podem ser criados através de uma sobra ou saída do armazém.'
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
       and (new.obra_id is distinct from old.obra_id
            or new.artigo_id <> old.artigo_id
            or new.quantidade <> old.quantidade
            or new.custo_unitario <> old.custo_unitario
            or new.desconto_pct <> old.desconto_pct) then
      raise exception 'Material transferido: só o preço de venda e as notas podem ser alterados aqui.'
        using errcode = 'check_violation';
    end if;

    if exists (select 1 from public.sobras s where s.material_origem_id = old.id) then
      if new.obra_id is distinct from old.obra_id or new.artigo_id <> old.artigo_id then
        raise exception 'Este material tem sobras ou saídas registadas: anule-as antes de mudar o destino ou o artigo.'
          using errcode = 'check_violation';
      end if;
      select coalesce(sum(s.quantidade), 0) into v_total_sobras
      from public.sobras s where s.material_origem_id = old.id;
      if new.quantidade < v_total_sobras then
        raise exception 'A quantidade (%) não pode ser inferior às sobras/saídas já registadas (%).',
          new.quantidade, v_total_sobras
          using errcode = 'check_violation';
      end if;
    end if;
  end if;

  -- Material em armazém ainda não tem preço de venda (define-se ao atribuir).
  if new.obra_id is null then
    new.preco_venda_unitario := null;
  elsif tg_op = 'INSERT' or new.obra_id is distinct from old.obra_id then
    select o.arquivado into v_obra_arquivada from public.obras o where o.id = new.obra_id;
    if v_obra_arquivada then
      raise exception 'Não é possível adicionar material a uma obra arquivada.'
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

-- Regras das sobras/saídas: valida quantidades e cria/atualiza/remove o lote
-- de destino (obra ou armazém).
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
       or new.para_armazem <> old.para_armazem
       or new.material_destino_id is distinct from old.material_destino_id then
      raise exception 'Para mudar a origem ou o destino, anule o registo e registe-o de novo.'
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
    raise exception 'Quantidade (%) superior à disponível (%).',
      new.quantidade, v_origem.quantidade - v_ja_registado
      using errcode = 'check_violation';
  end if;

  if new.para_armazem and v_origem.obra_id is null then
    raise exception 'Este material já está no armazém.' using errcode = 'check_violation';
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
  end if;

  if new.destino_obra_id is not null or new.para_armazem then
    if tg_op = 'INSERT' then
      insert into public.materiais (
        obra_id, artigo_id, origem_material_id, quantidade, custo_unitario, desconto_pct,
        preco_venda_unitario, notas
      ) values (
        new.destino_obra_id, v_origem.artigo_id, v_origem.id, new.quantidade,
        round(v_origem.custo_unitario * (1 - v_origem.desconto_pct / 100), 4), 0,
        null,
        case
          when new.para_armazem then 'Devolvido ao armazém'
          when v_origem.obra_id is null then 'Do armazém'
          else 'Sobra transferida'
        end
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

-- Vistas: colunas novas sempre no fim (create or replace view).
create or replace view public.v_materiais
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
  m.atualizado_em,
  m.obra_id is null                                                              as em_armazem,
  (origem.id is not null and origem.obra_id is null)                             as origem_armazem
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

create or replace view public.v_sobras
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
  s.criado_em,
  s.para_armazem,
  mo.obra_id is null                                  as origem_armazem
from public.sobras s
join public.materiais mo on mo.id = s.material_origem_id
left join public.obras oo on oo.id = mo.obra_id
join public.artigos a on a.id = mo.artigo_id
left join public.obras od on od.id = s.destino_obra_id;

-- "Outras saídas" de uma obra = sem lote de destino (o que volta ao armazém
-- não é perda: o custo sai da obra e entra no stock).
create or replace view public.v_obras_resumo
with (security_invoker = true)
as
with mat as (
  select
    vm.obra_id,
    sum(vm.custo_total)                                                          as custo,
    sum(vm.venda_total)                                                          as venda,
    count(*) filter (where vm.preco_venda_unitario is null and vm.quantidade_usada > 0) as sem_preco
  from public.v_materiais vm
  where vm.obra_id is not null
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
  where vs.material_destino_id is null and vs.origem_obra_id is not null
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
  coalesce(mat.sem_preco, 0) + coalesce(oc.sem_preco, 0)    as linhas_sem_preco,
  o.concelho_dico,
  co.nome                                                   as concelho_nome
from public.obras o
join public.clientes cl on cl.id = o.cliente_id
left join public.concelhos co on co.dico = o.concelho_dico
left join mat on mat.obra_id = o.id
left join oc on oc.obra_id = o.id
left join saidas on saidas.obra_id = o.id;

-- Stock atual por artigo (só lotes em armazém com quantidade disponível).
create view public.v_stock
with (security_invoker = true)
as
select
  a.id                                                        as artigo_id,
  a.codigo                                                    as artigo_codigo,
  a.descricao                                                 as artigo_descricao,
  a.unidade                                                   as artigo_unidade,
  a.familia_id,
  a.arquivado,
  a.preco_venda_habitual,
  a.preco_compra,
  sum(vm.quantidade_usada)                                    as quantidade,
  sum(vm.custo_total)                                         as valor,
  round(sum(vm.custo_total) / nullif(sum(vm.quantidade_usada), 0), 4) as custo_medio,
  count(*)                                                    as lotes,
  min(coalesce(vm.compra_data, vm.criado_em::date))           as entrada_mais_antiga
from public.v_materiais vm
join public.artigos a on a.id = vm.artigo_id
where vm.obra_id is null and vm.quantidade_usada > 0
group by a.id;

revoke all on public.v_stock from anon, public, authenticated;
grant select on public.v_stock to authenticated;

-- Saída de stock de um artigo, por ordem de entrada (FIFO): para uma obra
-- (p_destino_obra_id) ou outra saída (nulo: quebra, perda, uso interno,
-- acerto de contagem). Atómico: ou sai a quantidade toda ou nada.
-- security invoker: o RLS de quem chama aplica-se a tudo.
create or replace function public.saida_stock(
  p_artigo_id        uuid,
  p_destino_obra_id  uuid,
  p_quantidade       numeric,
  p_data             date,
  p_preco_venda      numeric,
  p_motivo           text
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_lote record;
  v_falta numeric := p_quantidade;
  v_qtd numeric;
  v_destino uuid;
  v_lotes integer := 0;
  v_unidade text;
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = 'insufficient_privilege';
  end if;
  if p_quantidade is null or p_quantidade <= 0 or p_quantidade <> round(p_quantidade, 3) then
    raise exception 'Quantidade inválida.' using errcode = 'check_violation';
  end if;
  if p_preco_venda is not null and (p_preco_venda < 0 or p_destino_obra_id is null) then
    raise exception 'Preço de venda inválido.' using errcode = 'check_violation';
  end if;

  for v_lote in
    select m.id, m.quantidade - coalesce((select sum(s.quantidade) from public.sobras s where s.material_origem_id = m.id), 0) as disponivel
    from public.materiais m
    left join public.materiais raiz on raiz.id = m.raiz_material_id
    left join public.compras c on c.id = coalesce(m.compra_id, raiz.compra_id)
    where m.artigo_id = p_artigo_id and m.obra_id is null
    order by coalesce(c.data, m.criado_em::date), m.criado_em, m.id
    for update of m
  loop
    continue when v_lote.disponivel <= 0;
    v_qtd := least(v_lote.disponivel, v_falta);
    insert into public.sobras (material_origem_id, quantidade, data, destino_obra_id, motivo)
    values (v_lote.id, v_qtd, coalesce(p_data, current_date), p_destino_obra_id, nullif(btrim(p_motivo), ''))
    returning material_destino_id into v_destino;
    if v_destino is not null and p_preco_venda is not null then
      update public.materiais m set preco_venda_unitario = p_preco_venda where m.id = v_destino;
    end if;
    v_lotes := v_lotes + 1;
    v_falta := v_falta - v_qtd;
    exit when v_falta <= 0;
  end loop;

  if v_falta > 0 then
    select a.unidade into v_unidade from public.artigos a where a.id = p_artigo_id;
    raise exception 'Stock insuficiente: há % % em armazém.',
      trim_scale(p_quantidade - v_falta), coalesce(v_unidade, '')
      using errcode = 'check_violation';
  end if;
  return v_lotes;
end;
$$;

revoke all on function public.saida_stock(uuid, uuid, numeric, date, numeric, text) from public, anon;
grant execute on function public.saida_stock(uuid, uuid, numeric, date, numeric, text) to authenticated;
