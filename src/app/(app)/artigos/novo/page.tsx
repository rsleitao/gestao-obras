import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { criarArtigo } from "../acoes";
import { FormularioArtigo } from "../formulario";

export const metadata: Metadata = { title: "Novo artigo" };

export default async function Pagina() {
  const { supabase } = await exigirSessao();
  const [fornecedoresR, artR] = await Promise.all([
    buscarTodos(
      (de, ate) => supabase.from("fornecedores").select("id, codigo, nome").eq("arquivado", false).order("nome").order("id").range(de, ate),
      20000,
    ),
    buscarTodos((de, ate) => supabase.from("artigos").select("id, codigo").ilike("codigo", "ART-%").order("id").range(de, ate), 100000),
  ]);
  const opcoesFornecedor = fornecedoresR.linhas.map((f) => ({ valor: f.id, texto: f.nome }));
  // Para mostrar o código do produto antes de guardar (as mesmas regras da base de dados).
  const codigosFornecedor = Object.fromEntries(fornecedoresR.linhas.map((f) => [f.id, f.codigo]));
  const maiorArt = artR.linhas.reduce((m, a) => {
    const r = /^ART-([0-9]{1,9})$/i.exec(a.codigo);
    return r ? Math.max(m, Number(r[1])) : m;
  }, 0);
  const proximoAutomatico = `ART-${String(maiorArt + 1).padStart(4, "0")}`;

  return (
    <>
      <CabecalhoPagina titulo="Novo artigo" />
      <Cartao>
        <FormularioArtigo
          acao={criarArtigo}
          valoresIniciais={{}}
          opcoesFamilia={[]} opcoesFornecedor={opcoesFornecedor}
          previsao={{ codigosFornecedor, proximoAutomatico }}
          novo
        />
      </Cartao>
    </>
  );
}
