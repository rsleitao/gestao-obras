"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Alerta, Campo, CampoSelecao, CampoTexto, classeBotao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

export function FormularioCabecalho({
  acao,
  valoresIniciais,
  fornecedores,
  voltar,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  valoresIniciais: Record<string, string>;
  fornecedores: { valor: string; texto: string }[];
  voltar: string;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: string) => estado.valores?.[c] ?? valoresIniciais[c] ?? "";
  const e = (c: string) => estado.erros?.[c];
  return (
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-3">
        <CampoSelecao rotulo="Fornecedor" nome="fornecedor_id" required opcoes={fornecedores} defaultValue={v("fornecedor_id")} erros={e("fornecedor_id")} />
        <Campo rotulo="Data" nome="data" type="date" required defaultValue={v("data")} erros={e("data")} />
        <Campo rotulo="Nº documento" nome="documento" maxLength={60} defaultValue={v("documento")} erros={e("documento")} />
        <CampoTexto rotulo="Notas" nome="notas" maxLength={2000} defaultValue={v("notas")} erros={e("notas")} className="sm:col-span-3" />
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
