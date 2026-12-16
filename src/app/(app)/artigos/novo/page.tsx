import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { criarArtigo } from "../acoes";
import { FormularioArtigo } from "../formulario";

export const metadata: Metadata = { title: "Novo artigo" };

export default async function Pagina() {
  const { supabase } = await exigirSessao();
  const fornecedoresR = await buscarTodos(
    (de, ate) => supabase.from("fornecedores").select("id, nome").eq("arquivado", false).order("nome").order("id").range(de, ate),
    20000,
  );
  const opcoesFornecedor = fornecedoresR.linhas.map((f) => ({ valor: f.id, texto: f.nome }));

  return (
    <>
      <CabecalhoPagina titulo="Novo artigo" />
      <Cartao>
        <FormularioArtigo acao={criarArtigo} valoresIniciais={{}} opcoesFamilia={[]} opcoesFornecedor={opcoesFornecedor} novo />
      </Cartao>
    </>
  );
}
