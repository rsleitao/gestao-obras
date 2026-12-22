-- Partes da obra (orçamento e extras) e consulta de mão de obra.
--
-- Cada obra tem uma parte base, "Orçamento" (numero 0, criada sozinha), e os
-- extras que forem surgindo ("Extra 1 · Instalação de AC", …). Cada linha de
-- material da obra e cada custo (mão de obra, deslocação, …) pertence a uma
-- parte; por omissão, ao Orçamento.
-- Um extra pode não ser cobrado ao cliente (cobrar = false): o custo conta na
-- obra, a venda dessas linhas passa a 0 (o preço de venda fica guardado).
-- Cada parte pode ter valor orçamentado e horas previstas para comparar com o
-- real.

create table public.obra_partes (
  id                 uuid primary key default gen_random_uuid(),
  obra_id            uuid not null references public.obras (id) on delete cascade,
  numero             integer not null default 1 check (numero >= 0),  -- calculado pelo trigger (0 = Orçamento)
  nome               text not null check (nome = btrim(nome) and length(nome) between 1 and 100),
  cobrar             boolean not null default true,
  valor_orcamentado  numeric(14, 2) check (valor_orcamentado >= 0),
  horas_previstas    numeric(10, 2) check (horas_previstas >= 0),
  notas              text check (notas is null or length(notas) <= 1000),
  criado_em          timestamptz not null default now(),
  atualizado_em      timestamptz not null default now(),
  constraint obra_partes_numero_unico unique (obra_id, numero),
  constraint obra_partes_id_obra unique (id, obra_id),
  constraint obra_partes_base_cobrada check (numero > 0 or cobrar)
);
create unique index obra_partes_nome_unico on public.obra_partes (obra_id, lower(nome));

create trigger obra_partes_atualizado_em
  before update on public.obra_partes
  for each row execute function private.tg_atualizado_em();
create trigger obra_partes_auditoria
  after insert or update or delete on public.obra_partes
  for each row execute function private.tg_auditoria();

alter table public.obra_partes enable row level security;
revoke all on public.obra_partes from anon, public, authenticated;
grant select, insert, update, delete on public.obra_partes to authenticated;
create policy obra_partes_acesso_autorizado on public.obra_partes
  for all to authenticated
  using ((select private.autorizado()))
  with check ((select private.autorizado()));

-- Número do extra = maior da obra + 1; o Orçamento (0) não muda nem se apaga
-- (só com a obra).
create or replace function private.tg_obra_partes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.numero = 0 and exists (select 1 from public.obras o where o.id = old.obra_id) then
      raise exception 'O Orçamento da obra não pode ser apagado.' using errcode = 'check_violation';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtextextended('obra_partes:' || new.obra_id::text, 0));
    if new.numero is null or new.numero <> 0 then
      select coalesce(max(p.numero), 0) + 1 into new.numero from public.obra_partes p where p.obra_id = new.obra_id;
    end if;
  else
    if new.obra_id <> old.obra_id or new.numero <> old.numero then
      raise exception 'Não é possível mudar a obra ou o número de uma parte.' using errcode = 'check_violation';
    end if;
    if old.numero = 0 and new.nome <> old.nome then
      raise exception 'O nome do Orçamento não pode ser mudado.' using errcode = 'check_violation';
    end if;
  end if;
  new.nome := btrim(new.nome);
  return new;
end;
$$;

create trigger obra_partes_regras
  before insert or update or delete on public.obra_partes
  for each row execute function private.tg_obra_partes();

-- Cada obra nova recebe o seu Orçamento.
create or replace function private.tg_obras_criar_orcamento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.obra_partes (obra_id, numero, nome) values (new.id, 0, 'Orçamento');
  return new;
end;
$$;

create trigger obras_criar_orcamento
  after insert on public.obras
  for each row execute function private.tg_obras_criar_orcamento();

insert into public.obra_partes (obra_id, numero, nome)
select o.id, 0, 'Orçamento' from public.obras o
where not exists (select 1 from public.obra_partes p where p.obra_id = o.id and p.numero = 0);

-- Parte das linhas de material (só as que estão numa obra) e dos custos.
alter table public.materiais add column parte_id uuid;
alter table public.obra_custos add column parte_id uuid;

update public.materiais m set parte_id = p.id
from public.obra_partes p where p.obra_id = m.obra_id and p.numero = 0;
update public.obra_custos c set parte_id = p.id
from public.obra_partes p where p.obra_id = c.obra_id and p.numero = 0;

alter table public.materiais
  add constraint materiais_parte_fk foreign key (parte_id, obra_id) references public.obra_partes (id, obra_id) on delete restrict,
  add constraint materiais_parte_coerente check ((obra_id is null) = (parte_id is null));
alter table public.obra_custos
  alter column parte_id set not null,
  add constraint obra_custos_parte_fk foreign key (parte_id, obra_id) references public.obra_partes (id, obra_id) on delete restrict;
create index on public.materiais (parte_id);
create index on public.obra_custos (parte_id);

-- Sem parte indicada (ou ao mudar de obra mantendo a parte antiga) = Orçamento.
create or replace function private.tg_parte_por_omissao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.obra_id is null then
    new.parte_id := null;
  elsif new.parte_id is null
     or (tg_op = 'UPDATE' and new.obra_id is distinct from old.obra_id and new.parte_id is not distinct from old.parte_id) then
    select p.id into new.parte_id from public.obra_partes p where p.obra_id = new.obra_id and p.numero = 0;
  end if;
  return new;
end;
$$;

create trigger materiais_parte
  before insert or update of obra_id, parte_id on public.materiais
  for each row execute function private.tg_parte_por_omissao();
create trigger obra_custos_parte
  before insert or update of obra_id, parte_id on public.obra_custos
  for each row execute function private.tg_parte_por_omissao();

-- Preços de venda e parte das linhas de material de uma obra, de uma vez.
-- p_linhas: [{"id": uuid, "preco": numeric|null, "parte_id": uuid}]
create function public.atualizar_linhas_obra(p_obra_id uuid, p_linhas jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_total integer;
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = 'insufficient_privilege';
  end if;
  if p_linhas is null or jsonb_typeof(p_linhas) <> 'array' or jsonb_array_length(p_linhas) > 20000 then
    raise exception 'Dados inválidos.' using errcode = 'check_violation';
  end if;

  update public.materiais m
     set preco_venda_unitario = l.preco,
         parte_id = coalesce(l.parte_id, m.parte_id)
    from jsonb_to_recordset(p_linhas) as l(id uuid, preco numeric, parte_id uuid)
   where m.id = l.id
     and m.obra_id = p_obra_id
     and (m.preco_venda_unitario is distinct from l.preco or m.parte_id is distinct from coalesce(l.parte_id, m.parte_id));
  get diagnostics v_total = row_count;
  return v_total;
end;
$$;

revoke all on function public.atualizar_linhas_obra(uuid, jsonb) from public, anon;
grant execute on function public.atualizar_linhas_obra(uuid, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- Vistas (colunas novas sempre no fim)
-- -----------------------------------------------------------------------------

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
  -- Extra não cobrado: venda 0 (o preço fica guardado).
  case when p.cobrar is false then 0::numeric
       else round((m.quantidade - coalesce(s.qtd_sobras, 0)) * coalesce(m.preco_venda_unitario, 0), 2)
  end                                                                            as venda_total,
  m.notas,
  m.criado_em,
  m.atualizado_em,
  m.obra_id is null                                                              as em_armazem,
  (origem.id is not null and origem.obra_id is null)                             as origem_armazem,
  m.parte_id,
  p.numero                                                                       as parte_numero,
  p.nome                                                                         as parte_nome,
  p.cobrar                                                                       as parte_cobrada
from public.materiais m
join public.artigos a on a.id = m.artigo_id
left join public.materiais raiz on raiz.id = m.raiz_material_id
left join public.compras c on c.id = coalesce(m.compra_id, raiz.compra_id)
left join public.fornecedores f on f.id = c.fornecedor_id
left join public.materiais origem on origem.id = m.origem_material_id
left join public.obras origem_obra on origem_obra.id = origem.obra_id
left join public.obra_partes p on p.id = m.parte_id
left join lateral (
  select sum(x.quantidade) as qtd_sobras
  from public.sobras x
  where x.material_origem_id = m.id
) s on true;

-- Custos da obra (mão de obra, deslocações, …) com totais, parte e horas.
-- horas: unidade "h" = quantidade; "dia" = quantidade × 8.
create view public.v_obra_custos
with (security_invoker = true)
as
select
  c.id,
  c.obra_id,
  o.codigo                                                          as obra_codigo,
  o.nome                                                            as obra_nome,
  c.parte_id,
  p.numero                                                          as parte_numero,
  p.nome                                                            as parte_nome,
  p.cobrar                                                          as parte_cobrada,
  c.tipo,
  c.descricao,
  c.data,
  c.quantidade,
  c.unidade,
  c.custo_unitario,
  c.preco_venda_unitario,
  round(c.quantidade * c.custo_unitario, 2)                         as custo_total,
  case when p.cobrar then round(c.quantidade * coalesce(c.preco_venda_unitario, 0), 2) else 0::numeric end as venda_total,
  case c.unidade when 'h' then c.quantidade when 'dia' then c.quantidade * 8 end as horas,
  c.fornecedor_id,
  c.funcionario_id,
  fu.nome                                                           as funcionario_nome,
  c.notas,
  c.criado_em,
  c.atualizado_em
from public.obra_custos c
join public.obras o on o.id = c.obra_id
join public.obra_partes p on p.id = c.parte_id
left join public.funcionarios fu on fu.id = c.funcionario_id;

revoke all on public.v_obra_custos from anon, public, authenticated;
grant select on public.v_obra_custos to authenticated;

-- Resumo por parte da obra (orçamento e extras): custo, venda, lucro, horas.
create view public.v_obra_partes
with (security_invoker = true)
as
with mat as (
  select vm.parte_id, sum(vm.custo_total) as custo, sum(vm.venda_total) as venda,
         sum(vm.quantidade_usada * coalesce(vm.preco_venda_unitario, 0)) as venda_tabela
  from public.v_materiais vm
  where vm.parte_id is not null
  group by vm.parte_id
),
oc as (
  select vc.parte_id, sum(vc.custo_total) as custo, sum(vc.venda_total) as venda,
         sum(vc.quantidade * coalesce(vc.preco_venda_unitario, 0)) as venda_tabela,
         sum(vc.horas) filter (where vc.tipo = 'mao_obra') as horas,
         sum(vc.custo_total) filter (where vc.tipo = 'mao_obra') as custo_mao_obra
  from public.v_obra_custos vc
  group by vc.parte_id
)
select
  p.id,
  p.obra_id,
  p.numero,
  p.nome,
  p.numero > 0                                                          as extra,
  p.cobrar,
  p.valor_orcamentado,
  p.horas_previstas,
  p.notas,
  coalesce(mat.custo, 0)                                                as custo_materiais,
  coalesce(oc.custo, 0)                                                 as custo_outros,
  coalesce(mat.custo, 0) + coalesce(oc.custo, 0)                        as custo_total,
  coalesce(mat.venda, 0) + coalesce(oc.venda, 0)                        as venda_total,
  coalesce(mat.venda, 0) + coalesce(oc.venda, 0)
    - (coalesce(mat.custo, 0) + coalesce(oc.custo, 0))                  as lucro,
  round(coalesce(mat.venda_tabela, 0) + coalesce(oc.venda_tabela, 0), 2) as venda_sem_oferta,
  coalesce(oc.horas, 0)                                                 as horas,
  coalesce(oc.custo_mao_obra, 0)                                        as custo_mao_obra
from public.obra_partes p
left join mat on mat.parte_id = p.id
left join oc on oc.parte_id = p.id;

revoke all on public.v_obra_partes from anon, public, authenticated;
grant select on public.v_obra_partes to authenticated;

create or replace view public.v_obras_resumo
with (security_invoker = true)
as
with mat as (
  select
    vm.obra_id,
    sum(vm.custo_total)                                                          as custo,
    sum(vm.venda_total)                                                          as venda,
    count(*) filter (where vm.preco_venda_unitario is null and vm.quantidade_usada > 0 and vm.parte_cobrada) as sem_preco
  from public.v_materiais vm
  where vm.obra_id is not null
  group by vm.obra_id
),
oc as (
  select
    c.obra_id,
    sum(c.custo_total)                                                           as custo,
    sum(c.venda_total)                                                           as venda,
    count(*) filter (where c.preco_venda_unitario is null and c.parte_cobrada)   as sem_preco
  from public.v_obra_custos c
  group by c.obra_id
),
saidas as (
  select
    vs.origem_obra_id                                                           as obra_id,
    sum(vs.custo_total) filter (where not vs.devolucao)                          as custo,
    sum(vs.valor_recuperado_total) filter (where not vs.devolucao)               as recuperado,
    sum(vs.custo_total) filter (where vs.devolucao)                              as custo_devolvido,
    sum(vs.valor_recuperado_total) filter (where vs.devolucao)                   as creditado
  from public.v_sobras vs
  where vs.material_destino_id is null and vs.origem_obra_id is not null
  group by vs.origem_obra_id
),
partes as (
  select
    vp.obra_id,
    count(*) filter (where vp.extra)                                             as extras,
    sum(vp.custo_total) filter (where not vp.cobrar)                             as custo_nao_cobrado
  from public.v_obra_partes vp
  group by vp.obra_id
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
  co.nome                                                   as concelho_nome,
  coalesce(saidas.custo_devolvido, 0)                       as custo_devolucoes,
  coalesce(saidas.creditado, 0)                             as valor_creditado_devolucoes,
  coalesce(partes.extras, 0)                                as extras,
  coalesce(partes.custo_nao_cobrado, 0)                     as custo_extras_nao_cobrados
from public.obras o
join public.clientes cl on cl.id = o.cliente_id
left join public.concelhos co on co.dico = o.concelho_dico
left join mat on mat.obra_id = o.id
left join oc on oc.obra_id = o.id
left join saidas on saidas.obra_id = o.id
left join partes on partes.obra_id = o.id;
