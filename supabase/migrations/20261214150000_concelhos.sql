-- =============================================================================
-- Concelhos (para o mapa do Início) e concelho de cada obra.
--
-- * public.concelhos: tabela de referência, só de leitura para a aplicação.
--   Por agora, os 24 concelhos do distrito de Viseu (códigos DICO da CAOP).
--   Para trabalhar noutros distritos basta acrescentar linhas.
-- * obras.concelho_dico: opcional na BD (obras antigas), obrigatório na app
--   para obras novas ou editadas.
-- =============================================================================

create table public.concelhos (
  dico          text primary key check (dico ~ '^[0-9]{4}$'),
  nome          text not null unique check (length(btrim(nome)) between 1 and 100),
  distrito      text not null check (length(btrim(distrito)) between 1 and 100),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

insert into public.concelhos (dico, nome, distrito) values
  ('1801', 'Armamar', 'Viseu'),
  ('1802', 'Carregal do Sal', 'Viseu'),
  ('1803', 'Castro Daire', 'Viseu'),
  ('1804', 'Cinfães', 'Viseu'),
  ('1805', 'Lamego', 'Viseu'),
  ('1806', 'Mangualde', 'Viseu'),
  ('1807', 'Moimenta da Beira', 'Viseu'),
  ('1808', 'Mortágua', 'Viseu'),
  ('1809', 'Nelas', 'Viseu'),
  ('1810', 'Oliveira de Frades', 'Viseu'),
  ('1811', 'Penalva do Castelo', 'Viseu'),
  ('1812', 'Penedono', 'Viseu'),
  ('1813', 'Resende', 'Viseu'),
  ('1814', 'Santa Comba Dão', 'Viseu'),
  ('1815', 'São João da Pesqueira', 'Viseu'),
  ('1816', 'São Pedro do Sul', 'Viseu'),
  ('1817', 'Sátão', 'Viseu'),
  ('1818', 'Sernancelhe', 'Viseu'),
  ('1819', 'Tabuaço', 'Viseu'),
  ('1820', 'Tarouca', 'Viseu'),
  ('1821', 'Tondela', 'Viseu'),
  ('1822', 'Vila Nova de Paiva', 'Viseu'),
  ('1823', 'Viseu', 'Viseu'),
  ('1824', 'Vouzela', 'Viseu');

create trigger concelhos_atualizado_em before update on public.concelhos
  for each row execute function private.tg_atualizado_em();
create trigger concelhos_auditoria after insert or update or delete on public.concelhos
  for each row execute function private.tg_auditoria();

alter table public.concelhos enable row level security;
revoke all on public.concelhos from anon, public, authenticated;
grant select on public.concelhos to authenticated;
create policy concelhos_leitura on public.concelhos
  for select to authenticated using ((select private.autorizado()));

alter table public.obras
  add column concelho_dico text references public.concelhos (dico) on delete restrict;
create index on public.obras (concelho_dico);

-- Preenche as obras existentes cuja localidade é o nome de um concelho
-- (sem distinguir maiúsculas nem acentos).
update public.obras o
set concelho_dico = c.dico
from public.concelhos c
where o.concelho_dico is null
  and translate(lower(btrim(o.localidade)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')
    = translate(lower(c.nome), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc');

-- Resumo das obras com o concelho (colunas novas no fim; o resto mantém-se igual).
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
  coalesce(mat.sem_preco, 0) + coalesce(oc.sem_preco, 0)    as linhas_sem_preco,
  o.concelho_dico,
  co.nome                                                   as concelho_nome
from public.obras o
join public.clientes cl on cl.id = o.cliente_id
left join public.concelhos co on co.dico = o.concelho_dico
left join mat on mat.obra_id = o.id
left join oc on oc.obra_id = o.id
left join saidas on saidas.obra_id = o.id;
