import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { ordenarArvore } from "@/features/familias/arvore";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { criarFamilia } from "../acoes";
import { FormularioFamilia } from "../formulario";

export const metadata: Metadata = { title: "Nova família" };

export default async function Pagina() {
  const { supabase } = await exigirSessao();
  const { data, error } = await supabase.from("familias").select("id, nome, familia_pai_id, arquivado").order("nome");
  if (error) throw new Error("Erro ao carregar famílias.");
  const opcoes = ordenarArvore(data)
    .filter((f) => !f.arquivado)
    .map((f) => ({ valor: f.id, texto: f.caminho }));

  return (
    <>
      <CabecalhoPagina titulo="Nova família" />
      <Cartao>
        <FormularioFamilia acao={criarFamilia} valoresIniciais={{}} opcoesPai={opcoes} />
      </Cartao>
    </>
  );
}
