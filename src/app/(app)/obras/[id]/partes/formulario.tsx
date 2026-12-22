"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Alerta, Campo, CampoTexto, classeBotao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

export function FormularioParte({
  acao,
  inicial,
  base,
  voltar,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  inicial: { nome: string; cobrar: "sim" | "nao"; valor_orcamentado: string; horas_previstas: string; notas: string };
  /** Orçamento da obra: o nome e o "cobrar" são fixos. */
  base: boolean;
  voltar: string;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: keyof typeof inicial) => estado.valores?.[c] ?? inicial[c];
  const e = (c: string) => estado.erros?.[c];
  const [cobrar, setCobrar] = useState(v("cobrar"));

  return (
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        {!base && (
          <>
            <Campo
              rotulo="Nome do extra"
              nome="nome"
              required
              maxLength={100}
              defaultValue={v("nome")}
              erros={e("nome")}
              placeholder="Ex.: Instalação de AC"
              className="sm:col-span-2"
            />
            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-medium text-slate-900">Cobrado ao cliente?</legend>
              <div className="mt-2 flex flex-wrap gap-6 text-sm">
                <label className="flex items-center gap-2">
                  <input type="radio" name="cobrar" value="sim" checked={cobrar === "sim"} onChange={() => setCobrar("sim")} />
                  Sim, é cobrado
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name="cobrar" value="nao" checked={cobrar === "nao"} onChange={() => setCobrar("nao")} />
                  Não é cobrado (oferta)
                </label>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {cobrar === "nao"
                  ? "O custo conta na obra e a venda fica a 0. Na discriminação para o cliente aparece à parte, com o custo, como não cobrado."
                  : "Conta na venda da obra como as outras linhas."}
              </p>
              {e("cobrar") && <p className="mt-1 text-sm text-red-700">{e("cobrar")}</p>}
            </fieldset>
          </>
        )}
        <Campo
          rotulo="Valor orçamentado (€, sem IVA, opcional)"
          nome="valor_orcamentado"
          inputMode="decimal"
          defaultValue={v("valor_orcamentado")}
          erros={e("valor_orcamentado")}
          ajuda="O que foi orçamentado ao cliente, para comparar com a venda e o custo reais."
        />
        <Campo
          rotulo="Horas previstas (opcional)"
          nome="horas_previstas"
          inputMode="decimal"
          defaultValue={v("horas_previstas")}
          erros={e("horas_previstas")}
          ajuda="Para comparar com as horas de mão de obra registadas."
        />
        <CampoTexto rotulo="Notas" nome="notas" maxLength={1000} defaultValue={v("notas")} erros={e("notas")} className="sm:col-span-2" />
      </div>
      <div className="flex gap-2">
        <BotaoSubmeter>Guardar</BotaoSubmeter>
        <Link href={voltar} className={classeBotao("secundario")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
