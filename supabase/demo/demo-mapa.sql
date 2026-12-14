-- =============================================================================
-- DADOS DE DEMONSTRAÇÃO (fictícios), complemento para o mapa do Início:
-- obras noutros concelhos do distrito de Viseu. Correr depois de demo.sql.
-- Ficam marcados com "[DEMO]" e são apagados por remover-demo.sql.
-- =============================================================================
begin;
do $$
begin
  if not exists (select 1 from public.clientes where id = 'e0991218-cb09-4677-9dee-91deb78e5605') then
    raise exception 'Corra primeiro demo.sql.';
  end if;
  if exists (select 1 from public.obras where id = 'd3a1c0de-0000-4000-8000-000000000001') then
    raise exception 'Este complemento já foi carregado.';
  end if;
end $$;

insert into public.obras (id, nome, cliente_id, morada, localidade, concelho_dico, estado, data_inicio, data_fim, notas) values
  ('d3a1c0de-0000-4000-8000-000000000001', 'Quadro elétrico e tomadas – armazém agrícola', 'e0991218-cb09-4677-9dee-91deb78e5605',
   'Estrada Municipal 1270', 'Mangualde', '1806', 'em_curso', '2026-11-25', null, '[DEMO]'),
  ('d3a1c0de-0000-4000-8000-000000000002', 'Carregador de veículo elétrico em garagem', 'f7242f9e-f171-40ae-8292-679bc1881e54',
   'Rua das Termas, 22', 'São Pedro do Sul', '1816', 'em_curso', '2026-12-02', null, '[DEMO]'),
  ('d3a1c0de-0000-4000-8000-000000000003', 'Ar condicionado em escritórios', '830c9a1f-711a-46df-b885-a6fafcc97c0f',
   'Avenida João XXIII, 5', 'Nelas', '1809', 'concluida', '2026-08-03', '2026-08-21', '[DEMO]'),
  ('d3a1c0de-0000-4000-8000-000000000004', 'Remodelação elétrica de loja', '283cbb92-093a-4eca-b851-b2a62a429993',
   'Rua da Olaria, 41', 'Lamego', '1805', 'orcamento', '2027-01-05', null, '[DEMO] Orçamento enviado; aguarda resposta.');

insert into public.obra_custos (obra_id, tipo, descricao, data, quantidade, unidade, custo_unitario, preco_venda_unitario, fornecedor_id, notas) values
  ('d3a1c0de-0000-4000-8000-000000000001', 'mao_obra', 'Eletricista oficial', '2026-12-05', 40, 'h', 18, 28, null, '[DEMO]'),
  ('d3a1c0de-0000-4000-8000-000000000001', 'deslocacao', 'Deslocações a Mangualde', '2026-12-05', 6, 'viagem', 15, 25, null, '[DEMO]'),
  ('d3a1c0de-0000-4000-8000-000000000002', 'mao_obra', 'Eletricista oficial', '2026-12-09', 8, 'h', 18, 30, null, '[DEMO]'),
  ('d3a1c0de-0000-4000-8000-000000000002', 'deslocacao', 'Deslocação a São Pedro do Sul', '2026-12-09', 2, 'viagem', 20, 30, null, '[DEMO]'),
  ('d3a1c0de-0000-4000-8000-000000000003', 'subempreitada', 'Instalação AVAC (Climafrio)', '2026-08-21', 1, 'servico', 3200, 3850,
   'e84727b9-19f6-4292-98a2-b2fb744139a6', '[DEMO]'),
  ('d3a1c0de-0000-4000-8000-000000000003', 'mao_obra', 'Eletricista oficial (alimentações)', '2026-08-14', 16, 'h', 18, 28, null, '[DEMO]');

commit;
