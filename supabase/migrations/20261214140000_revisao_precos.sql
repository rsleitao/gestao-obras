-- =============================================================================
-- Revisão periódica dos preços de venda habituais dos artigos.
--
-- * artigos.preco_venda_revisto_em: quando o preço habitual foi definido ou
--   confirmado pela última vez. Atualiza-se sozinho quando o preço muda; a app
--   também o atualiza quando o utilizador confirma que o preço se mantém.
-- * Alterar o preço habitual NUNCA altera vendas já registadas: cada linha de
--   material guarda o seu próprio preço (materiais.preco_venda_unitario).
-- * public.definicoes: uma única linha com as preferências da aplicação
--   (por agora, de quantos em quantos meses avisar para rever preços).
-- * public.v_artigos_precos: preço habitual + último custo de compra, para
--   mostrar a margem atual e detetar custos que subiram desde a revisão.
-- =============================================================================

alter table public.artigos add column preco_venda_revisto_em timestamptz;

update public.artigos
set preco_venda_revisto_em = atualizado_em
where preco_venda_habitual is not null;

create or replace function private.tg_artigos_preco_revisto()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.preco_venda_habitual is null then
    new.preco_venda_revisto_em := null;
  elsif tg_op = 'INSERT' then
    new.preco_venda_revisto_em := now();
  elsif new.preco_venda_habitual is distinct from old.preco_venda_habitual then
    new.preco_venda_revisto_em := now();
  elsif new.preco_venda_revisto_em is distinct from old.preco_venda_revisto_em then
    -- Confirmação explícita ("o preço mantém-se"): só aceita o momento atual.
    new.preco_venda_revisto_em := now();
  end if;
  return new;
end;
$$;

create trigger artigos_preco_revisto
before insert or update on public.artigos
for each row execute function private.tg_artigos_preco_revisto();

-- -----------------------------------------------------------------------------
-- Definições (linha única)
-- -----------------------------------------------------------------------------
create table public.definicoes (
  id                  uuid primary key default gen_random_uuid(),
  unica               boolean not null default true unique check (unica),
  meses_rever_precos  smallint not null default 6 check (meses_rever_precos between 1 and 36),
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now()
);
insert into public.definicoes default values;

create trigger definicoes_atualizado_em before update on public.definicoes
  for each row execute function private.tg_atualizado_em();
create trigger definicoes_auditoria after insert or update or delete on public.definicoes
  for each row execute function private.tg_auditoria();

alter table public.definicoes enable row level security;
revoke all on public.definicoes from anon, public, authenticated;
-- Só ler e alterar: a linha única não se cria nem se apaga pela aplicação.
grant select, update (meses_rever_precos) on public.definicoes to authenticated;
create policy definicoes_leitura on public.definicoes
  for select to authenticated using ((select private.autorizado()));
create policy definicoes_alteracao on public.definicoes
  for update to authenticated using ((select private.autorizado())) with check ((select private.autorizado()));

-- -----------------------------------------------------------------------------
-- Preços dos artigos com o último custo de compra
-- -----------------------------------------------------------------------------
create view public.v_artigos_precos
with (security_invoker = true)
as
with compras_artigo as (
  -- Só lotes comprados (as sobras transferidas repetem o custo de origem).
  select
    m.artigo_id,
    c.data,
    m.criado_em,
    c.fornecedor_id,
    round(m.custo_unitario * (1 - m.desconto_pct / 100), 4) as custo
  from public.materiais m
  join public.compras c on c.id = m.compra_id
),
ultimo as (
  select distinct on (artigo_id) artigo_id, data, fornecedor_id, custo
  from compras_artigo
  order by artigo_id, data desc, criado_em desc
)
select
  a.id,
  a.codigo,
  a.descricao,
  a.unidade,
  a.familia_id,
  a.arquivado,
  a.preco_venda_habitual,
  a.preco_venda_revisto_em,
  u.custo                 as ultimo_custo,
  u.data                  as ultimo_custo_data,
  f.nome                  as ultimo_fornecedor_nome,
  rev.custo               as custo_na_revisao,
  case
    when a.preco_venda_habitual > 0 and u.custo is not null
      then round((a.preco_venda_habitual - u.custo) / a.preco_venda_habitual * 100, 1)
  end                     as margem_pct_atual
from public.artigos a
left join ultimo u on u.artigo_id = a.id
left join public.fornecedores f on f.id = u.fornecedor_id
left join lateral (
  -- Custo mais recente conhecido no momento da última revisão.
  select ca.custo
  from compras_artigo ca
  where ca.artigo_id = a.id
    and ca.criado_em <= a.preco_venda_revisto_em
  order by ca.data desc, ca.criado_em desc
  limit 1
) rev on true;

revoke all on public.v_artigos_precos from anon, public, authenticated;
grant select on public.v_artigos_precos to authenticated;
