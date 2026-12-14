import "server-only";
import type { criarClienteSupabase } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteSupabase>>;

/** Concelhos para listas de escolha, por ordem alfabética. */
export async function opcoesConcelhos(supabase: Cliente) {
  const { data, error } = await supabase.from("concelhos").select("dico, nome").order("nome");
  if (error) throw new Error("Erro ao carregar concelhos.");
  return data.map((c) => ({ valor: c.dico, texto: c.nome }));
}
