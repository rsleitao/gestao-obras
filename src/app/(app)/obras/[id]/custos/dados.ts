import "server-only";
import type { criarClienteSupabase } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteSupabase>>;

/** Fornecedores ativos (mais o atual, se estiver arquivado) para o seletor. */
export async function opcoesFornecedores(supabase: Cliente, atual?: string | null) {
  let q = supabase.from("fornecedores").select("id, nome").order("nome").limit(1000);
  q = atual ? q.or(`arquivado.eq.false,id.eq.${atual}`) : q.eq("arquivado", false);
  const { data, error } = await q;
  if (error) throw new Error("Erro ao carregar fornecedores.");
  return data.map((f) => ({ valor: f.id, texto: f.nome }));
}
