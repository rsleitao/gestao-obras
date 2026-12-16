-- Códigos automáticos = maior código existente + 1 (fornecedor, obra por ano e
-- artigo por prefixo). Assim o formulário mostra antecipadamente o número que
-- vai ser usado. Um bloqueio por tipo de código põe em fila as criações
-- simultâneas, para não haver números repetidos.
-- (private.contadores deixa de ser usado para estes códigos.)

create or replace function private.tg_fornecedores_codigo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.codigo is not null and new.codigo <> 0 then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('codigo:fornecedor'));
  select coalesce(max(f.codigo), 0) + 1 into new.codigo from public.fornecedores f;
  return new;
end;
$$;

create or replace function private.tg_obras_codigo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ano text := to_char(coalesce(new.data_inicio, current_date), 'YYYY');
begin
  if new.codigo is not null and btrim(new.codigo) <> '' then
    new.codigo := upper(btrim(new.codigo));
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('codigo:obra:' || v_ano));
  select v_ano || '-' || lpad((coalesce(max(substr(o.codigo, 6)::integer), 0) + 1)::text, 3, '0')
    into new.codigo
  from public.obras o
  where o.codigo ~ ('^' || v_ano || '-[0-9]{1,9}$');
  return new;
end;
$$;

create or replace function private.tg_artigos_codigo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefixo text;
  v_familia uuid := new.familia_id;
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

  perform pg_advisory_xact_lock(hashtext('codigo:artigo:' || v_prefixo));
  select v_prefixo || '-' || lpad((coalesce(max(substr(a.codigo, length(v_prefixo) + 2)::integer), 0) + 1)::text, 4, '0')
    into new.codigo
  from public.artigos a
  where upper(a.codigo) ~ ('^' || v_prefixo || '-[0-9]{1,9}$');
  return new;
end;
$$;
