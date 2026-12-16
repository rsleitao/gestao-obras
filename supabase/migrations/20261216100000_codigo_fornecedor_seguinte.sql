-- Código automático do fornecedor = maior código existente + 1.
-- Os códigos indicados explicitamente (ex.: importados do programa de
-- faturação, como 50 ou 120) passam a contar: o fornecedor seguinte criado
-- na app fica com o número a seguir ao maior. Números de fornecedores
-- eliminados não são reutilizados (o contador nunca desce).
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
  -- Bloqueia o contador (inserções concorrentes ficam em fila).
  insert into private.contadores as c (chave, valor)
  values ('fornecedor', (select coalesce(max(f.codigo), 0) from public.fornecedores f))
  on conflict (chave) do update
    set valor = greatest(c.valor, (select coalesce(max(f.codigo), 0) from public.fornecedores f));
  loop
    v := private.proximo_numero('fornecedor')::integer;
    exit when not exists (select 1 from public.fornecedores f where f.codigo = v);
  end loop;
  new.codigo := v;
  return new;
end;
$$;
