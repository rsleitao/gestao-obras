import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { termoPesquisa } from "@/lib/validacao";
import { formatarPreco } from "@/lib/formatos";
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

export const metadata: Metadata = { title: "Funcionários" };

export default async function Pagina({ searchParams }: PageProps<"/funcionarios">) {
  const params = await searchParams;
  const { supabase } = await exigirSessao();
  const q = termoPesquisa(params.q);
  const arquivados = params.arquivados === "1";
  const pagina = lerPagina(params.pagina);

  let consulta = supabase
    .from("funcionarios")
    .select("id, nome, funcao, telefone, custo_hora, preco_hora, notas, arquivado", { count: "exact" })
    .order("nome")
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  if (!arquivados) consulta = consulta.eq("arquivado", false);
  if (q) consulta = consulta.or(`nome.ilike.%${q}%,funcao.ilike.%${q}%`);
  const { data, count, error } = await consulta;
  if (error) throw new Error("Erro ao carregar funcionários.");

  return (
    <>
      <CabecalhoPagina
        titulo="Funcionários"
        descricao="Custo e preço por hora de cada pessoa, sugeridos ao lançar mão de obra nas obras."
        acoes={<LinkBotao href="/funcionarios/novo">Novo funcionário</LinkBotao>}
      />
      <MensagemOk ok={params.ok} />
      <BarraPesquisa q={q} placeholder="Nome ou função" arquivados={arquivados} />
      {data.length === 0 ? (
        <Cartao>
          <Vazio>{q ? "Nenhum resultado para a pesquisa." : "Ainda não há funcionários."}</Vazio>
        </Cartao>
      ) : (
        <Tabela>
          <thead>
            <tr>
              <Th>Nome</Th>
              <Th>Função</Th>
              <Th>Telefone</Th>
              <Th direita>Custo/hora</Th>
              <Th direita>Preço/hora</Th>
              <Th>Notas</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((f) => (
              <tr key={f.id} className="hover:bg-blue-50/40">
                <Td>
                  <Link href={`/funcionarios/${f.id}`} className="font-medium text-blue-800 hover:underline">
                    {f.nome}
                  </Link>{" "}
                  {f.arquivado && <Distintivo>Arquivado</Distintivo>}
                </Td>
                <Td>{f.funcao ?? "—"}</Td>
                <Td className="whitespace-nowrap">{f.telefone ?? "—"}</Td>
                <Td direita>{formatarPreco(f.custo_hora)}</Td>
                <Td direita>{formatarPreco(f.preco_hora)}</Td>
                <Td>
                  {f.notas ? (
                    <span className="line-clamp-1 max-w-56 text-slate-600" title={f.notas}>
                      {f.notas}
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
      <Paginacao pagina={pagina} total={count ?? 0} porPagina={POR_PAGINA} parametros={{ ...(q && { q }), ...(arquivados && { arquivados: "1" }) }} />
    </>
  );
}
