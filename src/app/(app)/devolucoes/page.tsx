import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { formatarData, formatarEuro, formatarNumero } from "@/lib/formatos";
import { termoPesquisa } from "@/lib/validacao";
import { MensagemOk } from "@/components/mensagem-ok";
import { BarraPesquisa, CabecalhoPagina, Cartao, Distintivo, Indicador, Paginacao, POR_PAGINA, Tabela, Td, Th, Vazio, classeInput, lerPagina } from "@/components/ui";

export const metadata: Metadata = { title: "Devoluções" };

export default async function Pagina({ searchParams }: PageProps<"/devolucoes">) {
  const params = await searchParams;
  const q = termoPesquisa(params.q);
  const porReceber = params.estado === "por_receber";
  const pagina = lerPagina(params.pagina);
  const { supabase } = await exigirSessao();

  let consulta = supabase
    .from("v_sobras")
    .select("*", { count: "exact" })
    .eq("devolucao", true)
    .order("data", { ascending: false })
    .order("criado_em", { ascending: false })
    .order("id")
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  if (porReceber) consulta = consulta.is("documento", null);
  if (q) consulta = consulta.or(`fornecedor_nome.ilike.%${q}%,artigo_codigo.ilike.%${q}%,artigo_descricao.ilike.%${q}%,documento.ilike.%${q}%`);

  const [listaR, totaisR] = await Promise.all([
    consulta,
    buscarTodos(
      (de, ate) => supabase.from("v_sobras").select("id, documento, valor_recuperado_total").eq("devolucao", true).order("id").range(de, ate),
      50000,
    ),
  ]);
  if (listaR.error) throw new Error("Erro ao carregar devoluções.");
  const todas = totaisR.linhas;
  const pendentes = todas.filter((d) => d.documento == null);
  const soma = (l: typeof todas) => Math.round(l.reduce((s, d) => s + (d.valor_recuperado_total ?? 0), 0) * 100) / 100;
  const parametros: Record<string, string> = {};
  if (q) parametros.q = q;
  if (porReceber) parametros.estado = "por_receber";

  return (
    <>
      <CabecalhoPagina
        titulo="Devoluções ao fornecedor"
        descricao="Material devolvido ao fornecedor e as notas de crédito correspondentes (valores sem IVA). Registe-as em “Devolver”, na linha de material da obra, ou na saída do armazém."
      />
      <MensagemOk ok={params.ok} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Indicador
          rotulo="Nota de crédito por receber"
          icone="aviso"
          tom={pendentes.length > 0 ? "ambar" : "cinza"}
          valor={formatarNumero(pendentes.length)}
          detalhe={pendentes.length > 0 ? `${formatarEuro(soma(pendentes))} a creditar` : "Tudo recebido"}
        />
        <Indicador rotulo="Total creditado" icone="euro" tom="verde" valor={formatarEuro(soma(todas))} detalhe={`${todas.length} devolução(ões)`} />
      </div>

      <BarraPesquisa
        q={q}
        placeholder="Fornecedor, artigo ou nº nota de crédito"
        extra={
          <select name="estado" defaultValue={porReceber ? "por_receber" : ""} aria-label="Estado" className={`${classeInput} max-w-xs`}>
            <option value="">Todas</option>
            <option value="por_receber">Nota de crédito por receber</option>
          </select>
        }
      />
      {listaR.data.length === 0 ? (
        <Cartao>
          <Vazio>{q || porReceber ? "Nenhuma devolução encontrada." : "Ainda não há devoluções ao fornecedor."}</Vazio>
        </Cartao>
      ) : (
        <Tabela>
          <thead>
            <tr>
              <Th>Data</Th>
              <Th>Fornecedor</Th>
              <Th>Artigo</Th>
              <Th>Origem</Th>
              <Th direita>Qtd.</Th>
              <Th direita>Custo</Th>
              <Th direita>Creditado</Th>
              <Th>Nota de crédito</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {listaR.data.map((d) => (
              <tr key={d.id} className="hover:bg-blue-50/40">
                <Td className="whitespace-nowrap">
                  <Link href={`/devolucoes/${d.id}`} className="font-medium text-blue-700 hover:underline">
                    {formatarData(d.data)}
                  </Link>
                </Td>
                <Td>
                  <Link href={`/fornecedores/${d.fornecedor_id}`} className="hover:underline">
                    {d.fornecedor_nome}
                  </Link>
                </Td>
                <Td>
                  {d.artigo_codigo} · {d.artigo_descricao}
                </Td>
                <Td className="whitespace-nowrap">
                  {d.origem_armazem ? (
                    <Link href={`/armazem/${d.artigo_id}`} className="hover:underline">
                      Armazém
                    </Link>
                  ) : (
                    <Link href={`/obras/${d.origem_obra_id}#sobras`} className="hover:underline">
                      Obra {d.origem_obra_codigo}
                    </Link>
                  )}
                </Td>
                <Td direita className="whitespace-nowrap">
                  {formatarNumero(d.quantidade)} {d.artigo_unidade}
                </Td>
                <Td direita>{formatarEuro(d.custo_total)}</Td>
                <Td direita>{formatarEuro(d.valor_recuperado_total)}</Td>
                <Td className="whitespace-nowrap">
                  {d.documento ?? (
                    <Link href={`/devolucoes/${d.id}`}>
                      <Distintivo cor="amarelo">Por receber</Distintivo>
                    </Link>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Tabela>
      )}
      <Paginacao pagina={pagina} total={listaR.count ?? 0} porPagina={POR_PAGINA} parametros={parametros} />
    </>
  );
}
