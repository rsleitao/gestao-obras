-- NIF estrangeiro: exige prefixo de país (2 letras, não PT) seguido de um
-- identificador com pelo menos um algarismo. Antes aceitava qualquer texto
-- em maiúsculas (ex.: "FDHFDHFGH").
create or replace function private.nif_valido(p_nif text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  soma int := 0;
  controlo int;
begin
  if p_nif is null then
    return true;
  end if;
  if p_nif ~ '^[0-9]{9}$' then
    for i in 1..8 loop
      soma := soma + substr(p_nif, i, 1)::int * (10 - i);
    end loop;
    controlo := 11 - (soma % 11);
    if controlo >= 10 then
      controlo := 0;
    end if;
    return controlo = substr(p_nif, 9, 1)::int;
  end if;
  return p_nif ~ '^[A-Z]{2}[A-Z0-9]{2,13}$'
     and p_nif !~ '^PT'
     and substr(p_nif, 3) ~ '[0-9]';
end;
$$;
