-- Devoluções ao fornecedor (nota de crédito).
--
-- Material que foi para uma obra (ou para o armazém) e é devolvido ao
-- fornecedor. É mais um tipo de saída de um lote, registado em `sobras`:
--   devolucao = true, sem destino; valor_recuperado_unitario = valor
--   creditado por unidade (por omissão, o custo efetivo do lote);
--   documento = nº da nota de crédito (pode ficar para depois).
-- O fornecedor é o da compra de origem do lote.
-- Tal como as outras saídas, a quantidade devolvida deixa de contar no custo
-- (e na venda) da obra. Na vista v_obras_resumo as devoluções têm colunas
-- próprias e deixam de contar nas "outras saídas".

alter table public.sobras
  add column devolucao boolean not null default false,
  add column documento text;

alter table public.sobras
  add constraint sobras_devolucao_sem_destino
    check (not devolucao or (destino_obra_id is null and not para_armazem)),
  add constraint sobras_devolucao_valor
    check (not devolucao or valor_recuperado_unitario is not null),
  add constraint sobras_documento
    check (documento is null or (devolucao and documento = btrim(documento) and length(documento) between 1 and 60));

create index sobras_devolucao_idx on public.sobras (data) where devolucao;

-- Regras das sobras/saídas (igual à versão anterior + devoluções).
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
       or new.devolucao <> old.devolucao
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

  -- Devolução: sem valor indicado, o fornecedor credita o custo efetivo.
  if new.devolucao then
    new.documento := nullif(btrim(new.documento), '');
    if new.valor_recuperado_unitario is null then
      new.valor_recuperado_unitario := round(v_origem.custo_unitario * (1 - v_origem.desconto_pct / 100), 4);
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
  mo.obra_id is null                                  as origem_armazem,
  s.devolucao,
  s.documento,
  c.id                                                as compra_id,
  c.documento                                         as compra_documento,
  c.data                                              as compra_data,
  f.id                                                as fornecedor_id,
  f.nome                                              as fornecedor_nome,
  f.codigo                                            as fornecedor_codigo
from public.sobras s
join public.materiais mo on mo.id = s.material_origem_id
left join public.obras oo on oo.id = mo.obra_id
join public.artigos a on a.id = mo.artigo_id
left join public.obras od on od.id = s.destino_obra_id
left join public.materiais raiz on raiz.id = mo.raiz_material_id
left join public.compras c on c.id = coalesce(mo.compra_id, raiz.compra_id)
left join public.fornecedores f on f.id = c.fornecedor_id;

-- "Outras saídas" de uma obra = sem lote de destino e que não são devoluções
-- ao fornecedor (essas têm colunas próprias).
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
    sum(vs.custo_total) filter (where not vs.devolucao)                          as custo,
    sum(vs.valor_recuperado_total) filter (where not vs.devolucao)               as recuperado,
    sum(vs.custo_total) filter (where vs.devolucao)                              as custo_devolvido,
    sum(vs.valor_recuperado_total) filter (where vs.devolucao)                   as creditado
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
  co.nome                                                   as concelho_nome,
  coalesce(saidas.custo_devolvido, 0)                       as custo_devolucoes,
  coalesce(saidas.creditado, 0)                             as valor_creditado_devolucoes
from public.obras o
join public.clientes cl on cl.id = o.cliente_id
left join public.concelhos co on co.dico = o.concelho_dico
left join mat on mat.obra_id = o.id
left join oc on oc.obra_id = o.id
left join saidas on saidas.obra_id = o.id;

-- Devolução de stock ao fornecedor: só dos lotes em armazém comprados a esse
-- fornecedor, por ordem de entrada (FIFO). Atómico: ou sai tudo ou nada.
-- p_valor_unitario nulo = cada lote é creditado ao seu custo efetivo.
-- security invoker: o RLS de quem chama aplica-se a tudo.
create function public.devolucao_stock(
  p_artigo_id       uuid,
  p_fornecedor_id   uuid,
  p_quantidade      numeric,
  p_data            date,
  p_documento       text,
  p_valor_unitario  numeric,
  p_motivo          text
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
  v_lotes integer := 0;
  v_unidade text;
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = 'insufficient_privilege';
  end if;
  if p_quantidade is null or p_quantidade <= 0 or p_quantidade <> round(p_quantidade, 3) then
    raise exception 'Quantidade inválida.' using errcode = 'check_violation';
  end if;
  if p_valor_unitario is not null and (p_valor_unitario < 0 or p_valor_unitario <> round(p_valor_unitario, 4)) then
    raise exception 'Valor creditado inválido.' using errcode = 'check_violation';
  end if;
  if p_fornecedor_id is null then
    raise exception 'Escolha o fornecedor.' using errcode = 'check_violation';
  end if;

  for v_lote in
    select m.id, m.quantidade - coalesce((select sum(s.quantidade) from public.sobras s where s.material_origem_id = m.id), 0) as disponivel
    from public.materiais m
    left join public.materiais raiz on raiz.id = m.raiz_material_id
    join public.compras c on c.id = coalesce(m.compra_id, raiz.compra_id)
    where m.artigo_id = p_artigo_id and m.obra_id is null and c.fornecedor_id = p_fornecedor_id
    order by c.data, m.criado_em, m.id
    for update of m
  loop
    continue when v_lote.disponivel <= 0;
    v_qtd := least(v_lote.disponivel, v_falta);
    insert into public.sobras (material_origem_id, quantidade, data, devolucao, documento, valor_recuperado_unitario, motivo)
    values (v_lote.id, v_qtd, coalesce(p_data, current_date), true, p_documento, p_valor_unitario, nullif(btrim(p_motivo), ''));
    v_lotes := v_lotes + 1;
    v_falta := v_falta - v_qtd;
    exit when v_falta <= 0;
  end loop;

  if v_falta > 0 then
    select a.unidade into v_unidade from public.artigos a where a.id = p_artigo_id;
    raise exception 'Stock insuficiente deste fornecedor: há % % em armazém.',
      trim_scale(p_quantidade - v_falta), coalesce(v_unidade, '')
      using errcode = 'check_violation';
  end if;
  return v_lotes;
end;
$$;

revoke all on function public.devolucao_stock(uuid, uuid, numeric, date, text, numeric, text) from public, anon;
grant execute on function public.devolucao_stock(uuid, uuid, numeric, date, text, numeric, text) to authenticated;
