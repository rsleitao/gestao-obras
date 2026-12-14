import "server-only";
import type { criarClienteSupabase } from "@/lib/supabase/server";
import { buscarTodos } from "@/lib/supabase/paginar";
import type { MOTIVOS_REVISAO } from "./constantes";

type Cliente = Awaited<ReturnType<typeof criarClienteSupabase>>;

export type MotivoRevisao = keyof typeof MOTIVOS_REVISAO;

export type ArtigoRevisao = {
  id: string;
  codigo: string;
  descricao: string;
  unidade: string;
  preco: number | null;
  revistoEm: string | null;
  ultimoCusto: number | null;
  ultimoCustoData: string | null;
  ultimoFornecedor: string | null;
  custoNaRevisao: number | null;
  margemPct: number | null;
  motivos: MotivoRevisao[];
};

/** Intervalo (meses) definido pelo utilizador; 6 se ainda não houver definição. */
export async function mesesRevisao(supabase: Cliente): Promise<number> {
  const { data, error } = await supabase.from("definicoes").select("meses_rever_precos").maybeSingle();
  if (error) throw new Error("Erro ao carregar as definições.");
  return data?.meses_rever_precos ?? 6;
}

/**
 * Artigos ativos cujo preço de venda habitual precisa de atenção:
 *  - sem preço;
 *  - preço abaixo do último custo de compra (vende-se com prejuízo);
 *  - o custo de compra subiu desde a última revisão;
 *  - sem revisão há mais de `meses` meses.
 * Ordena pelos mais urgentes.
 */
export async function artigosARever(supabase: Cliente, meses: number): Promise<ArtigoRevisao[]> {
  const { linhas } = await buscarTodos(
    (de, ate) =>
      supabase
        .from("v_artigos_precos")
        .select(
          "id, codigo, descricao, unidade, preco_venda_habitual, preco_venda_revisto_em, ultimo_custo, ultimo_custo_data, ultimo_fornecedor_nome, custo_na_revisao, margem_pct_atual",
        )
        .eq("arquivado", false)
        .order("codigo")
        .order("id")
        .range(de, ate),
    50000,
  );

  const limite = new Date();
  limite.setMonth(limite.getMonth() - meses);

  const resultado: ArtigoRevisao[] = [];
  for (const a of linhas) {
    const motivos: MotivoRevisao[] = [];
    const preco = a.preco_venda_habitual;
    const custo = a.ultimo_custo;
    if (preco == null) motivos.push("sem_preco");
    else {
      if (custo != null && preco < custo) motivos.push("abaixo_custo");
      if (custo != null && a.custo_na_revisao != null && custo > a.custo_na_revisao) motivos.push("custo_subiu");
      if (!a.preco_venda_revisto_em || new Date(a.preco_venda_revisto_em) < limite) motivos.push("antigo");
    }
    if (motivos.length === 0) continue;
    resultado.push({
      id: a.id!,
      codigo: a.codigo ?? "",
      descricao: a.descricao ?? "",
      unidade: a.unidade ?? "",
      preco,
      revistoEm: a.preco_venda_revisto_em,
      ultimoCusto: custo,
      ultimoCustoData: a.ultimo_custo_data,
      ultimoFornecedor: a.ultimo_fornecedor_nome,
      custoNaRevisao: a.custo_na_revisao,
      margemPct: a.margem_pct_atual,
      motivos,
    });
  }

  const peso = (r: ArtigoRevisao) =>
    r.motivos.includes("abaixo_custo") ? 0 : r.motivos.includes("custo_subiu") ? 1 : r.motivos.includes("sem_preco") ? (r.ultimoCusto != null ? 2 : 4) : 3;
  return resultado.sort((x, y) => peso(x) - peso(y) || x.codigo.localeCompare(y.codigo, "pt"));
}
