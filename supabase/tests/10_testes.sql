-- Testes de integridade e segurança. Executar com: npm run db:test
-- Cada bloco falha (raise) se o comportamento não for o esperado.

\set ON_ERROR_STOP on
set client_min_messages = notice;

-- Utilitário: espera que um comando falhe.
create or replace function pg_temp.deve_falhar(p_sql text, p_descricao text)
returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    raise notice 'OK (falhou como esperado): % -> %', p_descricao, sqlerrm;
    return;
  end;
  raise exception 'FALHA: deveria ter falhado: %', p_descricao;
end;
$$;

create or replace function pg_temp.igual(p_obtido numeric, p_esperado numeric, p_descricao text)
returns void language plpgsql as $$
begin
  if p_obtido is distinct from p_esperado then
    raise exception 'FALHA: % — obtido %, esperado %', p_descricao, p_obtido, p_esperado;
  end if;
  raise notice 'OK: % = %', p_descricao, p_obtido;
end;
$$;

grant execute on function pg_temp.deve_falhar(text, text), pg_temp.igual(numeric, numeric, text) to anon, authenticated;

-- Utilizadores de teste
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'autorizado@teste.local'),
  ('00000000-0000-0000-0000-000000000002', 'intruso@teste.local');
insert into private.utilizadores_autorizados (user_id, nome)
values ('00000000-0000-0000-0000-000000000001', 'Administrador');
-- Sessões ativas (private.autorizado() exige que a sessão do pedido exista)
insert into auth.sessions (id, user_id, aal) values
  ('5e550000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000001', 'aal2'),
  ('5e550000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000002', 'aal2');

-- =============================================================================
-- 1. Segurança: anónimo e utilizador não autorizado não veem nada
-- =============================================================================
set role anon;
select pg_temp.deve_falhar('select * from public.clientes', 'anon lê clientes');
select pg_temp.deve_falhar('select * from public.v_obras_resumo', 'anon lê resumo');
select pg_temp.deve_falhar($q$insert into public.clientes (nome) values ('x')$q$, 'anon insere cliente');
reset role;

-- Utilizador autenticado mas não autorizado
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000002"}', false); end $$;
select pg_temp.deve_falhar($q$insert into public.clientes (nome) values ('x')$q$, 'intruso insere cliente');
reset role;

-- Utilizador autorizado mas sem 2FA (aal1)
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal1","session_id":"5e550000-0000-4000-8000-000000000001"}', false); end $$;
select pg_temp.deve_falhar($q$insert into public.clientes (nome) values ('x')$q$, 'sem 2FA insere cliente');
reset role;

-- Dados existentes ficam invisíveis para o intruso
insert into public.clientes (nome) values ('Cliente invisível');
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000002"}', false); end $$;
do $$ begin
  if (select count(*) from public.clientes) <> 0 then
    raise exception 'FALHA: intruso vê clientes';
  end if;
  raise notice 'OK: intruso não vê clientes';
end $$;
reset role;
delete from public.clientes;

-- =============================================================================
-- 2. Fluxo normal com utilizador autorizado (aal2)
-- =============================================================================
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000001"}', false); end $$;

-- Validações
select pg_temp.deve_falhar($q$insert into public.fornecedores (nome, nif) values ('X', '123456788')$q$, 'NIF inválido');
select pg_temp.deve_falhar($q$insert into public.fornecedores (nome, nif) values ('X', 'FDHFDHFGH')$q$, 'NIF estrangeiro sem algarismos');
insert into public.fornecedores (nome, nif) values ('Fornecedor FR', 'FR12345678901');
select pg_temp.deve_falhar($q$insert into public.fornecedores (nome, codigo_postal) values ('X', '4700')$q$, 'código postal inválido');
select pg_temp.deve_falhar($q$insert into public.fornecedores (nome) values ('   ')$q$, 'nome vazio');

insert into public.fornecedores (id, nome, nif) values
  ('10000000-0000-0000-0000-00000000000a', 'Fornecedor A', '503504564'),
  ('10000000-0000-0000-0000-00000000000b', 'Fornecedor B', 'ESB12345678');
insert into public.clientes (id, nome) values ('20000000-0000-0000-0000-000000000001', 'João Silva');

insert into public.familias (id, nome, prefixo) values ('30000000-0000-0000-0000-000000000001', 'Elétrico', 'ELE');
insert into public.familias (id, nome, prefixo, familia_pai_id) values
  ('30000000-0000-0000-0000-000000000002', 'Tomadas', 'TOM', '30000000-0000-0000-0000-000000000001'),
  ('30000000-0000-0000-0000-000000000003', 'Cabos', null, '30000000-0000-0000-0000-000000000001');
select pg_temp.deve_falhar(
  $q$update public.familias set familia_pai_id = '30000000-0000-0000-0000-000000000002' where id = '30000000-0000-0000-0000-000000000001'$q$,
  'ciclo na hierarquia de famílias');

insert into public.artigos (id, descricao, familia_id) values
  ('40000000-0000-0000-0000-000000000001', 'Tomada XPTO', '30000000-0000-0000-0000-000000000002');
insert into public.artigos (id, descricao, familia_id, unidade) values
  ('40000000-0000-0000-0000-000000000002', 'Cabo 3x2,5', '30000000-0000-0000-0000-000000000003', 'm');
do $$ begin
  if (select codigo from public.artigos where id = '40000000-0000-0000-0000-000000000001') <> 'TOM-0001' then
    raise exception 'FALHA: código do artigo de tomadas';
  end if;
  if (select codigo from public.artigos where id = '40000000-0000-0000-0000-000000000002') <> 'ELE-0001' then
    raise exception 'FALHA: código herdado da família ascendente';
  end if;
  raise notice 'OK: códigos de artigo TOM-0001 e ELE-0001';
end $$;

insert into public.artigo_referencias (artigo_id, fornecedor_id, referencia) values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000a', 'A-TOM-77'),
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000b', 'B-9981');

insert into public.obras (id, nome, cliente_id, data_inicio) values
  ('50000000-0000-0000-0000-000000000001', 'Casa Silva', '20000000-0000-0000-0000-000000000001', '2026-12-01'),
  ('50000000-0000-0000-0000-000000000002', 'Casa Costa', '20000000-0000-0000-0000-000000000001', '2026-12-02');
do $$ begin
  if (select codigo from public.obras where id = '50000000-0000-0000-0000-000000000002') <> '2026-002' then
    raise exception 'FALHA: código da obra';
  end if;
  raise notice 'OK: código de obra 2026-002';
end $$;

-- Exemplo do enunciado
insert into public.compras (id, fornecedor_id, data, documento) values
  ('60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000a', '2026-12-01', 'FT 2026/100'),
  ('60000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000b', '2026-12-02', 'FT 2026/555');
select pg_temp.deve_falhar(
  $q$insert into public.compras (fornecedor_id, documento) values ('10000000-0000-0000-0000-00000000000a', 'FT 2026/100')$q$,
  'documento de fornecedor duplicado');

insert into public.materiais (id, obra_id, artigo_id, compra_id, quantidade, custo_unitario, preco_venda_unitario) values
  ('70000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001',
   '60000000-0000-0000-0000-000000000001', 50, 2.00, 2.10),
  ('70000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001',
   '60000000-0000-0000-0000-000000000002', 30, 2.50, 3.00);

-- 5 tomadas sobram da Casa Silva e passam para a Casa Costa
insert into public.sobras (id, material_origem_id, quantidade, destino_obra_id) values
  ('80000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', 5, '50000000-0000-0000-0000-000000000002');

select pg_temp.igual(
  (select lucro from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000001'),
  4.50, 'lucro Casa Silva (45 × (2,10 − 2,00))');

-- Lote transferido herda custo 2,00 e fica sem preço de venda
select pg_temp.igual(
  (select custo_efetivo_unitario from public.v_materiais
    where origem_material_id = '70000000-0000-0000-0000-000000000001'),
  2.0000, 'custo do lote transferido');
select pg_temp.igual(
  (select linhas_sem_preco from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000002'),
  1, 'alerta de linha sem preço na Casa Costa');
select pg_temp.igual(
  (select fornecedor_nome = 'Fornecedor A' from public.v_materiais
    where origem_material_id = '70000000-0000-0000-0000-000000000001')::int,
  1, 'fornecedor original visível no lote transferido');

update public.materiais set preco_venda_unitario = 2.80
 where origem_material_id = '70000000-0000-0000-0000-000000000001';

-- Custos extra
insert into public.obra_custos (obra_id, tipo, descricao, quantidade, unidade, custo_unitario, preco_venda_unitario) values
  ('50000000-0000-0000-0000-000000000002', 'mao_obra', '2 pessoas', 16, 'h', 15, 20),
  ('50000000-0000-0000-0000-000000000002', 'deslocacao', 'Viagens', 4, 'viagem', 10, 15);

-- Casa Costa: material 30×(3−2,5)=15 + 5×(2,80−2)=4 ; outros 16×5=80 + 4×5=20 → 119
select pg_temp.igual(
  (select lucro from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000002'),
  119.00, 'lucro Casa Costa');

-- Outra saída (interna): 2 tomadas da Casa Costa vendidas avulso a 1,50
insert into public.sobras (material_origem_id, quantidade, valor_recuperado_unitario, motivo) values
  ('70000000-0000-0000-0000-000000000002', 2, 1.50, 'Vendidas ao balcão');
select pg_temp.igual(
  (select custo_outras_saidas from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000002'),
  5.00, 'custo das outras saídas da Casa Costa');

-- =============================================================================
-- 3. Regras de integridade
-- =============================================================================
select pg_temp.deve_falhar(
  $q$insert into public.sobras (material_origem_id, quantidade) values ('70000000-0000-0000-0000-000000000001', 46)$q$,
  'sobra maior que o disponível');
select pg_temp.deve_falhar(
  $q$update public.materiais set quantidade = 4 where id = '70000000-0000-0000-0000-000000000001'$q$,
  'quantidade inferior às sobras');
select pg_temp.deve_falhar(
  $q$insert into public.sobras (material_origem_id, quantidade, destino_obra_id) values ('70000000-0000-0000-0000-000000000001', 1, '50000000-0000-0000-0000-000000000001')$q$,
  'sobra para a própria obra');
select pg_temp.deve_falhar(
  $q$insert into public.materiais (obra_id, artigo_id, origem_material_id, quantidade, custo_unitario) values ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', 100, 0)$q$,
  'criar lote transferido diretamente (contornar sobras)');
select pg_temp.deve_falhar(
  $q$update public.materiais set quantidade = 100 where origem_material_id = '70000000-0000-0000-0000-000000000001'$q$,
  'alterar quantidade de lote transferido diretamente');
select pg_temp.deve_falhar(
  $q$delete from public.materiais where origem_material_id = '70000000-0000-0000-0000-000000000001'$q$,
  'apagar lote transferido diretamente');
select pg_temp.deve_falhar(
  $q$delete from public.compras where id = '60000000-0000-0000-0000-000000000001'$q$,
  'apagar compra com sobras registadas');
select pg_temp.deve_falhar(
  $q$update public.materiais set obra_id = '50000000-0000-0000-0000-000000000002' where id = '70000000-0000-0000-0000-000000000001'$q$,
  'mudar obra de material com sobras');
select pg_temp.deve_falhar(
  $q$delete from public.clientes where id = '20000000-0000-0000-0000-000000000001'$q$,
  'apagar cliente com obras');
select pg_temp.deve_falhar(
  $q$insert into public.auditoria (tabela, operacao) values ('x', 'INSERT')$q$,
  'escrever na auditoria');
select pg_temp.deve_falhar(
  $q$delete from public.auditoria$q$,
  'apagar auditoria');

-- Alterar o custo da compra propaga-se ao lote transferido
update public.materiais set custo_unitario = 2.20 where id = '70000000-0000-0000-0000-000000000001';
select pg_temp.igual(
  (select custo_unitario from public.materiais where origem_material_id = '70000000-0000-0000-0000-000000000001'),
  2.2000, 'custo propagado ao lote transferido');

-- Alterar a quantidade da sobra atualiza o lote de destino
update public.sobras set quantidade = 3 where id = '80000000-0000-0000-0000-000000000001';
select pg_temp.igual(
  (select quantidade from public.materiais where origem_material_id = '70000000-0000-0000-0000-000000000001'),
  3.000, 'quantidade sincronizada no lote de destino');

-- Anular a sobra remove o lote de destino
delete from public.sobras where id = '80000000-0000-0000-0000-000000000001';
select pg_temp.igual(
  (select count(*) from public.materiais where origem_material_id = '70000000-0000-0000-0000-000000000001'),
  0, 'lote de destino removido ao anular a sobra');

-- Auditoria regista o utilizador
select pg_temp.igual(
  (select count(*) from public.auditoria
    where utilizador_id = '00000000-0000-0000-0000-000000000001' and tabela = 'sobras' and operacao = 'DELETE'),
  1, 'auditoria regista anulação da sobra');

-- =============================================================================
-- 4. Fase 2: registo atómico de compras e preços em lote
-- =============================================================================

-- Compra com 2 linhas numa só chamada
create temp table t_compra as select public.registar_compra(
    '10000000-0000-0000-0000-00000000000a', '2026-12-05', 'FT 2026/200', null,
    '[{"obra_id":"50000000-0000-0000-0000-000000000001","artigo_id":"40000000-0000-0000-0000-000000000002","quantidade":100,"custo_unitario":0.8,"desconto_pct":10,"preco_venda_unitario":1.1},
      {"obra_id":"50000000-0000-0000-0000-000000000002","artigo_id":"40000000-0000-0000-0000-000000000001","quantidade":10,"custo_unitario":2.4}]'::jsonb) as id;
grant select on t_compra to authenticated;
select pg_temp.igual(
  (select count(*) from public.materiais where compra_id = (select id from t_compra)),
  2, 'registar_compra cria as linhas');

select pg_temp.igual(
  (select total from public.v_compras where documento = 'FT 2026/200'),
  96.00, 'total da compra (100×0,8×0,9 + 10×2,4)');

-- Atomicidade: uma linha inválida anula a compra inteira
select pg_temp.deve_falhar(
  $q$select public.registar_compra('10000000-0000-0000-0000-00000000000a', '2026-12-06', 'FT 2026/201', null,
      '[{"obra_id":"50000000-0000-0000-0000-000000000001","artigo_id":"40000000-0000-0000-0000-000000000002","quantidade":5,"custo_unitario":1},
        {"obra_id":"50000000-0000-0000-0000-000000000001","artigo_id":"40000000-0000-0000-0000-000000000002","quantidade":-1,"custo_unitario":1}]'::jsonb)$q$,
  'compra com linha de quantidade negativa');
select pg_temp.igual(
  (select count(*) from public.compras where documento = 'FT 2026/201'),
  0, 'compra falhada não deixa cabeçalho órfão');
select pg_temp.deve_falhar(
  $q$select public.registar_compra('10000000-0000-0000-0000-00000000000a', '2026-12-06', 'FT X', null, '[]'::jsonb)$q$,
  'compra sem linhas');

-- Preços em lote: só afeta materiais da obra indicada
select pg_temp.igual(
  public.atualizar_precos_venda('50000000-0000-0000-0000-000000000001',
    jsonb_build_array(
      jsonb_build_object('id', '70000000-0000-0000-0000-000000000001', 'preco', 2.25),
      jsonb_build_object('id', '70000000-0000-0000-0000-000000000002', 'preco', 99))),
  1, 'atualizar_precos_venda ignora materiais de outra obra');
select pg_temp.igual(
  (select preco_venda_unitario from public.materiais where id = '70000000-0000-0000-0000-000000000002'),
  3.0000, 'preço da outra obra mantém-se');

reset role;

-- Anónimo não executa funções
set role anon;
select pg_temp.deve_falhar($q$select public.registar_compra(null, null, null, null, '[]'::jsonb)$q$, 'anon executa registar_compra');
select pg_temp.deve_falhar($q$select * from public.v_compras$q$, 'anon lê v_compras');
reset role;

-- =============================================================================
-- Revisão de preços dos artigos
-- =============================================================================
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000001"}', false); end $$;

insert into public.artigos (id, descricao, familia_id) values
  ('40000000-0000-0000-0000-00000000fa01', 'Interruptor (preços)', '30000000-0000-0000-0000-000000000002');
select pg_temp.igual(
  (select count(*) from public.artigos where id = '40000000-0000-0000-0000-00000000fa01' and preco_venda_revisto_em is null),
  1, 'artigo sem preço não tem data de revisão');
update public.artigos set preco_venda_habitual = 5 where id = '40000000-0000-0000-0000-00000000fa01';
select pg_temp.igual(
  (select count(*) from public.artigos where id = '40000000-0000-0000-0000-00000000fa01' and preco_venda_revisto_em between now() - interval '1 minute' and now()),
  1, 'definir preço marca a revisão');
-- Não é possível forjar uma data de revisão (antiga ou futura).
update public.artigos set preco_venda_revisto_em = '2020-01-01' where id = '40000000-0000-0000-0000-00000000fa01';
select pg_temp.igual(
  (select count(*) from public.artigos where id = '40000000-0000-0000-0000-00000000fa01' and preco_venda_revisto_em between now() - interval '1 minute' and now()),
  1, 'data de revisão é sempre o momento atual');
update public.artigos set preco_venda_habitual = null where id = '40000000-0000-0000-0000-00000000fa01';
select pg_temp.igual(
  (select count(*) from public.artigos where id = '40000000-0000-0000-0000-00000000fa01' and preco_venda_revisto_em is null),
  1, 'retirar o preço retira a data de revisão');
update public.artigos set preco_venda_habitual = 5 where id = '40000000-0000-0000-0000-00000000fa01';

-- Último custo e custo na revisão (simula uma revisão feita antes da 2.ª compra)
insert into public.compras (id, fornecedor_id, data, documento) values
  ('60000000-0000-0000-0000-0000000000f1', '10000000-0000-0000-0000-00000000000a', '2026-11-01', 'FT P1'),
  ('60000000-0000-0000-0000-0000000000f2', '10000000-0000-0000-0000-00000000000b', '2026-11-20', 'FT P2');
insert into public.materiais (id, obra_id, artigo_id, compra_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, criado_em) values
  ('70000000-0000-0000-0000-0000000000f1', '50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-00000000fa01',
   '60000000-0000-0000-0000-0000000000f1', 10, 3.00, 0, 4.00, now() - interval '20 days'),
  ('70000000-0000-0000-0000-0000000000f2', '50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-00000000fa01',
   '60000000-0000-0000-0000-0000000000f2', 10, 4.00, 10, null, now() + interval '1 day');
select pg_temp.igual((select ultimo_custo from public.v_artigos_precos where id = '40000000-0000-0000-0000-00000000fa01'),
  3.6000, 'último custo = compra mais recente com desconto (4 × 0,9)');
select pg_temp.igual((select custo_na_revisao from public.v_artigos_precos where id = '40000000-0000-0000-0000-00000000fa01'),
  3.0000, 'custo conhecido na altura da revisão');
select pg_temp.igual((select margem_pct_atual from public.v_artigos_precos where id = '40000000-0000-0000-0000-00000000fa01'),
  28.0, 'margem atual (5 − 3,6) / 5');

-- Alterar o preço habitual não mexe em vendas já registadas
update public.artigos set preco_venda_habitual = 9 where id = '40000000-0000-0000-0000-00000000fa01';
select pg_temp.igual((select preco_venda_unitario from public.materiais where id = '70000000-0000-0000-0000-0000000000f1'),
  4.0000, 'preço de venda já registado mantém-se');
select pg_temp.igual((select count(*) from public.materiais where id = '70000000-0000-0000-0000-0000000000f2' and preco_venda_unitario is null),
  1, 'linha sem preço continua sem preço');

-- Definições: linha única, só se altera o intervalo, com limites
select pg_temp.igual((select meses_rever_precos from public.definicoes), 6, 'intervalo de revisão por omissão (meses)');
update public.definicoes set meses_rever_precos = 3;
select pg_temp.igual((select meses_rever_precos from public.definicoes), 3, 'intervalo de revisão alterado');
select pg_temp.deve_falhar($q$update public.definicoes set meses_rever_precos = 0$q$, 'intervalo de 0 meses');
select pg_temp.deve_falhar($q$insert into public.definicoes default values$q$, 'segunda linha de definições');
select pg_temp.deve_falhar($q$delete from public.definicoes$q$, 'apagar definições');
select pg_temp.deve_falhar($q$update public.definicoes set unica = false$q$, 'alterar coluna protegida das definições');
reset role;

set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal1","session_id":"5e550000-0000-4000-8000-000000000001"}', false); end $$;
select pg_temp.igual((select count(*) from public.definicoes), 0, 'sem 2FA não lê definições');
select pg_temp.igual((select count(*) from public.v_artigos_precos), 0, 'sem 2FA não lê preços');
reset role;
set role anon;
select pg_temp.deve_falhar($q$select * from public.definicoes$q$, 'anon lê definições');
select pg_temp.deve_falhar($q$select * from public.v_artigos_precos$q$, 'anon lê preços');
reset role;

-- =============================================================================
-- Concelhos
-- =============================================================================
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000001"}', false); end $$;
select pg_temp.igual((select count(*) from public.concelhos where distrito = 'Viseu'), 24, 'concelhos do distrito de Viseu');
update public.obras set concelho_dico = '1821' where id = '50000000-0000-0000-0000-000000000001';
select pg_temp.igual((select count(*) from public.obras where concelho_dico = '1821'), 1, 'obra associada a Tondela');
select pg_temp.deve_falhar($q$update public.obras set concelho_dico = '9999' where id = '50000000-0000-0000-0000-000000000001'$q$, 'concelho inexistente');
select pg_temp.deve_falhar($q$insert into public.concelhos (dico, nome, distrito) values ('0101', 'Águeda', 'Aveiro')$q$, 'app cria concelhos');
select pg_temp.deve_falhar($q$delete from public.concelhos where dico = '1823'$q$, 'app apaga concelhos');
reset role;
set role anon;
select pg_temp.deve_falhar($q$select * from public.concelhos$q$, 'anon lê concelhos');
reset role;

-- =============================================================================
-- Conta: sessões, revogação imediata e registo de segurança
-- =============================================================================
-- Auditoria com chave que não é "id" (concelhos usa dico)
update public.concelhos set distrito = 'Viseu' where dico = '1801';
select pg_temp.igual((select count(*) from public.auditoria where tabela = 'concelhos' and registo_chave = '1801' and registo_id is null), 1,
  'auditoria regista concelho pela chave dico');

insert into auth.sessions (id, user_id, aal, refreshed_at) values
  ('5e550000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000001', 'aal1', now() at time zone 'UTC'),
  ('5e550000-0000-4000-8000-0000000000b1', '00000000-0000-0000-0000-000000000001', 'aal2', null),
  ('5e550000-0000-4000-8000-0000000000c1', '00000000-0000-0000-0000-000000000001', 'aal2', null);

set role authenticated;
-- Sessão aal1: só pode registar os passos de entrada
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal1","session_id":"5e550000-0000-4000-8000-0000000000a1"}', false); end $$;
insert into public.eventos_seguranca (tipo, ip, navegador) values ('palavra_passe_aceite', '192.0.2.10', 'Teste/1.0');
insert into public.eventos_seguranca (tipo) values ('codigo_errado');
select pg_temp.deve_falhar($q$insert into public.eventos_seguranca (tipo) values ('entrada')$q$, 'aal1 regista entrada');
select pg_temp.igual((select count(*) from public.eventos_seguranca), 0, 'aal1 não lê o registo de segurança');
select pg_temp.igual((select count(*) from public.sessoes_ativas()), 0, 'aal1 não vê sessões');
select pg_temp.deve_falhar($q$select public.terminar_sessao('5e550000-0000-4000-8000-0000000000b1')$q$, 'aal1 termina sessões');

-- Sessão aal2 (b1)
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-0000000000b1"}', false); end $$;
insert into public.eventos_seguranca (tipo, ip, navegador) values ('entrada', '192.0.2.20', 'Teste/2.0');
select pg_temp.igual(case when (select public.nivel_sessao()) = 'aal2' then 1 else 0 end, 1, 'sessão b1 ativa com 2FA');
select pg_temp.igual((select count(*) from public.eventos_seguranca where user_id = '00000000-0000-0000-0000-000000000001'), 3, 'eventos registados');
select pg_temp.igual((select count(*) from public.eventos_seguranca where session_id = '5e550000-0000-4000-8000-0000000000a1' and criado_em > now() - interval '1 minute'), 2,
  'sessão e data definidas pelo servidor');
select pg_temp.deve_falhar($q$insert into public.eventos_seguranca (tipo, user_id) values ('entrada', '00000000-0000-0000-0000-000000000002')$q$, 'forjar utilizador');
select pg_temp.deve_falhar($q$insert into public.eventos_seguranca (tipo, criado_em) values ('entrada', '2020-01-01')$q$, 'forjar data');
select pg_temp.deve_falhar($q$insert into public.eventos_seguranca (tipo) values ('outro')$q$, 'tipo inválido');
select pg_temp.deve_falhar($q$update public.eventos_seguranca set detalhe = 'x'$q$, 'alterar registo de segurança');
select pg_temp.deve_falhar($q$delete from public.eventos_seguranca$q$, 'apagar registo de segurança');
select pg_temp.igual((select count(*) from public.sessoes_ativas()), 4, 'vê as próprias sessões (não as do intruso)');
select pg_temp.igual((select count(*) from public.sessoes_ativas() where atual and navegador = 'Teste/2.0' and ip = '192.0.2.20'), 1,
  'sessão atual com navegador e IP da entrada');
select pg_temp.igual((select count(*) from public.sessoes_ativas() where nivel = 'aal1' and navegador = 'Teste/1.0'), 1,
  'sessão sem 2FA identificada');
select pg_temp.deve_falhar($q$select public.terminar_sessao('5e550000-0000-4000-8000-0000000000b1')$q$, 'terminar a própria sessão');
select pg_temp.igual(case when public.terminar_sessao('5e550000-0000-4000-8000-000000000002') then 1 else 0 end, 0, 'não termina sessão de outro utilizador');
select pg_temp.igual(case when public.terminar_sessao('5e550000-0000-4000-8000-0000000000c1') then 1 else 0 end, 1, 'termina outra sessão');

-- A sessão terminada perde o acesso de imediato, mesmo com token válido
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-0000000000c1"}', false); end $$;
select pg_temp.igual(case when (select public.nivel_sessao()) is null then 1 else 0 end, 1, 'sessão terminada sem nível');
select pg_temp.igual((select count(*) from public.obras), 0, 'sessão terminada não vê obras');
select pg_temp.deve_falhar($q$insert into public.clientes (nome) values ('x')$q$, 'sessão terminada insere cliente');
-- Sessão baixada para aal1 no servidor (autenticador removido): token aal2 já não serve
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-0000000000b1"}', false); end $$;
reset role;
update auth.sessions set aal = 'aal1' where id = '5e550000-0000-4000-8000-0000000000b1';
set role authenticated;
select pg_temp.igual(case when (select public.nivel_sessao()) = 'aal1' then 1 else 0 end, 1, 'nível real da sessão é aal1');
select pg_temp.igual((select count(*) from public.obras), 0, 'sessão baixada para aal1 não vê obras');
reset role;
update auth.sessions set aal = 'aal2' where id = '5e550000-0000-4000-8000-0000000000b1';
set role authenticated;
-- Token sem session_id também não serve
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2"}', false); end $$;
select pg_temp.igual((select count(*) from public.obras), 0, 'token sem sessão não vê obras');
reset role;
set role anon;
select pg_temp.deve_falhar($q$select public.sessoes_ativas()$q$, 'anon lista sessões');
select pg_temp.deve_falhar($q$select * from public.eventos_seguranca$q$, 'anon lê registo de segurança');
reset role;
delete from auth.sessions where id in ('5e550000-0000-4000-8000-0000000000a1', '5e550000-0000-4000-8000-0000000000b1');

-- =============================================================================
-- Código do fornecedor, código do produto, preço de compra e armazém
-- =============================================================================
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000001"}', false); end $$;

-- Fornecedores: número automático pela ordem (FR=1, A=2, B=3) ou indicado; único
select pg_temp.igual((select codigo from public.fornecedores where id = '10000000-0000-0000-0000-00000000000b'), 3, 'código automático do fornecedor B');
insert into public.fornecedores (id, nome, codigo) values ('10000000-0000-0000-0000-00000000000c', 'Fornecedor C', 50);
select pg_temp.deve_falhar($q$insert into public.fornecedores (nome, codigo) values ('Repetido', 50)$q$, 'código de fornecedor duplicado');
select pg_temp.deve_falhar($q$insert into public.fornecedores (nome, codigo) values ('Negativo', -1)$q$, 'código de fornecedor negativo');
select pg_temp.deve_falhar($q$update public.fornecedores set codigo = 0 where id = '10000000-0000-0000-0000-00000000000c'$q$, 'código de fornecedor 0 ao editar');
select pg_temp.deve_falhar($q$insert into public.fornecedores (nome, nif) values ('NIF repetido', '503504564')$q$, 'NIF de fornecedor duplicado');
insert into public.fornecedores (id, nome) values ('10000000-0000-0000-0000-00000000000d', 'Fornecedor D');
select pg_temp.igual((select codigo from public.fornecedores where id = '10000000-0000-0000-0000-00000000000d'), 51, 'número seguinte ao maior existente');
-- O número previsto no formulário (maior + 1) é o atribuído
select pg_temp.igual((select max(codigo) + 1 from public.fornecedores), 52, 'previsão do próximo código');
insert into public.fornecedores (id, nome) values ('10000000-0000-0000-0000-00000000000e', 'Fornecedor E');
select pg_temp.igual((select codigo from public.fornecedores where id = '10000000-0000-0000-0000-00000000000e'), 52, 'código atribuído = previsto');
delete from public.fornecedores where id = '10000000-0000-0000-0000-00000000000e';

-- Obras: maior AAAA-NNN do ano + 1; códigos de outros anos ou manuais não contam
insert into public.obras (id, codigo, nome, cliente_id, data_inicio) values
  ('50000000-0000-0000-0000-0000000000f1', '2031-050', 'Obra manual', '20000000-0000-0000-0000-000000000001', '2031-01-01'),
  ('50000000-0000-0000-0000-0000000000f2', 'X-2031-900', 'Obra outra', '20000000-0000-0000-0000-000000000001', '2031-01-01');
insert into public.obras (id, nome, cliente_id, data_inicio) values
  ('50000000-0000-0000-0000-0000000000f3', 'Obra auto', '20000000-0000-0000-0000-000000000001', '2031-02-01'),
  ('50000000-0000-0000-0000-0000000000f4', 'Obra 2032', '20000000-0000-0000-0000-000000000001', '2032-02-01');
select pg_temp.igual(((select codigo from public.obras where id = '50000000-0000-0000-0000-0000000000f3') = '2031-051')::int, 1, 'código de obra = maior do ano + 1');
select pg_temp.igual(((select codigo from public.obras where id = '50000000-0000-0000-0000-0000000000f4') = '2032-001')::int, 1, 'primeira obra do ano');
delete from public.obras where id in ('50000000-0000-0000-0000-0000000000f1', '50000000-0000-0000-0000-0000000000f2', '50000000-0000-0000-0000-0000000000f3', '50000000-0000-0000-0000-0000000000f4');

-- Artigos sem código do fornecedor: maior <PREFIXO>-NNNN + 1
insert into public.artigos (id, codigo, descricao) values ('40000000-0000-0000-0000-00000000cd01', 'art-0420', 'Artigo manual');
insert into public.artigos (id, descricao) values ('40000000-0000-0000-0000-00000000cd02', 'Artigo auto');
select pg_temp.igual(((select codigo from public.artigos where id = '40000000-0000-0000-0000-00000000cd02') = 'ART-0421')::int, 1, 'código de artigo = maior do prefixo + 1');
delete from public.artigos where id in ('40000000-0000-0000-0000-00000000cd01', '40000000-0000-0000-0000-00000000cd02');

-- Artigo com fornecedor principal: código <nº fornecedor>-<código do fornecedor>
insert into public.artigos (id, descricao, fornecedor_id, referencia_fornecedor) values
  ('40000000-0000-0000-0000-0000000000a1', 'Tomada Efapel 16A', '10000000-0000-0000-0000-00000000000c', 'efap16A');
select pg_temp.igual((select (codigo = '50-efap16A')::int from public.artigos where id = '40000000-0000-0000-0000-0000000000a1'), 1, 'código do produto 50-efap16A');
select pg_temp.igual((select count(*) from public.artigo_referencias where artigo_id = '40000000-0000-0000-0000-0000000000a1' and referencia = 'efap16A'),
  1, 'código do fornecedor guardado nas referências');
select pg_temp.deve_falhar($q$insert into public.artigos (codigo, descricao) values ('50-EFAP16A', 'Duplicado')$q$, 'código de produto repetido (maiúsculas)');
select pg_temp.deve_falhar($q$insert into public.artigos (descricao, fornecedor_id, referencia_fornecedor) values ('Outro', '10000000-0000-0000-0000-00000000000c', 'efap16A')$q$,
  'código do fornecedor já usado noutro artigo');
select pg_temp.deve_falhar($q$insert into public.artigos (descricao, referencia_fornecedor) values ('Sem fornecedor', 'X1')$q$, 'código do fornecedor sem fornecedor');
select pg_temp.deve_falhar($q$delete from public.artigo_referencias where artigo_id = '40000000-0000-0000-0000-0000000000a1'$q$, 'apagar a referência principal');
-- Mudar o código do fornecedor: o código do produto mantém-se, a referência acompanha
update public.artigos set referencia_fornecedor = 'efap16B' where id = '40000000-0000-0000-0000-0000000000a1';
select pg_temp.igual((select (codigo = '50-efap16A')::int from public.artigos where id = '40000000-0000-0000-0000-0000000000a1'), 1, 'código do produto não muda');
select pg_temp.igual((select count(*) from public.artigo_referencias where artigo_id = '40000000-0000-0000-0000-0000000000a1'),
  1, 'referência principal substituída (sem duplicar)');
-- Fornecedor sem código do fornecedor => código da família como antes
insert into public.artigos (id, descricao, familia_id, fornecedor_id) values
  ('40000000-0000-0000-0000-0000000000a2', 'Tomada dupla', '30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000c');
select pg_temp.igual((select (codigo ~ '^TOM-[0-9]{4}$')::int from public.artigos where id = '40000000-0000-0000-0000-0000000000a2'), 1, 'código automático pela família');
delete from public.artigos where id = '40000000-0000-0000-0000-0000000000a2';

-- Compras para o armazém (obra nula). Preço de compra = compra mais recente.
insert into public.compras (id, fornecedor_id, data, documento) values
  ('60000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000c', '2026-12-10', 'ARM-1'),
  ('60000000-0000-0000-0000-0000000000a0', '10000000-0000-0000-0000-00000000000c', '2026-12-01', 'ARM-0');
insert into public.materiais (id, obra_id, artigo_id, compra_id, quantidade, custo_unitario, preco_venda_unitario) values
  ('70000000-0000-0000-0000-0000000000a1', null, '40000000-0000-0000-0000-0000000000a1', '60000000-0000-0000-0000-0000000000a1', 10, 2, 5);
select pg_temp.igual((select count(*) from public.materiais where id = '70000000-0000-0000-0000-0000000000a1' and preco_venda_unitario is null),
  1, 'material em armazém fica sem preço de venda');
select public.registar_compra('10000000-0000-0000-0000-00000000000c', '2026-12-12', 'ARM-2', null,
  '[{"obra_id":null,"artigo_id":"40000000-0000-0000-0000-0000000000a1","quantidade":5,"custo_unitario":3,"desconto_pct":10}]'::jsonb);
select pg_temp.igual((select preco_compra from public.artigos where id = '40000000-0000-0000-0000-0000000000a1'), 2.7000, 'preço de compra = última compra (3 × 0,9)');
insert into public.materiais (obra_id, artigo_id, compra_id, quantidade, custo_unitario) values
  (null, '40000000-0000-0000-0000-0000000000a1', '60000000-0000-0000-0000-0000000000a0', 1, 9);
select pg_temp.igual((select preco_compra from public.artigos where id = '40000000-0000-0000-0000-0000000000a1'), 2.7000, 'compra antiga lançada depois não muda o preço de compra');
select pg_temp.igual((select quantidade from public.v_stock where artigo_id = '40000000-0000-0000-0000-0000000000a1'), 16, 'stock: 1 + 10 + 5');
select pg_temp.igual((select valor from public.v_stock where artigo_id = '40000000-0000-0000-0000-0000000000a1'), 42.50, 'valor do stock: 9 + 20 + 13,50');
create temp table t_lucro_antes as select lucro, custo_materiais from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000001';
grant select on t_lucro_antes to authenticated;

-- Atribuir 12 un. à Casa Silva por ordem de entrada: 1 × 9 + 10 × 2 + 1 × 2,70
select pg_temp.igual(public.saida_stock('40000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-000000000001', 12, '2026-12-13', 4, null),
  3, 'saída para obra usa 3 lotes (FIFO)');
select pg_temp.igual((select sum(custo_total) from public.v_materiais where obra_id = '50000000-0000-0000-0000-000000000001' and artigo_id = '40000000-0000-0000-0000-0000000000a1'),
  31.70, 'custo na obra ao custo de cada lote');
select pg_temp.igual((select sum(venda_total) from public.v_materiais where obra_id = '50000000-0000-0000-0000-000000000001' and artigo_id = '40000000-0000-0000-0000-0000000000a1'),
  48.00, 'venda na obra (12 × 4)');
select pg_temp.igual((select lucro from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000001') - (select lucro from t_lucro_antes),
  16.30, 'lucro da obra sobe 48 − 31,70');
select pg_temp.igual((select valor from public.v_stock where artigo_id = '40000000-0000-0000-0000-0000000000a1'), 10.80, 'stock restante: 4 × 2,70');
select pg_temp.deve_falhar($q$select public.saida_stock('40000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-000000000001', 5, null, null, null)$q$, 'stock insuficiente');
select pg_temp.igual((select quantidade from public.v_stock where artigo_id = '40000000-0000-0000-0000-0000000000a1'), 4, 'saída falhada não mexe no stock');
select pg_temp.deve_falhar($q$select public.saida_stock('40000000-0000-0000-0000-0000000000a1', null, 1, null, 3, null)$q$, 'outra saída com preço de venda');
select pg_temp.deve_falhar($q$select public.saida_stock('40000000-0000-0000-0000-0000000000a1', null, 0.0001, null, null, null)$q$, 'quantidade com mais de 3 casas');

-- Outra saída do armazém (quebra): não entra em nenhuma obra
select public.saida_stock('40000000-0000-0000-0000-0000000000a1', null, 1, null, null, 'Partida');
select pg_temp.igual((select quantidade from public.v_stock where artigo_id = '40000000-0000-0000-0000-0000000000a1'), 3, 'stock depois da quebra');

-- Devolver 2 un. da obra ao armazém (ao custo de 2): sai do custo da obra, não é "outra saída"
insert into public.sobras (material_origem_id, quantidade, para_armazem)
select id, 2, true from public.materiais
where obra_id = '50000000-0000-0000-0000-000000000001' and artigo_id = '40000000-0000-0000-0000-0000000000a1' and custo_unitario = 2;
select pg_temp.igual((select valor from public.v_stock where artigo_id = '40000000-0000-0000-0000-0000000000a1'), 12.10, 'stock: 3 × 2,70 + 2 × 2');
select pg_temp.igual((select custo_materiais from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000001') - (select custo_materiais from t_lucro_antes),
  27.70, 'custo da obra desce o valor devolvido');
select pg_temp.igual((select custo_outras_saidas from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000001'), 0, 'devolução não é outra saída');
select pg_temp.deve_falhar(
  $q$insert into public.sobras (material_origem_id, quantidade, para_armazem) select id, 1, true from public.materiais where obra_id is null and compra_id is not null and custo_unitario = 3$q$,
  'devolver ao armazém material que já está no armazém');
select pg_temp.deve_falhar(
  $q$insert into public.sobras (material_origem_id, quantidade, para_armazem, destino_obra_id) select id, 1, true, '50000000-0000-0000-0000-000000000002' from public.materiais where obra_id = '50000000-0000-0000-0000-000000000001' and artigo_id = '40000000-0000-0000-0000-0000000000a1' and custo_unitario = 2$q$,
  'armazém e obra ao mesmo tempo');
select pg_temp.deve_falhar(
  $q$update public.materiais set obra_id = '50000000-0000-0000-0000-000000000002' where obra_id is null and origem_material_id is not null$q$,
  'mover diretamente para uma obra um lote devolvido ao armazém');
select pg_temp.deve_falhar(
  $q$update public.materiais set obra_id = '50000000-0000-0000-0000-000000000002' where id = '70000000-0000-0000-0000-0000000000a1'$q$,
  'mudar para obra um lote de armazém com saídas');

-- Anular a atribuição de 1 un. (lote de 2,70): volta ao stock
delete from public.sobras s
using public.materiais m
where m.id = s.material_origem_id and m.obra_id is null and m.compra_id is not null
  and m.custo_unitario = 3 and s.destino_obra_id = '50000000-0000-0000-0000-000000000001';
select pg_temp.igual((select quantidade from public.v_stock where artigo_id = '40000000-0000-0000-0000-0000000000a1'), 6, 'anular a atribuição devolve ao stock');
select pg_temp.igual((select count(*) from public.v_sobras where origem_armazem), 3, 'v_sobras mostra as saídas do armazém');

-- Devolução ao fornecedor (nota de crédito) a partir da obra: 3 un. do lote a 2
insert into public.sobras (id, material_origem_id, quantidade, devolucao)
select '80000000-0000-0000-0000-0000000000d1', id, 3, true from public.materiais
where obra_id = '50000000-0000-0000-0000-000000000001' and artigo_id = '40000000-0000-0000-0000-0000000000a1' and custo_unitario = 2;
select pg_temp.igual((select valor_recuperado_unitario from public.sobras where id = '80000000-0000-0000-0000-0000000000d1'), 2, 'valor creditado por omissão = custo efetivo');
select pg_temp.igual((select count(*) from public.v_sobras where id = '80000000-0000-0000-0000-0000000000d1'
  and fornecedor_id = '10000000-0000-0000-0000-00000000000c' and compra_id = '60000000-0000-0000-0000-0000000000a1' and documento is null),
  1, 'devolução: fornecedor e compra de origem, nota de crédito por receber');
select pg_temp.igual((select custo_devolucoes from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000001'), 6, 'custo devolvido na obra');
select pg_temp.igual((select valor_creditado_devolucoes from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000001'), 6, 'valor creditado na obra');
select pg_temp.igual((select custo_outras_saidas from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000001'), 0, 'devolução ao fornecedor não é outra saída');
select pg_temp.igual((select custo_materiais from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000001') - (select custo_materiais from t_lucro_antes),
  19.00, 'custo da obra desce o valor devolvido ao fornecedor (31,70 − 4 − 2,70 − 6)');
-- A nota de crédito chega depois, com outro valor
update public.sobras set documento = '  NC 2026/12 ', valor_recuperado_unitario = 1.5 where id = '80000000-0000-0000-0000-0000000000d1';
select pg_temp.igual((select (documento = 'NC 2026/12')::int from public.sobras where id = '80000000-0000-0000-0000-0000000000d1'), 1, 'nº da nota de crédito sem espaços');
select pg_temp.igual((select valor_creditado_devolucoes from public.v_obras_resumo where id = '50000000-0000-0000-0000-000000000001'), 4.50, 'valor creditado corrigido');
select pg_temp.deve_falhar($q$update public.sobras set devolucao = false, documento = null where id = '80000000-0000-0000-0000-0000000000d1'$q$, 'mudar o tipo de uma devolução');
select pg_temp.deve_falhar($q$update public.sobras set documento = repeat('x', 61) where id = '80000000-0000-0000-0000-0000000000d1'$q$, 'nº da nota de crédito longo');
select pg_temp.deve_falhar(
  $q$insert into public.sobras (material_origem_id, quantidade, devolucao, para_armazem) select id, 1, true, true from public.materiais where obra_id = '50000000-0000-0000-0000-000000000001' and artigo_id = '40000000-0000-0000-0000-0000000000a1' and custo_unitario = 2$q$,
  'devolução com destino armazém');
select pg_temp.deve_falhar(
  $q$insert into public.sobras (material_origem_id, quantidade, documento) select id, 1, 'NC 1' from public.materiais where obra_id = '50000000-0000-0000-0000-000000000001' and artigo_id = '40000000-0000-0000-0000-0000000000a1' and custo_unitario = 2$q$,
  'nota de crédito numa saída que não é devolução');
select pg_temp.deve_falhar(
  $q$insert into public.sobras (material_origem_id, quantidade, devolucao) select id, 6, true from public.materiais where obra_id = '50000000-0000-0000-0000-000000000001' and artigo_id = '40000000-0000-0000-0000-0000000000a1' and custo_unitario = 2$q$,
  'devolver mais do que o disponível na obra');

-- Devolução do armazém: só lotes desse fornecedor, por ordem de entrada
select pg_temp.deve_falhar($q$select public.devolucao_stock('40000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000b', 1, null, null, null, null)$q$,
  'devolver a um fornecedor sem stock dele');
select pg_temp.deve_falhar($q$select public.devolucao_stock('40000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000c', 7, null, null, null, null)$q$,
  'devolver mais do que o stock');
select pg_temp.deve_falhar($q$select public.devolucao_stock('40000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000c', 1, null, null, -1, null)$q$,
  'valor creditado negativo');
select pg_temp.igual(public.devolucao_stock('40000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000c', 5, '2026-12-14', 'NC 7', null, 'Erro de encomenda'),
  2, 'devolução do armazém usa 2 lotes (FIFO)');
select pg_temp.igual((select quantidade from public.v_stock where artigo_id = '40000000-0000-0000-0000-0000000000a1'), 1, 'stock depois da devolução');
select pg_temp.igual((select sum(valor_recuperado_total) from public.v_sobras where devolucao and origem_armazem and documento = 'NC 7'),
  12.10, 'creditado ao custo de cada lote: 2 × 2 + 3 × 2,70');
select pg_temp.igual((select sum(valor_recuperado_total) from public.v_sobras where devolucao), 16.60, 'total creditado ao fornecedor');
reset role;

-- Intruso e anónimo: nada
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000002"}', false); end $$;
select pg_temp.igual((select count(*) from public.v_stock), 0, 'intruso não vê o stock');
select pg_temp.deve_falhar($q$select public.saida_stock('40000000-0000-0000-0000-0000000000a1', null, 1, null, null, null)$q$, 'intruso tira stock');
select pg_temp.deve_falhar($q$select public.devolucao_stock('40000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000c', 1, null, null, null, null)$q$, 'intruso devolve stock');
select pg_temp.igual((select count(*) from public.v_sobras where devolucao), 0, 'intruso não vê devoluções');
reset role;
set role anon;
select pg_temp.deve_falhar($q$select * from public.v_stock$q$, 'anon lê stock');
select pg_temp.deve_falhar($q$select public.saida_stock(null, null, 1, null, null, null)$q$, 'anon tira stock');
select pg_temp.deve_falhar($q$select public.devolucao_stock(null, null, 1, null, null, null, null)$q$, 'anon devolve stock');
reset role;

-- =============================================================================
-- Funcionários e mão de obra por funcionário
-- =============================================================================
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000001"}', false); end $$;
insert into public.funcionarios (id, nome, funcao, custo_hora, preco_hora) values
  ('90000000-0000-0000-0000-000000000001', 'João Silva', 'Eletricista', 12, 25),
  ('90000000-0000-0000-0000-000000000002', 'Rui Costa', 'Ajudante', 8, 15);
select pg_temp.deve_falhar($q$insert into public.funcionarios (nome) values (' joão silva ')$q$, 'funcionário com nome repetido');
select pg_temp.deve_falhar($q$insert into public.funcionarios (nome, preco_hora) values ('X', -1)$q$, 'preço/hora negativo');
select pg_temp.deve_falhar($q$insert into public.funcionarios (nome, telefone) values ('Y', 'abc')$q$, 'telefone inválido');
insert into public.obra_custos (obra_id, tipo, descricao, quantidade, unidade, custo_unitario, preco_venda_unitario, funcionario_id) values
  ('50000000-0000-0000-0000-000000000001', 'mao_obra', 'Mão de obra – João Silva', 8, 'h', 12, 25, '90000000-0000-0000-0000-000000000001');
select pg_temp.deve_falhar($q$insert into public.obra_custos (obra_id, tipo, descricao, custo_unitario, funcionario_id) values ('50000000-0000-0000-0000-000000000001', 'deslocacao', 'Viagem', 10, '90000000-0000-0000-0000-000000000001')$q$,
  'funcionário só em mão de obra');
-- Mudar o preço do funcionário não altera lançamentos passados
update public.funcionarios set preco_hora = 30 where id = '90000000-0000-0000-0000-000000000001';
select pg_temp.igual((select preco_venda_unitario from public.obra_custos where funcionario_id = '90000000-0000-0000-0000-000000000001'), 25, 'lançamento mantém o preço da altura');
select pg_temp.deve_falhar($q$delete from public.funcionarios where id = '90000000-0000-0000-0000-000000000001'$q$, 'eliminar funcionário com lançamentos');
delete from public.funcionarios where id = '90000000-0000-0000-0000-000000000002';
select pg_temp.igual((select count(*) from public.auditoria where tabela = 'funcionarios'), 4, 'auditoria dos funcionários');
reset role;
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000002"}', false); end $$;
select pg_temp.igual((select count(*) from public.funcionarios), 0, 'intruso não vê funcionários');
select pg_temp.deve_falhar($q$insert into public.funcionarios (nome) values ('Intruso')$q$, 'intruso cria funcionário');
reset role;
set role anon;
select pg_temp.deve_falhar($q$select * from public.funcionarios$q$, 'anon lê funcionários');
reset role;

-- =============================================================================
-- Importação (Excel): tudo ou nada, códigos explícitos primeiro
-- =============================================================================
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000001"}', false); end $$;
select pg_temp.igual((public.importar_entidades('clientes', '[
  {"nome":"Imp Cliente A","nif":"508880017","email":"a@exemplo.example","arquivado":false},
  {"nome":"Imp Cliente B","nif":null,"arquivado":true}]'::jsonb) ->> 'novos')::int, 2, 'importa clientes novos');
select pg_temp.igual((select count(*) from public.clientes where nome like 'Imp Cliente %'), 2, 'clientes importados existem');
select pg_temp.igual((public.importar_entidades('clientes', jsonb_build_array(jsonb_build_object(
  'id', (select id from public.clientes where nif = '508880017'), 'nome', 'Imp Cliente A2', 'nif', '508880017', 'arquivado', false))) ->> 'atualizados')::int,
  1, 'atualiza cliente existente');
select pg_temp.igual((select count(*) from public.clientes where nome = 'Imp Cliente A2'), 1, 'cliente atualizado');
-- Tudo ou nada: um NIF inválido anula a importação inteira
select pg_temp.deve_falhar($q$select public.importar_entidades('clientes', '[{"nome":"Imp C","nif":"259990019"},{"nome":"Imp D","nif":"123"}]'::jsonb)$q$, 'importação com linha inválida');
select pg_temp.igual((select count(*) from public.clientes where nome in ('Imp C', 'Imp D')), 0, 'nada fica gravado depois de um erro');
select pg_temp.deve_falhar($q$select public.importar_entidades('obras', '[]'::jsonb)$q$, 'tabela não permitida');
select pg_temp.deve_falhar($q$select public.importar_entidades('clientes', '{}'::jsonb)$q$, 'linhas que não são lista');
select pg_temp.deve_falhar($q$select public.importar_entidades('clientes', (select jsonb_agg(jsonb_build_object('nome', 'x' || g)) from generate_series(1, 5001) g))$q$, 'mais de 5000 linhas');
-- Fornecedores: os automáticos não ocupam o código indicado noutra linha
select pg_temp.igual((public.importar_entidades('fornecedores', jsonb_build_array(
  jsonb_build_object('nome', 'Imp Forn Auto', 'nif', '259990019', 'arquivado', false, 'ordem', 1),
  jsonb_build_object('nome', 'Imp Forn Cod', 'codigo', (select max(codigo) + 1 from public.fornecedores), 'arquivado', false, 'ordem', 2))) ->> 'novos')::int,
  2, 'importa fornecedores');
select pg_temp.igual((select (select codigo from public.fornecedores where nome = 'Imp Forn Auto') - (select codigo from public.fornecedores where nome = 'Imp Forn Cod')), 1,
  'código automático depois do código indicado');
-- Artigos: cria famílias em falta e respeita o código do ficheiro
select pg_temp.igual((public.importar_artigos('[
  {"codigo":"TOC-IMP-1","descricao":"Imp artigo 1","unidade":"un","iva_taxa":23,"preco_venda_habitual":10,"preco_compra":6,"familia":"Imp Família","arquivado":false,"ordem":1},
  {"codigo":"TOC-IMP-2","descricao":"Imp artigo 2","unidade":"m","iva_taxa":6,"familia":"imp família","arquivado":false,"ordem":2}]'::jsonb) ->> 'familias')::int,
  1, 'cria a família em falta uma só vez');
select pg_temp.igual((select count(*) from public.artigos a join public.familias f on f.id = a.familia_id
  where a.codigo in ('TOC-IMP-1', 'TOC-IMP-2') and f.nome = 'Imp Família'), 2, 'artigos importados com família e código do ficheiro');
select pg_temp.igual((public.importar_artigos(jsonb_build_array(jsonb_build_object(
  'id', (select id from public.artigos where codigo = 'TOC-IMP-1'), 'descricao', 'Imp artigo 1b', 'unidade', 'un', 'iva_taxa', 23,
  'preco_venda_habitual', 12, 'preco_compra', 6, 'familia', null, 'arquivado', false))) ->> 'atualizados')::int, 1, 'atualiza artigo');
select pg_temp.igual((select count(*) from public.artigos where codigo = 'TOC-IMP-1' and descricao = 'Imp artigo 1b'
  and preco_venda_habitual = 12 and familia_id is not null), 1, 'atualização mantém a família quando o ficheiro não a traz');
select pg_temp.deve_falhar($q$select public.importar_artigos('[{"codigo":"TOC-IMP-3","descricao":"x","unidade":"caixote","iva_taxa":23}]'::jsonb)$q$, 'unidade inválida');
select pg_temp.deve_falhar($q$select public.importar_artigos('[{"codigo":"toc-imp-2","descricao":"x","unidade":"un","iva_taxa":23}]'::jsonb)$q$, 'código repetido (maiúsculas)');
-- Com fornecedor: código <nº>-<código fornecedor>, fornecedor principal e referência
select public.importar_artigos(jsonb_build_array(jsonb_build_object(
  'codigo', (select codigo from public.fornecedores where nome = 'Imp Forn Cod') || '-AbC 1', 'descricao', 'Imp com fornecedor',
  'unidade', 'un', 'iva_taxa', 23, 'arquivado', false, 'ordem', 1,
  'fornecedor_id', (select id from public.fornecedores where nome = 'Imp Forn Cod'), 'referencia_fornecedor', 'AbC 1')));
select pg_temp.igual((select count(*) from public.artigos a join public.fornecedores f on f.id = a.fornecedor_id
  join public.artigo_referencias r on r.artigo_id = a.id and r.fornecedor_id = f.id and r.referencia = 'AbC 1'
  where f.nome = 'Imp Forn Cod' and a.referencia_fornecedor = 'AbC 1' and a.codigo = f.codigo || '-AbC 1'), 1, 'artigo importado com fornecedor principal');
-- Artigo existente sem fornecedor passa a tê-lo como principal
select public.importar_artigos(jsonb_build_array(jsonb_build_object(
  'id', (select id from public.artigos where codigo = 'TOC-IMP-2'), 'descricao', 'Imp artigo 2', 'unidade', 'm', 'iva_taxa', 6, 'arquivado', false,
  'fornecedor_id', (select id from public.fornecedores where nome = 'Imp Forn Auto'), 'referencia_fornecedor', 'T2')));
select pg_temp.igual((select count(*) from public.artigos a join public.fornecedores f on f.id = a.fornecedor_id
  where a.codigo = 'TOC-IMP-2' and f.nome = 'Imp Forn Auto' and a.referencia_fornecedor = 'T2'), 1, 'existente sem fornecedor ganha principal (código mantém-se)');
-- Existente com outro principal: fica referência adicional, o principal não muda
select public.importar_artigos(jsonb_build_array(jsonb_build_object(
  'id', (select id from public.artigos where codigo = 'TOC-IMP-2'), 'descricao', 'Imp artigo 2', 'unidade', 'm', 'iva_taxa', 6, 'arquivado', false,
  'fornecedor_id', (select id from public.fornecedores where nome = 'Imp Forn Cod'), 'referencia_fornecedor', 'X9')));
select pg_temp.igual((select count(*) from public.artigos a join public.fornecedores f on f.id = a.fornecedor_id
  where a.codigo = 'TOC-IMP-2' and f.nome = 'Imp Forn Auto'), 1, 'principal mantém-se');
select pg_temp.igual((select count(*) from public.artigo_referencias r join public.artigos a on a.id = r.artigo_id where a.codigo = 'TOC-IMP-2'), 2,
  'referência adicional do outro fornecedor');
reset role;
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000002"}', false); end $$;
select pg_temp.deve_falhar($q$select public.importar_entidades('clientes', '[{"nome":"Intruso"}]'::jsonb)$q$, 'intruso importa clientes');
select pg_temp.deve_falhar($q$select public.importar_artigos('[]'::jsonb)$q$, 'intruso importa artigos');
reset role;
set role anon;
select pg_temp.deve_falhar($q$select public.importar_entidades('clientes', '[]'::jsonb)$q$, 'anon importa');
reset role;

-- =============================================================================
-- Utilizador de backup: lê tudo (incluindo a conta com 2FA), não altera nada
-- =============================================================================
select pg_temp.igual(
  (select count(*) from pg_roles where rolname = 'backup_leitura' and not rolcanlogin and rolbypassrls and not rolsuper),
  1, 'backup_leitura criado sem login, com bypassrls e sem superuser');
select pg_temp.igual(
  (select count(*) from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
   where r.rolname = 'backup_leitura' and 'default_transaction_read_only=on' = any (s.setconfig)),
  1, 'backup_leitura abre sessões só de leitura');
grant execute on function pg_temp.deve_falhar(text, text), pg_temp.igual(numeric, numeric, text) to backup_leitura;
set role backup_leitura;
select pg_temp.igual(case when (select count(*) from public.obras) > 0 and (select count(*) from private.contadores) > 0
  and (select count(*) from private.utilizadores_autorizados) = 1 and (select count(*) from auth.users) = 2
  and (select count(*) from auth.mfa_factors) = 0 then 1 else 0 end, 1, 'backup_leitura lê public, private e auth (ignora RLS)');
select pg_temp.deve_falhar($q$insert into public.clientes (nome) values ('x')$q$, 'backup_leitura insere cliente');
select pg_temp.deve_falhar($q$update public.obras set nome = 'x'$q$, 'backup_leitura altera obras');
select pg_temp.deve_falhar($q$delete from public.auditoria$q$, 'backup_leitura apaga auditoria');
select pg_temp.deve_falhar($q$delete from private.utilizadores_autorizados$q$, 'backup_leitura retira autorizações');
select pg_temp.deve_falhar($q$update auth.users set email = 'x'$q$, 'backup_leitura altera contas');
select pg_temp.deve_falhar($q$select public.registar_compra(null, null, null, null, '[]'::jsonb)$q$, 'backup_leitura regista compra');
reset role;
-- =============================================================================
-- Partes da obra (orçamento e extras) e mão de obra
-- =============================================================================
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000001"}', false); end $$;
select pg_temp.igual((select count(*) from public.obras o where not exists (select 1 from public.obra_partes p where p.obra_id = o.id and p.numero = 0)),
  0, 'todas as obras têm Orçamento');
insert into public.obras (id, nome, cliente_id, data_inicio) values
  ('50000000-0000-0000-0000-0000000000e1', 'Obra com extras', '20000000-0000-0000-0000-000000000001', '2026-12-01'),
  ('50000000-0000-0000-0000-0000000000e2', 'Outra obra', '20000000-0000-0000-0000-000000000001', '2026-12-01');
select pg_temp.igual((select count(*) from public.obra_partes where obra_id = '50000000-0000-0000-0000-0000000000e1' and numero = 0 and nome = 'Orçamento' and cobrar),
  1, 'obra nova recebe o Orçamento');
insert into public.obra_partes (id, obra_id, nome, horas_previstas, valor_orcamentado) values
  ('90000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-0000000000e1', '  Instalação de AC ', 10, 500);
insert into public.obra_partes (id, obra_id, nome, cobrar) values
  ('90000000-0000-0000-0000-0000000000e2', '50000000-0000-0000-0000-0000000000e1', 'Ligação pedida em obra', false);
select pg_temp.igual((select numero from public.obra_partes where id = '90000000-0000-0000-0000-0000000000e1'), 1, 'Extra 1');
select pg_temp.igual((select numero from public.obra_partes where id = '90000000-0000-0000-0000-0000000000e2'), 2, 'Extra 2');
select pg_temp.igual((select (nome = 'Instalação de AC')::int from public.obra_partes where id = '90000000-0000-0000-0000-0000000000e1'), 1, 'nome do extra sem espaços');
select pg_temp.deve_falhar($q$insert into public.obra_partes (obra_id, nome) values ('50000000-0000-0000-0000-0000000000e1', 'INSTALAÇÃO DE AC')$q$, 'extra com nome repetido');
select pg_temp.deve_falhar($q$update public.obra_partes set cobrar = false where obra_id = '50000000-0000-0000-0000-0000000000e1' and numero = 0$q$, 'Orçamento não cobrado');
select pg_temp.deve_falhar($q$update public.obra_partes set nome = 'Base' where obra_id = '50000000-0000-0000-0000-0000000000e1' and numero = 0$q$, 'mudar o nome do Orçamento');
select pg_temp.deve_falhar($q$delete from public.obra_partes where obra_id = '50000000-0000-0000-0000-0000000000e1' and numero = 0$q$, 'apagar o Orçamento');
select pg_temp.deve_falhar($q$update public.obra_partes set numero = 7 where id = '90000000-0000-0000-0000-0000000000e1'$q$, 'mudar o número do extra');
select pg_temp.deve_falhar($q$update public.obra_partes set obra_id = '50000000-0000-0000-0000-0000000000e2' where id = '90000000-0000-0000-0000-0000000000e1'$q$, 'mudar o extra de obra');

-- Material: sem parte = Orçamento; parte de outra obra recusada
insert into public.compras (id, fornecedor_id, data, documento) values
  ('60000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-00000000000c', '2026-12-02', 'EXT-1');
insert into public.materiais (id, obra_id, artigo_id, compra_id, quantidade, custo_unitario, preco_venda_unitario) values
  ('70000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-0000000000e1', '40000000-0000-0000-0000-0000000000a1', '60000000-0000-0000-0000-0000000000e1', 10, 2, 3);
insert into public.materiais (id, obra_id, artigo_id, compra_id, quantidade, custo_unitario, preco_venda_unitario, parte_id) values
  ('70000000-0000-0000-0000-0000000000e2', '50000000-0000-0000-0000-0000000000e1', '40000000-0000-0000-0000-0000000000a1', '60000000-0000-0000-0000-0000000000e1', 4, 5, 8, '90000000-0000-0000-0000-0000000000e1'),
  ('70000000-0000-0000-0000-0000000000e3', '50000000-0000-0000-0000-0000000000e1', '40000000-0000-0000-0000-0000000000a1', '60000000-0000-0000-0000-0000000000e1', 2, 10, null, '90000000-0000-0000-0000-0000000000e2');
insert into public.materiais (id, obra_id, artigo_id, compra_id, quantidade, custo_unitario) values
  ('70000000-0000-0000-0000-0000000000e4', null, '40000000-0000-0000-0000-0000000000a1', '60000000-0000-0000-0000-0000000000e1', 1, 1);
select pg_temp.igual((select count(*) from public.materiais m join public.obra_partes p on p.id = m.parte_id where m.id = '70000000-0000-0000-0000-0000000000e1' and p.numero = 0),
  1, 'material sem parte vai para o Orçamento');
select pg_temp.igual((select count(*) from public.materiais where id = '70000000-0000-0000-0000-0000000000e4' and parte_id is null), 1, 'material em armazém sem parte');
select pg_temp.deve_falhar(
  $q$insert into public.materiais (obra_id, artigo_id, compra_id, quantidade, custo_unitario, parte_id) values ('50000000-0000-0000-0000-0000000000e2', '40000000-0000-0000-0000-0000000000a1', '60000000-0000-0000-0000-0000000000e1', 1, 1, '90000000-0000-0000-0000-0000000000e1')$q$,
  'parte de outra obra');

-- Custos: mão de obra em horas e em dias
insert into public.funcionarios (id, nome, custo_hora, preco_hora) values ('a0000000-0000-0000-0000-0000000000e1', 'Rui Teste', 10, 20);
insert into public.obra_custos (obra_id, tipo, descricao, data, quantidade, unidade, custo_unitario, preco_venda_unitario, funcionario_id, parte_id) values
  ('50000000-0000-0000-0000-0000000000e1', 'mao_obra', 'Mão de obra', '2026-12-03', 8, 'h', 10, 20, 'a0000000-0000-0000-0000-0000000000e1', '90000000-0000-0000-0000-0000000000e1'),
  ('50000000-0000-0000-0000-0000000000e1', 'mao_obra', 'Mão de obra', '2026-12-04', 2, 'h', 10, 20, 'a0000000-0000-0000-0000-0000000000e1', '90000000-0000-0000-0000-0000000000e2');
insert into public.obra_custos (obra_id, tipo, descricao, data, quantidade, unidade, custo_unitario, preco_venda_unitario) values
  ('50000000-0000-0000-0000-0000000000e1', 'mao_obra', 'Equipa', '2026-12-05', 1, 'dia', 80, null);
select pg_temp.igual((select horas from public.v_obra_custos where obra_id = '50000000-0000-0000-0000-0000000000e1' and unidade = 'dia'), 8, '1 dia = 8 h');
select pg_temp.igual((select count(*) from public.v_obra_custos where obra_id = '50000000-0000-0000-0000-0000000000e1' and unidade = 'dia' and parte_numero = 0),
  1, 'custo sem parte vai para o Orçamento');
select pg_temp.igual((select count(*) from public.v_obra_custos where funcionario_nome = 'Rui Teste'), 2, 'mão de obra por funcionário');

-- Resumo por parte: extra não cobrado tem venda 0 mas o custo conta
select pg_temp.igual((select custo_total from public.v_obra_partes where id = '90000000-0000-0000-0000-0000000000e1'), 100, 'Extra 1: custo 4 × 5 + 8 h × 10');
select pg_temp.igual((select venda_total from public.v_obra_partes where id = '90000000-0000-0000-0000-0000000000e1'), 192, 'Extra 1: venda 4 × 8 + 8 h × 20');
select pg_temp.igual((select horas from public.v_obra_partes where id = '90000000-0000-0000-0000-0000000000e1'), 8, 'Extra 1: horas reais');
select pg_temp.igual((select venda_total from public.v_obra_partes where id = '90000000-0000-0000-0000-0000000000e2'), 0, 'extra não cobrado: venda 0');
select pg_temp.igual((select custo_total from public.v_obra_partes where id = '90000000-0000-0000-0000-0000000000e2'), 40, 'extra não cobrado: custo 2 × 10 + 2 h × 10');
select pg_temp.igual((select venda_sem_oferta from public.v_obra_partes where id = '90000000-0000-0000-0000-0000000000e2'), 40, 'extra não cobrado: valor que se cobraria (2 h × 20)');
select pg_temp.igual((select venda_total from public.v_materiais where id = '70000000-0000-0000-0000-0000000000e3'), 0, 'material de extra não cobrado sem venda');
select pg_temp.igual((select extras from public.v_obras_resumo where id = '50000000-0000-0000-0000-0000000000e1'), 2, 'nº de extras na obra');
select pg_temp.igual((select custo_extras_nao_cobrados from public.v_obras_resumo where id = '50000000-0000-0000-0000-0000000000e1'), 40, 'custo dos extras não cobrados');
select pg_temp.igual((select custo_total from public.v_obras_resumo where id = '50000000-0000-0000-0000-0000000000e1'), 240, 'custo total da obra: 20 + 100 + 40 + 80');
select pg_temp.igual((select venda_total from public.v_obras_resumo where id = '50000000-0000-0000-0000-0000000000e1'), 222, 'venda total da obra: 30 + 192');
select pg_temp.igual((select linhas_sem_preco from public.v_obras_resumo where id = '50000000-0000-0000-0000-0000000000e1'), 1, 'sem preço só conta partes cobradas');

-- Mudar linhas de parte e preço de uma vez
select pg_temp.igual(public.atualizar_linhas_obra('50000000-0000-0000-0000-0000000000e1',
  '[{"id":"70000000-0000-0000-0000-0000000000e1","preco":3.5,"parte_id":"90000000-0000-0000-0000-0000000000e1"},{"id":"70000000-0000-0000-0000-0000000000e4","preco":9}]'::jsonb),
  1, 'atualiza só linhas da obra');
select pg_temp.igual((select count(*) from public.materiais where id = '70000000-0000-0000-0000-0000000000e1' and parte_id = '90000000-0000-0000-0000-0000000000e1' and preco_venda_unitario = 3.5),
  1, 'linha passa para o extra com o novo preço');
select pg_temp.igual(public.atualizar_linhas_obra('50000000-0000-0000-0000-0000000000e2', '[{"id":"70000000-0000-0000-0000-0000000000e1","preco":1}]'::jsonb),
  0, 'não mexe em linhas de outra obra');
-- Mudar a linha de obra repõe a parte para o Orçamento da nova obra
update public.materiais set obra_id = '50000000-0000-0000-0000-0000000000e2' where id = '70000000-0000-0000-0000-0000000000e2';
select pg_temp.igual((select count(*) from public.materiais m join public.obra_partes p on p.id = m.parte_id where m.id = '70000000-0000-0000-0000-0000000000e2' and p.obra_id = '50000000-0000-0000-0000-0000000000e2' and p.numero = 0),
  1, 'linha mudada de obra vai para o Orçamento dessa obra');
select pg_temp.deve_falhar($q$delete from public.obra_partes where id = '90000000-0000-0000-0000-0000000000e2'$q$, 'apagar extra com lançamentos');
insert into public.obra_partes (id, obra_id, nome) values ('90000000-0000-0000-0000-0000000000e3', '50000000-0000-0000-0000-0000000000e1', 'Vazio');
delete from public.obra_partes where id = '90000000-0000-0000-0000-0000000000e3';
select pg_temp.igual((select count(*) from public.obra_partes where id = '90000000-0000-0000-0000-0000000000e3'), 0, 'apagar extra vazio');
-- Obra vazia apagada leva as partes
insert into public.obras (id, nome, cliente_id) values ('50000000-0000-0000-0000-0000000000e3', 'Obra a apagar', '20000000-0000-0000-0000-000000000001');
insert into public.obra_partes (obra_id, nome) values ('50000000-0000-0000-0000-0000000000e3', 'Extra');
delete from public.obras where id = '50000000-0000-0000-0000-0000000000e3';
select pg_temp.igual((select count(*) from public.obra_partes where obra_id = '50000000-0000-0000-0000-0000000000e3'), 0, 'apagar obra apaga as partes');
-- Compras e saída do armazém com parte
create temp table t_compra_parte as select public.registar_compra('10000000-0000-0000-0000-00000000000c', '2026-12-07', 'EXT-2', null,
  '[{"artigo_id":"40000000-0000-0000-0000-0000000000a1","obra_id":"50000000-0000-0000-0000-0000000000e1","parte_id":"90000000-0000-0000-0000-0000000000e1","quantidade":3,"custo_unitario":2},
    {"artigo_id":"40000000-0000-0000-0000-0000000000a1","obra_id":"50000000-0000-0000-0000-0000000000e1","quantidade":1,"custo_unitario":2},
    {"artigo_id":"40000000-0000-0000-0000-0000000000a1","obra_id":null,"parte_id":"90000000-0000-0000-0000-0000000000e1","quantidade":2,"custo_unitario":2}]'::jsonb) as id;
select pg_temp.igual((select count(*) from public.materiais m join t_compra_parte t on t.id = m.compra_id where m.parte_id = '90000000-0000-0000-0000-0000000000e1' and m.quantidade = 3),
  1, 'compra: linha vai para o extra escolhido');
select pg_temp.igual((select count(*) from public.materiais m join t_compra_parte t on t.id = m.compra_id join public.obra_partes p on p.id = m.parte_id where m.quantidade = 1 and p.numero = 0),
  1, 'compra: linha sem parte vai para o Orçamento');
select pg_temp.igual((select count(*) from public.materiais m join t_compra_parte t on t.id = m.compra_id where m.obra_id is null and m.parte_id is null),
  1, 'compra: linha para o armazém ignora a parte');
select pg_temp.deve_falhar($q$select public.registar_compra('10000000-0000-0000-0000-00000000000c', '2026-12-07', 'EXT-3', null,
  '[{"artigo_id":"40000000-0000-0000-0000-0000000000a1","obra_id":"50000000-0000-0000-0000-0000000000e2","parte_id":"90000000-0000-0000-0000-0000000000e1","quantidade":1,"custo_unitario":2}]'::jsonb)$q$,
  'compra com parte de outra obra');
select pg_temp.igual((select count(*) from public.compras where documento = 'EXT-3'), 0, 'compra recusada não fica gravada');
select pg_temp.igual((public.saida_stock('40000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000e1', 2, '2026-12-08', 6, null, '90000000-0000-0000-0000-0000000000e2') > 0)::int,
  1, 'saída do armazém para um extra');
select pg_temp.igual((select sum(m.quantidade) from public.materiais m join public.sobras s on s.material_destino_id = m.id
  where s.data = '2026-12-08' and m.obra_id = '50000000-0000-0000-0000-0000000000e1' and m.parte_id = '90000000-0000-0000-0000-0000000000e2' and m.preco_venda_unitario = 6),
  2, 'lote do armazém fica no extra com o preço');
select pg_temp.deve_falhar($q$select public.saida_stock('40000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000e2', 1, null, null, null, '90000000-0000-0000-0000-0000000000e1')$q$,
  'saída do armazém com parte de outra obra');
select pg_temp.igual((public.saida_stock(p_artigo_id => '40000000-0000-0000-0000-0000000000a1', p_destino_obra_id => '50000000-0000-0000-0000-0000000000e2',
  p_quantidade => 1, p_data => '2026-12-09', p_preco_venda => null, p_motivo => null) > 0)::int, 1, 'saída sem parte (chamada antiga) continua a funcionar');
reset role;

set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000002"}', false); end $$;
select pg_temp.igual((select count(*) from public.obra_partes), 0, 'intruso não vê partes');
select pg_temp.igual((select count(*) from public.v_obra_custos), 0, 'intruso não vê custos');
select pg_temp.deve_falhar($q$insert into public.obra_partes (obra_id, nome) values ('50000000-0000-0000-0000-0000000000e1', 'X')$q$, 'intruso cria extra');
select pg_temp.deve_falhar($q$select public.atualizar_linhas_obra('50000000-0000-0000-0000-0000000000e1', '[]'::jsonb)$q$, 'intruso atualiza linhas');
reset role;
set role anon;
select pg_temp.deve_falhar($q$select * from public.obra_partes$q$, 'anon lê partes');
select pg_temp.deve_falhar($q$select * from public.v_obra_partes$q$, 'anon lê resumo por parte');
select pg_temp.deve_falhar($q$select public.atualizar_linhas_obra(null, '[]'::jsonb)$q$, 'anon atualiza linhas');
reset role;
-- =============================================================================
-- Convites e gestão de utilizadores
-- =============================================================================
grant insert, select, update on auth.users to supabase_auth_admin;
grant execute on function pg_temp.deve_falhar(text, text), pg_temp.igual(numeric, numeric, text) to supabase_auth_admin;
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000001"}', false); end $$;
select public.criar_convite('  Nova@Pessoa.Example ', 'Nova Pessoa') as token_convite \gset
select pg_temp.igual(length(:'token_convite'), 64, 'token com 64 caracteres');
select pg_temp.igual((select count(*) from public.convites_em_aberto() where email = 'nova@pessoa.example'), 1, 'convite em aberto');
select pg_temp.deve_falhar($q$select public.criar_convite('autorizado@teste.local', 'X')$q$, 'convite para email com conta');
select pg_temp.deve_falhar($q$select public.criar_convite('nao-e-email', 'X')$q$, 'convite com email inválido');
select pg_temp.deve_falhar($q$select public.criar_convite('a@b.example', '  ')$q$, 'convite sem nome');
-- Um novo convite para o mesmo email substitui o anterior
select public.criar_convite('outra@pessoa.example', 'Outra') as token_antigo \gset
select public.criar_convite('outra@pessoa.example', 'Outra') as token_novo \gset
select pg_temp.igual((select count(*) from public.convites_em_aberto() where email = 'outra@pessoa.example'), 1, 'só um convite em aberto por email');
select pg_temp.igual((select count(*) from public.ver_convite(:'token_antigo')), 0, 'convite substituído deixa de valer');
select pg_temp.igual((select count(*) from public.utilizadores()), 2, 'lista de contas');
reset role;

set role anon;
select pg_temp.igual((select count(*) from public.ver_convite(:'token_convite')), 1, 'anónimo vê convite válido');
select pg_temp.igual((select count(*) from public.ver_convite(repeat('a', 64))), 0, 'token errado não mostra nada');
select pg_temp.igual((select count(*) from public.ver_convite('x')), 0, 'token malformado não mostra nada');
select pg_temp.deve_falhar($q$select public.criar_convite('a@b.example', 'A')$q$, 'anon cria convite');
select pg_temp.deve_falhar($q$select * from public.utilizadores()$q$, 'anon lista contas');
reset role;
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000002"}', false); end $$;
select pg_temp.deve_falhar($q$select public.criar_convite('a@b.example', 'A')$q$, 'intruso cria convite');
select pg_temp.deve_falhar($q$select * from public.utilizadores()$q$, 'intruso lista contas');
select pg_temp.deve_falhar($q$select public.repor_acesso('00000000-0000-0000-0000-000000000002')$q$, 'intruso autoriza-se a si próprio');
reset role;

-- Registo pelo serviço de autenticação: só com convite válido para esse email
set role supabase_auth_admin;
select pg_temp.deve_falhar($q$insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000009', 'sem@convite.example')$q$, 'registo sem convite');
select pg_temp.deve_falhar(format($q$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000009', 'outro@email.example', jsonb_build_object('convite', %L))$q$, :'token_convite'), 'convite usado com outro email');
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-000000000003', 'nova@pessoa.example', jsonb_build_object('convite', :'token_convite', 'outro', 1));
select pg_temp.deve_falhar(format($q$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000009', 'nova@pessoa.example', jsonb_build_object('convite', %L))$q$, :'token_convite'), 'convite reutilizado');
reset role;
select pg_temp.igual((select count(*) from private.utilizadores_autorizados where user_id = '00000000-0000-0000-0000-000000000003' and nome = 'Nova Pessoa'), 1, 'conta do convite fica autorizada');
select pg_temp.igual((select count(*) from auth.users where id = '00000000-0000-0000-0000-000000000003'
  and not raw_user_meta_data ? 'convite' and raw_user_meta_data ->> 'nome' = 'Nova Pessoa'), 1, 'token retirado dos metadados da conta');
select pg_temp.igual((select count(*) from private.convites where usado_em is not null and user_id = '00000000-0000-0000-0000-000000000003'), 1, 'convite marcado como usado');
-- O serviço de autenticação volta a escrever os metadados com o token: é retirado
set role supabase_auth_admin;
update auth.users set raw_user_meta_data = raw_user_meta_data || jsonb_build_object('convite', 'x') where id = '00000000-0000-0000-0000-000000000003';
reset role;
insert into auth.identities (id, user_id, identity_data) values ('1d000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003', '{"convite":"x","email":"nova@pessoa.example"}');
select pg_temp.igual((select count(*) from auth.users where id = '00000000-0000-0000-0000-000000000003' and raw_user_meta_data ? 'convite'), 0, 'token nunca fica na conta');
select pg_temp.igual((select count(*) from auth.identities where identity_data ? 'convite'), 0, 'token nunca fica na identidade');
-- Convite expirado
update private.convites set expira_em = now() - interval '1 minute' where email = 'outra@pessoa.example' and cancelado_em is null;
set role supabase_auth_admin;
select pg_temp.deve_falhar(format($q$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000009', 'outra@pessoa.example', jsonb_build_object('convite', %L))$q$, :'token_novo'), 'convite expirado');
reset role;

-- Retirar e repor acesso
insert into auth.sessions (id, user_id, aal) values ('5e550000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000003', 'aal2');
set role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"5e550000-0000-4000-8000-000000000001"}', false); end $$;
select pg_temp.igual((select count(*) from public.convites_em_aberto() where expirado), 1, 'convite expirado assinalado');
select pg_temp.igual((select public.cancelar_convite(id)::int from public.convites_em_aberto() where email = 'outra@pessoa.example'), 1, 'cancelar convite');
select pg_temp.igual((select count(*) from public.convites_em_aberto()), 0, 'sem convites em aberto');
select pg_temp.deve_falhar($q$select public.retirar_acesso('00000000-0000-0000-0000-000000000001')$q$, 'retirar o próprio acesso');
select pg_temp.igual(public.retirar_acesso('00000000-0000-0000-0000-000000000003')::int, 1, 'retirar acesso');
select pg_temp.igual((select count(*) from public.utilizadores() where not com_acesso), 2, 'contas sem acesso listadas');
reset role;
select pg_temp.igual((select count(*) from auth.sessions where user_id = '00000000-0000-0000-0000-000000000003'), 0, 'retirar acesso termina as sessões');
set role authenticated;
select pg_temp.igual(public.repor_acesso('00000000-0000-0000-0000-000000000003')::int, 1, 'repor acesso');
select pg_temp.igual((select count(*) from public.utilizadores() where com_acesso), 2, 'acesso reposto');
reset role;
-- SQL direto (administração) não precisa de convite
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000008', 'admin-sql@teste.local');
delete from auth.users where id = '00000000-0000-0000-0000-000000000008';

\echo 'TODOS OS TESTES PASSARAM'
