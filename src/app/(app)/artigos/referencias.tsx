"use client";

import { useActionState } from "react";
import { Alerta, Campo, CampoSelecao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

export function FormularioReferencia({
  acao,
  fornecedores,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  fornecedores: { valor: string; texto: string }[];
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: "fornecedor_id" | "referencia") => estado.valores?.[c] ?? "";

  return (
    <form action={acaoForm} key={JSON.stringify(estado)} className="space-y-3" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <CampoSelecao
          rotulo="Fornecedor"
          nome="fornecedor_id"
          required
          vazio="— Escolha —"
          opcoes={fornecedores}
          defaultValue={v("fornecedor_id")}
          erros={estado.erros?.fornecedor_id}
        />
        <Campo rotulo="Referência do fornecedor" nome="referencia" required maxLength={60} defaultValue={v("referencia")} erros={estado.erros?.referencia} />
        <BotaoSubmeter textoPendente="A adicionar…">Adicionar</BotaoSubmeter>
      </div>
    </form>
  );
}
