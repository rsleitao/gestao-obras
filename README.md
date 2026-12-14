# Gestão de Obras

Aplicação interna para controlar, por obra, o material e os serviços aplicados, o que custaram e por quanto foram cobrados ao cliente: **lucro e margem de cada obra**.

- Fornecedores, clientes, famílias de artigos e artigos (com código interno próprio e referências por fornecedor).
- Compras afetas a obras, sobras entre obras e "outras saídas" (internas). *(fase 2)*
- Mão de obra, deslocações e subempreitadas por obra. *(fase 3)*
- Relatórios com exportação para PDF e Excel. *(fase 4)*

> Não emite faturas. A faturação continua no software certificado pela AT.

## Arquitetura

| Camada | Tecnologia |
|---|---|
| Interface + servidor | Next.js 16 (App Router, Server Actions), Tailwind CSS |
| Base de dados + autenticação | Supabase (PostgreSQL, Auth com 2FA) |
| Alojamento | Vercel |

**Segurança em camadas:**
1. **Base de dados.** Row Level Security em todas as tabelas: só um utilizador autorizado, com sessão validada por 2FA, lê ou escreve. As regras de negócio (quantidades, sobras, custos) são validadas por constraints e triggers, e todas as alterações ficam na tabela `auditoria`.
2. **Servidor.** Todas as chamadas ao Supabase são feitas no servidor, e as chaves nunca chegam ao browser. Cada página e cada ação verificam a sessão e validam os dados com zod.
3. **Browser.** Content Security Policy com nonce, bloqueio de iframes, HSTS e `noindex`.

## Instalação (produção)

### 1. Contas
Criar com o **email da empresa/cliente** (o dono dos dados): GitHub, Supabase e Vercel.

### 2. Supabase
1. **New project** → região **Central EU (Frankfurt)**. Guardar a palavra-passe da base de dados num gestor de passwords.
2. **SQL Editor**: colar e executar `supabase/migrations/20261214100000_esquema_inicial.sql`.
   *(Alternativa: `npx supabase link --project-ref <id>` e `npx supabase db push`.)*
3. **Authentication → Sign In / Providers → Email**:
   - desativar **Allow new users to sign up** (só o administrador cria contas);
   - palavra-passe mínima de **12 caracteres**, com letras, números e símbolos.
4. **Authentication → Multi-Factor**: confirmar que **TOTP** está ativo.
5. **Authentication → Users → Add user**: criar o utilizador (email e palavra-passe forte) com **Auto Confirm**.
6. **SQL Editor**: autorizar esse utilizador:
   ```sql
   insert into private.utilizadores_autorizados (user_id, nome)
   select id, 'Administrador' from auth.users where email = 'email@empresa.pt';
   ```

### 3. Vercel
1. **Add New → Project** → importar o repositório do GitHub.
2. **Environment Variables** (ver `.env.example`):
   - `SUPABASE_URL` → Supabase › Project Settings › API;
   - `SUPABASE_PUBLISHABLE_KEY` → chave *publishable*. **Nunca** usar a *secret/service_role*.
3. **Settings → Functions → Region**: `Frankfurt (fra1)`, junto à base de dados.
4. Deploy.

### 4. Primeiro acesso
Entrar com email e palavra-passe e configurar a aplicação autenticadora (QR code). A partir daí, cada início de sessão pede o código de 6 dígitos.

**Perdeu o telemóvel?** No Supabase, em Authentication → Users → (utilizador), remover o fator MFA. No acesso seguinte é pedido para configurar de novo.

## Planos gratuitos e passagem a planos pagos
O projeto funciona nos planos gratuitos. Para passar a planos pagos basta mudar de plano no painel de cada serviço, sem migração nem alterações ao código:
- **Supabase Pro**: backups diários e o projeto deixa de pausar após 7 dias sem uso.
- **Vercel Pro**: obrigatório para uso comercial, segundo os termos da Vercel.

## Desenvolvimento

```bash
npm install
cp .env.example .env.local   # preencher
npm run dev
```

| Comando | O que faz |
|---|---|
| `npm run check` | Tipos + lint + testes da base de dados |
| `npm run db:test` | Aplica as migrações numa BD PostgreSQL temporária e corre `supabase/tests/10_testes.sql` (segurança, regras e cálculo de lucro) |
| `npm run db:types` | Regenera `src/lib/database.types.ts` a partir das migrações |
| `npm run build` | Build de produção |

`db:test` e `db:types` precisam de PostgreSQL local (`createdb`/`psql`). Regras do projeto para quem desenvolve: `CLAUDE.md`.
