-- =============================================================================
-- Remove TODOS os dados de demonstração (marcados com "[DEMO]").
-- Não toca em registos criados pelo utilizador.
-- =============================================================================
begin;

-- 1. Sobras sobre material de demonstração (o lote transferido é apagado pelo trigger).
delete from public.sobras s
 using public.materiais m
 where m.id = s.material_origem_id
   and (m.notas like '[DEMO]%' or s.motivo like '[DEMO]%');

-- 2. Material, compras e outros custos.
delete from public.materiais where notas like '[DEMO]%';
delete from public.compras c
 where c.notas like '[DEMO]%'
   and not exists (select 1 from public.materiais m where m.compra_id = c.id);
delete from public.obra_custos where notas like '[DEMO]%';

-- 3. Obras, artigos (as referências saem em cascata), fornecedores e clientes.
delete from public.obras o
 where o.notas like '[DEMO]%'
   and not exists (select 1 from public.materiais m where m.obra_id = o.id)
   and not exists (select 1 from public.obra_custos c where c.obra_id = o.id);
delete from public.artigos a
 where a.notas like '[DEMO]%'
   and not exists (select 1 from public.materiais m where m.artigo_id = a.id);
delete from public.fornecedores f
 where f.notas like '[DEMO]%'
   and not exists (select 1 from public.compras c where c.fornecedor_id = f.id)
   and not exists (select 1 from public.obra_custos c where c.fornecedor_id = f.id)
   and not exists (select 1 from public.artigos a where a.fornecedor_id = f.id);
delete from public.clientes c
 where c.notas like '[DEMO]%'
   and not exists (select 1 from public.obras o where o.cliente_id = c.id);

-- 4. Famílias de demonstração que ficaram vazias (subfamílias primeiro).
delete from public.familias f
 where f.familia_pai_id is not null
   and f.prefixo in ('APA', 'CAB', 'ILU', 'QUA', 'TUB', 'ACS', 'CIM', 'TIN')
   and not exists (select 1 from public.artigos a where a.familia_id = f.id)
   and not exists (select 1 from public.familias x where x.familia_pai_id = f.id);
delete from public.familias f
 where f.familia_pai_id is null
   and f.prefixo in ('ELE', 'CAN', 'CON')
   and not exists (select 1 from public.artigos a where a.familia_id = f.id)
   and not exists (select 1 from public.familias x where x.familia_pai_id = f.id);

-- 5. Repõe a numeração automática (códigos de obras, artigos e fornecedores).
update private.contadores c
   set valor = coalesce((
     select max(split_part(o.codigo, '-', 2)::int) from public.obras o
      where o.codigo ~ ('^' || split_part(c.chave, ':', 2) || '-[0-9]+$')), 0)
 where c.chave like 'obra:%';
update private.contadores c
   set valor = coalesce((
     select max(split_part(a.codigo, '-', 2)::int) from public.artigos a
      where a.codigo ~ ('^' || split_part(c.chave, ':', 2) || '-[0-9]+$')), 0)
 where c.chave like 'artigo:%';
update private.contadores c
   set valor = coalesce((select max(f.codigo) from public.fornecedores f), 0)
 where c.chave = 'fornecedor';

commit;
