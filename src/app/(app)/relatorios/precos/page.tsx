import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { termoPesquisa } from "@/lib/validacao";
import { BarraPesquisa, CabecalhoPagina, Cartao, LinkBotao, Tabela, Td, Th, Vazio } from "@/components/ui";
import { relatorioPrecos } from "@/features/relatorios/dados";
import { lerFiltrosPrecos, paraQuery } from "@/features/relatorios/filtros";
import { PreVisualizacao } from "@/features/relatorios/tabela";
import { BotoesExportar } from "../componentes";

export const metadata: Metadata = { title: "Histórico de preços" };

export default async function Pagina({ searchParams }: PageProps<"/relatorios/precos">) {
  const params = await searchParams;
  const f = lerFiltrosPrecos(params);
  const q = termoPesquisa(params.q);
  const { supabase } = await exigirSessao();

  if (f.artigo) {
    const relatorio = await relatorioPrecos(supabase, f);
    if (relatorio) {
      return (
        <>
          <CabecalhoPagina
            titulo={relatorio.titulo}
            descricao={relatorio.subtitulo}
            acoes={
              <>
                <LinkBotao variante="secundario" href="/relatorios/precos">
                  Outro artigo
                </LinkBotao>
                <BotoesExportar query={paraQuery({ r: "precos", ...f })} />
              </>
            }
          />
          <PreVisualizacao relatorio={relatorio} />
        </>
      );
    }
  }

  let artigos: { id: string; codigo: string; descricao: string }[] = [];
  if (q) {
    // Também encontra pelo código/referência do fornecedor.
    const { data: refs } = await supabase.from("artigo_referencias").select("artigo_id").ilike("referencia", `%${q}%`).limit(50);
    const ids = (refs ?? []).map((r) => r.artigo_id);
    const { data, error } = await supabase
      .from("artigos")
      .select("id, codigo, descricao")
      .or([`codigo.ilike.%${q}%`, `descricao.ilike.%${q}%`, ...(ids.length ? [`id.in.(${ids.join(",")})`] : [])].join(","))
      .order("codigo")
      .limit(50);
    if (error) throw new Error("Erro ao pesquisar artigos.");
    artigos = data;
  }

  return (
    <>
      <CabecalhoPagina titulo="Histórico de preços" descricao="Escolha o artigo." />
      <BarraPesquisa q={q} placeholder="Código, descrição ou referência do fornecedor" />
      {q && (
        <Cartao>
          {artigos.length === 0 ? (
            <Vazio>Nenhum artigo encontrado.</Vazio>
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <Th>Código</Th>
                  <Th>Descrição</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {artigos.map((a) => (
                  <tr key={a.id} className="hover:bg-blue-50/40">
                    <Td className="whitespace-nowrap">
                      <Link href={`/relatorios/precos?artigo=${a.id}`} className="text-blue-800 hover:underline">
                        {a.codigo}
                      </Link>
                    </Td>
                    <Td>{a.descricao}</Td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          )}
        </Cartao>
      )}
    </>
  );
}
