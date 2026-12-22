@AGENTS.md

# Gestão de Obras — regras do projeto

Aplicação interna (poucos utilizadores, todos com o mesmo acesso) para controlar custo, venda e lucro por obra.
Stack: Next.js 16 (App Router, Server Actions) + Supabase (Postgres, Auth) + Vercel.
Idioma da interface, código de domínio e mensagens: **português de Portugal**.

## Modelo (não mudar sem rever a migração e os testes)
- Cada linha de compra é um lote (`materiais`) afeto a uma obra OU ao armazém (`obra_id` nulo).
- Códigos automáticos = maior existente + 1 (fornecedor numérico; obra `AAAA-NNN` por ano; artigo
  `<PREFIXO>-NNNN`), com `pg_advisory_xact_lock`. Os formulários mostram o código previsto com a
  mesma regra; na app são só de leitura. A BD aceita um código explícito na criação (importações).
- `artigos`: código do produto gerado na criação como `<codigo fornecedor>-<referencia_fornecedor>`
  (ou `<PREFIXO família>-0001`) e depois fixo; único sem distinguir maiúsculas. O par
  `fornecedor_id`/`referencia_fornecedor` é o fornecedor principal e é espelhado em
  `artigo_referencias` (que guarda o código de cada fornecedor). `preco_compra` = custo da compra
  mais recente (trigger), editável. `preco_venda_habitual` aparece na app como "Preço de tabela".
- Movimentos entre lotes só via tabela `sobras` (nunca direto em `materiais`): de uma obra para
  outra obra, para o armazém (`para_armazem`) ou "outra saída"; do armazém para uma obra ou outra
  saída através de `saida_stock()` (FIFO, atómico). Devolução ao fornecedor (nota de crédito) =
  `sobras.devolucao` (sem destino; `valor_recuperado_unitario` = creditado, `documento` = nº NC; do
  armazém via `devolucao_stock()`, só lotes desse fornecedor). O lote de destino é criado automaticamente com
  o custo efetivo de origem. Material em armazém não tem preço de venda.
- Partes da obra (`obra_partes`): `numero` 0 = "Orçamento" (criada por trigger com a obra, fixa); extras
  numerados 1, 2…, com `cobrar` (falso = oferta: venda 0 nas vistas, o custo conta), `valor_orcamentado`
  e `horas_previstas`. `materiais.parte_id` (nulo só no armazém) e `obra_custos.parte_id` com FK
  composta `(parte_id, obra_id)`; por omissão / ao mudar de obra vai para o Orçamento (trigger).
  Vistas `v_obra_partes`, `v_obra_custos` (com `horas`: `h` ou `dia` × 8). Preço e parte do material
  gravam-se com `atualizar_linhas_obra()`. Consulta de mão de obra em `/mao-de-obra`
  (`src/features/mao-de-obra/`), registo rápido em `/mao-de-obra/registar`.
- Importação Excel (TOC Online): `src/features/importacao/` (leitor .xlsx próprio com fflate, sem
  bibliotecas externas; análise sem gravar) + RPCs `importar_entidades` / `importar_artigos`
  (security invoker, tudo ou nada). A gravação volta a ler e a analisar o ficheiro no servidor.
- Lucro calculado nas vistas `v_materiais` / `v_obras_resumo` (preços sem IVA).

## Segurança (obrigatório)
- Toda a tabela nova em `public`: RLS ativo + política `(select private.autorizado())`
  + `revoke` de `anon` + triggers de `atualizado_em` e `auditoria`.
- `private.autorizado()` exige utilizador em `private.utilizadores_autorizados` E sessão `aal2` (2FA).
- Contas só por convite (`private.convites`, só o hash SHA-256 do token): triggers em `auth.users`
  recusam registos do serviço de autenticação sem convite válido para esse email, autorizam a conta
  criada e retiram o token dos metadados (também em `auth.identities`). Gestão em `/utilizadores`.
- Vistas sempre `with (security_invoker = true)`.
- Funções: `set search_path = ''` e nomes qualificados; `security definer` só quando indispensável.
- Supabase só no servidor (`src/lib/supabase/server.ts`). Nunca `service_role` na app.
- Cada página/Server Action começa com `exigirSessao()` (`src/lib/auth.ts`).
- Validar todo o input com zod (`src/lib/validacao.ts`); termos de pesquisa por `termoPesquisa()`.
- Erros da BD para o utilizador só via `mensagemErro()` (`src/lib/erros.ts`).
- CSP com nonce em `src/proxy.ts`: não usar `style={...}` inline nem scripts externos.

## Base de dados
- Alterações = nova migração em `supabase/migrations/` (nunca editar uma já aplicada em produção).
- Depois de alterar: `npm run db:test` (testes em `supabase/tests/10_testes.sql`, acrescentar casos)
  e `npm run db:types` (regenera `src/lib/database.types.ts`).

## Antes de dar trabalho por concluído
`npm run check` e `npm run build` sem erros.
