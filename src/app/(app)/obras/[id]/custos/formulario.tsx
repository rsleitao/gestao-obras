"use client";

import { useActionState, useState } from "react";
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
  funcionarios,
  partes,
  voltar,
}: {
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  valoresIniciais: Record<string, string>;
  fornecedores: { valor: string; texto: string }[];
  funcionarios: { valor: string; texto: string; custoHora: string; precoHora: string }[];
  /** Orçamento e extras da obra (com só o Orçamento, o campo não aparece). */
  partes: { valor: string; texto: string }[];
  voltar: string;
}) {
  const [estado, acaoForm] = useActionState(acao, estadoInicial);
  const v = (c: string) => estado.valores?.[c] ?? valoresIniciais[c] ?? "";
  const e = (c: string) => estado.erros?.[c];
  const [tipo, setTipo] = useState(v("tipo"));

  // Ao escolher o funcionário, sugere a descrição, a unidade (hora) e os valores dele.
  // Ficam copiados no lançamento: mudar depois o funcionário não altera este custo.
  function escolherFuncionario(ev: React.ChangeEvent<HTMLSelectElement>) {
    const f = funcionarios.find((x) => x.valor === ev.target.value);
    const form = ev.target.form;
    if (!f || !form) return;
    const campo = (nome: string) => form.elements.namedItem(nome) as HTMLInputElement | HTMLSelectElement | null;
    const descricao = campo("descricao");
    if (descricao && (descricao.value.trim() === "" || descricao.value.startsWith("Mão de obra – "))) {
      descricao.value = `Mão de obra – ${f.texto}`;
    }
    const unidade = campo("unidade");
    if (unidade) unidade.value = "h";
    const custo = campo("custo_unitario");
    if (custo && f.custoHora) custo.value = f.custoHora;
    const venda = campo("preco_venda_unitario");
    if (venda && f.precoHora) venda.value = f.precoHora;
  }

  return (
    <form action={acaoForm} key={JSON.stringify(estado.valores ?? {})} className="space-y-5" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoSelecao
          rotulo="Tipo"
          nome="tipo"
          required
          opcoes={opcoesTipo}
          defaultValue={v("tipo")}
          erros={e("tipo")}
          onChange={(ev) => setTipo(ev.target.value)}
        />
        <Campo rotulo="Data" nome="data" type="date" required defaultValue={v("data")} erros={e("data")} />
        {partes.length > 1 && (
          <CampoSelecao
            rotulo="Parte da obra"
            nome="parte_id"
            required
            opcoes={partes}
            defaultValue={v("parte_id") || partes[0].valor}
            erros={e("parte_id")}
            ajuda="Orçamento ou um extra."
            className="sm:col-span-2"
          />
        )}
        {tipo === "mao_obra" && (
          <CampoSelecao
            rotulo="Funcionário"
            nome="funcionario_id"
            vazio="— Nenhum —"
            opcoes={funcionarios}
            defaultValue={v("funcionario_id")}
            erros={e("funcionario_id")}
            onChange={escolherFuncionario}
            ajuda={funcionarios.length === 0 ? "Crie os funcionários em Dados base › Funcionários." : "Preenche a descrição e os valores por hora do funcionário."}
            className="sm:col-span-2"
          />
        )}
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
