import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { formatarNumero, formatarPreco, hojeISO, valorDecimalInput } from "@/lib/formatos";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { registarSobra } from "../../../acoes";
import { FormularioSobra } from "./formulario";

export const metadata: Metadata = { title: "Sobra ou devolução" };

export default async function Pagina({ params, searchParams }: PageProps<"/obras/[id]/sobra/[materialId]">) {
  const { id, materialId } = await params;
  const { tipo } = await searchParams;
  if (!idValido(id) || !idValido(materialId)) notFound();
  const { supabase } = await exigirSessao();

  const [materialR, obrasR] = await Promise.all([
    supabase.from("v_materiais").select("*").eq("id", materialId).eq("obra_id", id).maybeSingle(),
    supabase.from("obras").select("id, codigo, nome").eq("arquivado", false).neq("id", id).in("estado", ["orcamento", "em_curso"]).order("codigo", { ascending: false }),
  ]);
  if (materialR.error || obrasR.error) throw new Error("Erro ao carregar dados.");
  const m = materialR.data;
  if (!m) notFound();
  const disponivel = (m.quantidade ?? 0) - (m.quantidade_sobras ?? 0);
  if (disponivel <= 0) notFound();

  return (
    <>
      <CabecalhoPagina
        titulo="Sobra ou devolução ao fornecedor"
        descricao={`${m.artigo_codigo} · ${m.artigo_descricao} — ${formatarNumero(m.quantidade)} ${m.artigo_unidade} a ${formatarPreco(m.custo_efetivo_unitario)}`}
      />
      <Cartao>
        <FormularioSobra
          acao={registarSobra.bind(null, id, materialId)}
          obras={obrasR.data.map((o) => ({ valor: o.id, texto: `${o.codigo} · ${o.nome}` }))}
          maximo={formatarNumero(disponivel)}
          unidade={m.artigo_unidade ?? ""}
          hoje={hojeISO()}
          voltar={`/obras/${id}`}
          fornecedor={m.fornecedor_nome ?? "—"}
          custoUnitario={valorDecimalInput(m.custo_efetivo_unitario)}
          destinoInicial={tipo === "devolucao" ? "devolucao" : undefined}
        />
      </Cartao>
    </>
  );
}
