"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Alerta, Campo, CampoSelecao, CampoTexto, classeBotao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

export function FormularioSobra({
  acao,
  obras,
  maximo,
  unidade,
  hoje,
  voltar,
  fornecedor,
  custoUnitario,
  destinoInicial,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  obras: { valor: string; texto: string }[];
  maximo: string;
  unidade: string;
  hoje: string;
  voltar: string;
  fornecedor: string;
  /** Custo efetivo por unidade, no formato do campo (vírgula decimal). */
  custoUnitario: string;
  destinoInicial?: string;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: string, d = "") => estado.valores?.[c] ?? d;
  const e = (c: string) => estado.erros?.[c];
  const [destino, setDestino] = useState(v("destino", destinoInicial ?? (obras.length > 0 ? "obra" : "saida")));
  const devolucao = destino === "devolucao";

  return (
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          rotulo={devolucao ? `Quantidade devolvida (${unidade})` : `Quantidade que sobrou (${unidade})`}
          nome="quantidade"
          inputMode="decimal"
          required
          defaultValue={v("quantidade")}
          erros={e("quantidade")}
          ajuda={`Máximo disponível: ${maximo} ${unidade}.`}
        />
        <Campo rotulo="Data" nome="data" type="date" required defaultValue={v("data", hoje)} erros={e("data")} />
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-slate-900">Destino</legend>
        <div className="mt-2 flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name="destino" value="obra" checked={destino === "obra"} onChange={() => setDestino("obra")} disabled={obras.length === 0} />
            Passa para outra obra
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="destino" value="armazem" checked={destino === "armazem"} onChange={() => setDestino("armazem")} />
            Volta ao armazém
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="destino" value="saida" checked={destino === "saida"} onChange={() => setDestino("saida")} />
            Outra saída (uso interno, venda avulsa, perda…)
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="destino" value="devolucao" checked={devolucao} onChange={() => setDestino("devolucao")} />
            Devolvido ao fornecedor (nota de crédito)
          </label>
        </div>
        {e("destino") && <p className="mt-1 text-sm text-red-700">{e("destino")}</p>}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        {destino === "obra" ? (
          <CampoSelecao
            rotulo="Obra de destino"
            nome="destino_obra_id"
            required
            vazio="— Escolha —"
            opcoes={obras}
            defaultValue={v("destino_obra_id")}
            erros={e("destino_obra_id")}
            ajuda="O material entra nessa obra ao mesmo custo; o preço de venda define-se lá."
          />
        ) : destino === "armazem" ? (
          <p className="text-sm text-slate-600 sm:col-span-2">
            Entra no stock ao mesmo custo e deixa de contar no custo desta obra. Pode depois ser atribuído a outra obra.
          </p>
        ) : devolucao ? (
          <>
            <p className="text-sm text-slate-600 sm:col-span-2">
              Devolvido a <strong className="font-medium text-slate-800">{fornecedor}</strong> (fornecedor da compra). Deixa de contar no
              custo desta obra.
            </p>
            <Campo
              rotulo="Nº da nota de crédito"
              nome="documento"
              maxLength={60}
              defaultValue={v("documento")}
              erros={e("documento")}
              ajuda="Se ainda não chegou, deixe vazio e preencha depois em Devoluções."
            />
            <Campo
              rotulo="Valor creditado por unidade (€, sem IVA)"
              nome="valor_recuperado_unitario"
              inputMode="decimal"
              defaultValue={v("valor_recuperado_unitario", custoUnitario)}
              erros={e("valor_recuperado_unitario")}
              ajuda="Vem do custo da compra. Mude se o fornecedor creditar outro valor."
            />
          </>
        ) : (
          <Campo
            rotulo="Valor recuperado por unidade (€, opcional)"
            nome="valor_recuperado_unitario"
            inputMode="decimal"
            defaultValue={v("valor_recuperado_unitario")}
            erros={e("valor_recuperado_unitario")}
            ajuda="Se o material foi vendido ou aproveitado com valor. Sem IVA."
          />
        )}
        <CampoTexto rotulo="Motivo / notas" nome="motivo" maxLength={500} defaultValue={v("motivo")} erros={e("motivo")} className="sm:col-span-2" />
      </div>
      <div className="flex gap-2">
        <BotaoSubmeter>{devolucao ? "Registar devolução" : "Registar sobra"}</BotaoSubmeter>
        <Link href={voltar} className={classeBotao("secundario")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
