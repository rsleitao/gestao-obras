import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { valorDecimalInput } from "@/lib/formatos";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { guardarCusto } from "../../../acoes";
import { FormularioCusto } from "../formulario";
import { opcoesFornecedores, opcoesFuncionarios, opcoesPartes } from "../dados";

export const metadata: Metadata = { title: "Editar custo" };

export default async function Pagina({ params }: PageProps<"/obras/[id]/custos/[custoId]">) {
  const { id, custoId } = await params;
  if (!idValido(id) || !idValido(custoId)) notFound();
  const { supabase } = await exigirSessao();
  const { data: c, error } = await supabase.from("obra_custos").select("*").eq("id", custoId).eq("obra_id", id).maybeSingle();
  if (error) throw new Error("Erro ao carregar o custo.");
  if (!c) notFound();

  return (
    <>
      <CabecalhoPagina titulo="Editar custo" descricao={c.descricao} />
      <Cartao>
        <FormularioCusto
          acao={guardarCusto.bind(null, id, custoId)}
          valoresIniciais={{
            tipo: c.tipo,
            descricao: c.descricao,
            data: c.data,
            quantidade: valorDecimalInput(c.quantidade),
            unidade: c.unidade,
            custo_unitario: valorDecimalInput(c.custo_unitario),
            preco_venda_unitario: valorDecimalInput(c.preco_venda_unitario),
            fornecedor_id: c.fornecedor_id ?? "",
            funcionario_id: c.funcionario_id ?? "",
            parte_id: c.parte_id,
            notas: c.notas ?? "",
          }}
          fornecedores={await opcoesFornecedores(supabase, c.fornecedor_id)}
          funcionarios={await opcoesFuncionarios(supabase, c.funcionario_id)}
          partes={await opcoesPartes(supabase, id)}
          voltar={`/obras/${id}#custos`}
        />
      </Cartao>
    </>
  );
}
