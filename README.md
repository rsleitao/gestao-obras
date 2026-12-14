# Gestão de Obras

Aplicação interna para controlar, por obra, o material e os serviços aplicados, o que custaram e por quanto foram cobrados ao cliente: **lucro e margem de cada obra**.

- Fornecedores, clientes, famílias de artigos e artigos (com código interno próprio e referências por fornecedor).
- Compras afetas a obras, sobras entre obras e "outras saídas" (internas).
- Mão de obra, deslocações e subempreitadas por obra.
- Relatórios com exportação para PDF e Excel.
- Backup semanal cifrado (GitHub Actions).

Como usar no dia a dia: [`GUIA.md`](GUIA.md).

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
2. **SQL Editor**: colar e executar, **por ordem**, cada ficheiro de `supabase/migrations/`.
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

## Backup semanal

Todos os domingos, às 03:17 UTC, o GitHub Actions (`.github/workflows/backup.yml`) cria um ficheiro `.7z` **cifrado (AES-256)** com:
- todos os dados;
- a conta de acesso, com a mesma palavra-passe e o mesmo 2FA;
- a estrutura da base de dados;
- um resumo com o número de registos por tabela.

Cada ficheiro fica guardado 90 dias em **Actions → Backup semanal → (execução) → Artifacts**.

A ligação usa o utilizador `backup_leitura`, que **só pode ler**. Mesmo que essa credencial fosse roubada, não permitiria alterar nem apagar dados.

### Ativar (uma vez)
1. Gerar **duas** palavras-passe diferentes num gestor de palavras-passe, com **32 caracteres, só letras e números**:
   - **A**: palavra-passe da base de dados para o utilizador de backup;
   - **B**: palavra-passe dos ficheiros `.7z`. **Sem ela não é possível abrir os backups.** Guardá-la também fora do GitHub.
2. **Supabase → SQL Editor**, executar (substituir `A`):
   ```sql
   alter role backup_leitura with login password 'A';
   ```
3. **Supabase → Connect → Session pooler**: copiar o URI. Trocar `postgres.` por `backup_leitura.` e `[YOUR-PASSWORD]` por **A**. Fica assim:
   `postgresql://backup_leitura.<ref>:A@aws-0-<região>.pooler.supabase.com:5432/postgres`
4. **GitHub → repositório → Settings → Secrets and variables → Actions → New repository secret**:
   - `BACKUP_DB_URL` = o URI do passo 3;
   - `BACKUP_PASSWORD` = **B**.
5. **Actions → Backup semanal → Run workflow**. A execução deve terminar a verde e mostrar o ficheiro em *Artifacts*.

Para desativar o acesso de backup: `alter role backup_leitura nologin password null;`

### Abrir ou restaurar um backup
- **Consultar:** descarregar o ficheiro e abri-lo com o 7-Zip, usando a palavra-passe **B**. Os dados vêm em SQL legível.
- **Restaurar** (por exemplo, se o projeto Supabase se perder):
  1. Criar um projeto Supabase novo e executar todas as migrações, por ordem (passo 2 da instalação).
  2. Correr num computador com `psql` 17 e `7z`, usando o URI *Session pooler* do projeto **novo** com o utilizador `postgres`:
     ```bash
     RESTORE_DB_URL='postgresql://postgres.<ref>:<senha>@...pooler.supabase.com:5432/postgres' \
     BACKUP_PASSWORD='B' bash scripts/restaurar.sh gestao-obras-AAAA-MM-DD.7z
     ```
     O restauro corre numa só transação: ou fica tudo restaurado, ou nada muda. No fim, o script compara as contagens com as do backup. Também recusa restaurar por cima de uma base de dados que já tenha dados.
  3. Na Vercel, atualizar `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` para o projeto novo e voltar a fazer deploy.

O procedimento completo é ensaiado com `npm run backup:test`, que cria uma BD, faz o backup, restaura noutra BD e compara tudo registo a registo.

> **Repositório público:** os *Artifacts* podem ser descarregados por qualquer pessoa com conta GitHub. Estão cifrados e, sem a palavra-passe **B**, não se leem. Mesmo assim, recomenda-se tornar o repositório **privado** (Settings → General → Change visibility). Também por outra razão: o GitHub suspende as tarefas agendadas de repositórios públicos ao fim de 60 dias sem alterações. Quando isso acontece, avisa por email e basta reativá-las em *Actions*.

## Planos gratuitos e passagem a planos pagos
O projeto funciona nos planos gratuitos. Para passar a planos pagos basta mudar de plano no painel de cada serviço, sem migração nem alterações ao código:
- **Supabase Pro**: backups diários e o projeto deixa de pausar após 7 dias sem uso. Convém manter também o backup semanal, porque é uma cópia guardada fora do Supabase.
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
| `npm run backup:test` | Ensaio de backup e restauro em PostgreSQL local (cria, restaura e compara) |
| `npm run db:types` | Regenera `src/lib/database.types.ts` a partir das migrações |
| `npm run build` | Build de produção |

`db:test` e `db:types` precisam de PostgreSQL local (`createdb`/`psql`). Regras do projeto para quem desenvolve: `CLAUDE.md`.
