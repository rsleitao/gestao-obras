"use client";

import { useActionState } from "react";
import { BotaoConfirmar } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

/** Botão com confirmação para ações destrutivas que podem devolver um erro. */
export function BotaoAnular({
  acao,
  mensagem,
  texto = "Anular",
  perigo = false,
}: {
  acao: () => Promise<EstadoFormulario>;
  mensagem: string;
  texto?: string;
  perigo?: boolean;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  return (
    <form action={acaoForm} className="inline-flex flex-col items-end gap-1">
      <BotaoConfirmar variante={perigo ? "perigo" : "secundario"} mensagem={mensagem}>
        {texto}
      </BotaoConfirmar>
      {estado.mensagem && (
        <span role="alert" className="max-w-xs text-right text-xs text-red-700">
          {estado.mensagem}
        </span>
      )}
    </form>
  );
}
