-- Parte da obra (Orçamento ou extra) ao registar compras e ao atribuir
-- material do armazém. Sem parte indicada, o trigger põe o Orçamento; a FK
-- composta (parte_id, obra_id) garante que a parte é da obra de destino.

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
    compra_id, obra_id, parte_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas
  )
  select
    v_id, l.obra_id, case when l.obra_id is null then null else l.parte_id end, l.artigo_id, l.quantidade, l.custo_unitario,
    coalesce(l.desconto_pct, 0), l.preco_venda_unitario, nullif(btrim(l.notas), '')
  from jsonb_to_recordset(p_linhas) as l(
    obra_id uuid, parte_id uuid, artigo_id uuid, quantidade numeric, custo_unitario numeric,
    desconto_pct numeric, preco_venda_unitario numeric, notas text
  );

  return v_id;
end;
$$;

-- saida_stock ganha p_parte_id (opcional, no fim): as chamadas existentes
-- com argumentos nomeados continuam a funcionar.
drop function public.saida_stock(uuid, uuid, numeric, date, numeric, text);

create function public.saida_stock(
  p_artigo_id        uuid,
  p_destino_obra_id  uuid,
  p_quantidade       numeric,
  p_data             date,
  p_preco_venda      numeric,
  p_motivo           text,
  p_parte_id         uuid default null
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
  if p_parte_id is not null and not exists (
    select 1 from public.obra_partes p where p.id = p_parte_id and p.obra_id = p_destino_obra_id
  ) then
    raise exception 'A parte escolhida não é desta obra.' using errcode = 'check_violation';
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
    if v_destino is not null and (p_preco_venda is not null or p_parte_id is not null) then
      update public.materiais m
         set preco_venda_unitario = coalesce(p_preco_venda, m.preco_venda_unitario),
             parte_id = coalesce(p_parte_id, m.parte_id)
       where m.id = v_destino;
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

revoke all on function public.saida_stock(uuid, uuid, numeric, date, numeric, text, uuid) from public, anon;
grant execute on function public.saida_stock(uuid, uuid, numeric, date, numeric, text, uuid) to authenticated;
