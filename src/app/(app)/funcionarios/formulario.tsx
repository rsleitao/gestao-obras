"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Alerta, Campo, CampoTexto, classeBotao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

type Valores = Partial<Record<"nome" | "funcao" | "telefone" | "custo_hora" | "preco_hora" | "notas", string | null>>;

export function FormularioFuncionario({
  acao,
  valoresIniciais,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  valoresIniciais: Valores;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: keyof Valores) => estado.valores?.[c] ?? valoresIniciais[c] ?? "";
  const e = (c: keyof Valores) => estado.erros?.[c];

  return (
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome" nome="nome" required maxLength={200} defaultValue={v("nome")} erros={e("nome")} className="sm:col-span-2" />
        <Campo rotulo="Função" nome="funcao" maxLength={100} placeholder="Ex.: Eletricista" defaultValue={v("funcao")} erros={e("funcao")} />
        <Campo rotulo="Telefone" nome="telefone" type="tel" maxLength={20} defaultValue={v("telefone")} erros={e("telefone")} />
        <Campo
          rotulo="Custo por hora"
          nome="custo_hora"
          inputMode="decimal"
          placeholder="0,00"
          defaultValue={v("custo_hora")}
          erros={e("custo_hora")}
          ajuda="Quanto custa à empresa (sem IVA)."
        />
        <Campo
          rotulo="Preço por hora"
          nome="preco_hora"
          inputMode="decimal"
          placeholder="0,00"
          defaultValue={v("preco_hora")}
          erros={e("preco_hora")}
          ajuda="Quanto se cobra ao cliente (sem IVA)."
        />
        <CampoTexto rotulo="Notas" nome="notas" maxLength={2000} defaultValue={v("notas")} erros={e("notas")} className="sm:col-span-2" />
      </div>
      <p className="text-xs text-slate-500">
        Os valores são sugeridos ao lançar mão de obra numa obra. Alterá-los não muda a mão de obra já lançada.
      </p>
      <div className="flex gap-2">
        <BotaoSubmeter>Guardar</BotaoSubmeter>
        <Link href="/funcionarios" className={classeBotao("secundario")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
