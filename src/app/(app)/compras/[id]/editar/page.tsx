import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { atualizarCompra } from "../../acoes";
import { carregarOpcoes } from "../../dados";
import { FormularioCabecalho } from "./formulario";

export const metadata: Metadata = { title: "Editar compra" };

export default async function Pagina({ params }: PageProps<"/compras/[id]/editar">) {
  const { id } = await params;
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();
  const { data: c, error } = await supabase.from("compras").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error("Erro ao carregar a compra.");
  if (!c) notFound();
  const { fornecedores } = await carregarOpcoes(supabase, { fornecedor: c.fornecedor_id });

  return (
    <>
      <CabecalhoPagina titulo="Editar compra" />
      <Cartao>
        <FormularioCabecalho
          acao={atualizarCompra.bind(null, id)}
          valoresIniciais={{ fornecedor_id: c.fornecedor_id, data: c.data, documento: c.documento ?? "", notas: c.notas ?? "" }}
          fornecedores={fornecedores}
          voltar={`/compras/${id}`}
        />
      </Cartao>
    </>
  );
}
