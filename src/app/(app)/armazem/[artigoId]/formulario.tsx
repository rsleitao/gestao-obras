"use client";

import { useActionState, useState } from "react";
import { Alerta, Campo, CampoSelecao, CampoTexto } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

export function FormularioSaida({
  acao,
  obras,
  obraInicial,
  disponivel,
  unidade,
  precoTabela,
  hoje,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  obras: { valor: string; texto: string }[];
  obraInicial: string;
  disponivel: string;
  unidade: string;
  precoTabela: string;
  hoje: string;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: string, d = "") => estado.valores?.[c] ?? d;
  const e = (c: string) => estado.erros?.[c];
  const [destino, setDestino] = useState(v("destino", obras.length > 0 ? "obra" : "saida"));

  return (
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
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
            erros={e("destino_obra_id")}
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
          ajuda={`Em armazém: ${disponivel} ${unidade}. Sai primeiro o mais antigo.`}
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
        <CampoTexto
          rotulo={destino === "obra" ? "Notas (opcional)" : "Motivo"}
          nome="motivo"
          required={destino === "saida"}
          maxLength={500}
          defaultValue={v("motivo")}
          erros={e("motivo")}
          className="sm:col-span-2"
        />
      </div>
      <BotaoSubmeter>{destino === "obra" ? "Atribuir à obra" : "Registar saída"}</BotaoSubmeter>
    </form>
  );
}
