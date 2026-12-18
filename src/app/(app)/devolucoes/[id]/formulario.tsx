"use client";

import { useActionState } from "react";
import { Alerta, Campo, CampoTexto } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

export function FormularioDevolucao({
  acao,
  inicial,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  inicial: { documento: string; valor_recuperado_unitario: string; data: string; motivo: string };
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: keyof typeof inicial) => estado.valores?.[c] ?? inicial[c];
  const e = (c: string) => estado.erros?.[c];

  return (
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          rotulo="Nº da nota de crédito"
          nome="documento"
          maxLength={60}
          defaultValue={v("documento")}
          erros={e("documento")}
          ajuda="Vazio = ainda por receber."
        />
        <Campo
          rotulo="Valor creditado por unidade (€, sem IVA)"
          nome="valor_recuperado_unitario"
          inputMode="decimal"
          defaultValue={v("valor_recuperado_unitario")}
          erros={e("valor_recuperado_unitario")}
          ajuda="Vazio = o custo de compra."
        />
        <Campo rotulo="Data da devolução" nome="data" type="date" required defaultValue={v("data")} erros={e("data")} />
        <CampoTexto rotulo="Notas" nome="motivo" maxLength={500} defaultValue={v("motivo")} erros={e("motivo")} className="sm:col-span-2" />
      </div>
      <BotaoSubmeter>Guardar</BotaoSubmeter>
    </form>
  );
}
