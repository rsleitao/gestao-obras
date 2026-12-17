-- Importação de artigos com fornecedor: a app pode indicar o fornecedor
-- principal e o código que esse fornecedor usa. Num artigo novo, o código do
-- produto vem já calculado pela app (<nº fornecedor>-<código fornecedor>).
-- Num artigo existente com outro fornecedor principal, o código fica como
-- referência adicional (artigo_referencias), sem trocar o principal.

create or replace function public.importar_artigos(p_linhas jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_novos integer := 0;
  v_atualizados integer := 0;
  v_familias integer := 0;
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_linhas) is distinct from 'array' or jsonb_array_length(p_linhas) > 5000 then
    raise exception 'Importação inválida (máximo 5000 linhas).' using errcode = 'check_violation';
  end if;

  -- Famílias indicadas que ainda não existem (criadas no nível de topo).
  insert into public.familias (nome)
  select distinct on (lower(btrim(l.familia))) btrim(l.familia)
    from jsonb_to_recordset(p_linhas) as l(familia text, ordem integer)
   where nullif(btrim(l.familia), '') is not null
     and not exists (select 1 from public.familias f where lower(f.nome) = lower(btrim(l.familia)))
   order by lower(btrim(l.familia)), l.ordem;
  get diagnostics v_familias = row_count;

  update public.artigos a
     set descricao = l.descricao, unidade = l.unidade, iva_taxa = l.iva_taxa,
         preco_venda_habitual = l.preco_venda_habitual, preco_compra = l.preco_compra,
         familia_id = coalesce((select f.id from public.familias f where lower(f.nome) = lower(btrim(l.familia))
                                 order by f.familia_pai_id nulls first, f.criado_em limit 1), a.familia_id),
         notas = l.notas, arquivado = l.arquivado,
         fornecedor_id = coalesce(a.fornecedor_id, l.fornecedor_id),
         referencia_fornecedor = case when a.fornecedor_id is null then l.referencia_fornecedor else a.referencia_fornecedor end
    from jsonb_to_recordset(p_linhas) as l(id uuid, descricao text, unidade text, iva_taxa numeric,
                                            preco_venda_habitual numeric, preco_compra numeric, familia text,
                                            notas text, arquivado boolean, fornecedor_id uuid, referencia_fornecedor text)
   where l.id is not null and a.id = l.id;
  get diagnostics v_atualizados = row_count;

  -- Artigo existente com outro fornecedor principal: guarda o código como referência adicional.
  insert into public.artigo_referencias (artigo_id, fornecedor_id, referencia)
  select l.id, l.fornecedor_id, l.referencia_fornecedor
    from jsonb_to_recordset(p_linhas) as l(id uuid, fornecedor_id uuid, referencia_fornecedor text)
   where l.id is not null and l.fornecedor_id is not null and l.referencia_fornecedor is not null
     and not exists (select 1 from public.artigo_referencias r
                      where r.fornecedor_id = l.fornecedor_id and r.referencia = l.referencia_fornecedor);

  insert into public.artigos (codigo, descricao, unidade, iva_taxa, preco_venda_habitual, preco_compra, familia_id, notas, arquivado,
                              fornecedor_id, referencia_fornecedor)
  select l.codigo, l.descricao, l.unidade, l.iva_taxa, l.preco_venda_habitual, l.preco_compra,
         (select f.id from public.familias f where lower(f.nome) = lower(btrim(l.familia))
           order by f.familia_pai_id nulls first, f.criado_em limit 1),
         l.notas, l.arquivado, l.fornecedor_id, l.referencia_fornecedor
    from jsonb_to_recordset(p_linhas) as l(id uuid, codigo text, descricao text, unidade text, iva_taxa numeric,
                                            preco_venda_habitual numeric, preco_compra numeric, familia text,
                                            notas text, arquivado boolean, fornecedor_id uuid, referencia_fornecedor text,
                                            ordem integer)
   where l.id is null
   order by l.ordem;
  get diagnostics v_novos = row_count;

  return jsonb_build_object('novos', v_novos, 'atualizados', v_atualizados, 'familias', v_familias);
end;
$$;
