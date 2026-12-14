"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Alerta, Td, Th } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { formatarData, formatarEuro, formatarNumero, formatarPreco, valorDecimalInput } from "@/lib/formatos";

export type LinhaMaterial = {
  id: string;
  codigo: string;
  artigo: string;
  data: string;
  /** Texto completo da origem (fornecedor · documento), mostrado ao passar o rato. */
  origemDetalhe: string;
  unidade: string;
  origem: string;
  origemHref: string | null;
  quantidade: number;
  sobras: number;
  usada: number;
  custoUnitario: number;
  precoVenda: number | null;
  custoTotal: number;
  vendaTotal: number;
  transferido: boolean;
};

export function TabelaMateriais({
  obraId,
  linhas,
  acao,
}: {
  obraId: string;
  linhas: LinhaMaterial[];
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const sucesso = estado.mensagem && !estado.erros;

  return (
    <form action={acaoForm} className="space-y-4">
      {estado.mensagem && <Alerta tipo={sucesso ? "sucesso" : "erro"}>{estado.mensagem}</Alerta>}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead>
            <tr>
              <Th>Código</Th>
              <Th>Artigo</Th>
              <Th className="hidden 2xl:table-cell">Origem</Th>
              <Th className="hidden 2xl:table-cell">Data</Th>
              <Th direita>Qtd.</Th>
              <Th direita>Usada</Th>
              <Th direita>Custo un.</Th>
              <Th direita>Venda un.</Th>
              <Th direita>Custo</Th>
              <Th direita>Venda</Th>
              <Th direita>Lucro</Th>
              <Th />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {linhas.map((l) => {
              const campo = `preco_${l.id}`;
              const erro = estado.erros?.[campo];
              const lucro = l.vendaTotal - l.custoTotal;
              return (
                <tr key={l.id} className={l.precoVenda == null && l.usada > 0 ? "bg-amber-50/60" : undefined}>
                  <Td className="whitespace-nowrap">{l.codigo}</Td>
                  <Td className="min-w-40">
                    <span title={l.origemDetalhe}>{l.artigo}</span>
                  </Td>
                  <Td className="hidden max-w-48 truncate text-slate-600 2xl:table-cell">
                    {l.origemHref ? (
                      <Link href={l.origemHref} title={l.origemDetalhe} className="hover:underline">
                        {l.origem}
                      </Link>
                    ) : (
                      <span title={l.origemDetalhe}>{l.origem}</span>
                    )}
                  </Td>
                  <Td className="hidden whitespace-nowrap text-slate-600 2xl:table-cell">{formatarData(l.data)}</Td>
                  <Td direita>
                    {formatarNumero(l.quantidade)} {l.unidade}
                  </Td>
                  <Td direita>
                    {formatarNumero(l.usada)}
                    {l.sobras > 0 && <span className="block text-slate-500">−{formatarNumero(l.sobras)} sobra</span>}
                  </Td>
                  <Td direita>{formatarPreco(l.custoUnitario)}</Td>
                  <td className="px-2 py-1.5">
                    <input type="hidden" name="material_id" value={l.id} />
                    <div className="relative w-28">
                      <input
                        name={campo}
                        inputMode="decimal"
                        aria-label={`Preço de venda de ${l.artigo}, em euros`}
                        aria-invalid={erro ? true : undefined}
                        defaultValue={estado.valores?.[campo] ?? valorDecimalInput(l.precoVenda)}
                        placeholder="—"
                        className="w-full rounded-md border-0 py-1 pr-6 pl-2 text-right text-sm tabular-nums ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-700 aria-[invalid=true]:ring-red-500"
                      />
                      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-slate-500">
                        €
                      </span>
                    </div>
                  </td>
                  <Td direita>{formatarEuro(l.custoTotal)}</Td>
                  <Td direita>{l.precoVenda == null ? "—" : formatarEuro(l.vendaTotal)}</Td>
                  <Td direita className={l.precoVenda != null && lucro < 0 ? "text-red-700" : undefined}>
                    {l.precoVenda == null ? "—" : formatarEuro(lucro)}
                  </Td>
                  <Td direita>
                    {l.sobras < l.quantidade && (
                      <Link href={`/obras/${obraId}/sobra/${l.id}`} className="font-medium text-blue-800 hover:underline">
                        Sobra
                      </Link>
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3">
        <BotaoSubmeter>Guardar preços de venda</BotaoSubmeter>
        <p className="text-sm text-slate-500">Preços sem IVA. Linhas a amarelo ainda não têm preço de venda.</p>
      </div>
    </form>
  );
}
