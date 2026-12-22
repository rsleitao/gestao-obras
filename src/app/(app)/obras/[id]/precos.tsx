"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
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
  /** Fornecedor da compra de origem (também para material do armazém e sobras). */
  fornecedorId: string | null;
  fornecedorNome: string;
  /** Parte da obra (Orçamento ou extra). */
  parteId: string | null;
  /** Falso num extra não cobrado ao cliente (venda 0). */
  parteCobrada: boolean;
};

const SEM_FORNECEDOR = "sem";
const chaveFornecedor = (l: LinhaMaterial) => l.fornecedorId ?? SEM_FORNECEDOR;

/** Caixa "Todos" com o estado intermédio quando só alguns estão escolhidos. */
function CaixaTodos({ todos, alguns, onChange }: { todos: boolean; alguns: boolean; onChange: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = alguns && !todos;
  }, [todos, alguns]);
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-800">
      <input ref={ref} type="checkbox" checked={todos} onChange={onChange} className="size-4 rounded border-slate-300 accent-blue-600" />
      Todos
    </label>
  );
}

export function TabelaMateriais({
  obraId,
  linhas,
  partes,
  acao,
}: {
  obraId: string;
  linhas: LinhaMaterial[];
  /** Orçamento e extras da obra; com mais de um, cada linha mostra a parte. */
  partes: { valor: string; texto: string }[];
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const sucesso = estado.mensagem && !estado.erros;

  // Filtro por fornecedor (só altera o que se vê; os preços guardam-se todos).
  const fornecedores = useMemo(() => {
    const mapa = new Map<string, { chave: string; nome: string; linhas: number }>();
    for (const l of linhas) {
      const chave = chaveFornecedor(l);
      const f = mapa.get(chave) ?? { chave, nome: l.fornecedorId ? l.fornecedorNome : "Sem fornecedor", linhas: 0 };
      f.linhas += 1;
      mapa.set(chave, f);
    }
    return [...mapa.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  }, [linhas]);
  const [escolhidos, setEscolhidos] = useState<Set<string>>(() => new Set(fornecedores.map((f) => f.chave)));
  const todos = fornecedores.every((f) => escolhidos.has(f.chave));
  const visiveis = linhas.filter((l) => escolhidos.has(chaveFornecedor(l)));
  const alternar = (chave: string) =>
    setEscolhidos((atual) => {
      const novo = new Set(atual);
      if (novo.has(chave)) novo.delete(chave);
      else novo.add(chave);
      return novo;
    });
  const soma = (f: (l: LinhaMaterial) => number) => visiveis.reduce((t, l) => t + f(l), 0);
  const comPartes = partes.length > 1;
  const idsExportar = [...escolhidos].filter((c) => c !== SEM_FORNECEDOR).join(",");

  return (
    <form action={acaoForm} className="space-y-4">
      {estado.mensagem && <Alerta tipo={sucesso ? "sucesso" : "erro"}>{estado.mensagem}</Alerta>}
      {fornecedores.length > 1 && (
        <fieldset className="rounded-lg bg-slate-50 px-4 py-3 ring-1 ring-slate-200">
          <legend className="sr-only">Mostrar material dos fornecedores</legend>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <span className="font-medium text-slate-700">Fornecedores:</span>
            <CaixaTodos
              todos={todos}
              alguns={escolhidos.size > 0}
              onChange={() => setEscolhidos(todos ? new Set() : new Set(fornecedores.map((f) => f.chave)))}
            />
            {fornecedores.map((f) => (
              <label key={f.chave} className="inline-flex cursor-pointer items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={escolhidos.has(f.chave)}
                  onChange={() => alternar(f.chave)}
                  className="size-4 rounded border-slate-300 accent-blue-600"
                />
                {f.nome} <span className="text-slate-400">({f.linhas})</span>
              </label>
            ))}
          </div>
          {!todos && (
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-200 pt-2 text-sm text-slate-600">
              <span>
                A mostrar {visiveis.length} de {linhas.length} linhas · custo {formatarEuro(soma((l) => l.custoTotal))} · venda{" "}
                {formatarEuro(soma((l) => l.vendaTotal))}
              </span>
              {idsExportar && (
                <span>
                  Lista de material destes fornecedores:{" "}
                  <a
                    href={`/relatorios/exportar?r=obra&id=${obraId}&variante=material&fornecedores=${idsExportar}&formato=pdf`}
                    download
                    className="font-medium text-blue-800 hover:underline"
                  >
                    PDF
                  </a>{" "}
                  ·{" "}
                  <a
                    href={`/relatorios/exportar?r=obra&id=${obraId}&variante=material&fornecedores=${idsExportar}&formato=xlsx`}
                    download
                    className="font-medium text-blue-800 hover:underline"
                  >
                    Excel
                  </a>
                </span>
              )}
            </p>
          )}
        </fieldset>
      )}
      <div className="relative overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead>
            <tr>
              <Th>Código</Th>
              <Th>Artigo</Th>
              {comPartes && <Th>Parte</Th>}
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
                <tr
                  key={l.id}
                  hidden={!escolhidos.has(chaveFornecedor(l))}
                  className={l.precoVenda == null && l.usada > 0 && l.parteCobrada ? "bg-amber-50/60" : undefined}
                >
                  <Td className="whitespace-nowrap">{l.codigo}</Td>
                  <Td className="min-w-40">
                    <span title={l.origemDetalhe}>{l.artigo}</span>
                  </Td>
                  {comPartes && (
                    <td className="px-2 py-1.5">
                      <select
                        name={`parte_${l.id}`}
                        aria-label={`Parte da obra de ${l.artigo}`}
                        defaultValue={estado.valores?.[`parte_${l.id}`] ?? l.parteId ?? ""}
                        className="w-40 rounded-md border-0 bg-white py-1 pr-7 pl-2 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-700"
                      >
                        {partes.map((p) => (
                          <option key={p.valor} value={p.valor}>
                            {p.texto}
                          </option>
                        ))}
                      </select>
                    </td>
                  )}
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
                  <Td direita>
                    {!l.parteCobrada ? (
                      <span className="text-slate-500" title="Extra não cobrado ao cliente">
                        não cobrado
                      </span>
                    ) : l.precoVenda == null ? (
                      "—"
                    ) : (
                      formatarEuro(l.vendaTotal)
                    )}
                  </Td>
                  <Td direita className={(l.precoVenda != null || !l.parteCobrada) && lucro < 0 ? "text-red-700" : undefined}>
                    {l.precoVenda == null && l.parteCobrada ? "—" : formatarEuro(lucro)}
                  </Td>
                  <Td direita>
                    {l.sobras < l.quantidade && (
                      <span className="flex flex-col items-end gap-0.5 whitespace-nowrap">
                        <Link href={`/obras/${obraId}/sobra/${l.id}`} className="font-medium text-blue-800 hover:underline">
                          Sobra
                        </Link>
                        <Link
                          href={`/obras/${obraId}/sobra/${l.id}?tipo=devolucao`}
                          className="text-xs text-slate-600 hover:text-blue-800 hover:underline"
                          title="Devolver ao fornecedor (nota de crédito)"
                        >
                          Devolver
                        </Link>
                      </span>
                    )}
                  </Td>
                </tr>
              );
            })}
            {visiveis.length === 0 && (
              <tr>
                <td colSpan={comPartes ? 13 : 12} className="px-3 py-6 text-center text-slate-500">
                  Escolha pelo menos um fornecedor.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3">
        <BotaoSubmeter>{comPartes ? "Guardar preços e partes" : "Guardar preços de venda"}</BotaoSubmeter>
        <p className="text-sm text-slate-500">Preços sem IVA. Linhas a amarelo ainda não têm preço de venda.</p>
      </div>
    </form>
  );
}
