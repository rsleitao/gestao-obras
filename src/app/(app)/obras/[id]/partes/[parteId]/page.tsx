import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { formatarEuro, nomeParte, valorDecimalInput } from "@/lib/formatos";
import { BotaoAnular } from "@/components/botao-acao";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { eliminarParte, guardarParte } from "../../../acoes";
import { FormularioParte } from "../formulario";

export const metadata: Metadata = { title: "Parte da obra" };

export default async function Pagina({ params }: PageProps<"/obras/[id]/partes/[parteId]">) {
  const { id, parteId } = await params;
  if (!idValido(id) || !idValido(parteId)) notFound();
  const { supabase } = await exigirSessao();
  const [parteR, obraR] = await Promise.all([
    supabase.from("v_obra_partes").select("*").eq("id", parteId).eq("obra_id", id).maybeSingle(),
    supabase.from("obras").select("codigo, nome").eq("id", id).maybeSingle(),
  ]);
  if (parteR.error || obraR.error) throw new Error("Erro ao carregar a parte.");
  const p = parteR.data;
  if (!p || !obraR.data) notFound();
  const base = p.numero === 0;
  const vazio = (p.custo_total ?? 0) === 0 && (p.venda_total ?? 0) === 0;

  return (
    <>
      <CabecalhoPagina titulo={nomeParte(p.numero, p.nome)} descricao={`${obraR.data.codigo} · ${obraR.data.nome}`} />
      <div className="space-y-6">
        <Cartao>
          <FormularioParte
            acao={guardarParte.bind(null, id, parteId)}
            inicial={{
              nome: p.nome ?? "",
              cobrar: p.cobrar ? "sim" : "nao",
              valor_orcamentado: valorDecimalInput(p.valor_orcamentado),
              horas_previstas: valorDecimalInput(p.horas_previstas),
              notas: p.notas ?? "",
            }}
            base={base}
            voltar={`/obras/${id}#partes`}
          />
        </Cartao>
        {!base && (
          <Cartao tom="vermelho" titulo="Apagar extra">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                {vazio
                  ? "O extra não tem material nem custos."
                  : `Tem lançamentos (custo ${formatarEuro(p.custo_total)}). Passe-os para outra parte antes de o apagar.`}
              </p>
              <BotaoAnular acao={eliminarParte.bind(null, id, parteId)} mensagem="Apagar este extra?" texto="Apagar extra" perigo />
            </div>
          </Cartao>
        )}
      </div>
    </>
  );
}
