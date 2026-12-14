"use client";

import { useActionState } from "react";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { formatarPreco } from "@/lib/formatos";
import { MESES_REVISAO_OPCOES } from "@/features/precos/constantes";

/** Novo preço (ou confirmar o atual) de um artigo, numa linha da tabela. */
export function AcoesPreco({
  artigo,
  precoAtual,
  sugestao,
  guardar,
  manter,
}: {
  artigo: string;
  precoAtual: string;
  sugestao: number | null;
  guardar: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  manter: (() => Promise<EstadoFormulario>) | null;
}) {
  const [estado, acao] = useActionState(guardar, estadoInicial);
  const [estadoManter, acaoManter] = useActionState(async () => (manter ? manter() : estadoInicial), estadoInicial);
  const erro = estado.erros?.preco?.[0] ?? estado.mensagem ?? estadoManter.mensagem;

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center justify-end gap-2">
        <form action={acao} className="flex items-center gap-2">
          <div className="relative w-28">
            <input
              name="preco"
              inputMode="decimal"
              required
              aria-label={`Novo preço de venda de ${artigo}, em euros`}
              aria-invalid={estado.erros?.preco ? true : undefined}
              defaultValue={estado.valores?.preco ?? precoAtual}
              placeholder="0,00"
              className="w-full rounded-md border-0 py-1.5 pr-6 pl-2 text-right text-sm tabular-nums ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-600 aria-[invalid=true]:ring-red-500"
            />
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-slate-500">
              €
            </span>
          </div>
          <BotaoSubmeter className="px-3 py-1.5" textoPendente="…">
            Guardar
          </BotaoSubmeter>
        </form>
        {manter && (
          <form action={acaoManter}>
            <BotaoSubmeter variante="secundario" className="px-3 py-1.5" textoPendente="…" title="O preço atual mantém-se: volta a ser lembrado no fim do intervalo">
              Manter
            </BotaoSubmeter>
          </form>
        )}
      </div>
      {sugestao != null && !erro && <span className="text-xs text-slate-500">Para manter a margem: {formatarPreco(sugestao)}</span>}
      {erro && (
        <span role="alert" className="text-xs text-red-700">
          {erro}
        </span>
      )}
    </div>
  );
}

export function FormularioIntervalo({
  meses,
  acao,
}: {
  meses: number;
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  return (
    <form action={acaoForm} className="flex flex-wrap items-center gap-3 text-sm text-slate-700">
      <label htmlFor="meses">Lembrar de rever um preço quando não é revisto há mais de</label>
      <select
        id="meses"
        name="meses"
        defaultValue={estado.valores?.meses ?? String(meses)}
        className="rounded-md border-0 py-1.5 pr-8 pl-3 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-600"
      >
        {MESES_REVISAO_OPCOES.map((m) => (
          <option key={m} value={m}>
            {m} {m === 1 ? "mês" : "meses"}
          </option>
        ))}
      </select>
      <BotaoSubmeter variante="secundario" className="py-1.5">
        Guardar
      </BotaoSubmeter>
      {estado.mensagem && (
        <span role="alert" className="text-xs text-red-700">
          {estado.erros?.meses?.[0] ?? estado.mensagem}
        </span>
      )}
    </form>
  );
}
