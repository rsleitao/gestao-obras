import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";

/** O PostgREST do Supabase devolve no máximo 1000 linhas por pedido. */
const TAMANHO = 1000;

/**
 * Lê todas as linhas de uma consulta, página a página, até `max`.
 * A consulta tem de ter ordenação determinística (ex.: terminar em `.order("id")`).
 */
export async function buscarTodos<T>(
  pagina: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
  max: number,
): Promise<{ linhas: T[]; truncado: boolean }> {
  const linhas: T[] = [];
  for (let de = 0; linhas.length <= max; de += TAMANHO) {
    const { data, error } = await pagina(de, de + TAMANHO - 1);
    if (error) throw new Error(`Erro ao carregar dados (${error.code}).`);
    linhas.push(...(data ?? []));
    if (!data || data.length < TAMANHO) break;
  }
  return { linhas: linhas.slice(0, max), truncado: linhas.length > max };
}
