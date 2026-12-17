-- Importação de clientes, fornecedores e artigos a partir de Excel (ex.: TOC
-- Online). A app lê e valida o ficheiro, decide o que é novo e o que atualiza
-- e envia o resultado a estas funções, que gravam tudo numa só transação: ou
-- entra tudo, ou nada.
-- security invoker: aplicam-se o RLS e as regras (triggers, checks) de sempre.

create or replace function public.importar_entidades(p_tabela text, p_linhas jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_novos integer := 0;
  v_atualizados integer := 0;
  v_n integer;
begin
  if not (select private.autorizado()) then
    raise exception 'Sem permissão.' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_linhas) is distinct from 'array' or jsonb_array_length(p_linhas) > 5000 then
    raise exception 'Importação inválida (máximo 5000 linhas).' using errcode = 'check_violation';
  end if;

  if p_tabela = 'clientes' then
    update public.clientes c
       set nome = l.nome, nif = l.nif, email = l.email, telefone = l.telefone, morada = l.morada,
           codigo_postal = l.codigo_postal, localidade = l.localidade, notas = l.notas, arquivado = l.arquivado
      from jsonb_to_recordset(p_linhas) as l(id uuid, nome text, nif text, email text, telefone text, morada text,
                                              codigo_postal text, localidade text, notas text, arquivado boolean)
     where l.id is not null and c.id = l.id;
    get diagnostics v_atualizados = row_count;
    insert into public.clientes (nome, nif, email, telefone, morada, codigo_postal, localidade, notas, arquivado)
    select l.nome, l.nif, l.email, l.telefone, l.morada, l.codigo_postal, l.localidade, l.notas, l.arquivado
      from jsonb_to_recordset(p_linhas) as l(id uuid, nome text, nif text, email text, telefone text, morada text,
                                              codigo_postal text, localidade text, notas text, arquivado boolean)
     where l.id is null;
    get diagnostics v_novos = row_count;

  elsif p_tabela = 'fornecedores' then
    update public.fornecedores f
       set nome = l.nome, nif = l.nif, email = l.email, telefone = l.telefone, morada = l.morada,
           codigo_postal = l.codigo_postal, localidade = l.localidade, notas = l.notas, arquivado = l.arquivado
      from jsonb_to_recordset(p_linhas) as l(id uuid, nome text, nif text, email text, telefone text, morada text,
                                              codigo_postal text, localidade text, notas text, arquivado boolean)
     where l.id is not null and f.id = l.id;
    get diagnostics v_atualizados = row_count;
    -- Primeiro os que trazem código (ex.: o do TOC), depois os automáticos
    -- (maior existente + 1), para os automáticos não ocuparem um código indicado.
    insert into public.fornecedores (codigo, nome, nif, email, telefone, morada, codigo_postal, localidade, notas, arquivado)
    select l.codigo, l.nome, l.nif, l.email, l.telefone, l.morada, l.codigo_postal, l.localidade, l.notas, l.arquivado
      from jsonb_to_recordset(p_linhas) as l(id uuid, codigo integer, nome text, nif text, email text, telefone text, morada text,
                                              codigo_postal text, localidade text, notas text, arquivado boolean, ordem integer)
     where l.id is null and l.codigo is not null
     order by l.ordem;
    get diagnostics v_n = row_count;
    v_novos := v_n;
    insert into public.fornecedores (codigo, nome, nif, email, telefone, morada, codigo_postal, localidade, notas, arquivado)
    select 0, l.nome, l.nif, l.email, l.telefone, l.morada, l.codigo_postal, l.localidade, l.notas, l.arquivado
      from jsonb_to_recordset(p_linhas) as l(id uuid, codigo integer, nome text, nif text, email text, telefone text, morada text,
                                              codigo_postal text, localidade text, notas text, arquivado boolean, ordem integer)
     where l.id is null and l.codigo is null
     order by l.ordem;
    get diagnostics v_n = row_count;
    v_novos := v_novos + v_n;

  else
    raise exception 'Tabela inválida.' using errcode = 'check_violation';
  end if;

  return jsonb_build_object('novos', v_novos, 'atualizados', v_atualizados);
end;
$$;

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
         notas = l.notas, arquivado = l.arquivado
    from jsonb_to_recordset(p_linhas) as l(id uuid, descricao text, unidade text, iva_taxa numeric,
                                            preco_venda_habitual numeric, preco_compra numeric, familia text,
                                            notas text, arquivado boolean)
   where l.id is not null and a.id = l.id;
  get diagnostics v_atualizados = row_count;

  insert into public.artigos (codigo, descricao, unidade, iva_taxa, preco_venda_habitual, preco_compra, familia_id, notas, arquivado)
  select l.codigo, l.descricao, l.unidade, l.iva_taxa, l.preco_venda_habitual, l.preco_compra,
         (select f.id from public.familias f where lower(f.nome) = lower(btrim(l.familia))
           order by f.familia_pai_id nulls first, f.criado_em limit 1),
         l.notas, l.arquivado
    from jsonb_to_recordset(p_linhas) as l(id uuid, codigo text, descricao text, unidade text, iva_taxa numeric,
                                            preco_venda_habitual numeric, preco_compra numeric, familia text,
                                            notas text, arquivado boolean, ordem integer)
   where l.id is null
   order by l.ordem;
  get diagnostics v_novos = row_count;

  return jsonb_build_object('novos', v_novos, 'atualizados', v_atualizados, 'familias', v_familias);
end;
$$;

revoke all on function public.importar_entidades(text, jsonb) from public, anon;
revoke all on function public.importar_artigos(jsonb) from public, anon;
grant execute on function public.importar_entidades(text, jsonb) to authenticated;
grant execute on function public.importar_artigos(jsonb) to authenticated;
