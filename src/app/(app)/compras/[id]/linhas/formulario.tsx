"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { Alerta, Botao, Campo, CampoSelecao, CampoTexto, classeBotao } from "@/components/ui";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { formatarEuro } from "@/lib/formatos";
import { ListaArtigos, SeletorArtigo, type OpcaoArtigo } from "../../seletor-artigo";
import { ARMAZEM, decimalParaInput, totalLinha } from "../../calculo";

type Valores = Record<"artigo_id" | "obra_id" | "parte_id" | "quantidade" | "custo_unitario" | "desconto_pct" | "preco_venda_unitario" | "notas", string>;

export function FormularioLinha({
  acao,
  valoresIniciais,
  obras,
  artigos,
  partes,
  fornecedorId,
  bloqueada,
  voltar,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  valoresIniciais: Valores;
  obras: { valor: string; texto: string }[];
  artigos: OpcaoArtigo[];
  /** Extras de cada obra; o Orçamento é a opção por omissão. */
  partes: Record<string, { valor: string; texto: string }[]>;
  fornecedorId: string;
  /** Com sobras registadas não se pode mudar artigo nem obra. */
  bloqueada: boolean;
  voltar: string;
}) {
  const [estado, despachar, pendente] = useActionState(acao, estadoInicial);
  const [v, setV] = useState<Valores>(valoresIniciais);
  const e = (c: string) => estado.erros?.[c];
  const set = (c: keyof Valores) => (ev: { target: { value: string } }) => setV((x) => ({ ...x, [c]: ev.target.value }));
  const total = totalLinha(v.quantidade, v.custo_unitario, v.desconto_pct);

  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        startTransition(() => despachar(fd));
      }}
    >
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <input type="hidden" name="artigo_id" value={v.artigo_id} />
      <ListaArtigos id="lista-artigos" artigos={artigos} fornecedorId={fornecedorId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="artigo" className="mb-1 block text-sm font-medium text-slate-700">
            Artigo<span className="text-red-600"> *</span>
          </label>
          {bloqueada ? (
            <p className="text-sm text-slate-700">{artigos.find((a) => a.id === v.artigo_id)?.descricao}</p>
          ) : (
            <SeletorArtigo
              idCampo="artigo"
              lista="lista-artigos"
              artigos={artigos}
              fornecedorId={fornecedorId}
              artigoId={v.artigo_id}
              rotulo="Artigo"
              erro={e("artigo_id")}
              onEscolher={(a) =>
                setV((x) => ({
                  ...x,
                  artigo_id: a?.id ?? "",
                  ...(a && x.custo_unitario === "" && { custo_unitario: decimalParaInput(a.precoCompra) }),
                  ...(a && x.preco_venda_unitario === "" && { preco_venda_unitario: decimalParaInput(a.precoVenda) }),
                }))
              }
            />
          )}
        </div>
        {bloqueada ? (
          <input type="hidden" name="obra_id" value={v.obra_id} />
        ) : (
          <CampoSelecao
            rotulo="Destino"
            nome="obra_id"
            required
            vazio="— Escolha —"
            opcoes={obras}
            value={v.obra_id}
            onChange={(ev) => setV((x) => ({ ...x, obra_id: ev.target.value, parte_id: "" }))}
            erros={e("obra_id")}
            className="sm:col-span-2"
            ajuda="Uma obra ou o armazém (stock)."
          />
        )}
        {(partes[v.obra_id]?.length ?? 0) > 0 ? (
          <CampoSelecao
            rotulo="Parte da obra"
            nome="parte_id"
            vazio="Orçamento"
            opcoes={partes[v.obra_id]}
            value={v.parte_id}
            onChange={set("parte_id")}
            erros={e("parte_id")}
            className="sm:col-span-2"
            ajuda="Orçamento ou um extra da obra."
          />
        ) : (
          <input type="hidden" name="parte_id" value="" />
        )}
        <Campo rotulo="Quantidade" nome="quantidade" inputMode="decimal" required value={v.quantidade} onChange={set("quantidade")} erros={e("quantidade")} />
        <Campo rotulo="Custo unitário (€, sem IVA)" nome="custo_unitario" inputMode="decimal" required value={v.custo_unitario} onChange={set("custo_unitario")} erros={e("custo_unitario")} />
        <Campo rotulo="Desconto (%)" nome="desconto_pct" inputMode="decimal" placeholder="0" value={v.desconto_pct} onChange={set("desconto_pct")} erros={e("desconto_pct")} />
        {v.obra_id === ARMAZEM ? (
          <p className="self-end text-sm text-slate-600">No armazém não há preço de venda: define-se ao atribuir a uma obra.</p>
        ) : (
          <Campo
            rotulo="Preço de venda unitário (€, sem IVA)"
            nome="preco_venda_unitario"
            inputMode="decimal"
            value={v.preco_venda_unitario}
            onChange={set("preco_venda_unitario")}
            erros={e("preco_venda_unitario")}
            ajuda="Vazio = ainda não definido."
          />
        )}
        <CampoTexto rotulo="Notas" nome="notas" maxLength={500} value={v.notas} onChange={set("notas")} erros={e("notas")} className="sm:col-span-2" />
      </div>
      <p className="text-sm text-slate-600">
        Total da linha: <span className="font-semibold tabular-nums">{total == null ? "—" : formatarEuro(total)}</span>
      </p>
      <div className="flex gap-2">
        <Botao type="submit" disabled={pendente}>
          {pendente ? "A guardar…" : "Guardar"}
        </Botao>
        <Link href={voltar} className={classeBotao("secundario")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
