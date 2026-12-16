"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Alerta, Campo, CampoFixo, CampoSelecao, CampoTexto, classeBotao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { ESTADOS_OBRA } from "@/lib/formatos";

type Campos = "codigo" | "nome" | "cliente_id" | "morada" | "localidade" | "concelho_dico" | "estado" | "data_inicio" | "data_fim" | "notas";
type Valores = Partial<Record<Campos, string | null>>;

const opcoesEstado = Object.entries(ESTADOS_OBRA).map(([valor, e]) => ({ valor, texto: e.texto }));

export function FormularioObra({
  acao,
  valoresIniciais,
  clientes,
  concelhos,
  novo,
  voltar,
  numeracao,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  valoresIniciais: Valores;
  clientes: { valor: string; texto: string }[];
  concelhos: { valor: string; texto: string }[];
  novo: boolean;
  voltar: string;
  /** Só ao criar: ano atual e maior número já usado em cada ano (para mostrar o próximo código). */
  numeracao?: { anoAtual: string; maiorPorAno: Record<string, number> };
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: Campos) => estado.valores?.[c] ?? valoresIniciais[c] ?? "";
  const e = (c: Campos) => estado.erros?.[c];
  const [dataInicio, setDataInicio] = useState(v("data_inicio"));
  const ano = /^[0-9]{4}-/.test(dataInicio) ? dataInicio.slice(0, 4) : (numeracao?.anoAtual ?? "");
  const proximoCodigo = `${ano}-${String((numeracao?.maiorPorAno[ano] ?? 0) + 1).padStart(3, "0")}`;

  return (
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome da obra" nome="nome" required maxLength={200} defaultValue={v("nome")} erros={e("nome")} className="sm:col-span-2" />
        <CampoSelecao rotulo="Cliente" nome="cliente_id" required vazio="— Escolha —" opcoes={clientes} defaultValue={v("cliente_id")} erros={e("cliente_id")} />
        <CampoSelecao rotulo="Estado" nome="estado" required opcoes={opcoesEstado} defaultValue={v("estado") || "em_curso"} erros={e("estado")} />
        <Campo rotulo="Morada da obra" nome="morada" maxLength={300} defaultValue={v("morada")} erros={e("morada")} />
        <Campo rotulo="Localidade" nome="localidade" maxLength={100} defaultValue={v("localidade")} erros={e("localidade")} />
        <CampoSelecao
          rotulo="Concelho"
          nome="concelho_dico"
          required
          vazio="— Escolha —"
          opcoes={concelhos}
          defaultValue={v("concelho_dico")}
          erros={e("concelho_dico")}
          ajuda="Usado no mapa do Início."
        />
        <Campo
          rotulo="Data de início"
          nome="data_inicio"
          type="date"
          defaultValue={v("data_inicio")}
          erros={e("data_inicio")}
          onChange={(ev) => setDataInicio(ev.target.value)}
        />
        <Campo rotulo="Data de fim" nome="data_fim" type="date" defaultValue={v("data_fim")} erros={e("data_fim")} />
        <CampoFixo
          rotulo="Código"
          valor={novo ? proximoCodigo : valoresIniciais.codigo}
          ajuda={novo ? "Atribuído automaticamente ao guardar (ano da data de início)." : "Gerado automaticamente; não se altera."}
        />
        <CampoTexto rotulo="Notas" nome="notas" maxLength={4000} defaultValue={v("notas")} erros={e("notas")} className="sm:col-span-2" />
      </div>
      <div className="flex gap-2">
        <BotaoSubmeter>Guardar</BotaoSubmeter>
        <Link href={voltar} className={classeBotao("secundario")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
