"use client";

import { useActionState, useMemo, useState } from "react";
import { Alerta, Campo } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

type Linha = { chave: number; funcionario_id: string; obra_id: string; parte_id: string; horas: string; notas: string };
type Opcao = { valor: string; texto: string };

const classeSelecao =
  "w-full rounded-md border-0 bg-white py-1.5 pr-8 pl-2 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-700";
const classeTexto = "w-full rounded-md border-0 py-1.5 px-2 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-700";

let proxima = 1;
const vazia = (base?: Partial<Linha>): Linha => ({ chave: proxima++, funcionario_id: "", obra_id: "", parte_id: "", horas: "8", notas: "", ...base });

function lerLinhas(json: string | undefined): Linha[] | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json);
    if (!Array.isArray(v) || v.length === 0) return null;
    return v.map((l) =>
      vazia({
        funcionario_id: String(l?.funcionario_id ?? ""),
        obra_id: String(l?.obra_id ?? ""),
        parte_id: String(l?.parte_id ?? ""),
        horas: String(l?.horas ?? ""),
        notas: String(l?.notas ?? ""),
      }),
    );
  } catch {
    return null;
  }
}

export function FormularioRegistoHoras({
  acao,
  data,
  funcionarios,
  obras,
  partes,
  obraInicial,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  data: string;
  funcionarios: Opcao[];
  obras: Opcao[];
  /** Extras por obra (o Orçamento é a opção por omissão). */
  partes: Record<string, Opcao[]>;
  obraInicial: string;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  return (
    <Conteudo
      key={estado.valores?.linhas ?? "inicial"}
      estado={estado}
      acaoForm={acaoForm}
      data={estado.valores?.data || data}
      funcionarios={funcionarios}
      obras={obras}
      partes={partes}
      obraInicial={obraInicial}
    />
  );
}

function Conteudo({
  estado,
  acaoForm,
  data,
  funcionarios,
  obras,
  partes,
  obraInicial,
}: {
  estado: EstadoFormulario;
  acaoForm: (formData: FormData) => void;
  data: string;
  funcionarios: Opcao[];
  obras: Opcao[];
  partes: Record<string, Opcao[]>;
  obraInicial: string;
}) {
  const [linhas, setLinhas] = useState<Linha[]>(
    () => lerLinhas(estado.valores?.linhas) ?? (funcionarios.length > 0 ? [vazia({ obra_id: obraInicial })] : []),
  );
  const json = useMemo(() => JSON.stringify(linhas.map((l) => ({ funcionario_id: l.funcionario_id, obra_id: l.obra_id, parte_id: l.parte_id, horas: l.horas, notas: l.notas }))), [linhas]);
  const mudar = (chave: number, campo: keyof Omit<Linha, "chave">, valor: string) =>
    setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, [campo]: valor, ...(campo === "obra_id" ? { parte_id: "" } : {}) } : l)));
  const usados = new Set(linhas.map((l) => l.funcionario_id).filter(Boolean));

  function todos() {
    // Uma linha por cada funcionário ainda sem linha, com a obra e as horas da última;
    // as linhas sem funcionário escolhido são substituídas.
    const ultima = linhas[linhas.length - 1];
    const novos = funcionarios
      .filter((f) => !usados.has(f.valor))
      .map((f) => vazia({ funcionario_id: f.valor, obra_id: ultima?.obra_id || obraInicial, horas: ultima?.horas || "8" }));
    setLinhas((ls) => [...ls.filter((l) => l.funcionario_id), ...novos]);
  }

  return (
    <form action={acaoForm} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <input type="hidden" name="linhas" value={json} />
      <div className="max-w-xs">
        <Campo rotulo="Dia" nome="data" type="date" required defaultValue={data} erros={estado.erros?.data} />
      </div>
      <div className="relative overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left text-slate-700">
              <th className="w-8 py-2 pr-2 font-medium">#</th>
              <th className="min-w-48 py-2 pr-2 font-medium">Funcionário</th>
              <th className="min-w-56 py-2 pr-2 font-medium">Obra</th>
              <th className="min-w-44 py-2 pr-2 font-medium">Parte</th>
              <th className="w-24 py-2 pr-2 font-medium">Horas</th>
              <th className="min-w-40 py-2 pr-2 font-medium">Notas</th>
              <th className="py-2">
                <span className="sr-only">Remover</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, i) => {
              const extras = partes[l.obra_id] ?? [];
              const erro = estado.erros?.[`linha_${i}`];
              return (
                <tr key={l.chave} className={erro ? "bg-red-50" : undefined}>
                  <td className="py-1.5 pr-2 text-slate-500">{i + 1}</td>
                  <td className="py-1.5 pr-2">
                    <select aria-label={`Funcionário da linha ${i + 1}`} className={classeSelecao} value={l.funcionario_id} onChange={(e) => mudar(l.chave, "funcionario_id", e.target.value)}>
                      <option value="">— Escolher —</option>
                      {funcionarios.map((f) => (
                        <option key={f.valor} value={f.valor}>
                          {f.texto}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1.5 pr-2">
                    <select aria-label={`Obra da linha ${i + 1}`} className={classeSelecao} value={l.obra_id} onChange={(e) => mudar(l.chave, "obra_id", e.target.value)}>
                      <option value="">— Escolher —</option>
                      {obras.map((o) => (
                        <option key={o.valor} value={o.valor}>
                          {o.texto}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1.5 pr-2">
                    <select
                      aria-label={`Parte da obra da linha ${i + 1}`}
                      className={classeSelecao}
                      value={l.parte_id}
                      disabled={extras.length === 0}
                      onChange={(e) => mudar(l.chave, "parte_id", e.target.value)}
                    >
                      <option value="">Orçamento</option>
                      {extras.map((p) => (
                        <option key={p.valor} value={p.valor}>
                          {p.texto}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1.5 pr-2">
                    <input
                      aria-label={`Horas da linha ${i + 1}`}
                      inputMode="decimal"
                      className={`${classeTexto} text-right tabular-nums`}
                      value={l.horas}
                      onChange={(e) => mudar(l.chave, "horas", e.target.value)}
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <input aria-label={`Notas da linha ${i + 1}`} maxLength={300} className={classeTexto} value={l.notas} onChange={(e) => mudar(l.chave, "notas", e.target.value)} />
                  </td>
                  <td className="py-1.5">
                    <button
                      type="button"
                      onClick={() => setLinhas((ls) => ls.filter((x) => x.chave !== l.chave))}
                      className="rounded px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-red-700"
                      aria-label={`Remover linha ${i + 1}`}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setLinhas((ls) => [...ls, vazia({ obra_id: ls[ls.length - 1]?.obra_id ?? obraInicial, horas: ls[ls.length - 1]?.horas || "8" })])}
          className="rounded-md px-3 py-1.5 text-sm font-medium text-blue-800 ring-1 ring-inset ring-blue-200 hover:bg-blue-50"
        >
          + Linha
        </button>
        {funcionarios.some((f) => !usados.has(f.valor)) && (
          <button type="button" onClick={todos} className="rounded-md px-3 py-1.5 text-sm font-medium text-blue-800 ring-1 ring-inset ring-blue-200 hover:bg-blue-50">
            + Todos os funcionários
          </button>
        )}
      </div>
      <div className="flex items-center gap-3">
        <BotaoSubmeter>Registar horas</BotaoSubmeter>
        <p className="text-sm text-slate-500">O custo e o preço por hora vêm da ficha de cada funcionário.</p>
      </div>
    </form>
  );
}
