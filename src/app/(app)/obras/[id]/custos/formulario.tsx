"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Alerta, Campo, CampoSelecao, CampoTexto, classeBotao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { TIPOS_CUSTO, UNIDADES_CUSTO } from "@/lib/formatos";

const opcoesTipo = Object.entries(TIPOS_CUSTO).map(([valor, texto]) => ({ valor, texto }));
const opcoesUnidade = Object.entries(UNIDADES_CUSTO).map(([valor, texto]) => ({ valor, texto }));

export function FormularioCusto({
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
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoSelecao rotulo="Tipo" nome="tipo" required opcoes={opcoesTipo} defaultValue={v("tipo")} erros={e("tipo")} />
        <Campo rotulo="Data" nome="data" type="date" required defaultValue={v("data")} erros={e("data")} />
        <Campo rotulo="Descrição" nome="descricao" required maxLength={300} defaultValue={v("descricao")} erros={e("descricao")} className="sm:col-span-2" />
        <Campo rotulo="Quantidade" nome="quantidade" inputMode="decimal" required defaultValue={v("quantidade")} erros={e("quantidade")} />
        <CampoSelecao rotulo="Unidade" nome="unidade" required opcoes={opcoesUnidade} defaultValue={v("unidade")} erros={e("unidade")} />
        <Campo rotulo="Custo unitário (€, sem IVA)" nome="custo_unitario" inputMode="decimal" required defaultValue={v("custo_unitario")} erros={e("custo_unitario")} />
        <Campo
          rotulo="Preço de venda unitário (€, sem IVA)"
          nome="preco_venda_unitario"
          inputMode="decimal"
          defaultValue={v("preco_venda_unitario")}
          erros={e("preco_venda_unitario")}
          ajuda="Vazio = ainda não definido."
        />
        <CampoSelecao
          rotulo="Fornecedor / subempreiteiro (opcional)"
          nome="fornecedor_id"
          vazio="— Nenhum —"
          opcoes={fornecedores}
          defaultValue={v("fornecedor_id")}
          erros={e("fornecedor_id")}
          className="sm:col-span-2"
        />
        <CampoTexto rotulo="Notas" nome="notas" maxLength={1000} defaultValue={v("notas")} erros={e("notas")} className="sm:col-span-2" />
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
