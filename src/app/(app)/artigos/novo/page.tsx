import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { ordenarArvore } from "@/features/familias/arvore";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { criarArtigo } from "../acoes";
import { FormularioArtigo } from "../formulario";

export const metadata: Metadata = { title: "Novo artigo" };

export default async function Pagina() {
  const { supabase } = await exigirSessao();
  const [familiasR, fornecedoresR] = await Promise.all([
    supabase.from("familias").select("id, nome, familia_pai_id, arquivado").order("nome"),
    buscarTodos((de, ate) => supabase.from("fornecedores").select("id, codigo, nome").eq("arquivado", false).order("nome").order("id").range(de, ate), 20000),
  ]);
  if (familiasR.error) throw new Error("Erro ao carregar famílias.");
  const opcoesFornecedor = fornecedoresR.linhas.map((f) => ({ valor: f.id, texto: `${f.nome} (${f.codigo})` }));
  const opcoes = ordenarArvore(familiasR.data)
    .filter((f) => !f.arquivado)
    .map((f) => ({ valor: f.id, texto: f.caminho }));

  return (
    <>
      <CabecalhoPagina titulo="Novo artigo" />
      <Cartao>
        <FormularioArtigo acao={criarArtigo} valoresIniciais={{}} opcoesFamilia={opcoes} opcoesFornecedor={opcoesFornecedor} novo />
      </Cartao>
    </>
  );
}
