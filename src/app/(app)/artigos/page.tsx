import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { descendentes, ordenarArvore } from "@/features/familias/arvore";
import { formatarPreco, UNIDADES_ARTIGO } from "@/lib/formatos";
import { idValido, termoPesquisa } from "@/lib/validacao";
import { MensagemOk } from "@/components/mensagem-ok";
import {
  BarraPesquisa,
  CabecalhoPagina,
  Cartao,
  Distintivo,
  LinkBotao,
  Paginacao,
  POR_PAGINA,
  Tabela,
  Td,
  Th,
  Vazio,
  lerPagina,
} from "@/components/ui";

export const metadata: Metadata = { title: "Artigos" };

export default async function Pagina({ searchParams }: PageProps<"/artigos">) {
  const params = await searchParams;
  const q = termoPesquisa(params.q);
  const arquivados = params.arquivados === "1";
  const familiaParam = typeof params.familia === "string" && idValido(params.familia) ? params.familia : "";
  const pagina = lerPagina(params.pagina);
  const { supabase } = await exigirSessao();

  const { data: familias, error: erroFamilias } = await supabase
    .from("familias")
    .select("id, nome, familia_pai_id, arquivado")
    .order("nome");
  if (erroFamilias) throw new Error("Erro ao carregar famílias.");
  const arvore = ordenarArvore(familias);

  let consulta = supabase
    .from("artigos")
    .select("id, codigo, descricao, fornecedor_id, referencia_fornecedor, unidade, iva_taxa, preco_venda_habitual, preco_compra, notas, arquivado", { count: "exact" })
    .order("codigo")
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  if (!arquivados) consulta = consulta.eq("arquivado", false);
  if (q) consulta = consulta.or(`codigo.ilike.%${q}%,descricao.ilike.%${q}%,referencia_fornecedor.ilike.%${q}%`);
  if (familiaParam) consulta = consulta.in("familia_id", [...descendentes(familias, familiaParam)]);

  const { data, count, error } = await consulta;
  if (error) throw new Error("Erro ao carregar artigos.");

  const idsFornecedores = [...new Set(data.map((a) => a.fornecedor_id).filter((v): v is string => v != null))];
  const fornecedores = new Map<string, string>();
  if (idsFornecedores.length) {
    const { data: fs, error: erroF } = await supabase.from("fornecedores").select("id, nome").in("id", idsFornecedores);
    if (erroF) throw new Error("Erro ao carregar fornecedores.");
    for (const f of fs) fornecedores.set(f.id, f.nome);
  }

  return (
    <>
      <CabecalhoPagina titulo="Artigos" descricao="Catálogo de produtos. O código do produto é o nº do fornecedor seguido do código que o fornecedor usa (ex.: 50-efap16A)." acoes={
          <>
            <LinkBotao variante="secundario" href="/artigos/precos">
              Preços a rever
            </LinkBotao>
            <LinkBotao variante="secundario" href="/importar?tipo=artigos">
              Importar Excel
            </LinkBotao>
            <LinkBotao href="/artigos/novo">Novo artigo</LinkBotao>
          </>
        }
      />
      <MensagemOk ok={params.ok} />
      <BarraPesquisa
        q={q}
        placeholder="Código, código do fornecedor ou descrição"
        arquivados={arquivados}
        extra={
          <select
            name="familia"
            defaultValue={familiaParam}
            aria-label="Família"
            className="rounded-md border-0 bg-white px-3 py-2 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-700"
          >
            <option value="">Todas as famílias</option>
            {arvore.map((f) => (
              <option key={f.id} value={f.id}>
                {f.caminho}
              </option>
            ))}
          </select>
        }
      />
      {data.length === 0 ? (
        <Cartao>
          <Vazio>{q || familiaParam ? "Nenhum artigo encontrado." : "Ainda não há artigos."}</Vazio>
        </Cartao>
      ) : (
        <Tabela>
          <thead>
            <tr>
              <Th>Código produto</Th>
              <Th>Descrição</Th>
              <Th>Unid.</Th>
              <Th direita>IVA</Th>
              <Th direita>Preço de tabela</Th>
              <Th direita>Preço de compra</Th>
              <Th>Notas</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((a) => (
              <tr key={a.id} className="hover:bg-blue-50/40">
                <Td className="whitespace-nowrap">
                  <Link href={`/artigos/${a.id}`} className="font-medium text-blue-800 hover:underline">
                    {a.codigo}
                  </Link>
                </Td>
                <Td>
                  {a.descricao} {a.arquivado && <Distintivo>Arquivado</Distintivo>}
                  {a.fornecedor_id && (
                    <span className="block text-xs text-slate-500">
                      {fornecedores.get(a.fornecedor_id)}
                      {a.referencia_fornecedor && ` · ${a.referencia_fornecedor}`}
                    </span>
                  )}
                </Td>
                <Td><abbr title={UNIDADES_ARTIGO[a.unidade as keyof typeof UNIDADES_ARTIGO]} className="no-underline">{a.unidade}</abbr></Td>
                <Td direita>{a.iva_taxa}%</Td>
                <Td direita>{formatarPreco(a.preco_venda_habitual)}</Td>
                <Td direita>{formatarPreco(a.preco_compra)}</Td>
                <Td>
                  {a.notas ? (
                    <span className="line-clamp-1 max-w-56 text-slate-600" title={a.notas}>
                      {a.notas}
                    </span>
                  ) : (
                    "—"
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Tabela>
      )}
      <Paginacao
        pagina={pagina}
        total={count ?? 0}
        porPagina={POR_PAGINA}
        parametros={{ ...(q && { q }), ...(arquivados && { arquivados: "1" }), ...(familiaParam && { familia: familiaParam }) }}
      />
    </>
  );
}
