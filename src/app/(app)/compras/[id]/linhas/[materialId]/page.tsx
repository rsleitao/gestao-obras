import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { guardarLinha } from "../../../acoes";
import { carregarOpcoes } from "../../../dados";
import { ARMAZEM, decimalParaInput } from "../../../calculo";
import { FormularioLinha } from "../formulario";

export const metadata: Metadata = { title: "Editar linha" };

export default async function Pagina({ params }: PageProps<"/compras/[id]/linhas/[materialId]">) {
  const { id, materialId } = await params;
  if (!idValido(id) || !idValido(materialId)) notFound();
  const { supabase } = await exigirSessao();
  const { data: l, error } = await supabase.from("v_materiais").select("*").eq("id", materialId).eq("compra_id", id).maybeSingle();
  if (error) throw new Error("Erro ao carregar a linha.");
  if (!l || !l.artigo_id || !l.fornecedor_id) notFound();
  const { obras, artigos, partes } = await carregarOpcoes(supabase, { obra: l.obra_id, artigo: l.artigo_id });
  const bloqueada = (l.quantidade_sobras ?? 0) > 0;

  return (
    <>
      <CabecalhoPagina
        titulo="Editar linha de compra"
        descricao={bloqueada ? "Esta linha tem sobras ou saídas registadas: artigo e destino não podem ser alterados." : undefined}
      />
      <Cartao>
        <FormularioLinha
          acao={guardarLinha.bind(null, id, materialId)}
          valoresIniciais={{
            artigo_id: l.artigo_id,
            obra_id: l.obra_id ?? ARMAZEM,
            parte_id: l.parte_numero ? (l.parte_id ?? "") : "",
            quantidade: decimalParaInput(l.quantidade),
            custo_unitario: decimalParaInput(l.custo_unitario),
            desconto_pct: (l.desconto_pct ?? 0) > 0 ? decimalParaInput(l.desconto_pct) : "",
            preco_venda_unitario: decimalParaInput(l.preco_venda_unitario),
            notas: l.notas ?? "",
          }}
          obras={obras}
          artigos={artigos}
          partes={partes}
          fornecedorId={l.fornecedor_id}
          bloqueada={bloqueada}
          voltar={`/compras/${id}`}
        />
      </Cartao>
    </>
  );
}
