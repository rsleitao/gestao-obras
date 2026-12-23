"use client";

import { useActionState, useState } from "react";
import { Alerta, Campo, CampoSelecao, CampoTexto } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

export function FormularioSaida({
  acao,
  acaoDevolucao,
  fornecedores,
  obras,
  partes,
  obraInicial,
  disponivel,
  unidade,
  precoTabela,
  hoje,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  acaoDevolucao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  /** Fornecedores com stock deste artigo (a devolução só sai dos lotes comprados a eles). */
  fornecedores: { valor: string; texto: string }[];
  obras: { valor: string; texto: string }[];
  /** Extras de cada obra; o Orçamento é a opção por omissão. */
  partes: Record<string, { valor: string; texto: string }[]>;
  obraInicial: string;
  disponivel: string;
  unidade: string;
  precoTabela: string;
  hoje: string;
}) {
  const [estadoSaida, acaoSaida] = useActionState(acao, estadoInicial);
  const [estadoDevolucao, acaoDev] = useActionState(acaoDevolucao, estadoInicial);
  const [destino, setDestino] = useState(estadoDevolucao.valores ? "devolucao" : (estadoSaida.valores?.destino ?? (obras.length > 0 ? "obra" : "saida")));
  const devolucao = destino === "devolucao";
  const estado = devolucao ? estadoDevolucao : estadoSaida;
  const v = (c: string, d = "") => estado.valores?.[c] ?? d;
  const e = (c: string) => estado.erros?.[c];
  const [obra, setObra] = useState(estadoSaida.valores?.destino_obra_id ?? obraInicial);
  const extras = destino === "obra" ? (partes[obra] ?? []) : [];

  return (
    <form action={devolucao ? acaoDev : acaoSaida} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <fieldset>
        <legend className="text-sm font-medium text-slate-900">Destino</legend>
        <div className="mt-2 flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name="destino" value="obra" checked={destino === "obra"} onChange={() => setDestino("obra")} disabled={obras.length === 0} />
            Atribuir a uma obra
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="destino" value="saida" checked={destino === "saida"} onChange={() => setDestino("saida")} />
            Outra saída (partido, uso interno, acerto de contagem…)
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="destino" value="devolucao" checked={devolucao} onChange={() => setDestino("devolucao")} disabled={fornecedores.length === 0} />
            Devolver ao fornecedor (nota de crédito)
          </label>
        </div>
        {e("destino") && <p className="mt-1 text-sm text-red-700">{e("destino")}</p>}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        {destino === "obra" && (
          <CampoSelecao
            rotulo="Obra"
            nome="destino_obra_id"
            required
            vazio="— Escolha —"
            opcoes={obras}
            defaultValue={v("destino_obra_id", obraInicial)}
            onChange={(ev) => setObra(ev.target.value)}
            erros={e("destino_obra_id")}
            className="sm:col-span-2"
          />
        )}
        {extras.length > 0 && (
          <CampoSelecao
            rotulo="Parte da obra"
            nome="parte_id"
            vazio="Orçamento"
            opcoes={extras}
            defaultValue={v("parte_id")}
            erros={e("parte_id")}
            ajuda="Orçamento ou um extra da obra."
            className="sm:col-span-2"
          />
        )}
        {devolucao && (
          <CampoSelecao
            rotulo="Fornecedor"
            nome="fornecedor_id"
            required
            vazio={fornecedores.length === 1 ? undefined : "— Escolha —"}
            opcoes={fornecedores}
            defaultValue={v("fornecedor_id", fornecedores.length === 1 ? fornecedores[0].valor : "")}
            erros={e("fornecedor_id")}
            ajuda="Sai só do stock comprado a este fornecedor, primeiro o mais antigo."
            className="sm:col-span-2"
          />
        )}
        <Campo
          rotulo={`Quantidade (${unidade})`}
          nome="quantidade"
          inputMode="decimal"
          required
          defaultValue={v("quantidade")}
          erros={e("quantidade")}
          ajuda={devolucao ? undefined : `Em armazém: ${disponivel} ${unidade}. Sai primeiro o mais antigo.`}
        />
        <Campo rotulo="Data" nome="data" type="date" required defaultValue={v("data", hoje)} erros={e("data")} />
        {destino === "obra" && (
          <Campo
            rotulo="Preço de venda unitário (€, sem IVA)"
            nome="preco_venda_unitario"
            inputMode="decimal"
            defaultValue={v("preco_venda_unitario", precoTabela)}
            erros={e("preco_venda_unitario")}
            ajuda="Vem do preço de tabela. Vazio = definir mais tarde na obra."
          />
        )}
        {devolucao && (
          <>
            <Campo
              rotulo="Nº da nota de crédito"
              nome="documento"
              maxLength={60}
              defaultValue={v("documento")}
              erros={e("documento")}
              ajuda="Se ainda não chegou, deixe vazio e preencha depois em Devoluções."
            />
            <Campo
              rotulo="Valor creditado por unidade (€, sem IVA)"
              nome="valor_recuperado_unitario"
              inputMode="decimal"
              defaultValue={v("valor_recuperado_unitario")}
              erros={e("valor_recuperado_unitario")}
              ajuda="Vazio = o custo de compra de cada lote."
            />
          </>
        )}
        <CampoTexto
          rotulo={destino === "saida" ? "Motivo" : "Notas (opcional)"}
          nome="motivo"
          required={destino === "saida"}
          maxLength={500}
          defaultValue={v("motivo")}
          erros={e("motivo")}
          className="sm:col-span-2"
        />
      </div>
      <BotaoSubmeter>{destino === "obra" ? "Atribuir à obra" : devolucao ? "Registar devolução" : "Registar saída"}</BotaoSubmeter>
    </form>
  );
}
