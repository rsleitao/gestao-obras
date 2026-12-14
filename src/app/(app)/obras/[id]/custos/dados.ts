import "server-only";
import type { criarClienteSupabase } from "@/lib/supabase/server";
import { buscarTodos } from "@/lib/supabase/paginar";

type Cliente = Awaited<ReturnType<typeof criarClienteSupabase>>;

/** Fornecedores ativos (mais o atual, se estiver arquivado) para o seletor. */
export async function opcoesFornecedores(supabase: Cliente, atual?: string | null) {
  const filtro = atual ? `arquivado.eq.false,id.eq.${atual}` : "arquivado.eq.false";
  const { linhas } = await buscarTodos(
    (de, ate) => supabase.from("fornecedores").select("id, nome").or(filtro).order("nome").order("id").range(de, ate),
    50000,
  );
  return linhas.map((f) => ({ valor: f.id, texto: f.nome }));
}
