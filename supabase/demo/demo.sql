-- =============================================================================
-- DADOS DE DEMONSTRAÇÃO (fictícios) — para testar a aplicação.
-- Todos os registos ficam marcados com "[DEMO]" nas notas (ou no motivo, nas
-- sobras). Complemento opcional para o mapa: supabase/demo/demo-mapa.sql.
-- Para apagar: supabase/demo/remover-demo.sql
-- Nomes, NIF, moradas e contactos são inventados (domínios .example).
-- =============================================================================
begin;

do $$
begin
  if exists (select 1 from public.fornecedores where notas like '[DEMO]%') then
    raise exception 'Os dados de demonstração já existem. Remova-os primeiro (remover-demo.sql).';
  end if;
end $$;

insert into public.fornecedores (id, nome, nif, email, telefone, morada, codigo_postal, localidade, notas) values
  ('72624d01-b62b-4a07-abb6-64747c8b5241', 'Eletrovale – Material Elétrico, Lda.', '510433219', 'geral@eletrovale.example', '232 410 220', 'Zona Industrial de Coimbrões, Lote 12', '3500-618', 'Viseu', '[DEMO] Fornecedor principal de material elétrico. Entrega em 48 h.'),
  ('e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'Luzbeira Distribuição Elétrica, S.A.', '581960017', 'encomendas@luzbeira.example', '239 801 500', 'Rua da Indústria, 45', '3020-430', 'Coimbra', '[DEMO] Bons preços em cabo e iluminação; pedido mínimo 150 €.'),
  ('68319809-175c-497b-94b0-ba1d7f559796', 'Canalizações Dão, Lda.', '533890837', 'dao.canalizacoes@example.com', '232 812 004', 'Avenida Visconde de Tondela, 88', '3460-524', 'Tondela', '[DEMO]'),
  ('546420c7-2474-4cf1-843b-9ecbead8402a', 'Materiais Serra do Caramulo, Lda.', '586379401', 'vendas@serracaramulo.example', '232 861 117', 'Estrada Nacional 230, km 14', '3475-031', 'Caramulo', '[DEMO] Cimentos, argamassas e agregados.'),
  ('db5dfd82-2ec5-4d34-8702-8f5c14100fe2', 'Tintas Mondego, Unipessoal Lda.', '526542357', 'tintasmondego@example.com', '239 448 900', 'Rua Fernão de Magalhães, 210', '3000-175', 'Coimbra', '[DEMO]'),
  ('e84727b9-19f6-4292-98a2-b2fb744139a6', 'Climafrio Instalações, Lda.', '511615590', 'obras@climafrio.example', '232 437 660', 'Rua do Comércio, 7, Fração B', '3510-089', 'Viseu', '[DEMO] Subempreiteiro de AVAC (ar condicionado e ventilação).');

insert into public.clientes (id, nome, nif, email, telefone, morada, codigo_postal, localidade, notas) values
  ('f7242f9e-f171-40ae-8292-679bc1881e54', 'Maria do Céu Fernandes', '240781619', 'mceu.fernandes@example.com', '916 234 871', 'Rua Dr. Simões de Carvalho, 14', '3460-526', 'Tondela', '[DEMO] Prefere contacto por telefone, de manhã.'),
  ('8cc1c5fe-b249-485f-aded-c87d77eac6bb', 'João e Ana Pereira', '284959316', 'pereira.joao@example.com', '934 510 222', 'Bairro da Misericórdia, Bloco C, 2.º Esq.', '3500-160', 'Viseu', '[DEMO]'),
  ('283cbb92-093a-4eca-b851-b2a62a429993', 'Café Central de Tondela, Lda.', '503413160', 'cafecentral@example.com', '232 822 310', 'Praça da República, 3', '3460-522', 'Tondela', '[DEMO] Obra com horário restrito: só entre as 15h e as 18h.'),
  ('830c9a1f-711a-46df-b885-a6fafcc97c0f', 'Condomínio do Edifício Primavera', '947525530', 'adm.primavera@example.com', '232 431 009', 'Rua Formosa, 120', '3500-135', 'Viseu', '[DEMO] Administração: Gestcond (Sr. Rui).'),
  ('e0991218-cb09-4677-9dee-91deb78e5605', 'Quinta da Ribeira – Turismo Rural, Lda.', '541928325', 'reservas@quintadaribeira.example', '232 959 400', 'Lugar da Ribeira, s/n', '3475-150', 'Guardão', '[DEMO]');

insert into public.familias (id, nome, prefixo, familia_pai_id) values
  ('bf43d278-2010-49da-abdb-bae7948dae07', 'Elétrico', 'ELE', null),
  ('2414ce1a-437b-469e-9170-141e9cc58f63', 'Aparelhagem', 'APA', 'bf43d278-2010-49da-abdb-bae7948dae07'),
  ('68cffcda-557c-4536-94ae-99ce3dbc5293', 'Cabos e condutores', 'CAB', 'bf43d278-2010-49da-abdb-bae7948dae07'),
  ('038af1d7-be6e-490a-b658-ac9c4a3d8599', 'Iluminação', 'ILU', 'bf43d278-2010-49da-abdb-bae7948dae07'),
  ('c0375e73-2034-48ad-bdc6-c13cc42f3e8b', 'Quadros e proteção', 'QUA', 'bf43d278-2010-49da-abdb-bae7948dae07'),
  ('f9240335-09e3-45f3-8f0d-e4d42da1888e', 'Canalização', 'CAN', null),
  ('922d0efd-c7c8-4261-b63c-9159d1b6aaf0', 'Tubos', 'TUB', 'f9240335-09e3-45f3-8f0d-e4d42da1888e'),
  ('adb1190b-dce8-4bbd-b01c-f9dca068dd5c', 'Acessórios de canalização', 'ACS', 'f9240335-09e3-45f3-8f0d-e4d42da1888e'),
  ('b037351f-0ff8-46bb-9727-cf58d555ca12', 'Construção', 'CON', null),
  ('97eba282-e937-459d-a67f-9dfc89fe9a17', 'Cimentos e argamassas', 'CIM', 'b037351f-0ff8-46bb-9727-cf58d555ca12'),
  ('bb84f99f-ec11-42d0-bb22-60c0da151e1c', 'Tintas', 'TIN', 'b037351f-0ff8-46bb-9727-cf58d555ca12');

insert into public.artigos (id, descricao, familia_id, unidade, iva_taxa, preco_venda_habitual, notas) values
  ('76d295f0-8d1d-4518-9bc5-375796da223e', 'Tomada schuko 16 A branca, encastrar', '2414ce1a-437b-469e-9170-141e9cc58f63', 'un', 23, 6.9, '[DEMO]'),
  ('ff44dbef-7045-43cb-b3e6-d26f3ddb558d', 'Tomada dupla schuko 16 A branca', '2414ce1a-437b-469e-9170-141e9cc58f63', 'un', 23, 11.5, '[DEMO]'),
  ('5a565b67-7969-474f-83d0-3ef00b443b2c', 'Interruptor simples 10 A branco', '2414ce1a-437b-469e-9170-141e9cc58f63', 'un', 23, 5.4, '[DEMO]'),
  ('baadc419-0d49-47aa-89cc-2c9f99f4f76c', 'Comutador de escada 10 A branco', '2414ce1a-437b-469e-9170-141e9cc58f63', 'un', 23, 6.2, '[DEMO]'),
  ('98e2c0ff-e3b8-4966-8dc7-922945ca913a', 'Caixa de aparelhagem universal 1 módulo', '2414ce1a-437b-469e-9170-141e9cc58f63', 'un', 23, 0.85, '[DEMO]'),
  ('3ca810fd-fadf-435c-ac2d-58a735944ab7', 'Tomada RJ45 cat. 6 com espelho', '2414ce1a-437b-469e-9170-141e9cc58f63', 'un', 23, 12.8, '[DEMO]'),
  ('92d745d2-27ba-4f88-8ac5-80c2d84e0692', 'Cabo H07V-U 1,5 mm² azul (rolo 100 m)', '68cffcda-557c-4536-94ae-99ce3dbc5293', 'm', 23, 0.38, '[DEMO]'),
  ('08b373eb-e9e5-40cc-b7e7-ac3eaab48224', 'Cabo H07V-U 2,5 mm² castanho (rolo 100 m)', '68cffcda-557c-4536-94ae-99ce3dbc5293', 'm', 23, 0.58, '[DEMO]'),
  ('16a4045f-e4fa-4209-beb9-5e7a3b6f5287', 'Cabo H07V-R 6 mm² verde/amarelo', '68cffcda-557c-4536-94ae-99ce3dbc5293', 'm', 23, 1.45, '[DEMO]'),
  ('5d83b651-9113-44b4-aced-f8c853bb7111', 'Cabo VV 3G2,5 mm²', '68cffcda-557c-4536-94ae-99ce3dbc5293', 'm', 23, 1.95, '[DEMO]'),
  ('b61eb518-48b3-45f6-9c7d-48681e18fc6e', 'Cabo FTP cat. 6 (caixa 305 m)', '68cffcda-557c-4536-94ae-99ce3dbc5293', 'm', 23, 0.65, '[DEMO]'),
  ('4ddaf1ad-83ad-4ba2-a80e-2afce559d61b', 'Tubo VD 20 mm cinzento (vara 3 m)', '68cffcda-557c-4536-94ae-99ce3dbc5293', 'm', 23, 0.55, '[DEMO]'),
  ('7f3b3231-ed84-49cd-8d69-fba579095c3a', 'Painel LED 60x60 40 W 4000 K', '038af1d7-be6e-490a-b658-ac9c4a3d8599', 'un', 23, 42.0, '[DEMO]'),
  ('0c81db76-b133-4403-9d28-6365b84a1a94', 'Downlight LED 18 W encastrar, branco', '038af1d7-be6e-490a-b658-ac9c4a3d8599', 'un', 23, 16.5, '[DEMO]'),
  ('e85bf58c-a048-4472-b0b3-1f2debf7c5e1', 'Armadura estanque LED 1,20 m 36 W IP65', '038af1d7-be6e-490a-b658-ac9c4a3d8599', 'un', 23, 29.9, '[DEMO]'),
  ('385c57f4-12c0-4282-9981-3a1d7ca2957a', 'Detetor de movimento 360° teto', '038af1d7-be6e-490a-b658-ac9c4a3d8599', 'un', 23, 24.0, '[DEMO]'),
  ('ade7774e-7c67-4771-9dfb-f577485b91c8', 'Quadro elétrico 24 módulos encastrar', 'c0375e73-2034-48ad-bdc6-c13cc42f3e8b', 'un', 23, 58.0, '[DEMO]'),
  ('b74f5dc3-446f-498e-a23e-22e75afbca6c', 'Disjuntor 1P+N 10 A 6 kA', 'c0375e73-2034-48ad-bdc6-c13cc42f3e8b', 'un', 23, 9.8, '[DEMO]'),
  ('4e24ffa7-38a9-4be7-8075-53ff0af46b44', 'Disjuntor 1P+N 16 A 6 kA', 'c0375e73-2034-48ad-bdc6-c13cc42f3e8b', 'un', 23, 9.8, '[DEMO]'),
  ('05519af9-ebd1-4874-ab73-eebf56c7b679', 'Interruptor diferencial 2P 40 A 30 mA', 'c0375e73-2034-48ad-bdc6-c13cc42f3e8b', 'un', 23, 48.0, '[DEMO]'),
  ('c8ff5e7d-2ef7-4c15-875c-fd404db97925', 'Tubo PPR 20 mm (vara 4 m)', '922d0efd-c7c8-4261-b63c-9159d1b6aaf0', 'm', 23, 2.1, '[DEMO]'),
  ('f41866f9-f0ac-422e-b1e8-e5b43129598f', 'Tubo PVC esgoto 110 mm', '922d0efd-c7c8-4261-b63c-9159d1b6aaf0', 'm', 23, 4.8, '[DEMO]'),
  ('da76cde2-7c90-4564-a2c4-8ac4cbc30457', 'Cotovelo PPR 20 mm 90°', 'adb1190b-dce8-4bbd-b01c-f9dca068dd5c', 'un', 23, 0.7, '[DEMO]'),
  ('6a4db790-aa9c-4e91-8825-68b3ffa0cc3d', 'Torneira de segurança 1/2"', 'adb1190b-dce8-4bbd-b01c-f9dca068dd5c', 'un', 23, 9.5, '[DEMO]'),
  ('0a96667c-6f43-4b15-acdc-0718c0db3fdc', 'Sifão de garrafa cromado', 'adb1190b-dce8-4bbd-b01c-f9dca068dd5c', 'un', 23, 14.0, '[DEMO]'),
  ('94535085-115d-4f9a-96fc-b38cfdfb484c', 'Cimento Portland CEM II 32,5 (saco 25 kg)', '97eba282-e937-459d-a67f-9dfc89fe9a17', 'un', 23, 6.2, '[DEMO]'),
  ('23be1364-e83c-47a1-b258-40926bdaee73', 'Cimento-cola C2TE (saco 25 kg)', '97eba282-e937-459d-a67f-9dfc89fe9a17', 'un', 23, 13.5, '[DEMO]'),
  ('79df81cd-294b-4d04-9378-36c06668f57f', 'Argamassa de reboco (saco 25 kg)', '97eba282-e937-459d-a67f-9dfc89fe9a17', 'un', 23, 5.8, '[DEMO]'),
  ('b94fe7ac-2db1-4cef-8aa1-395cb711e6ed', 'Tinta plástica branca mate interior (15 l)', 'bb84f99f-ec11-42d0-bb22-60c0da151e1c', 'un', 23, 68.0, '[DEMO]'),
  ('70449814-1d76-40ad-871c-8f95867bfb27', 'Primário aquoso (5 l)', 'bb84f99f-ec11-42d0-bb22-60c0da151e1c', 'un', 23, 31.0, '[DEMO]'),
  ('212c9cac-3488-4673-a80a-40b1d2d6979c', 'Silicone sanitário transparente 280 ml', null, 'un', 23, 6.5, '[DEMO]');

insert into public.artigo_referencias (id, artigo_id, fornecedor_id, referencia) values
  ('2b15dda3-29cd-409e-bec4-c5a3ad6ae6f1', '76d295f0-8d1d-4518-9bc5-375796da223e', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-TS16B'),
  ('9a85f376-e0e5-452d-a7aa-dc036df98b3d', '76d295f0-8d1d-4518-9bc5-375796da223e', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', '554120'),
  ('dd200be8-7cf6-4c77-bc30-adb1c47cb52f', 'ff44dbef-7045-43cb-b3e6-d26f3ddb558d', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-TD16B'),
  ('a56d9b35-2837-4a8b-9a49-8bff6f676a84', '5a565b67-7969-474f-83d0-3ef00b443b2c', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-IS10B'),
  ('6142f858-09a9-4132-bfb0-da4a5150edc2', '5a565b67-7969-474f-83d0-3ef00b443b2c', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', '554001'),
  ('b6f949e2-61e4-45f0-8213-cef4e930db5a', 'baadc419-0d49-47aa-89cc-2c9f99f4f76c', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-CE10B'),
  ('714c0258-a26e-4ee3-b03c-fb3bd2b65440', '98e2c0ff-e3b8-4966-8dc7-922945ca913a', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-CX60'),
  ('ad5b0852-12ff-43b6-aefc-75f44c40f4f6', '98e2c0ff-e3b8-4966-8dc7-922945ca913a', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', '700060'),
  ('bd01617d-27c8-4d82-b52c-31c2162cf5ad', '3ca810fd-fadf-435c-ac2d-58a735944ab7', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', '554RJ6'),
  ('9f45f326-0334-498c-971d-864b275389a8', '92d745d2-27ba-4f88-8ac5-80c2d84e0692', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-H15AZ'),
  ('8566f069-28d9-4a73-b5cc-53f175f197d3', '92d745d2-27ba-4f88-8ac5-80c2d84e0692', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'C15AZ'),
  ('d9e66511-0c94-4b5f-851b-9ef9249acb34', '08b373eb-e9e5-40cc-b7e7-ac3eaab48224', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-H25CS'),
  ('c0b3cb87-17d2-4a56-bfd3-112db264bb47', '08b373eb-e9e5-40cc-b7e7-ac3eaab48224', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'C25CS'),
  ('9ff22f42-a42a-4d63-af73-4c9aac33dc2e', '16a4045f-e4fa-4209-beb9-5e7a3b6f5287', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'C6VA'),
  ('bca74b25-092b-4f26-98c5-3b2fee01b5ef', '5d83b651-9113-44b4-aced-f8c853bb7111', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-VV3G25'),
  ('4a0b1346-0b7b-4612-807b-0c35a0efe099', '5d83b651-9113-44b4-aced-f8c853bb7111', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'VV3G25'),
  ('cb2c5df7-5bb4-477b-a7d1-768427e7ed0d', 'b61eb518-48b3-45f6-9c7d-48681e18fc6e', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'FTP6-305'),
  ('649dda34-07d0-4497-b500-1c081eaa777c', '4ddaf1ad-83ad-4ba2-a80e-2afce559d61b', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-VD20'),
  ('f76f19c2-1415-4a7c-a598-4f8e98b8ce55', '7f3b3231-ed84-49cd-8d69-fba579095c3a', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'PL6060-40'),
  ('4b860553-2c0e-4815-ab07-cf5911a99f33', '0c81db76-b133-4403-9d28-6365b84a1a94', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-DL18'),
  ('f1dbe0c9-fa9c-4e35-8655-f87c342866e6', '0c81db76-b133-4403-9d28-6365b84a1a94', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'DL18W'),
  ('359e1e53-dff1-4a3f-bfb8-1ec8ec63e30a', 'e85bf58c-a048-4472-b0b3-1f2debf7c5e1', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'AE120-36'),
  ('8d0bd8f8-dc13-4be8-9e40-26d5e7304c29', '385c57f4-12c0-4282-9981-3a1d7ca2957a', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-DM360'),
  ('13c21841-1e54-4c01-885f-eb27a3204d31', 'ade7774e-7c67-4771-9dfb-f577485b91c8', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-Q24E'),
  ('87a98ee1-c9e6-4c52-834f-0b6b7ac7f395', 'b74f5dc3-446f-498e-a23e-22e75afbca6c', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-DJ10'),
  ('dfdfce1a-e2f1-4d30-8a18-a59bdc1b9dcf', 'b74f5dc3-446f-498e-a23e-22e75afbca6c', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'DJ1N10'),
  ('a24e89f5-475b-4514-9c9f-f8a6d3bcb06b', '4e24ffa7-38a9-4be7-8075-53ff0af46b44', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-DJ16'),
  ('fa45aa2f-d9e1-4552-a5c7-90fc5f1bb8c8', '4e24ffa7-38a9-4be7-8075-53ff0af46b44', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'DJ1N16'),
  ('69ee8fd9-b763-4686-97b6-5d5d6d73f50f', '05519af9-ebd1-4874-ab73-eebf56c7b679', '72624d01-b62b-4a07-abb6-64747c8b5241', 'EV-ID40'),
  ('0ecbf92d-14fa-491a-8c1b-abb1981b37a7', '05519af9-ebd1-4874-ab73-eebf56c7b679', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', 'ID2P40'),
  ('a7c296ef-117d-4249-b268-67b8a386e637', 'c8ff5e7d-2ef7-4c15-875c-fd404db97925', '68319809-175c-497b-94b0-ba1d7f559796', 'PPR20'),
  ('96cc6fe2-56f2-4446-b51e-f60f675343ce', 'f41866f9-f0ac-422e-b1e8-e5b43129598f', '68319809-175c-497b-94b0-ba1d7f559796', 'PVC110'),
  ('ba7a9a01-a281-4498-994f-b32d3247f518', 'da76cde2-7c90-4564-a2c4-8ac4cbc30457', '68319809-175c-497b-94b0-ba1d7f559796', 'COT20'),
  ('546c8d7d-f68d-41fb-a26d-427d80a766a2', '6a4db790-aa9c-4e91-8825-68b3ffa0cc3d', '68319809-175c-497b-94b0-ba1d7f559796', 'TS12'),
  ('73d2f12d-7b64-46ac-a274-5aa79d72b610', '0a96667c-6f43-4b15-acdc-0718c0db3fdc', '68319809-175c-497b-94b0-ba1d7f559796', 'SG32'),
  ('46a3cf0b-827c-4253-9902-336788fb1fe3', '94535085-115d-4f9a-96fc-b38cfdfb484c', '546420c7-2474-4cf1-843b-9ecbead8402a', 'CEM25'),
  ('0ca8343e-bf9b-45b1-9a22-46ba70d4f1c5', '23be1364-e83c-47a1-b258-40926bdaee73', '546420c7-2474-4cf1-843b-9ecbead8402a', 'CC25C2'),
  ('5c4b635e-5fe9-44c5-9016-5aa93bc49b36', '79df81cd-294b-4d04-9378-36c06668f57f', '546420c7-2474-4cf1-843b-9ecbead8402a', 'AR25'),
  ('d477d6f2-784d-43f9-8a51-870bd8e6b702', 'b94fe7ac-2db1-4cef-8aa1-395cb711e6ed', 'db5dfd82-2ec5-4d34-8702-8f5c14100fe2', 'TPBM15'),
  ('77ee195c-e26d-4daa-81bb-1dd9cd5bef09', '70449814-1d76-40ad-871c-8f95867bfb27', 'db5dfd82-2ec5-4d34-8702-8f5c14100fe2', 'PRA5'),
  ('ad1cce81-6fd3-4e2b-b76c-6eaa2c3f1767', '212c9cac-3488-4673-a80a-40b1d2d6979c', '68319809-175c-497b-94b0-ba1d7f559796', 'SS280'),
  ('c2fae988-130c-444f-b2c9-7e140a6a898d', '212c9cac-3488-4673-a80a-40b1d2d6979c', 'db5dfd82-2ec5-4d34-8702-8f5c14100fe2', 'SIL280');

-- Fornecedor principal = primeira referência; código do produto = <nº fornecedor>-<código do fornecedor>.
update public.artigos a
   set fornecedor_id = r.fornecedor_id, referencia_fornecedor = r.referencia
  from (select distinct on (artigo_id) artigo_id, fornecedor_id, referencia
          from public.artigo_referencias order by artigo_id, criado_em, id) r
 where r.artigo_id = a.id and a.notas = '[DEMO]';
update public.artigos a
   set codigo = f.codigo || '-' || a.referencia_fornecedor
  from public.fornecedores f
 where f.id = a.fornecedor_id and a.notas = '[DEMO]';

insert into public.obras (id, nome, cliente_id, morada, localidade, estado, data_inicio, data_fim, notas) values
  ('2f07d9ca-b6bb-49e4-9714-9a72f5eed238', 'Remodelação elétrica integral – moradia T3', 'f7242f9e-f171-40ae-8292-679bc1881e54', 'Rua Dr. Simões de Carvalho, 14', 'Tondela', 'concluida', '2026-09-07', '2026-10-16', '[DEMO] Substituição de toda a instalação elétrica e quadro.
Cliente pagou 50 % de adjudicação.'),
  ('b2c0a16b-d43e-492a-be68-95d403552b94', 'Instalação elétrica e iluminação do café', '283cbb92-093a-4eca-b851-b2a62a429993', 'Praça da República, 3', 'Tondela', 'em_curso', '2026-11-03', null, '[DEMO] Trabalho só entre as 15h e as 18h. Falta definir preço de algum material.'),
  ('5acf1a73-4db7-4f87-8476-beb0c97ded61', 'Remodelação de casa de banho', '8cc1c5fe-b249-485f-aded-c87d77eac6bb', 'Bairro da Misericórdia, Bloco C, 2.º Esq.', 'Viseu', 'em_curso', '2026-11-20', '2026-12-23', '[DEMO]'),
  ('54fb846c-e2f8-4ed7-9564-f35e5545f75f', 'Iluminação LED das áreas comuns', '830c9a1f-711a-46df-b885-a6fafcc97c0f', 'Rua Formosa, 120', 'Viseu', 'concluida', '2026-10-01', '2026-10-24', '[DEMO] Preço fechado em orçamento; houve mais horas do que o previsto.'),
  ('1cf9b2df-4616-4a13-af77-3f87f853579c', 'Instalação elétrica – casa de turismo rural', 'e0991218-cb09-4677-9dee-91deb78e5605', 'Lugar da Ribeira, s/n', 'Guardão', 'orcamento', '2027-01-11', null, '[DEMO] Aguarda aprovação do orçamento.'),
  ('9c8e320b-caf0-4e60-b399-2940049349bd', 'Reparação do quadro elétrico', '8cc1c5fe-b249-485f-aded-c87d77eac6bb', 'Bairro da Misericórdia, Bloco C, 2.º Esq.', 'Viseu', 'concluida', '2026-06-15', '2026-06-15', '[DEMO]');
update public.obras set concelho_dico = case when localidade = 'Viseu' then '1823' else '1821' end  -- Tondela (inclui Guardão)
where id in ('2f07d9ca-b6bb-49e4-9714-9a72f5eed238', 'b2c0a16b-d43e-492a-be68-95d403552b94', '5acf1a73-4db7-4f87-8476-beb0c97ded61',
             '54fb846c-e2f8-4ed7-9564-f35e5545f75f', '1cf9b2df-4616-4a13-af77-3f87f853579c', '9c8e320b-caf0-4e60-b399-2940049349bd');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('a38b940a-0ab3-43ad-a888-e7b77ad566bc', '72624d01-b62b-4a07-abb6-64747c8b5241', '2026-06-12', 'FT 2026/1180', '[DEMO]');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('c31a4ada-22d7-4ec6-98c0-3fe44325f555', 'a38b940a-0ab3-43ad-a888-e7b77ad566bc', '9c8e320b-caf0-4e60-b399-2940049349bd', '05519af9-ebd1-4874-ab73-eebf56c7b679', 1, 31.2, 0, 52.0, '[DEMO]'),
  ('8ebe86fa-8474-4fa6-bec0-6d702d6b521f', 'a38b940a-0ab3-43ad-a888-e7b77ad566bc', '9c8e320b-caf0-4e60-b399-2940049349bd', '4e24ffa7-38a9-4be7-8075-53ff0af46b44', 2, 5.9, 0, 10.5, '[DEMO]'),
  ('73aaccf0-8007-499c-8832-d5b2c01d4e60', 'a38b940a-0ab3-43ad-a888-e7b77ad566bc', '9c8e320b-caf0-4e60-b399-2940049349bd', 'b74f5dc3-446f-498e-a23e-22e75afbca6c', 2, 5.9, 0, 10.5, '[DEMO]');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('1e21da62-9195-477b-8718-abdac08990b6', '72624d01-b62b-4a07-abb6-64747c8b5241', '2026-09-08', 'FT 2026/2231', '[DEMO] Pedido feito por telefone ao Sr. Carlos.');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('a136d329-f4cd-402d-8019-d633bd71f25e', '1e21da62-9195-477b-8718-abdac08990b6', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', 'ade7774e-7c67-4771-9dfb-f577485b91c8', 1, 36.5, 0, 58.0, '[DEMO]'),
  ('36421790-883b-42b1-8d12-7f95a5ea3dcc', '1e21da62-9195-477b-8718-abdac08990b6', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', '05519af9-ebd1-4874-ab73-eebf56c7b679', 2, 30.9, 0, 48.0, '[DEMO]'),
  ('cbd2882d-707f-414e-ab5e-2edb664d15eb', '1e21da62-9195-477b-8718-abdac08990b6', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', '4e24ffa7-38a9-4be7-8075-53ff0af46b44', 6, 5.95, 0, 9.8, '[DEMO]'),
  ('a7c2982f-659f-4469-9fb7-9b2476c02b0e', '1e21da62-9195-477b-8718-abdac08990b6', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', 'b74f5dc3-446f-498e-a23e-22e75afbca6c', 5, 5.95, 0, 9.8, '[DEMO]'),
  ('885787fa-7c3b-457a-8fd7-587c45e77298', '1e21da62-9195-477b-8718-abdac08990b6', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', '76d295f0-8d1d-4518-9bc5-375796da223e', 38, 3.95, 0, 6.9, '[DEMO]'),
  ('6de3d7de-ad82-457c-93f2-6dba61568e75', '1e21da62-9195-477b-8718-abdac08990b6', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', '5a565b67-7969-474f-83d0-3ef00b443b2c', 14, 3.1, 0, 5.4, '[DEMO]'),
  ('df1e3eeb-9b14-42d0-8949-a99edba3389d', '1e21da62-9195-477b-8718-abdac08990b6', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', 'baadc419-0d49-47aa-89cc-2c9f99f4f76c', 4, 3.6, 0, 6.2, '[DEMO]'),
  ('09c49a09-a6ea-45b4-9784-9dee3d5bde4b', '1e21da62-9195-477b-8718-abdac08990b6', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', '98e2c0ff-e3b8-4966-8dc7-922945ca913a', 60, 0.42, 0, 0.85, '[DEMO]');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('1232ffff-566a-4ff9-9e91-17f6d12beaf7', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', '2026-09-10', 'FR 26/04512', '[DEMO]');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('5139a46b-1f38-4f24-ba92-b9294cf0eac9', '1232ffff-566a-4ff9-9e91-17f6d12beaf7', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', '92d745d2-27ba-4f88-8ac5-80c2d84e0692', 300, 0.19, 5, 0.38, '[DEMO]'),
  ('70238740-6aaf-4ce0-b8a7-1f326c427306', '1232ffff-566a-4ff9-9e91-17f6d12beaf7', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', '08b373eb-e9e5-40cc-b7e7-ac3eaab48224', 400, 0.29, 5, 0.58, '[DEMO]'),
  ('6e0c0392-afbd-47c0-bc95-96e7c7c6e663', '1232ffff-566a-4ff9-9e91-17f6d12beaf7', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', '16a4045f-e4fa-4209-beb9-5e7a3b6f5287', 25, 0.82, 5, 1.45, '[DEMO]'),
  ('3f103a73-a13d-4841-9938-210b8a83ee24', '1232ffff-566a-4ff9-9e91-17f6d12beaf7', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', '0c81db76-b133-4403-9d28-6365b84a1a94', 12, 9.4, 0, 17.5, '[DEMO]');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('4516db61-fab0-4c8c-aa9a-e0d3fe676634', '72624d01-b62b-4a07-abb6-64747c8b5241', '2026-09-29', 'FT 2026/2398', '[DEMO] Material em falta para a cozinha.');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('3b8971bb-c724-4076-9d02-4aa6cf59dc0b', '4516db61-fab0-4c8c-aa9a-e0d3fe676634', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', '76d295f0-8d1d-4518-9bc5-375796da223e', 6, 4.2, 0, 6.9, '[DEMO]'),
  ('d277f58d-da9c-4259-b485-26a0eedb8e87', '4516db61-fab0-4c8c-aa9a-e0d3fe676634', '2f07d9ca-b6bb-49e4-9714-9a72f5eed238', '4ddaf1ad-83ad-4ba2-a80e-2afce559d61b', 90, 0.24, 0, 0.55, '[DEMO]');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('e18ec415-5234-4b31-b5b7-08c3dc82617c', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', '2026-10-02', 'FR 26/04870', '[DEMO]');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('67526a84-eb56-4423-b997-19a8769c0934', 'e18ec415-5234-4b31-b5b7-08c3dc82617c', '54fb846c-e2f8-4ed7-9564-f35e5545f75f', 'e85bf58c-a048-4472-b0b3-1f2debf7c5e1', 18, 17.9, 8, 27.0, '[DEMO]'),
  ('fd065d64-0d40-4c0e-8354-22e08efba30f', 'e18ec415-5234-4b31-b5b7-08c3dc82617c', '54fb846c-e2f8-4ed7-9564-f35e5545f75f', '385c57f4-12c0-4282-9981-3a1d7ca2957a', 9, 14.2, 0, 21.0, '[DEMO]'),
  ('783922ae-7391-413f-b835-83c3126ebf3e', 'e18ec415-5234-4b31-b5b7-08c3dc82617c', '54fb846c-e2f8-4ed7-9564-f35e5545f75f', '5d83b651-9113-44b4-aced-f8c853bb7111', 120, 1.08, 8, 1.7, '[DEMO]'),
  ('b2230eda-f350-4586-bcdf-6ba2e7f3504a', 'e18ec415-5234-4b31-b5b7-08c3dc82617c', '54fb846c-e2f8-4ed7-9564-f35e5545f75f', '7f3b3231-ed84-49cd-8d69-fba579095c3a', 4, 26.0, 8, 38.0, '[DEMO]');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('4da6db8a-c4d5-432c-8397-55c6de565bff', '72624d01-b62b-4a07-abb6-64747c8b5241', '2026-10-14', 'FT 2026/2577', '[DEMO]');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('4aaaf126-70db-43a9-b3b2-d87fc9b9da52', '4da6db8a-c4d5-432c-8397-55c6de565bff', '54fb846c-e2f8-4ed7-9564-f35e5545f75f', '98e2c0ff-e3b8-4966-8dc7-922945ca913a', 20, 0.45, 0, 0.8, '[DEMO]'),
  ('2bfe967c-3572-4e12-8ef1-d8f4a88748b9', '4da6db8a-c4d5-432c-8397-55c6de565bff', '54fb846c-e2f8-4ed7-9564-f35e5545f75f', 'b74f5dc3-446f-498e-a23e-22e75afbca6c', 3, 6.1, 0, 9.0, '[DEMO]');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('1607fdfb-c835-43bb-aa68-69b67b5b2184', 'e3f4ecfb-e6ab-4079-bbab-e08fb897b385', '2026-11-04', 'FR 26/05233', '[DEMO]');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('4666608f-ba17-45d2-acd8-1857b07f3c95', '1607fdfb-c835-43bb-aa68-69b67b5b2184', 'b2c0a16b-d43e-492a-be68-95d403552b94', '7f3b3231-ed84-49cd-8d69-fba579095c3a', 10, 25.5, 0, 42.0, '[DEMO]'),
  ('d98649fc-ad98-4b1c-86d2-38f15319114b', '1607fdfb-c835-43bb-aa68-69b67b5b2184', 'b2c0a16b-d43e-492a-be68-95d403552b94', '0c81db76-b133-4403-9d28-6365b84a1a94', 16, 9.1, 0, 16.5, '[DEMO]'),
  ('e0979a18-7a23-464a-90d3-4122d319ff2e', '1607fdfb-c835-43bb-aa68-69b67b5b2184', 'b2c0a16b-d43e-492a-be68-95d403552b94', 'b61eb518-48b3-45f6-9c7d-48681e18fc6e', 120, 0.31, 0, null, '[DEMO]'),
  ('5c0d742f-2a58-4e8b-ada3-d609a16ec8c3', '1607fdfb-c835-43bb-aa68-69b67b5b2184', 'b2c0a16b-d43e-492a-be68-95d403552b94', '3ca810fd-fadf-435c-ac2d-58a735944ab7', 6, 6.9, 0, null, '[DEMO]'),
  ('e1f4d292-f50b-4f5d-ba01-27331c9a22a8', '1607fdfb-c835-43bb-aa68-69b67b5b2184', 'b2c0a16b-d43e-492a-be68-95d403552b94', '08b373eb-e9e5-40cc-b7e7-ac3eaab48224', 200, 0.31, 0, 0.58, '[DEMO]');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('7ad70dfd-9c1c-4825-9980-87a186017b5e', '72624d01-b62b-4a07-abb6-64747c8b5241', '2026-11-05', 'FT 2026/2811', '[DEMO]');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('b9693767-92ac-4d34-8428-273ef8cd530e', '7ad70dfd-9c1c-4825-9980-87a186017b5e', 'b2c0a16b-d43e-492a-be68-95d403552b94', '76d295f0-8d1d-4518-9bc5-375796da223e', 24, 4.35, 0, 6.9, '[DEMO]'),
  ('d0fe1386-7ea5-4763-abd6-a484db10df6f', '7ad70dfd-9c1c-4825-9980-87a186017b5e', 'b2c0a16b-d43e-492a-be68-95d403552b94', 'ff44dbef-7045-43cb-b3e6-d26f3ddb558d', 8, 7.1, 0, 11.5, '[DEMO]'),
  ('9c32dfd7-427e-4f6a-a9d7-a84655c61d88', '7ad70dfd-9c1c-4825-9980-87a186017b5e', 'b2c0a16b-d43e-492a-be68-95d403552b94', 'ade7774e-7c67-4771-9dfb-f577485b91c8', 1, 37.2, 0, 58.0, '[DEMO]'),
  ('fb362550-f397-4b9f-a8cc-b2b627a5f6fc', '7ad70dfd-9c1c-4825-9980-87a186017b5e', 'b2c0a16b-d43e-492a-be68-95d403552b94', '05519af9-ebd1-4874-ab73-eebf56c7b679', 2, 31.5, 0, 48.0, '[DEMO]'),
  ('5377606b-4475-4d00-a2d0-5436fc38d1a4', '7ad70dfd-9c1c-4825-9980-87a186017b5e', 'b2c0a16b-d43e-492a-be68-95d403552b94', '4e24ffa7-38a9-4be7-8075-53ff0af46b44', 8, 6.05, 0, 9.8, '[DEMO]'),
  ('96d13544-ee8f-4347-a649-f740e24cddd4', '7ad70dfd-9c1c-4825-9980-87a186017b5e', 'b2c0a16b-d43e-492a-be68-95d403552b94', '98e2c0ff-e3b8-4966-8dc7-922945ca913a', 40, 0.43, 0, 0.85, '[DEMO]');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('c47f1657-652f-4851-9a57-4b8524e21c5a', '68319809-175c-497b-94b0-ba1d7f559796', '2026-11-21', 'FS 112/2026', '[DEMO]');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('93694bb0-9e31-4349-a210-d084bde14e8d', 'c47f1657-652f-4851-9a57-4b8524e21c5a', '5acf1a73-4db7-4f87-8476-beb0c97ded61', 'c8ff5e7d-2ef7-4c15-875c-fd404db97925', 16, 1.05, 0, 2.1, '[DEMO]'),
  ('449ae204-dfdc-4662-8a94-9fbe16e54bd8', 'c47f1657-652f-4851-9a57-4b8524e21c5a', '5acf1a73-4db7-4f87-8476-beb0c97ded61', 'da76cde2-7c90-4564-a2c4-8ac4cbc30457', 14, 0.32, 0, 0.7, '[DEMO]'),
  ('773a4ef2-1994-40d9-9c6f-d02cbe582be3', 'c47f1657-652f-4851-9a57-4b8524e21c5a', '5acf1a73-4db7-4f87-8476-beb0c97ded61', 'f41866f9-f0ac-422e-b1e8-e5b43129598f', 4, 2.6, 0, 4.8, '[DEMO]'),
  ('d7342a71-7b81-40a6-bd95-445a2e42e023', 'c47f1657-652f-4851-9a57-4b8524e21c5a', '5acf1a73-4db7-4f87-8476-beb0c97ded61', '6a4db790-aa9c-4e91-8825-68b3ffa0cc3d', 3, 5.2, 0, 9.5, '[DEMO]'),
  ('46ccbc27-2d2a-4b76-b9b6-8989edde7fbc', 'c47f1657-652f-4851-9a57-4b8524e21c5a', '5acf1a73-4db7-4f87-8476-beb0c97ded61', '0a96667c-6f43-4b15-acdc-0718c0db3fdc', 1, 7.9, 0, 14.0, '[DEMO]'),
  ('61d39296-3471-43e2-99a0-7303010b79ec', 'c47f1657-652f-4851-9a57-4b8524e21c5a', '5acf1a73-4db7-4f87-8476-beb0c97ded61', '212c9cac-3488-4673-a80a-40b1d2d6979c', 3, 3.1, 0, 6.5, '[DEMO]');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('8f46205a-3c99-48b5-b324-24d3bb55bd92', '546420c7-2474-4cf1-843b-9ecbead8402a', '2026-11-22', 'VD 2026-889', '[DEMO] Entregue em obra (sem custo de transporte).');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('3dcf60bd-a958-4d2c-ac66-4ff45bc42528', '8f46205a-3c99-48b5-b324-24d3bb55bd92', '5acf1a73-4db7-4f87-8476-beb0c97ded61', '23be1364-e83c-47a1-b258-40926bdaee73', 10, 8.4, 0, 13.5, '[DEMO]'),
  ('57878c96-7256-468b-b3d9-b4b568a2c365', '8f46205a-3c99-48b5-b324-24d3bb55bd92', '5acf1a73-4db7-4f87-8476-beb0c97ded61', '94535085-115d-4f9a-96fc-b38cfdfb484c', 6, 3.95, 0, 6.2, '[DEMO]'),
  ('7a1c5c02-0f7c-40a6-b39d-89c7097c8890', '8f46205a-3c99-48b5-b324-24d3bb55bd92', '5acf1a73-4db7-4f87-8476-beb0c97ded61', '79df81cd-294b-4d04-9378-36c06668f57f', 8, 3.6, 0, 5.8, '[DEMO]');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('480f14fa-234d-4308-bde4-51fee7b6d210', 'db5dfd82-2ec5-4d34-8702-8f5c14100fe2', '2026-12-02', 'FT 2026/0731', '[DEMO]');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('7974e256-7457-4272-8a2f-fe54bbfd160d', '480f14fa-234d-4308-bde4-51fee7b6d210', '5acf1a73-4db7-4f87-8476-beb0c97ded61', '70449814-1d76-40ad-871c-8f95867bfb27', 1, 18.9, 10, 31.0, '[DEMO]'),
  ('6eaf3f75-efbc-48e9-9960-98c619b4c715', '480f14fa-234d-4308-bde4-51fee7b6d210', '5acf1a73-4db7-4f87-8476-beb0c97ded61', 'b94fe7ac-2db1-4cef-8aa1-395cb711e6ed', 1, 44.5, 10, 68.0, '[DEMO]'),
  ('68c79ab5-f1c6-47b6-8f2c-5859696527fb', '480f14fa-234d-4308-bde4-51fee7b6d210', '5acf1a73-4db7-4f87-8476-beb0c97ded61', '212c9cac-3488-4673-a80a-40b1d2d6979c', 2, 3.4, 0, 6.5, '[DEMO]');

insert into public.compras (id, fornecedor_id, data, documento, notas) values
  ('406fcdbc-2ea4-41e3-b00c-1e0d129057b6', '72624d01-b62b-4a07-abb6-64747c8b5241', '2026-12-03', 'FT 2026/3022', '[DEMO]');

insert into public.materiais (id, compra_id, obra_id, artigo_id, quantidade, custo_unitario, desconto_pct, preco_venda_unitario, notas) values
  ('bd008241-8c74-4afd-a32f-02b95028679d', '406fcdbc-2ea4-41e3-b00c-1e0d129057b6', '5acf1a73-4db7-4f87-8476-beb0c97ded61', '0c81db76-b133-4403-9d28-6365b84a1a94', 4, 9.8, 0, 16.5, '[DEMO]'),
  ('124db361-d593-48ee-aa7b-24e5ab228c54', '406fcdbc-2ea4-41e3-b00c-1e0d129057b6', '5acf1a73-4db7-4f87-8476-beb0c97ded61', '76d295f0-8d1d-4518-9bc5-375796da223e', 2, 4.35, 0, 6.9, '[DEMO]'),
  ('71c24c38-c5e1-42d4-b1e1-f0a47f5f2c8f', '406fcdbc-2ea4-41e3-b00c-1e0d129057b6', '5acf1a73-4db7-4f87-8476-beb0c97ded61', '08b373eb-e9e5-40cc-b7e7-ac3eaab48224', 30, 0.33, 0, 0.58, '[DEMO]');

insert into public.sobras (material_origem_id, quantidade, data, destino_obra_id, valor_recuperado_unitario, motivo) values
  ('70238740-6aaf-4ce0-b8a7-1f326c427306', 85, '2026-10-17', 'b2c0a16b-d43e-492a-be68-95d403552b94', null, '[DEMO] Rolo começado, levado para a obra do café.'),
  ('885787fa-7c3b-457a-8fd7-587c45e77298', 4, '2026-10-17', null, 0, '[DEMO] Ficaram na carrinha para reparações pequenas.'),
  ('09c49a09-a6ea-45b4-9784-9dee3d5bde4b', 12, '2026-10-17', null, 0, '[DEMO] Sobraram caixas; ficaram na carrinha.'),
  ('6eaf3f75-efbc-48e9-9960-98c619b4c715', 0.4, '2026-12-12', null, 12.0, '[DEMO] Resto da lata vendido ao vizinho do cliente.');

update public.materiais set preco_venda_unitario = 0.58 where origem_material_id = '70238740-6aaf-4ce0-b8a7-1f326c427306';

insert into public.obra_custos (obra_id, tipo, descricao, data, quantidade, unidade, custo_unitario, preco_venda_unitario, fornecedor_id, notas) values
  ('9c8e320b-caf0-4e60-b399-2940049349bd', 'mao_obra', 'Eletricista oficial', '2026-06-15', 3, 'h', 18, 30, null, '[DEMO]'),
  ('9c8e320b-caf0-4e60-b399-2940049349bd', 'deslocacao', 'Deslocação a Viseu', '2026-06-15', 1, 'viagem', 12, 20, null, '[DEMO]'),
  ('2f07d9ca-b6bb-49e4-9714-9a72f5eed238', 'mao_obra', 'Eletricista oficial', '2026-10-16', 96, 'h', 18, 28, null, '[DEMO]'),
  ('2f07d9ca-b6bb-49e4-9714-9a72f5eed238', 'mao_obra', 'Ajudante', '2026-10-16', 80, 'h', 11, 18, null, '[DEMO]'),
  ('2f07d9ca-b6bb-49e4-9714-9a72f5eed238', 'deslocacao', 'Deslocações (ida e volta)', '2026-10-16', 420, 'km', 0.36, 0.5, null, '[DEMO]'),
  ('2f07d9ca-b6bb-49e4-9714-9a72f5eed238', 'outro', 'Aluguer de roçadeira e aspirador', '2026-09-15', 2, 'dia', 35, 45, null, '[DEMO] Pago em dinheiro, sem fatura.'),
  ('54fb846c-e2f8-4ed7-9564-f35e5545f75f', 'mao_obra', 'Eletricista oficial', '2026-10-24', 64, 'h', 18, 15, null, '[DEMO] Preço fechado: previstas 40 h no orçamento, foram 64 h.'),
  ('54fb846c-e2f8-4ed7-9564-f35e5545f75f', 'mao_obra', 'Ajudante', '2026-10-24', 56, 'h', 11, 8, null, '[DEMO]'),
  ('54fb846c-e2f8-4ed7-9564-f35e5545f75f', 'outro', 'Aluguer de andaime (1 semana)', '2026-10-06', 1, 'servico', 140, 0, null, '[DEMO] Incluído no preço fechado.'),
  ('b2c0a16b-d43e-492a-be68-95d403552b94', 'mao_obra', 'Eletricista oficial', '2026-12-12', 46, 'h', 18, 28, null, '[DEMO]'),
  ('b2c0a16b-d43e-492a-be68-95d403552b94', 'subempreitada', 'Fornecimento e montagem de ar condicionado (2 splits)', '2026-12-05', 1, 'servico', 1850, 2350, 'e84727b9-19f6-4292-98a2-b2fb744139a6', '[DEMO]'),
  ('b2c0a16b-d43e-492a-be68-95d403552b94', 'deslocacao', 'Deslocações', '2026-12-12', 12, 'viagem', 4, null, null, '[DEMO]'),
  ('5acf1a73-4db7-4f87-8476-beb0c97ded61', 'subempreitada', 'Canalizador – substituição de rede de águas', '2026-11-24', 1, 'servico', 620, 780, null, '[DEMO]'),
  ('5acf1a73-4db7-4f87-8476-beb0c97ded61', 'mao_obra', 'Pedreiro / ladrilhador', '2026-12-10', 32, 'h', 15, 22, null, '[DEMO]'),
  ('5acf1a73-4db7-4f87-8476-beb0c97ded61', 'mao_obra', 'Eletricista oficial', '2026-12-03', 6, 'h', 18, 28, null, '[DEMO]'),
  ('5acf1a73-4db7-4f87-8476-beb0c97ded61', 'deslocacao', 'Deslocações a Viseu', '2026-12-10', 9, 'viagem', 12, 20, null, '[DEMO]');

update public.obras set arquivado = true where id = '9c8e320b-caf0-4e60-b399-2940049349bd';

commit;
