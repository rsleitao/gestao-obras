-- =============================================================================
-- Fase 2 — registo atómico de compras, preços de venda em lote e vista de compras
-- =============================================================================

-- Regista uma compra e todas as suas linhas numa única transação.
-- security invoker: o RLS de quem chama aplica-se a todos os inserts.
create or replace function public.registar_compra(
  p_fornecedor_id uuid,
  p_data          date,
  p_documento     text,
  p_notas         text,
  p_linhas        jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = 'insufficient_privilege';
  end if;
  if p_linhas is null or jsonb_typeof(p_linhas) <> 'array' or jsonb_array_length(p_linhas) = 0 then
    raise exception 'A compra tem de ter pelo menos uma linha.' using errcode = 'check_violation';
  end if;
  if jsonb_array_length(p_linhas) > 500 then
    raise exception 'Máximo de 500 linhas por compra.' using errcode = 'check_violation';
  end if;

  insert into public.compras (fornecedor_id, data, documento, notas)
  values (p_fornecedor_id, coalesce(p_data, current_date), nullif(btrim(p_documento), ''), nullif(btrim(p_notas), ''))
  returning id into v_id;

  insert into public.materiais (
    compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas
  )
  select
    v_id, l.obra_id, l.artigo_id, l.quantidade, l.custo_unitario,
    coalesce(l.desconto_pct, 0), l.preco_venda_unitario, nullif(btrim(l.notas), '')
  from jsonb_to_recordset(p_linhas) as l(
    obra_id uuid, artigo_id uuid, quantidade numeric, custo_unitario numeric,
    desconto_pct numeric, preco_venda_unitario numeric, notas text
  );

  return v_id;
end;
$$;

-- Define os preços de venda de vários materiais de uma obra (uma transação).
-- p_precos: [{"id": uuid, "preco": numeric | null}, ...]
create or replace function public.atualizar_precos_venda(p_obra_id uuid, p_precos jsonb)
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
  if p_precos is null or jsonb_typeof(p_precos) <> 'array' then
    raise exception 'Dados inválidos.' using errcode = 'check_violation';
  end if;

  update public.materiais m
     set preco_venda_unitario = p.preco
    from jsonb_to_recordset(p_precos) as p(id uuid, preco numeric)
   where m.id = p.id
     and m.obra_id = p_obra_id
     and m.preco_venda_unitario is distinct from p.preco;
  get diagnostics v_total = row_count;
  return v_total;
end;
$$;

revoke all on function public.registar_compra(uuid, date, text, text, jsonb) from public, anon;
revoke all on function public.atualizar_precos_venda(uuid, jsonb) from public, anon;
grant execute on function public.registar_compra(uuid, date, text, text, jsonb) to authenticated;
grant execute on function public.atualizar_precos_venda(uuid, jsonb) to authenticated;

-- Lista de compras com totais.
create view public.v_compras
with (security_invoker = true)
as
select
  c.id,
  c.fornecedor_id,
  f.nome                                                                    as fornecedor_nome,
  c.data,
  c.documento,
  c.notas,
  count(m.id)                                                               as linhas,
  coalesce(sum(round(m.quantidade * m.custo_unitario * (1 - m.desconto_pct / 100), 2)), 0) as total,
  c.criado_em
from public.compras c
join public.fornecedores f on f.id = c.fornecedor_id
left join public.materiais m on m.compra_id = c.id
group by c.id, f.nome;

revoke all on public.v_compras from anon, public, authenticated;
grant select on public.v_compras to authenticated;
