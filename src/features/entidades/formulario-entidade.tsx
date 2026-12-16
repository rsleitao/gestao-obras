"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Alerta, Campo, CampoTexto, classeBotao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

type Valores = Partial<Record<"codigo" | "nome" | "nif" | "email" | "telefone" | "morada" | "codigo_postal" | "localidade" | "notas", string | null>>;

export function FormularioEntidade({
  acao,
  valoresIniciais,
  voltar,
  codigo,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  valoresIniciais: Valores;
  voltar: string;
  /** Fornecedores: campo "Código fornecedor" (opcional ao criar). */
  codigo?: "novo" | "editar";
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (campo: keyof Valores) => estado.valores?.[campo] ?? valoresIniciais[campo] ?? "";
  const e = (campo: keyof Valores) => estado.erros?.[campo];

  return (
    // key força a reposição dos valores devolvidos após erro.
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        {codigo && (
          <Campo
            rotulo="Código fornecedor"
            nome="codigo"
            inputMode="numeric"
            maxLength={6}
            required={codigo === "editar"}
            defaultValue={v("codigo")}
            erros={e("codigo")}
            ajuda={
              codigo === "novo"
                ? "Número único. Deixe vazio para usar o número seguinte."
                : "Número único. Mudá-lo não altera o código dos produtos já criados."
            }
            className="sm:col-span-2 sm:max-w-xs"
          />
        )}
        <Campo rotulo="Nome" nome="nome" required maxLength={200} defaultValue={v("nome")} erros={e("nome")} className="sm:col-span-2" />
        <Campo rotulo="NIF" nome="nif" maxLength={20} defaultValue={v("nif")} erros={e("nif")} ajuda="Estrangeiro: com prefixo do país (ex.: ESB12345678)." />
        <Campo rotulo="Telefone" nome="telefone" type="tel" maxLength={20} defaultValue={v("telefone")} erros={e("telefone")} />
        <Campo rotulo="Email" nome="email" type="email" maxLength={200} defaultValue={v("email")} erros={e("email")} className="sm:col-span-2" />
        <Campo rotulo="Morada" nome="morada" maxLength={300} defaultValue={v("morada")} erros={e("morada")} className="sm:col-span-2" />
        <Campo rotulo="Código postal" nome="codigo_postal" placeholder="0000-000" maxLength={8} defaultValue={v("codigo_postal")} erros={e("codigo_postal")} />
        <Campo rotulo="Localidade" nome="localidade" maxLength={100} defaultValue={v("localidade")} erros={e("localidade")} />
        <CampoTexto rotulo="Notas" nome="notas" maxLength={2000} defaultValue={v("notas")} erros={e("notas")} className="sm:col-span-2" />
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
