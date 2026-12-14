import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { formatarData, formatarEuro } from "@/lib/formatos";
import { termoPesquisa } from "@/lib/validacao";
import { MensagemOk } from "@/components/mensagem-ok";
import { BarraPesquisa, CabecalhoPagina, Cartao, LinkBotao, Paginacao, POR_PAGINA, Tabela, Td, Th, Vazio, lerPagina } from "@/components/ui";

export const metadata: Metadata = { title: "Compras" };

export default async function Pagina({ searchParams }: PageProps<"/compras">) {
  const params = await searchParams;
  const q = termoPesquisa(params.q);
  const pagina = lerPagina(params.pagina);
  const { supabase } = await exigirSessao();

  let consulta = supabase
    .from("v_compras")
    .select("id, fornecedor_nome, data, documento, linhas, total", { count: "exact" })
    .order("data", { ascending: false })
    .order("criado_em", { ascending: false })
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  if (q) consulta = consulta.or(`fornecedor_nome.ilike.%${q}%,documento.ilike.%${q}%`);

  const { data, count, error } = await consulta;
  if (error) throw new Error("Erro ao carregar compras.");

  return (
    <>
      <CabecalhoPagina titulo="Compras" descricao="Material comprado e a obra a que se destina (valores sem IVA)." acoes={<LinkBotao href="/compras/nova">Nova compra</LinkBotao>} />
      <MensagemOk ok={params.ok} />
      <BarraPesquisa q={q} placeholder="Fornecedor ou nº documento" />
      {data.length === 0 ? (
        <Cartao>
          <Vazio>{q ? "Nenhuma compra encontrada." : "Ainda não há compras."}</Vazio>
        </Cartao>
      ) : (
        <Tabela>
          <thead>
            <tr>
              <Th>Data</Th>
              <Th>Fornecedor</Th>
              <Th>Documento</Th>
              <Th direita>Linhas</Th>
              <Th direita>Total</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((c) => (
              <tr key={c.id} className="hover:bg-blue-50/40">
                <Td className="whitespace-nowrap">
                  <Link href={`/compras/${c.id}`} className="text-blue-800 hover:underline">
                    {formatarData(c.data)}
                  </Link>
                </Td>
                <Td>{c.fornecedor_nome}</Td>
                <Td className="text-slate-600">{c.documento ?? "—"}</Td>
                <Td direita>{c.linhas}</Td>
                <Td direita>{formatarEuro(c.total)}</Td>
              </tr>
            ))}
          </tbody>
        </Tabela>
      )}
      <Paginacao pagina={pagina} total={count ?? 0} porPagina={POR_PAGINA} parametros={q ? { q } : {}} />
    </>
  );
}
