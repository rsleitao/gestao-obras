"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Alerta, Campo, CampoSelecao, classeBotao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

type Valores = { nome?: string; prefixo?: string | null; familia_pai_id?: string | null };

export function FormularioFamilia({
  acao,
  valoresIniciais,
  opcoesPai,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  valoresIniciais: Valores;
  opcoesPai: { valor: string; texto: string }[];
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: keyof Valores) => estado.valores?.[c] ?? valoresIniciais[c] ?? "";
  const e = (c: keyof Valores) => estado.erros?.[c];

  return (
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome" nome="nome" required maxLength={100} defaultValue={v("nome")} erros={e("nome")} />
        <Campo
          rotulo="Prefixo dos códigos"
          nome="prefixo"
          maxLength={5}
          defaultValue={v("prefixo")}
          erros={e("prefixo")}
          ajuda="Opcional. Ex.: TOM gera TOM-0001. Sem prefixo, usa o da família acima."
        />
        <CampoSelecao
          rotulo="Pertence a"
          nome="familia_pai_id"
          vazio="— Família principal —"
          opcoes={opcoesPai}
          defaultValue={v("familia_pai_id")}
          erros={e("familia_pai_id")}
          className="sm:col-span-2"
        />
      </div>
      <div className="flex gap-2">
        <BotaoSubmeter>Guardar</BotaoSubmeter>
        <Link href="/familias" className={classeBotao("secundario")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
