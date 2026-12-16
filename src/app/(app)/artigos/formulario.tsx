"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Alerta, Campo, CampoFixo, CampoSelecao, CampoTexto, classeBotao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { TAXAS_IVA, UNIDADES_ARTIGO } from "@/lib/formatos";

type Valores = Partial<
  Record<
    | "codigo"
    | "descricao"
    | "fornecedor_id"
    | "referencia_fornecedor"
    | "familia_id"
    | "unidade"
    | "iva_taxa"
    | "preco_venda_habitual"
    | "preco_compra"
    | "notas",
    string | null
  >
>;
type Opcao = { valor: string; texto: string };

const opcoesUnidade = Object.entries(UNIDADES_ARTIGO).map(([valor, texto]) => ({ valor, texto: `${texto} (${valor})` }));
const opcoesIva = TAXAS_IVA.map((t) => ({ valor: String(t), texto: `${t}%` }));

export function FormularioArtigo({
  acao,
  valoresIniciais,
  opcoesFamilia,
  opcoesFornecedor,
  novo,
  previsao,
  ajudaPreco = "Opcional, sem IVA. Sugerido ao lançar o artigo numa obra.",
  ajudaPrecoCompra = "Opcional, sem IVA. Atualiza-se sozinho com a compra mais recente.",
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  valoresIniciais: Valores;
  opcoesFamilia: Opcao[];
  opcoesFornecedor: Opcao[];
  novo: boolean;
  /** Só ao criar: dados para mostrar o código do produto antes de guardar. */
  previsao?: { codigosFornecedor: Record<string, number>; proximoAutomatico: string };
  ajudaPreco?: string;
  ajudaPrecoCompra?: string;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: keyof Valores) => estado.valores?.[c] ?? valoresIniciais[c] ?? "";
  const e = (c: keyof Valores) => estado.erros?.[c];
  const [fornecedor, setFornecedor] = useState(v("fornecedor_id"));
  const [referencia, setReferencia] = useState(v("referencia_fornecedor"));
  const numeroFornecedor = previsao?.codigosFornecedor[fornecedor];
  const codigoPrevisto =
    numeroFornecedor !== undefined && referencia.trim() ? `${numeroFornecedor}-${referencia.trim()}` : previsao?.proximoAutomatico;

  return (
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Descrição" nome="descricao" required maxLength={300} defaultValue={v("descricao")} erros={e("descricao")} className="sm:col-span-2" />
        <CampoSelecao
          rotulo="Fornecedor"
          nome="fornecedor_id"
          vazio="— Sem fornecedor —"
          opcoes={opcoesFornecedor}
          defaultValue={v("fornecedor_id")}
          erros={e("fornecedor_id")}
          onChange={(ev) => setFornecedor(ev.target.value)}
        />
        <Campo
          rotulo="Código fornecedor"
          nome="referencia_fornecedor"
          maxLength={60}
          defaultValue={v("referencia_fornecedor")}
          erros={e("referencia_fornecedor")}
          onChange={(ev) => setReferencia(ev.target.value)}
          ajuda={
            novo ? (
              <>
                Código do produto: <strong className="text-slate-800">{codigoPrevisto}</strong>
                {" "}(nº do fornecedor-este código; vazio = automático).
              </>
            ) : (
              "Alterar não muda o código do produto."
            )
          }
        />
        <CampoSelecao rotulo="Unidade" nome="unidade" required opcoes={opcoesUnidade} defaultValue={v("unidade") || "un"} erros={e("unidade")} />
        <CampoSelecao rotulo="IVA" nome="iva_taxa" required opcoes={opcoesIva} defaultValue={v("iva_taxa") || "23"} erros={e("iva_taxa")} />
        <Campo
          rotulo="Preço de tabela"
          nome="preco_venda_habitual"
          inputMode="decimal"
          placeholder="0,00"
          defaultValue={v("preco_venda_habitual")}
          erros={e("preco_venda_habitual")}
          ajuda={ajudaPreco}
        />
        <Campo
          rotulo="Preço de compra"
          nome="preco_compra"
          inputMode="decimal"
          placeholder="0,00"
          defaultValue={v("preco_compra")}
          erros={e("preco_compra")}
          ajuda={ajudaPrecoCompra}
        />
        <CampoTexto rotulo="Notas" nome="notas" maxLength={2000} defaultValue={v("notas")} erros={e("notas")} className="sm:col-span-2" />
        {!novo && (
          <>
            <CampoSelecao
              rotulo="Família"
              nome="familia_id"
              vazio="— Sem família —"
              opcoes={opcoesFamilia}
              defaultValue={v("familia_id")}
              erros={e("familia_id")}
              ajuda="Opcional. Ajuda a filtrar a lista de artigos."
            />
            <CampoFixo rotulo="Código do produto" valor={valoresIniciais.codigo} ajuda="Gerado na criação; não se altera." />
          </>
        )}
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
