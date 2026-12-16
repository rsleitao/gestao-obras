import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { formatarEuro, formatarNumero, formatarPreco } from "@/lib/formatos";
import { idValido, termoPesquisa } from "@/lib/validacao";
import { MensagemOk } from "@/components/mensagem-ok";
import { BarraPesquisa, CabecalhoPagina, Cartao, Indicador, LinkBotao, Tabela, Td, Th, Vazio } from "@/components/ui";
import { TabelaMovimentos } from "./movimentos";

export const metadata: Metadata = { title: "Armazém" };

export default async function Pagina({ searchParams }: PageProps<"/armazem">) {
  const params = await searchParams;
  const q = termoPesquisa(params.q);
  const obra = typeof params.obra === "string" && idValido(params.obra) ? params.obra : "";
  const { supabase } = await exigirSessao();

  const [stockR, movimentosR, obraR] = await Promise.all([
    buscarTodos((de, ate) => {
      let c = supabase.from("v_stock").select("*").order("artigo_codigo").order("artigo_id");
      if (q) c = c.or(`artigo_codigo.ilike.%${q}%,artigo_descricao.ilike.%${q}%`);
      return c.range(de, ate);
    }, 20000),
    supabase
      .from("v_sobras")
      .select("*")
      .or("origem_armazem.eq.true,para_armazem.eq.true")
      .order("criado_em", { ascending: false })
      .limit(30),
    obra ? supabase.from("obras").select("codigo, nome").eq("id", obra).maybeSingle() : null,
  ]);
  if (movimentosR.error || obraR?.error) throw new Error("Erro ao carregar o armazém.");
  const stock = stockR.linhas;
  const valorTotal = Math.round(stock.reduce((s, l) => s + (l.valor ?? 0), 0) * 100) / 100;
  const sufixo = obra ? `?obra=${obra}` : "";

  return (
    <>
      <CabecalhoPagina
        titulo="Armazém"
        descricao="Material comprado para stock. Atribua-o às obras quando for usado: entra na obra ao custo a que foi comprado (primeiro o mais antigo)."
        acoes={<LinkBotao href="/compras/nova?obra=armazem">Comprar para o armazém</LinkBotao>}
      />
      <MensagemOk ok={params.ok} />
      {obraR?.data && (
        <p className="mb-4 rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-900 ring-1 ring-blue-200">
          A escolher material para a obra{" "}
          <Link href={`/obras/${obra}`} className="font-medium underline">
            {obraR.data.codigo} · {obraR.data.nome}
          </Link>
          . Clique em “Atribuir” no artigo.
        </p>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Indicador rotulo="Valor em armazém" icone="euro" tom="ambar" valor={formatarEuro(valorTotal)} detalhe="Ao custo de compra, sem IVA" />
        <Indicador rotulo="Artigos em stock" icone="armazem" tom="azul" valor={formatarNumero(stock.length)} />
      </div>

      <BarraPesquisa q={q} placeholder="Código ou descrição" extra={obra ? <input type="hidden" name="obra" value={obra} /> : undefined} />
      {stock.length === 0 ? (
        <Cartao>
          <Vazio>
            {q
              ? "Nenhum artigo em stock com esta pesquisa."
              : "O armazém está vazio. Numa compra, escolha “Armazém (stock)” como destino da linha."}
          </Vazio>
        </Cartao>
      ) : (
        <Tabela>
          <thead>
            <tr>
              <Th>Código produto</Th>
              <Th>Descrição</Th>
              <Th direita>Quantidade</Th>
              <Th direita>Custo médio</Th>
              <Th direita>Valor</Th>
              <Th direita>Preço de tabela</Th>
              <Th />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {stock.map((l) => (
              <tr key={l.artigo_id} className="hover:bg-blue-50/40">
                <Td className="whitespace-nowrap">
                  <Link href={`/armazem/${l.artigo_id}${sufixo}`} className="font-medium text-blue-800 hover:underline">
                    {l.artigo_codigo}
                  </Link>
                </Td>
                <Td>{l.artigo_descricao}</Td>
                <Td direita className="whitespace-nowrap">
                  {formatarNumero(l.quantidade)} {l.artigo_unidade}
                </Td>
                <Td direita>{formatarPreco(l.custo_medio)}</Td>
                <Td direita>{formatarEuro(l.valor)}</Td>
                <Td direita>{formatarPreco(l.preco_venda_habitual)}</Td>
                <Td direita>
                  <Link href={`/armazem/${l.artigo_id}${sufixo}#saida`} className="font-medium text-blue-700 hover:underline">
                    Atribuir
                  </Link>
                </Td>
              </tr>
            ))}
          </tbody>
        </Tabela>
      )}

      <div className="mt-8">
        <Cartao tom="cinza" titulo="Últimos movimentos">
          {movimentosR.data.length === 0 ? (
            <Vazio>Ainda não há movimentos no armazém.</Vazio>
          ) : (
            <TabelaMovimentos movimentos={movimentosR.data} voltar="/armazem" comArtigo />
          )}
        </Cartao>
      </div>
    </>
  );
}
