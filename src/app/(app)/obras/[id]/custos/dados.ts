import "server-only";
import type { criarClienteSupabase } from "@/lib/supabase/server";
import { buscarTodos } from "@/lib/supabase/paginar";
import { nomeParte, valorDecimalInput } from "@/lib/formatos";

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

export type OpcaoFuncionario = { valor: string; texto: string; custoHora: string; precoHora: string };

/** Funcionários ativos (mais o atual, se estiver arquivado), com os valores por hora. */
export async function opcoesFuncionarios(supabase: Cliente, atual?: string | null): Promise<OpcaoFuncionario[]> {
  const filtro = atual ? `arquivado.eq.false,id.eq.${atual}` : "arquivado.eq.false";
  const { linhas } = await buscarTodos(
    (de, ate) => supabase.from("funcionarios").select("id, nome, funcao, custo_hora, preco_hora").or(filtro).order("nome").order("id").range(de, ate),
    10000,
  );
  return linhas.map((f) => ({
    valor: f.id,
    texto: f.funcao ? `${f.nome} (${f.funcao})` : f.nome,
    custoHora: valorDecimalInput(f.custo_hora),
    precoHora: valorDecimalInput(f.preco_hora),
  }));
}

/** Orçamento e extras da obra, para escolher a parte de um lançamento. */
export async function opcoesPartes(supabase: Cliente, obraId: string) {
  const { data, error } = await supabase.from("obra_partes").select("id, numero, nome, cobrar").eq("obra_id", obraId).order("numero");
  if (error) throw new Error("Erro ao carregar as partes da obra.");
  return data.map((p) => ({ valor: p.id, texto: nomeParte(p.numero, p.nome) + (p.cobrar ? "" : " (não cobrado)") }));
}
