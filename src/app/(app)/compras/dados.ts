import "server-only";
import type { criarClienteSupabase } from "@/lib/supabase/server";
import { buscarTodos } from "@/lib/supabase/paginar";
import type { OpcaoArtigo } from "./seletor-artigo";
import { ARMAZEM } from "./calculo";
import { nomeParte } from "@/lib/formatos";

type Cliente = Awaited<ReturnType<typeof criarClienteSupabase>>;
type Opcao = { valor: string; texto: string };

/**
 * Opções para os formulários de compra. Inclui sempre os registos já usados
 * (`incluir`), mesmo que entretanto tenham sido arquivados ou concluídos.
 */
export async function carregarOpcoes(
  supabase: Cliente,
  incluir: { fornecedor?: string | null; obra?: string | null; artigo?: string | null } = {},
) {
  const filtro = (id?: string | null) => (id ? `arquivado.eq.false,id.eq.${id}` : "arquivado.eq.false");
  const [fornecedoresR, obrasR, artigosR, refsR] = await Promise.all([
    buscarTodos((de, ate) => supabase.from("fornecedores").select("id, nome").or(filtro(incluir.fornecedor)).order("nome").order("id").range(de, ate), 20000),
    supabase
      .from("obras")
      .select("id, codigo, nome, estado")
      .or(incluir.obra ? `and(arquivado.eq.false,estado.in.(orcamento,em_curso)),id.eq.${incluir.obra}` : "and(arquivado.eq.false,estado.in.(orcamento,em_curso))")
      .order("codigo", { ascending: false })
      .limit(1000),
    buscarTodos(
      (de, ate) =>
        supabase.from("artigos").select("id, codigo, descricao, unidade, preco_venda_habitual, preco_compra").or(filtro(incluir.artigo)).order("codigo").order("id").range(de, ate),
      50000,
    ),
    buscarTodos((de, ate) => supabase.from("artigo_referencias").select("artigo_id, fornecedor_id, referencia").order("id").range(de, ate), 100000),
  ]);
  if (obrasR.error) throw new Error("Erro ao carregar dados.");

  const refs = new Map<string, { fornecedor_id: string; referencia: string }[]>();
  for (const r of refsR.linhas) {
    const lista = refs.get(r.artigo_id) ?? [];
    lista.push({ fornecedor_id: r.fornecedor_id, referencia: r.referencia });
    refs.set(r.artigo_id, lista);
  }

  const fornecedores: Opcao[] = fornecedoresR.linhas.map((f) => ({ valor: f.id, texto: f.nome }));
  // Destinos de uma linha de compra: o armazém (stock) ou uma obra.
  const obras: Opcao[] = [
    { valor: ARMAZEM, texto: "Armazém (stock)" },
    ...obrasR.data.map((o) => ({ valor: o.id, texto: `${o.codigo} · ${o.nome}` })),
  ];
  const artigos: OpcaoArtigo[] = artigosR.linhas.map((a) => ({
    id: a.id,
    codigo: a.codigo,
    descricao: a.descricao,
    unidade: a.unidade,
    precoVenda: a.preco_venda_habitual,
    precoCompra: a.preco_compra,
    refs: refs.get(a.id) ?? [],
  }));
  // Extras de cada obra (o Orçamento é a opção vazia, por omissão).
  const ids = obrasR.data.map((o) => o.id);
  const partesR = ids.length
    ? await buscarTodos(
        (de, ate) => supabase.from("obra_partes").select("id, obra_id, numero, nome, cobrar").in("obra_id", ids).gt("numero", 0).order("numero").order("id").range(de, ate),
        20000,
      )
    : { linhas: [] };
  const partes: Record<string, Opcao[]> = {};
  for (const x of partesR.linhas) (partes[x.obra_id] ??= []).push({ valor: x.id, texto: nomeParte(x.numero, x.nome) + (x.cobrar ? "" : " (não cobrado)") });
  return { fornecedores, obras, artigos, partes };
}
