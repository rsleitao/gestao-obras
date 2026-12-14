import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { ESTADOS_OBRA, formatarEuro, formatarPercentagem } from "@/lib/formatos";
import { termoPesquisa } from "@/lib/validacao";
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
import { opcoesConcelhos } from "@/features/mapa/concelhos";
import { CorLucro } from "./componentes";

export const metadata: Metadata = { title: "Obras" };

const ESTADOS = Object.keys(ESTADOS_OBRA) as (keyof typeof ESTADOS_OBRA)[];

export default async function Pagina({ searchParams }: PageProps<"/obras">) {
  const params = await searchParams;
  const q = termoPesquisa(params.q);
  const arquivados = params.arquivados === "1";
  const estado = ESTADOS.find((e) => e === params.estado) ?? "";
  const pagina = lerPagina(params.pagina);
  const { supabase } = await exigirSessao();
  const concelhos = await opcoesConcelhos(supabase);
  // "sem" = obras sem concelho; caso contrário, só um código existente.
  const concelho = params.concelho === "sem" ? "sem" : (concelhos.find((c) => c.valor === params.concelho)?.valor ?? "");

  let consulta = supabase
    .from("v_obras_resumo")
    .select("id, codigo, nome, cliente_nome, concelho_nome, estado, data_inicio, custo_total, venda_total, lucro, margem_pct, linhas_sem_preco, arquivado", {
      count: "exact",
    })
    .order("codigo", { ascending: false })
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  if (!arquivados) consulta = consulta.eq("arquivado", false);
  if (estado) consulta = consulta.eq("estado", estado);
  if (concelho === "sem") consulta = consulta.is("concelho_dico", null);
  else if (concelho) consulta = consulta.eq("concelho_dico", concelho);
  if (q) consulta = consulta.or(`codigo.ilike.%${q}%,nome.ilike.%${q}%,cliente_nome.ilike.%${q}%`);

  const { data, count, error } = await consulta;
  if (error) throw new Error("Erro ao carregar obras.");

  return (
    <>
      <CabecalhoPagina titulo="Obras" descricao="Custo, venda e lucro de cada obra (valores sem IVA)." acoes={<LinkBotao href="/obras/nova">Nova obra</LinkBotao>} />
      <MensagemOk ok={params.ok} />
      <BarraPesquisa
        q={q}
        placeholder="Código, obra ou cliente"
        arquivados={arquivados}
        extra={
          <>
            <select
              name="estado"
              defaultValue={estado}
              aria-label="Estado"
              className="rounded-md border-0 bg-white px-3 py-2 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-700"
            >
              <option value="">Todos os estados</option>
              {ESTADOS.map((e) => (
                <option key={e} value={e}>
                  {ESTADOS_OBRA[e].texto}
                </option>
              ))}
            </select>
            <select
              name="concelho"
              defaultValue={concelho}
              aria-label="Concelho"
              className="rounded-md border-0 bg-white px-3 py-2 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-700"
            >
              <option value="">Todos os concelhos</option>
              {concelhos.map((c) => (
                <option key={c.valor} value={c.valor}>
                  {c.texto}
                </option>
              ))}
              <option value="sem">Sem concelho</option>
            </select>
          </>
        }
      />
      {data.length === 0 ? (
        <Cartao>
          <Vazio>{q || estado || concelho ? "Nenhuma obra encontrada." : "Ainda não há obras."}</Vazio>
        </Cartao>
      ) : (
        <Tabela>
          <thead>
            <tr>
              <Th>Código</Th>
              <Th>Obra</Th>
              <Th>Cliente</Th>
              <Th>Concelho</Th>
              <Th>Estado</Th>
              <Th direita>Custo</Th>
              <Th direita>Venda</Th>
              <Th direita>Lucro</Th>
              <Th direita>Margem</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((o) => {
              const est = ESTADOS_OBRA[o.estado ?? "em_curso"];
              return (
                <tr key={o.id} className="hover:bg-blue-50/40">
                  <Td className="whitespace-nowrap">
                    <Link href={`/obras/${o.id}`} className="text-blue-800 hover:underline">
                      {o.codigo}
                    </Link>
                  </Td>
                  <Td>
                    {o.nome} {o.arquivado && <Distintivo>Arquivada</Distintivo>}
                    {(o.linhas_sem_preco ?? 0) > 0 && (
                      <span className="ml-1">
                        <Distintivo cor="amarelo">{o.linhas_sem_preco} sem preço</Distintivo>
                      </span>
                    )}
                  </Td>
                  <Td className="text-slate-600">{o.cliente_nome}</Td>
                  <Td className="text-slate-600">{o.concelho_nome ?? "—"}</Td>
                  <Td>
                    <Distintivo cor={est.cor}>{est.texto}</Distintivo>
                  </Td>
                  <Td direita>{formatarEuro(o.custo_total)}</Td>
                  <Td direita>{formatarEuro(o.venda_total)}</Td>
                  <Td direita>
                    <CorLucro valor={o.lucro}>{formatarEuro(o.lucro)}</CorLucro>
                  </Td>
                  <Td direita>{formatarPercentagem(o.margem_pct)}</Td>
                </tr>
              );
            })}
          </tbody>
        </Tabela>
      )}
      <Paginacao
        pagina={pagina}
        total={count ?? 0}
        porPagina={POR_PAGINA}
        parametros={{ ...(q && { q }), ...(arquivados && { arquivados: "1" }), ...(estado && { estado }), ...(concelho && { concelho }) }}
      />
    </>
  );
}
