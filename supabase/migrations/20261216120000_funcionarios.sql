-- Funcionários: valores de mão de obra por pessoa (custo e preço por hora).
-- Ao lançar mão de obra numa obra, os valores do funcionário são copiados para
-- o lançamento (obra_custos): mudar mais tarde o preço do funcionário não altera
-- obras passadas.

create table public.funcionarios (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null check (length(btrim(nome)) between 1 and 200),
  funcao         text check (funcao is null or length(funcao) <= 100),
  telefone       text check (telefone is null or telefone ~ '^[0-9 +()-]{6,20}$'),
  custo_hora     numeric(14, 4) check (custo_hora >= 0),
  preco_hora     numeric(14, 4) check (preco_hora >= 0),
  notas          text check (notas is null or length(notas) <= 2000),
  arquivado      boolean not null default false,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);
create unique index funcionarios_nome_unico on public.funcionarios (lower(btrim(nome)));

create trigger funcionarios_atualizado_em
  before update on public.funcionarios
  for each row execute function private.tg_atualizado_em();
create trigger funcionarios_auditoria
  after insert or update or delete on public.funcionarios
  for each row execute function private.tg_auditoria();

alter table public.funcionarios enable row level security;
revoke all on public.funcionarios from anon, public, authenticated;
grant select, insert, update, delete on public.funcionarios to authenticated;
create policy funcionarios_acesso_autorizado on public.funcionarios
  for all to authenticated
  using ((select private.autorizado()))
  with check ((select private.autorizado()));

-- Mão de obra de uma obra pode indicar o funcionário.
alter table public.obra_custos
  add column funcionario_id uuid references public.funcionarios (id) on delete restrict,
  add constraint obra_custos_funcionario_so_mao_obra check (funcionario_id is null or tipo = 'mao_obra');
create index on public.obra_custos (funcionario_id);
