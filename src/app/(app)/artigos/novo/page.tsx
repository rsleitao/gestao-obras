import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { ordenarArvore } from "@/features/familias/arvore";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { criarArtigo } from "../acoes";
import { FormularioArtigo } from "../formulario";

export const metadata: Metadata = { title: "Novo artigo" };

export default async function Pagina() {
  const { supabase } = await exigirSessao();
  const { data, error } = await supabase.from("familias").select("id, nome, familia_pai_id, arquivado").order("nome");
  if (error) throw new Error("Erro ao carregar famílias.");
  const opcoes = ordenarArvore(data)
    .filter((f) => !f.arquivado)
    .map((f) => ({ valor: f.id, texto: f.caminho }));

  return (
    <>
      <CabecalhoPagina titulo="Novo artigo" />
      <Cartao>
        <FormularioArtigo acao={criarArtigo} valoresIniciais={{}} opcoesFamilia={opcoes} novo />
      </Cartao>
    </>
  );
}
