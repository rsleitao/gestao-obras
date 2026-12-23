import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { hojeISO } from "@/lib/formatos";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { registarCompra } from "../acoes";
import { carregarOpcoes } from "../dados";
import { FormularioCompra } from "./formulario";
import { ARMAZEM } from "../calculo";

export const metadata: Metadata = { title: "Nova compra" };

export default async function Pagina({ searchParams }: PageProps<"/compras/nova">) {
  const { obra } = await searchParams;
  const { supabase } = await exigirSessao();
  const { fornecedores, obras, artigos, partes } = await carregarOpcoes(supabase);
  const obraInicial = typeof obra === "string" && (obra === ARMAZEM || idValido(obra)) && obras.some((o) => o.valor === obra) ? obra : "";

  return (
    <>
      <CabecalhoPagina titulo="Nova compra" descricao="Uma linha por artigo; cada linha vai para uma obra ou para o armazém." />
      <Cartao>
        {fornecedores.length === 0 || artigos.length === 0 ? (
          <p className="text-sm text-slate-600">
            Para registar compras precisa de ter pelo menos um fornecedor e um artigo criados.
          </p>
        ) : (
          <FormularioCompra acao={registarCompra} fornecedores={fornecedores} obras={obras} artigos={artigos} partes={partes} obraInicial={obraInicial} hoje={hojeISO()} />
        )}
      </Cartao>
    </>
  );
}
