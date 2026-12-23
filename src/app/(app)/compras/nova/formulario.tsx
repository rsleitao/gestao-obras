"use client";

import { useActionState, useState, startTransition } from "react";
import Link from "next/link";
import { Alerta, Botao, Campo, CampoSelecao, CampoTexto, classeBotao } from "@/components/ui";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { formatarEuro } from "@/lib/formatos";
import { ListaArtigos, SeletorArtigo, type OpcaoArtigo } from "../seletor-artigo";
import { ARMAZEM, decimalParaInput, totalLinha } from "../calculo";

type Opcao = { valor: string; texto: string };
type Linha = {
  chave: number;
  artigo_id: string;
  obra_id: string;
  /** "" = Orçamento. */
  parte_id: string;
  quantidade: string;
  custo_unitario: string;
  desconto_pct: string;
  preco_venda_unitario: string;
  notas: string;
};

const classeCelula =
  "block w-full rounded-md border-0 bg-white px-2 py-1.5 text-sm tabular-nums ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-700 aria-[invalid=true]:ring-red-500";

let proximaChave = 1;
const novaLinha = (obra_id: string, parte_id = ""): Linha => ({
  chave: proximaChave++,
  artigo_id: "",
  obra_id,
  parte_id,
  quantidade: "",
  custo_unitario: "",
  desconto_pct: "",
  preco_venda_unitario: "",
  notas: "",
});

export function FormularioCompra({
  acao,
  fornecedores,
  obras,
  artigos,
  partes,
  obraInicial,
  hoje,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  fornecedores: Opcao[];
  obras: Opcao[];
  artigos: OpcaoArtigo[];
  /** Extras de cada obra; o Orçamento é a opção por omissão. */
  partes: Record<string, Opcao[]>;
  obraInicial: string;
  hoje: string;
}) {
  const [estado, despachar, pendente] = useActionState(acao, estadoInicial);
  const [cab, setCab] = useState({ fornecedor_id: "", data: hoje, documento: "", notas: "" });
  const [obraPadrao, setObraPadrao] = useState(obraInicial);
  const [partePadrao, setPartePadrao] = useState("");
  const comPartes = Object.keys(partes).length > 0;
  const extrasPadrao = partes[obraPadrao] ?? [];
  const [linhas, setLinhas] = useState<Linha[]>(() => [novaLinha(obraInicial)]);

  const erro = (campo: string) => estado.erros?.[campo];
  const erroLinha = (i: number, campo: string) => estado.erros?.[`linha_${i}_${campo}`];
  const alterar = (chave: number, mudancas: Partial<Linha>) =>
    setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, ...mudancas } : l)));

  const errosLinhas = Object.entries(estado.erros ?? {}).flatMap(([k, ms]) => {
    const m = /^linha_(\d+)_/.exec(k);
    return m && ms ? ms.map((t) => `Linha ${Number(m[1]) + 1}: ${t}`) : [];
  });
  const totais = linhas.map((l) => totalLinha(l.quantidade, l.custo_unitario, l.desconto_pct));
  const totalGeral = totais.reduce<number>((s, t) => s + (t ?? 0), 0);

  function submeter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    for (const [k, v] of Object.entries(cab)) fd.set(k, v);
    fd.set("linhas", JSON.stringify(linhas.map((l) => ({
          artigo_id: l.artigo_id,
          obra_id: l.obra_id,
          parte_id: l.obra_id === ARMAZEM ? "" : l.parte_id,
          quantidade: l.quantidade,
          custo_unitario: l.custo_unitario,
          desconto_pct: l.desconto_pct,
          preco_venda_unitario: l.obra_id === ARMAZEM ? "" : l.preco_venda_unitario,
          notas: l.notas,
        }))));
    startTransition(() => despachar(fd));
  }

  return (
    <form onSubmit={submeter} className="space-y-6" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CampoSelecao
          rotulo="Fornecedor"
          nome="fornecedor_id"
          required
          vazio="— Escolha —"
          opcoes={fornecedores}
          value={cab.fornecedor_id}
          onChange={(e) => setCab({ ...cab, fornecedor_id: e.target.value })}
          erros={erro("fornecedor_id")}
        />
        <Campo rotulo="Data" nome="data" type="date" required value={cab.data} onChange={(e) => setCab({ ...cab, data: e.target.value })} erros={erro("data")} />
        <Campo
          rotulo="Nº documento (fatura/guia)"
          nome="documento"
          maxLength={60}
          value={cab.documento}
          onChange={(e) => setCab({ ...cab, documento: e.target.value })}
          erros={erro("documento")}
        />
        <CampoSelecao
          rotulo="Destino (por omissão)"
          nome="obra_padrao"
          vazio="— Escolha —"
          opcoes={obras}
          value={obraPadrao}
          onChange={(e) => {
            const nova = e.target.value;
            setLinhas((ls) => ls.map((l) => (l.obra_id === obraPadrao || l.obra_id === "" ? { ...l, obra_id: nova, parte_id: "" } : l)));
            setObraPadrao(nova);
            setPartePadrao("");
          }}
          ajuda="Uma obra ou o armazém. Cada linha pode ter um destino diferente."
        />
        {extrasPadrao.length > 0 && (
          <CampoSelecao
            rotulo="Parte (por omissão)"
            nome="parte_padrao"
            vazio="Orçamento"
            opcoes={extrasPadrao}
            value={partePadrao}
            onChange={(e) => {
              const nova = e.target.value;
              setLinhas((ls) => ls.map((l) => (l.obra_id === obraPadrao && l.parte_id === partePadrao ? { ...l, parte_id: nova } : l)));
              setPartePadrao(nova);
            }}
            ajuda="Orçamento ou um extra da obra. Cada linha pode ter uma parte diferente."
          />
        )}
      </div>

      <div>
        <ListaArtigos id="lista-artigos" artigos={artigos} fornecedorId={cab.fornecedor_id} />
        <div className="relative overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left font-medium whitespace-nowrap text-slate-600">
              <tr>
                <th className="px-2 py-2">Artigo</th>
                <th className="px-2 py-2">Destino</th>
                {comPartes && <th className="px-2 py-2">Parte</th>}
                <th className="px-2 py-2 text-right">Qtd.</th>
                <th className="px-2 py-2 text-right">Custo un.</th>
                <th className="px-2 py-2 text-right">Desc. %</th>
                <th className="px-2 py-2 text-right">Venda un.</th>
                <th className="px-2 py-2 text-right">Total</th>
                <th className="px-2 py-2">
                  <span className="sr-only">Remover</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {linhas.map((l, i) => {
                const artigo = artigos.find((a) => a.id === l.artigo_id);
                return (
                  <tr key={l.chave}>
                    <td className="px-2 py-2">
                      <SeletorArtigo
                        lista="lista-artigos"
                        artigos={artigos}
                        fornecedorId={cab.fornecedor_id}
                        artigoId={l.artigo_id}
                        rotulo={`Artigo da linha ${i + 1}`}
                        erro={erroLinha(i, "artigo_id")}
                        onEscolher={(a) =>
                          alterar(l.chave, {
                            artigo_id: a?.id ?? "",
                            ...(a && l.custo_unitario === "" && { custo_unitario: decimalParaInput(a.precoCompra) }),
                            ...(a && l.preco_venda_unitario === "" && { preco_venda_unitario: decimalParaInput(a.precoVenda) }),
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-2">
                      <select
                        aria-label={`Destino da linha ${i + 1}`}
                        value={l.obra_id}
                        aria-invalid={erroLinha(i, "obra_id") ? true : undefined}
                        onChange={(e) => alterar(l.chave, { obra_id: e.target.value, parte_id: e.target.value === obraPadrao ? partePadrao : "" })}
                        className={`${classeCelula} min-w-44`}
                      >
                        <option value="">— Destino —</option>
                        {obras.map((o) => (
                          <option key={o.valor} value={o.valor}>
                            {o.texto}
                          </option>
                        ))}
                      </select>
                    </td>
                    {comPartes && (
                      <td className="px-2 py-2">
                        <select
                          aria-label={`Parte da obra da linha ${i + 1}`}
                          value={l.parte_id}
                          disabled={!partes[l.obra_id]?.length}
                          title={l.obra_id === ARMAZEM ? "O armazém não tem partes" : partes[l.obra_id]?.length ? undefined : "Esta obra só tem o Orçamento"}
                          aria-invalid={erroLinha(i, "parte_id") ? true : undefined}
                          onChange={(e) => alterar(l.chave, { parte_id: e.target.value })}
                          className={`${classeCelula} min-w-36 disabled:bg-slate-100 disabled:text-slate-500`}
                        >
                          <option value="">{l.obra_id === ARMAZEM ? "—" : "Orçamento"}</option>
                          {(partes[l.obra_id] ?? []).map((p) => (
                            <option key={p.valor} value={p.valor}>
                              {p.texto}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}
                    {(["quantidade", "custo_unitario", "desconto_pct", "preco_venda_unitario"] as const).map((campo) => (
                      <td key={campo} className="relative px-2 py-2">
                        <input
                          inputMode="decimal"
                          aria-label={`${{ quantidade: "Quantidade", custo_unitario: "Custo unitário", desconto_pct: "Desconto", preco_venda_unitario: "Preço de venda" }[campo]} da linha ${i + 1}`}
                          aria-invalid={erroLinha(i, campo) ? true : undefined}
                          title={erroLinha(i, campo)?.join(" ")}
                          value={campo === "preco_venda_unitario" && l.obra_id === ARMAZEM ? "" : l[campo]}
                          disabled={campo === "preco_venda_unitario" && l.obra_id === ARMAZEM}
                          placeholder={campo === "desconto_pct" ? "0" : campo === "preco_venda_unitario" ? "—" : ""}
                          onChange={(e) => alterar(l.chave, { [campo]: e.target.value })}
                          className={`${classeCelula} w-28 text-right disabled:bg-slate-100 ${campo === "quantidade" ? "" : "pr-6"}`}
                        />
                        {campo !== "quantidade" && (
                          <span aria-hidden="true" className="pointer-events-none absolute top-2 right-4 flex h-8 items-center text-slate-500">
                            {campo === "desconto_pct" ? "%" : "€"}
                          </span>
                        )}
                        {campo === "quantidade" && artigo && <span className="mt-0.5 block text-right text-slate-500">{artigo.unidade}</span>}
                      </td>
                    ))}
                    <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums">{totais[i] == null ? "—" : formatarEuro(totais[i])}</td>
                    <td className="px-2 py-2">
                      <button
                        type="button"
                        onClick={() => setLinhas((ls) => (ls.length > 1 ? ls.filter((x) => x.chave !== l.chave) : ls))}
                        disabled={linhas.length === 1}
                        className="rounded px-2 py-1 text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
                        aria-label={`Remover linha ${i + 1}`}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50">
                <td colSpan={comPartes ? 7 : 6} className="px-2 py-2">
                  <Botao type="button" variante="secundario" onClick={() => setLinhas((ls) => [...ls, novaLinha(obraPadrao, partePadrao)])} disabled={linhas.length >= 500}>
                    + Adicionar linha
                  </Botao>
                </td>
                <td className="px-2 py-2 text-right font-semibold whitespace-nowrap tabular-nums">{formatarEuro(totalGeral)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        {errosLinhas.length > 0 && (
          <ul className="mt-2 list-inside list-disc text-sm text-red-700">
            {errosLinhas.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-sm text-slate-500">
          Valores sem IVA. O custo vem do preço de compra do artigo e o preço de venda do preço de tabela; ambos podem ser alterados. O
          material que vai para o armazém só tem preço de venda quando for atribuído a uma obra.
        </p>
      </div>

      <CampoTexto rotulo="Notas" nome="notas" maxLength={2000} value={cab.notas} onChange={(e) => setCab({ ...cab, notas: e.target.value })} erros={erro("notas")} />

      <div className="flex gap-2">
        <Botao type="submit" disabled={pendente}>
          {pendente ? "A guardar…" : "Registar compra"}
        </Botao>
        <Link href="/compras" className={classeBotao("secundario")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
