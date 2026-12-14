"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Alerta, Campo, CampoSelecao, CampoTexto, classeBotao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { TAXAS_IVA, UNIDADES_ARTIGO } from "@/lib/formatos";

type Valores = Partial<Record<"codigo" | "descricao" | "familia_id" | "unidade" | "iva_taxa" | "preco_venda_habitual" | "notas", string | null>>;

const opcoesUnidade = Object.entries(UNIDADES_ARTIGO).map(([valor, texto]) => ({ valor, texto: `${texto} (${valor})` }));
const opcoesIva = TAXAS_IVA.map((t) => ({ valor: String(t), texto: `${t}%` }));

export function FormularioArtigo({
  acao,
  valoresIniciais,
  opcoesFamilia,
  novo,
  ajudaPreco = "Opcional. Sugerido ao lançar o artigo numa obra.",
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  valoresIniciais: Valores;
  opcoesFamilia: { valor: string; texto: string }[];
  novo: boolean;
  ajudaPreco?: string;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: keyof Valores) => estado.valores?.[c] ?? valoresIniciais[c] ?? "";
  const e = (c: keyof Valores) => estado.erros?.[c];

  return (
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Descrição" nome="descricao" required maxLength={300} defaultValue={v("descricao")} erros={e("descricao")} className="sm:col-span-2" />
        <CampoSelecao rotulo="Família" nome="familia_id" vazio="— Sem família —" opcoes={opcoesFamilia} defaultValue={v("familia_id")} erros={e("familia_id")} />
        <Campo
          rotulo="Código interno"
          nome="codigo"
          maxLength={30}
          required={!novo}
          defaultValue={v("codigo")}
          erros={e("codigo")}
          ajuda={novo ? "Deixe vazio para gerar automaticamente (ex.: TOM-0001)." : undefined}
        />
        <CampoSelecao rotulo="Unidade" nome="unidade" required opcoes={opcoesUnidade} defaultValue={v("unidade") || "un"} erros={e("unidade")} />
        <CampoSelecao rotulo="IVA" nome="iva_taxa" required opcoes={opcoesIva} defaultValue={v("iva_taxa") || "23"} erros={e("iva_taxa")} />
        <Campo
          rotulo="Preço de venda habitual (sem IVA)"
          nome="preco_venda_habitual"
          inputMode="decimal"
          placeholder="0,00"
          defaultValue={v("preco_venda_habitual")}
          erros={e("preco_venda_habitual")}
          ajuda={ajudaPreco}
        />
        <CampoTexto rotulo="Notas" nome="notas" maxLength={2000} defaultValue={v("notas")} erros={e("notas")} className="sm:col-span-2" />
      </div>
      <div className="flex gap-2">
        <BotaoSubmeter>Guardar</BotaoSubmeter>
        <Link href="/artigos" className={classeBotao("secundario")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
