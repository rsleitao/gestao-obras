import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { idValido } from "@/lib/validacao";
import { formatarData, formatarEuro, formatarNumero, formatarPreco, hojeISO, nomeParte, valorDecimalInput } from "@/lib/formatos";
import { MensagemOk } from "@/components/mensagem-ok";
import { CabecalhoPagina, Cartao, Indicador, LinkBotao, Tabela, Td, Th, Vazio } from "@/components/ui";
import { registarDevolucao, registarSaida } from "../acoes";
import { TabelaMovimentos } from "../movimentos";
import { FormularioSaida } from "./formulario";

export const metadata: Metadata = { title: "Stock do artigo" };

export default async function Pagina({ params, searchParams }: PageProps<"/armazem/[artigoId]">) {
  const { artigoId } = await params;
  const sp = await searchParams;
  if (!idValido(artigoId)) notFound();
  const obraParam = typeof sp.obra === "string" && idValido(sp.obra) ? sp.obra : "";
  const { supabase } = await exigirSessao();

  const [artigoR, lotesR, movimentosR, obrasR] = await Promise.all([
    supabase.from("artigos").select("id, codigo, descricao, unidade, preco_venda_habitual, preco_compra").eq("id", artigoId).maybeSingle(),
    buscarTodos(
      (de, ate) =>
        supabase
          .from("v_materiais")
          .select("*")
          .eq("artigo_id", artigoId)
          .eq("em_armazem", true)
          .gt("quantidade_usada", 0)
          .order("compra_data")
          .order("criado_em")
          .order("id")
          .range(de, ate),
      5000,
    ),
    supabase
      .from("v_sobras")
      .select("*")
      .eq("artigo_id", artigoId)
      .or("origem_armazem.eq.true,para_armazem.eq.true")
      .order("criado_em", { ascending: false })
      .limit(100),
    supabase
      .from("obras")
      .select("id, codigo, nome")
      .eq("arquivado", false)
      .in("estado", ["orcamento", "em_curso"])
      .order("codigo", { ascending: false })
      .limit(1000),
  ]);
  if (artigoR.error || movimentosR.error || obrasR.error) throw new Error("Erro ao carregar o stock.");
  const a = artigoR.data;
  if (!a) notFound();

  const lotes = lotesR.linhas;
  const quantidade = Math.round(lotes.reduce((s, l) => s + (l.quantidade_usada ?? 0), 0) * 1000) / 1000;
  const valor = Math.round(lotes.reduce((s, l) => s + (l.custo_total ?? 0), 0) * 100) / 100;
  const obras = obrasR.data.map((o) => ({ valor: o.id, texto: `${o.codigo} · ${o.nome}` }));
  const obraInicial = obras.some((o) => o.valor === obraParam) ? obraParam : "";
  const partesR = obras.length
    ? await supabase.from("obra_partes").select("id, obra_id, numero, nome, cobrar").in("obra_id", obras.map((o) => o.valor)).gt("numero", 0).order("numero")
    : { data: [], error: null };
  if (partesR.error) throw new Error("Erro ao carregar as partes das obras.");
  const partes: Record<string, { valor: string; texto: string }[]> = {};
  for (const x of partesR.data) (partes[x.obra_id] ??= []).push({ valor: x.id, texto: nomeParte(x.numero, x.nome) + (x.cobrar ? "" : " (não cobrado)") });
  // Stock por fornecedor (a devolução só pode sair dos lotes comprados a ele).
  const porFornecedor = new Map<string, { nome: string; quantidade: number }>();
  for (const l of lotes) {
    if (!l.fornecedor_id) continue;
    const g = porFornecedor.get(l.fornecedor_id) ?? { nome: l.fornecedor_nome ?? "—", quantidade: 0 };
    g.quantidade = Math.round((g.quantidade + (l.quantidade_usada ?? 0)) * 1000) / 1000;
    porFornecedor.set(l.fornecedor_id, g);
  }
  const fornecedores = [...porFornecedor.entries()]
    .sort((x, y) => x[1].nome.localeCompare(y[1].nome, "pt"))
    .map(([valor, g]) => ({ valor, texto: `${g.nome} (${formatarNumero(g.quantidade)} ${a.unidade} em stock)` }));

  return (
    <>
      <CabecalhoPagina
        titulo={`${a.codigo} · ${a.descricao}`}
        descricao="Stock em armazém"
        acoes={
          <>
            <LinkBotao variante="secundario" href={`/artigos/${a.id}`}>
              Ficha do artigo
            </LinkBotao>
            <LinkBotao variante="secundario" href={obraParam ? `/armazem?obra=${obraParam}` : "/armazem"}>
              Voltar ao armazém
            </LinkBotao>
          </>
        }
      />
      <MensagemOk ok={sp.ok} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador rotulo="Em armazém" icone="armazem" tom="azul" valor={`${formatarNumero(quantidade)} ${a.unidade}`} detalhe={`${lotes.length} lote(s)`} />
        <Indicador rotulo="Valor" icone="euro" tom="ambar" valor={formatarEuro(valor)} detalhe="Ao custo de compra" />
        <Indicador rotulo="Custo médio" icone="compras" tom="cinza" valor={formatarPreco(quantidade > 0 ? valor / quantidade : null)} />
        <Indicador rotulo="Preço de tabela" icone="precos" tom="violeta" valor={formatarPreco(a.preco_venda_habitual)} />
      </div>

      <div className="space-y-6">
        <div id="saida">
          <Cartao titulo="Saída do armazém">
            {quantidade > 0 ? (
              <FormularioSaida
                acao={registarSaida.bind(null, a.id)}
                acaoDevolucao={registarDevolucao.bind(null, a.id)}
                fornecedores={fornecedores}
                obras={obras}
                partes={partes}
                obraInicial={obraInicial}
                disponivel={formatarNumero(quantidade)}
                unidade={a.unidade}
                precoTabela={valorDecimalInput(a.preco_venda_habitual)}
                hoje={hojeISO()}
              />
            ) : (
              <Vazio>Sem stock deste artigo. Registe uma compra com destino “Armazém (stock)”.</Vazio>
            )}
          </Cartao>
        </div>

        <Cartao tom="ciano" titulo="Lotes em armazém (sai primeiro o de cima)">
          {lotes.length === 0 ? (
            <Vazio>Sem lotes em armazém.</Vazio>
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <Th>Entrada</Th>
                  <Th>Origem</Th>
                  <Th direita>Disponível</Th>
                  <Th direita>Custo un.</Th>
                  <Th direita>Valor</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lotes.map((l) => (
                  <tr key={l.id}>
                    <Td className="whitespace-nowrap">{formatarData(l.compra_data ?? l.criado_em)}</Td>
                    <Td>
                      {l.origem_material_id ? (
                        <>
                          Devolvido da obra{" "}
                          <Link href={`/obras/${l.origem_obra_id}`} className="text-blue-800 hover:underline">
                            {l.origem_obra_codigo}
                          </Link>
                        </>
                      ) : (
                        <Link href={`/compras/${l.compra_id}`} className="text-blue-800 hover:underline">
                          {l.fornecedor_nome} · {l.compra_documento ?? "sem nº de documento"}
                        </Link>
                      )}
                    </Td>
                    <Td direita>
                      {formatarNumero(l.quantidade_usada)} {a.unidade}
                      {(l.quantidade_sobras ?? 0) > 0 && <span className="block text-xs text-slate-500">de {formatarNumero(l.quantidade)}</span>}
                    </Td>
                    <Td direita>{formatarPreco(l.custo_efetivo_unitario)}</Td>
                    <Td direita>{formatarEuro(l.custo_total)}</Td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          )}
        </Cartao>

        <Cartao tom="cinza" titulo="Movimentos deste artigo">
          {movimentosR.data.length === 0 ? (
            <Vazio>Sem movimentos.</Vazio>
          ) : (
            <TabelaMovimentos movimentos={movimentosR.data} voltar={`/armazem/${a.id}`} comArtigo={false} />
          )}
        </Cartao>
      </div>
    </>
  );
}
