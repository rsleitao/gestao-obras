import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { guardarLinha } from "../../../acoes";
import { carregarOpcoes } from "../../../dados";
import { FormularioLinha } from "../formulario";

export const metadata: Metadata = { title: "Nova linha" };

export default async function Pagina({ params }: PageProps<"/compras/[id]/linhas/nova">) {
  const { id } = await params;
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();
  const { data: c, error } = await supabase.from("compras").select("fornecedor_id").eq("id", id).maybeSingle();
  if (error) throw new Error("Erro ao carregar a compra.");
  if (!c) notFound();
  const { obras, artigos, partes } = await carregarOpcoes(supabase);

  return (
    <>
      <CabecalhoPagina titulo="Nova linha de compra" />
      <Cartao>
        <FormularioLinha
          acao={guardarLinha.bind(null, id, null)}
          valoresIniciais={{ artigo_id: "", obra_id: "", parte_id: "", quantidade: "", custo_unitario: "", desconto_pct: "", preco_venda_unitario: "", notas: "" }}
          obras={obras}
          artigos={artigos}
          partes={partes}
          fornecedorId={c.fornecedor_id}
          bloqueada={false}
          voltar={`/compras/${id}`}
        />
      </Cartao>
    </>
  );
}
