import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { idValido } from "@/lib/validacao";
import { formatarData, formatarEuro, formatarNumero, formatarPreco } from "@/lib/formatos";
import { MensagemOk } from "@/components/mensagem-ok";
import { CabecalhoPagina, Cartao, Distintivo, Indicador, LinkBotao, Tabela, Td, Th } from "@/components/ui";
import { BotaoAnular } from "@/components/botao-acao";
import { eliminarCompra, eliminarLinha } from "../acoes";

export const metadata: Metadata = { title: "Compra" };

export default async function Pagina({ params, searchParams }: PageProps<"/compras/[id]">) {
  const { id } = await params;
  const { ok } = await searchParams;
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();

  const [compraR, linhasR, devolucoesR] = await Promise.all([
    supabase.from("v_compras").select("*").eq("id", id).maybeSingle(),
    buscarTodos((de, ate) => supabase.from("v_materiais").select("*").eq("compra_id", id).order("criado_em").order("id").range(de, ate), 1000),
    supabase.from("v_sobras").select("*").eq("compra_id", id).eq("devolucao", true).order("data").order("id").limit(1000),
  ]);
  if (compraR.error || devolucoesR.error) throw new Error("Erro ao carregar a compra.");
  const devolucoes = devolucoesR.data ?? [];
  const totalCreditado = Math.round(devolucoes.reduce((s, d) => s + (d.valor_recuperado_total ?? 0), 0) * 100) / 100;
  const c = compraR.data;
  if (!c) notFound();

  // Referência que o fornecedor desta compra usa para cada artigo.
  const artigoIds = [...new Set(linhasR.linhas.map((l) => l.artigo_id).filter((v): v is string => v != null))];
  const referencias = new Map<string, string[]>();
  if (artigoIds.length && c.fornecedor_id) {
    const { data, error } = await supabase
      .from("artigo_referencias")
      .select("artigo_id, referencia")
      .eq("fornecedor_id", c.fornecedor_id)
      .in("artigo_id", artigoIds)
      .order("referencia");
    if (error) throw new Error("Erro ao carregar referências.");
    for (const r of data) referencias.set(r.artigo_id, [...(referencias.get(r.artigo_id) ?? []), r.referencia]);
  }

  const obraIds = [...new Set(linhasR.linhas.map((l) => l.obra_id).filter((v): v is string => v != null))];
  const obras = new Map<string, string>();
  if (obraIds.length) {
    const { data, error } = await supabase.from("obras").select("id, codigo, nome").in("id", obraIds);
    if (error) throw new Error("Erro ao carregar obras.");
    for (const o of data) obras.set(o.id, `${o.codigo} · ${o.nome}`);
  }

  return (
    <>
      <CabecalhoPagina
        titulo={`Compra ${c.documento ?? "sem documento"}`}
        acoes={
          <>
            <LinkBotao variante="secundario" href={`/compras/${id}/editar`}>
              Editar cabeçalho
            </LinkBotao>
            <LinkBotao href={`/compras/${id}/linhas/nova`}>Adicionar linha</LinkBotao>
          </>
        }
      />
      <MensagemOk ok={ok} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador
          rotulo="Fornecedor"
          icone="fornecedores"
          tom="violeta"
          valor={
            <Link href={`/fornecedores/${c.fornecedor_id}`} className="line-clamp-2 block text-base leading-snug text-blue-700 hover:underline" title={c.fornecedor_nome ?? undefined}>
              {c.fornecedor_nome}
            </Link>
          }
        />
        <Indicador rotulo="Data" icone="calendario" tom="ciano" valor={<span className="text-lg">{formatarData(c.data)}</span>} />
        <Indicador
          rotulo="Documento"
          icone="documento"
          tom="cinza"
          valor={<span className="text-lg">{c.documento ?? "—"}</span>}
        />
        <Indicador
          rotulo="Total (sem IVA)"
          icone="euro"
          tom="ambar"
          valor={formatarEuro(c.total)}
          detalhe={
            totalCreditado > 0
              ? `${linhasR.linhas.length} linha(s) · ${formatarEuro(totalCreditado)} creditado`
              : `${linhasR.linhas.length} linha(s)`
          }
        />
      </div>

      <div className="space-y-6">
        <Tabela>
          <thead>
            <tr>
              <Th>Código</Th>
              <Th>Código no fornecedor</Th>
              <Th>Artigo</Th>
              <Th>Destino</Th>
              <Th direita>Qtd.</Th>
              <Th direita>Custo un.</Th>
              <Th direita>Desc.</Th>
              <Th direita>Total</Th>
              <Th direita>Venda un.</Th>
              <Th />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {linhasR.linhas.map((l) => (
              <tr key={l.id} className="hover:bg-blue-50/40">
                <Td className="whitespace-nowrap">
                  <Link href={`/compras/${id}/linhas/${l.id}`} className="font-medium text-blue-700 hover:underline">
                    {l.artigo_codigo}
                  </Link>
                </Td>
                <Td className="whitespace-nowrap">
                  {referencias.get(l.artigo_id ?? "")?.join(", ") ?? (
                    <>
                      <span className="text-slate-400">—</span>{" "}
                      <Link
                        href={`/artigos/${l.artigo_id}`}
                        className="text-xs text-slate-500 hover:text-blue-700 hover:underline"
                        title={`Registar no artigo o código que ${c.fornecedor_nome ?? "este fornecedor"} usa para ele (opcional)`}
                      >
                        registar
                      </Link>
                    </>
                  )}
                </Td>
                <Td>
                  {l.artigo_descricao}
                  {(l.quantidade_sobras ?? 0) > 0 && (
                    <span className="block text-slate-500">
                      {formatarNumero(l.quantidade_sobras)} {l.artigo_unidade} {l.obra_id ? "em sobras" : "já saíram do armazém"}
                    </span>
                  )}
                </Td>
                <Td>
                  {l.obra_id ? (
                    <Link href={`/obras/${l.obra_id}`} className="hover:underline">
                      {obras.get(l.obra_id) ?? "—"}
                    </Link>
                  ) : (
                    <Link href={`/armazem/${l.artigo_id}`} className="hover:underline">
                      <Distintivo cor="azul">Armazém</Distintivo>
                    </Link>
                  )}
                </Td>
                <Td direita>
                  {formatarNumero(l.quantidade)} {l.artigo_unidade}
                </Td>
                <Td direita>{formatarPreco(l.custo_unitario)}</Td>
                <Td direita>{(l.desconto_pct ?? 0) > 0 ? `${formatarNumero(l.desconto_pct)} %` : "—"}</Td>
                <Td direita>{formatarEuro(Math.round((l.quantidade ?? 0) * (l.custo_efetivo_unitario ?? 0) * 100) / 100)}</Td>
                <Td direita>{formatarPreco(l.preco_venda_unitario)}</Td>
                <Td direita>
                  <BotaoAnular acao={eliminarLinha.bind(null, id, l.id!)} mensagem="Eliminar esta linha da compra?" texto="Eliminar" />
                </Td>
              </tr>
            ))}
          </tbody>
        </Tabela>
        <p className="-mt-3 text-xs text-slate-500">
          <strong className="font-medium text-slate-600">Código</strong> = código do produto na app (nº do fornecedor principal do artigo
          e o código dele). <strong className="font-medium text-slate-600">Código no fornecedor</strong> = o código que{" "}
          {c.fornecedor_nome ?? "este fornecedor"} usa para o artigo, se for diferente; é opcional e serve para o encontrar ao
          registar compras deste fornecedor.
        </p>

        {devolucoes.length > 0 && (
          <Cartao tom="vermelho" titulo={`Devoluções ao fornecedor · creditado ${formatarEuro(totalCreditado)}`}>
            <Tabela>
              <thead>
                <tr>
                  <Th>Data</Th>
                  <Th>Artigo</Th>
                  <Th>Origem</Th>
                  <Th direita>Qtd.</Th>
                  <Th direita>Creditado</Th>
                  <Th>Nota de crédito</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {devolucoes.map((d) => (
                  <tr key={d.id}>
                    <Td className="whitespace-nowrap">
                      <Link href={`/devolucoes/${d.id}`} className="font-medium text-blue-700 hover:underline">
                        {formatarData(d.data)}
                      </Link>
                    </Td>
                    <Td>
                      {d.artigo_codigo} · {d.artigo_descricao}
                    </Td>
                    <Td>{d.origem_armazem ? "Armazém" : `Obra ${d.origem_obra_codigo}`}</Td>
                    <Td direita className="whitespace-nowrap">
                      {formatarNumero(d.quantidade)} {d.artigo_unidade}
                    </Td>
                    <Td direita>{formatarEuro(d.valor_recuperado_total)}</Td>
                    <Td>{d.documento ?? <Distintivo cor="amarelo">Por receber</Distintivo>}</Td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          </Cartao>
        )}

        {c.notas && (
          <Cartao tom="cinza" titulo="Notas">
            <p className="text-sm whitespace-pre-line text-slate-700">{c.notas}</p>
          </Cartao>
        )}

        <Cartao tom="vermelho" titulo="Eliminar compra">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">Elimina a compra e todas as linhas (o material sai das obras e do armazém).</p>
            <BotaoAnular acao={eliminarCompra.bind(null, id)} mensagem="Eliminar esta compra e todas as linhas? Não pode ser desfeito." texto="Eliminar compra" perigo />
          </div>
        </Cartao>
      </div>
    </>
  );
}
