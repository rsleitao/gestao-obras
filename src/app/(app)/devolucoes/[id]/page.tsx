import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { formatarData, formatarEuro, formatarNumero, formatarPreco, valorDecimalInput } from "@/lib/formatos";
import { MensagemOk } from "@/components/mensagem-ok";
import { BotaoAnular } from "@/components/botao-acao";
import { CabecalhoPagina, Cartao, Distintivo, Indicador, LinkBotao } from "@/components/ui";
import { anularMovimento } from "../../armazem/acoes";
import { guardarDevolucao } from "../acoes";
import { FormularioDevolucao } from "./formulario";

export const metadata: Metadata = { title: "Devolução ao fornecedor" };

export default async function Pagina({ params, searchParams }: PageProps<"/devolucoes/[id]">) {
  const { id } = await params;
  const { ok } = await searchParams;
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();

  const { data: d, error } = await supabase.from("v_sobras").select("*").eq("id", id).eq("devolucao", true).maybeSingle();
  if (error) throw new Error("Erro ao carregar a devolução.");
  if (!d) notFound();
  const diferenca = Math.round(((d.custo_total ?? 0) - (d.valor_recuperado_total ?? 0)) * 100) / 100;

  return (
    <>
      <CabecalhoPagina
        titulo="Devolução ao fornecedor"
        descricao={
          <span className="flex flex-wrap items-center gap-2">
            {d.documento ? <span>Nota de crédito {d.documento}</span> : <Distintivo cor="amarelo">Nota de crédito por receber</Distintivo>}
            <span>
              · {d.artigo_codigo} · {d.artigo_descricao}
            </span>
          </span>
        }
        acoes={
          <LinkBotao variante="secundario" href="/devolucoes">
            Voltar às devoluções
          </LinkBotao>
        }
      />
      <MensagemOk ok={ok} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador
          rotulo="Fornecedor"
          icone="fornecedores"
          tom="violeta"
          valor={
            <Link href={`/fornecedores/${d.fornecedor_id}`} className="line-clamp-2 block text-base leading-snug text-blue-700 hover:underline">
              {d.fornecedor_nome}
            </Link>
          }
          detalhe={
            d.compra_id ? (
              <Link href={`/compras/${d.compra_id}`} className="hover:underline">
                Compra {d.compra_documento ?? "sem nº"} de {formatarData(d.compra_data)}
              </Link>
            ) : undefined
          }
        />
        <Indicador
          rotulo="Origem"
          icone={d.origem_armazem ? "armazem" : "obras"}
          tom="ciano"
          valor={
            d.origem_armazem ? (
              <Link href={`/armazem/${d.artigo_id}`} className="text-lg text-blue-700 hover:underline">
                Armazém
              </Link>
            ) : (
              <Link href={`/obras/${d.origem_obra_id}#sobras`} className="line-clamp-2 block text-base leading-snug text-blue-700 hover:underline">
                {d.origem_obra_codigo} · {d.origem_obra_nome}
              </Link>
            )
          }
          detalhe={`${formatarNumero(d.quantidade)} ${d.artigo_unidade} em ${formatarData(d.data)}`}
        />
        <Indicador rotulo="Custo devolvido" icone="compras" tom="cinza" valor={formatarEuro(d.custo_total)} detalhe={`${formatarPreco(d.custo_efetivo_unitario)} / ${d.artigo_unidade}`} />
        <Indicador
          rotulo="Creditado"
          icone="euro"
          tom="verde"
          valor={formatarEuro(d.valor_recuperado_total)}
          detalhe={diferenca > 0 ? `${formatarEuro(diferenca)} abaixo do custo` : diferenca < 0 ? `${formatarEuro(-diferenca)} acima do custo` : "Igual ao custo"}
        />
      </div>

      <div className="space-y-6">
        <Cartao titulo="Nota de crédito">
          <FormularioDevolucao
            acao={guardarDevolucao.bind(null, id)}
            inicial={{
              documento: d.documento ?? "",
              valor_recuperado_unitario: valorDecimalInput(d.valor_recuperado_unitario),
              data: d.data ?? "",
              motivo: d.motivo ?? "",
            }}
          />
        </Cartao>

        <Cartao tom="vermelho" titulo="Anular devolução">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              O material volta {d.origem_armazem ? "ao armazém" : `a contar na obra ${d.origem_obra_codigo}`}. Para mudar a quantidade, anule e
              registe de novo.
            </p>
            <BotaoAnular
              acao={anularMovimento.bind(null, id, "/devolucoes")}
              mensagem="Anular esta devolução ao fornecedor? O material volta à origem."
              texto="Anular devolução"
              perigo
            />
          </div>
        </Cartao>
      </div>
    </>
  );
}
