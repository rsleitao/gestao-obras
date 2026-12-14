import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { formatarData, formatarPercentagem, formatarPreco, valorDecimalInput } from "@/lib/formatos";
import { artigosARever, mesesRevisao, type MotivoRevisao } from "@/features/precos/revisao";
import { MOTIVOS_REVISAO } from "@/features/precos/constantes";
import { MensagemOk } from "@/components/mensagem-ok";
import { CabecalhoPagina, Cartao, Distintivo, LinkBotao, Tabela, Td, Th, Vazio } from "@/components/ui";
import { guardarIntervaloRevisao, guardarPrecoRevisto, manterPreco } from "./acoes";
import { AcoesPreco, FormularioIntervalo } from "./formularios";

export const metadata: Metadata = { title: "Preços a rever" };

const FILTROS: { valor: "" | MotivoRevisao; texto: string }[] = [
  { valor: "", texto: "Todos" },
  { valor: "abaixo_custo", texto: MOTIVOS_REVISAO.abaixo_custo.texto },
  { valor: "custo_subiu", texto: MOTIVOS_REVISAO.custo_subiu.texto },
  { valor: "antigo", texto: MOTIVOS_REVISAO.antigo.texto },
  { valor: "sem_preco", texto: MOTIVOS_REVISAO.sem_preco.texto },
];

const arred4 = (v: number) => Math.round(v * 10000) / 10000;

export default async function Pagina({ searchParams }: PageProps<"/artigos/precos">) {
  const { ok, motivo: motivoParam } = await searchParams;
  const { supabase } = await exigirSessao();
  const meses = await mesesRevisao(supabase);
  const todos = await artigosARever(supabase, meses);

  const motivo = FILTROS.find((f) => f.valor !== "" && f.valor === motivoParam)?.valor ?? "";
  const itens = motivo ? todos.filter((a) => a.motivos.includes(motivo)) : todos;
  const contagem = (m: MotivoRevisao) => todos.filter((a) => a.motivos.includes(m)).length;

  return (
    <>
      <CabecalhoPagina
        titulo="Preços a rever"
        descricao="Preços de venda habituais (sem IVA) que precisam de atenção. Mudar um preço aqui não altera vendas já registadas nas obras."
        acoes={
          <LinkBotao variante="secundario" href="/artigos">
            Todos os artigos
          </LinkBotao>
        }
      />
      <MensagemOk ok={ok} />

      <div className="space-y-6">
        <Cartao tom="violeta" titulo="Intervalo de revisão">
          <FormularioIntervalo meses={meses} acao={guardarIntervaloRevisao} />
          <p className="mt-2 text-xs text-slate-500">
            Também são assinalados, em qualquer altura, os artigos sem preço, os que estão abaixo do último custo de compra e
            aqueles cujo custo subiu desde a última revisão.
          </p>
        </Cartao>

        <nav aria-label="Filtrar por motivo" className="flex flex-wrap gap-2">
          {FILTROS.map((f) => {
            const n = f.valor ? contagem(f.valor) : todos.length;
            const ativo = f.valor === motivo;
            return (
              <Link
                key={f.valor}
                href={f.valor ? `?motivo=${f.valor}` : "?"}
                aria-current={ativo ? "page" : undefined}
                className={
                  "rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset transition-colors " +
                  (ativo ? "bg-blue-600 text-white ring-blue-600" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50")
                }
              >
                {f.texto} <span className={ativo ? "text-blue-100" : "text-slate-500"}>{n}</span>
              </Link>
            );
          })}
        </nav>

        {itens.length === 0 ? (
          <Cartao tom="verde">
            <Vazio>{todos.length === 0 ? "Todos os preços estão em dia." : "Nenhum artigo com este motivo."}</Vazio>
          </Cartao>
        ) : (
          <Tabela>
            <thead>
              <tr>
                <Th>Artigo</Th>
                <Th>Motivo</Th>
                <Th direita>Último custo</Th>
                <Th direita>Preço atual</Th>
                <Th direita>Margem</Th>
                <Th>Revisto em</Th>
                <Th direita>Novo preço</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {itens.map((a) => {
                // Mesma margem relativa com o custo atual: preço × custo atual / custo na revisão.
                const sugestao =
                  a.motivos.includes("custo_subiu") && a.preco != null && a.ultimoCusto != null && a.custoNaRevisao
                    ? arred4((a.preco * a.ultimoCusto) / a.custoNaRevisao)
                    : null;
                return (
                  <tr key={a.id} className={a.motivos.includes("abaixo_custo") ? "bg-red-50/60" : "hover:bg-blue-50/40"}>
                    <Td className="min-w-56">
                      <Link href={`/artigos/${a.id}`} className="font-medium text-blue-700 hover:underline">
                        {a.codigo}
                      </Link>
                      <span className="block text-slate-700">{a.descricao}</span>
                    </Td>
                    <Td>
                      <span className="flex flex-wrap gap-1">
                        {a.motivos.map((m) => (
                          <Distintivo key={m} cor={MOTIVOS_REVISAO[m].cor}>
                            {MOTIVOS_REVISAO[m].texto}
                          </Distintivo>
                        ))}
                      </span>
                    </Td>
                    <Td direita>
                      {formatarPreco(a.ultimoCusto)}
                      {a.ultimoCusto != null && (
                        <span className="block text-xs text-slate-500">
                          {a.ultimoFornecedor} · {formatarData(a.ultimoCustoData)}
                        </span>
                      )}
                      {a.motivos.includes("custo_subiu") && a.custoNaRevisao != null && (
                        <span className="block text-xs text-amber-700">antes {formatarPreco(a.custoNaRevisao)}</span>
                      )}
                    </Td>
                    <Td direita>{formatarPreco(a.preco)}</Td>
                    <Td direita className={a.margemPct != null && a.margemPct < 0 ? "font-medium text-red-700" : undefined}>
                      {formatarPercentagem(a.margemPct)}
                    </Td>
                    <Td className="whitespace-nowrap text-slate-600">{a.revistoEm ? formatarData(a.revistoEm) : "—"}</Td>
                    <td className="px-3 py-2.5">
                      <AcoesPreco
                        artigo={`${a.codigo} ${a.descricao}`}
                        precoAtual={valorDecimalInput(a.preco)}
                        sugestao={sugestao}
                        guardar={guardarPrecoRevisto.bind(null, a.id)}
                        manter={a.preco != null ? manterPreco.bind(null, a.id) : null}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Tabela>
        )}
      </div>
    </>
  );
}
