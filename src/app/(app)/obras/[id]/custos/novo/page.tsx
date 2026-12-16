import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { hojeISO } from "@/lib/formatos";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { guardarCusto } from "../../../acoes";
import { FormularioCusto } from "../formulario";
import { opcoesFornecedores, opcoesFuncionarios } from "../dados";

export const metadata: Metadata = { title: "Novo custo" };

export default async function Pagina({ params }: PageProps<"/obras/[id]/custos/novo">) {
  const { id } = await params;
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();
  const { data: obra, error } = await supabase.from("obras").select("codigo, nome").eq("id", id).maybeSingle();
  if (error) throw new Error("Erro ao carregar a obra.");
  if (!obra) notFound();

  return (
    <>
      <CabecalhoPagina titulo="Novo custo" descricao={`${obra.codigo} · ${obra.nome}`} />
      <Cartao>
        <FormularioCusto
          acao={guardarCusto.bind(null, id, null)}
          valoresIniciais={{ tipo: "mao_obra", unidade: "h", data: hojeISO(), quantidade: "1" }}
          fornecedores={await opcoesFornecedores(supabase)}
          funcionarios={await opcoesFuncionarios(supabase)}
          voltar={`/obras/${id}#custos`}
        />
      </Cartao>
    </>
  );
}
