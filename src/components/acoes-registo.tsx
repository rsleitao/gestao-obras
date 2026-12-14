"use client";

import { useActionState } from "react";
import { Alerta } from "@/components/ui";
import { BotaoConfirmar } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

type Acao = () => Promise<EstadoFormulario>;

/** Arquivar / reativar / eliminar um registo, com confirmação e erro visível. */
export function AcoesRegisto({
  arquivado,
  arquivar,
  eliminar,
  nomeRegisto,
}: {
  arquivado: boolean;
  arquivar: Acao;
  eliminar: Acao;
  nomeRegisto: string;
}) {
  const [estadoArquivo, acaoArquivo] = useActionState(arquivar, estadoInicial);
  const [estadoEliminar, acaoEliminar] = useActionState(eliminar, estadoInicial);
  const mensagem = estadoArquivo.mensagem ?? estadoEliminar.mensagem;

  return (
    <div className="space-y-3">
      {mensagem && <Alerta>{mensagem}</Alerta>}
      <div className="flex flex-wrap gap-2">
        <form action={acaoArquivo}>
          <BotaoConfirmar
            variante="secundario"
            mensagem={arquivado ? `Reativar "${nomeRegisto}"?` : `Arquivar "${nomeRegisto}"? Deixa de aparecer nas listas.`}
          >
            {arquivado ? "Reativar" : "Arquivar"}
          </BotaoConfirmar>
        </form>
        <form action={acaoEliminar}>
          <BotaoConfirmar mensagem={`Eliminar definitivamente "${nomeRegisto}"? Esta ação não pode ser desfeita.`}>
            Eliminar
          </BotaoConfirmar>
        </form>
      </div>
      <p className="text-xs text-slate-500">
        Só é possível eliminar registos que não estejam a ser usados. Caso contrário, arquive-os.
      </p>
    </div>
  );
}
