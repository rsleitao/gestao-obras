"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { Alerta, Botao, Cartao, Distintivo, Tabela, Td, Th, classeBotao } from "@/components/ui";
import type { TipoImportacao } from "@/features/importacao/analise";
import { processarImportacao, type EstadoImportacao } from "./acoes";

const OPCOES: { valor: TipoImportacao; texto: string; ajuda: string }[] = [
  { valor: "clientes", texto: "Clientes", ajuda: "Reconhece os existentes pelo NIF (ou pelo nome, se não tiverem NIF)." },
  { valor: "fornecedores", texto: "Fornecedores", ajuda: "Reconhece os existentes pelo NIF (ou pelo nome). Os novos recebem o número seguinte." },
  {
    valor: "artigos",
    texto: "Artigos (produtos)",
    ajuda: "Com Fornecedor e Código fornecedor, o código fica <nº fornecedor>-<código fornecedor>. Reconhece os existentes pelo código. As famílias que não existam são criadas.",
  },
];

const inicial: EstadoImportacao = { fase: "inicio" };
const n = (x: number) => x.toLocaleString("pt-PT");

export function Importador({ tipoInicial }: { tipoInicial: TipoImportacao }) {
  const [estado, enviar, pendente] = useActionState(processarImportacao, inicial);
  const [tipo, setTipo] = useState<TipoImportacao>(tipoInicial);
  const [ficheiro, setFicheiro] = useState<File | null>(null);
  // A análise mostrada só vale para o ficheiro e o tipo com que foi feita.
  const [pedido, setPedido] = useState<{ ficheiro: File; tipo: TipoImportacao; intencao: string } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  function submeter(intencao: "analisar" | "importar") {
    if (!ficheiro) {
      setAviso("Escolha o ficheiro Excel.");
      return;
    }
    setAviso(null);
    const fd = new FormData();
    fd.set("tipo", tipo);
    fd.set("intencao", intencao);
    fd.set("ficheiro", ficheiro);
    setPedido({ ficheiro, tipo, intencao });
    startTransition(() => enviar(fd));
  }

  const valido = pedido !== null && pedido.ficheiro === ficheiro && pedido.tipo === tipo;
  const analise = valido && estado.fase === "analise" ? estado.analise : null;
  const opcao = OPCOES.find((o) => o.valor === tipo)!;

  if (valido && estado.fase === "feito" && !pendente) {
    const destino = `/${estado.tipo}`;
    return (
      <Cartao titulo="Importação concluída" tom="verde">
        <div className="space-y-4">
          <Alerta tipo="sucesso">
            {n(estado.novos)} novo(s) e {n(estado.atualizados)} atualizado(s)
            {estado.familias > 0 && <>, {n(estado.familias)} família(s) criada(s)</>}.
            {estado.ignoradas > 0 && <> {n(estado.ignoradas)} linha(s) com erros ficaram de fora.</>}
          </Alerta>
          <div className="flex flex-wrap gap-2">
            <Link href={destino} className={classeBotao()}>
              Ver {OPCOES.find((o) => o.valor === estado.tipo)!.texto.toLowerCase()}
            </Link>
            <button
              type="button"
              className={classeBotao("secundario")}
              onClick={() => {
                setFicheiro(null);
                setPedido(null);
              }}
            >
              Importar outro ficheiro
            </button>
          </div>
        </div>
      </Cartao>
    );
  }

  return (
    <div className="space-y-6">
      <Cartao titulo="1. Escolher o ficheiro">
        <div className="space-y-5">
          <fieldset>
            <legend className="text-sm font-medium text-slate-800">O que vai importar</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {OPCOES.map((o) => (
                <label
                  key={o.valor}
                  className={
                    "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm " +
                    (tipo === o.valor ? "border-blue-500 bg-blue-50 text-blue-900" : "border-slate-300 hover:bg-slate-50")
                  }
                >
                  <input
                    type="radio"
                    name="tipo"
                    value={o.valor}
                    checked={tipo === o.valor}
                    onChange={() => setTipo(o.valor)}
                    className="accent-blue-600"
                  />
                  {o.texto}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">{opcao.ajuda}</p>
          </fieldset>

          <div>
            <label htmlFor="ficheiro" className="text-sm font-medium text-slate-800">
              Ficheiro Excel (.xlsx)
            </label>
            <input
              id="ficheiro"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => setFicheiro(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-800 hover:file:bg-slate-200"
            />
            <p className="mt-1 text-xs text-slate-500">
              Use a lista exportada do TOC Online ou o{" "}
              <a href={`/importar/modelo?tipo=${tipo}`} className="font-medium text-blue-700 underline hover:text-blue-900" download>
                modelo de {opcao.texto.toLowerCase()} (Excel)
              </a>
              . Até 5000 linhas e 3,5 MB por ficheiro. Nada é gravado antes de confirmar.
            </p>
          </div>

          {aviso && <Alerta>{aviso}</Alerta>}
          {valido && estado.fase === "erro" && !pendente && <Alerta>{estado.mensagem}</Alerta>}

          <Botao type="button" onClick={() => submeter("analisar")} disabled={pendente}>
            {pendente && pedido?.intencao === "analisar" ? "A analisar…" : "Analisar ficheiro"}
          </Botao>
        </div>
      </Cartao>

      {analise && (
        <Cartao titulo="2. Verificar e importar">
          <div className="space-y-5">
            <p className="text-sm text-slate-600">
              Folha «{analise.folha}» · {n(analise.linhasLidas)} linha(s) com dados.
            </p>
            <dl className="grid gap-3 sm:grid-cols-4">
              <Contagem rotulo="Novos" valor={analise.novos} classe="text-green-700" />
              <Contagem rotulo="A atualizar" valor={analise.atualizar} classe="text-blue-700" />
              <Contagem rotulo="Iguais (sem alterações)" valor={analise.iguais} classe="text-slate-700" />
              <Contagem rotulo="Com erros (ficam de fora)" valor={analise.comErros} classe={analise.comErros ? "text-red-700" : "text-slate-700"} />
            </dl>
            {analise.familiasNovas.length > 0 && (
              <Alerta tipo="info">
                Vão ser criadas {analise.familiasNovas.length} família(s): {analise.familiasNovas.slice(0, 30).join(", ")}
                {analise.familiasNovas.length > 30 && "…"}
              </Alerta>
            )}
            {analise.atualizar > 0 && (
              <p className="text-xs text-slate-500">
                Nos registos a atualizar, os campos vazios no ficheiro não apagam o que já existe.
                {tipo === "artigos" && " O preço de compra só é preenchido se ainda estiver vazio (normalmente vem das compras)."}
              </p>
            )}

            {analise.mensagens.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-slate-800">
                  Erros e avisos ({n(analise.comErros)} linha(s) com erros, {n(analise.avisos)} aviso(s))
                </h3>
                <Tabela>
                  <thead>
                    <tr>
                      <Th>Linha</Th>
                      <Th>Tipo</Th>
                      <Th>Mensagem</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {analise.mensagens.map((m, i) => (
                      <tr key={i}>
                        <Td className="tabular-nums">{m.linha}</Td>
                        <Td>{m.nivel === "erro" ? <Distintivo cor="vermelho">Erro</Distintivo> : <Distintivo cor="amarelo">Aviso</Distintivo>}</Td>
                        <Td>{m.texto}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Tabela>
                {analise.mensagensOmitidas > 0 && (
                  <p className="mt-1 text-xs text-slate-500">E mais {n(analise.mensagensOmitidas)} mensagem(ns) não mostradas.</p>
                )}
              </div>
            )}

            {analise.amostra.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-slate-800">
                  O que vai ser gravado{analise.novos + analise.atualizar > analise.amostra.length && ` (primeiras ${analise.amostra.length} linhas)`}
                </h3>
                <Tabela>
                  <thead>
                    <tr>
                      <Th>Linha</Th>
                      <Th>Ação</Th>
                      <Th>{tipo === "artigos" ? "Código" : "NIF"}</Th>
                      <Th>{tipo === "artigos" ? "Descrição" : "Nome"}</Th>
                      <Th>Detalhe</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {analise.amostra.map((l) => (
                      <tr key={l.linha}>
                        <Td className="tabular-nums">{l.linha}</Td>
                        <Td>{l.acao === "novo" ? <Distintivo cor="verde">Novo</Distintivo> : <Distintivo cor="azul">Atualizar</Distintivo>}</Td>
                        <Td className="whitespace-nowrap">{l.chave}</Td>
                        <Td>{l.nome}</Td>
                        <Td className="text-slate-500">{l.detalhe}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Tabela>
              </div>
            )}

            {analise.novos + analise.atualizar > 0 ? (
              <div className="flex flex-wrap items-center gap-3">
                <Botao
                  type="button"
                  disabled={pendente}
                  onClick={() => {
                    if (window.confirm(`Gravar ${n(analise.novos)} novo(s) e ${n(analise.atualizar)} atualização(ões)?`)) submeter("importar");
                  }}
                >
                  {pendente && pedido?.intencao === "importar" ? "A importar…" : `Importar ${n(analise.novos + analise.atualizar)} registo(s)`}
                </Botao>
                <p className="text-xs text-slate-500">Grava tudo de uma vez: se algo falhar, nada fica gravado.</p>
              </div>
            ) : (
              <Alerta tipo="aviso">Não há nada para importar neste ficheiro.</Alerta>
            )}
          </div>
        </Cartao>
      )}
    </div>
  );
}

function Contagem({ rotulo, valor, classe }: { rotulo: string; valor: number; classe: string }) {
  return (
    <div className="rounded-lg border border-slate-200 px-4 py-3">
      <dt className="text-xs font-medium text-slate-500">{rotulo}</dt>
      <dd className={"mt-1 text-2xl font-semibold tabular-nums " + classe}>{n(valor)}</dd>
    </div>
  );
}
