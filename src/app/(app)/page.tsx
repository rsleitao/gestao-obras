import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { ESTADOS_OBRA, formatarEuro, formatarPercentagem } from "@/lib/formatos";
import { CabecalhoPagina, Cartao, Distintivo, LinkBotao, Tabela, Td, Th, Vazio } from "@/components/ui";
import { CorLucro } from "./obras/componentes";

export default async function PaginaInicio() {
  const { supabase } = await exigirSessao();

  const contar = async (tabela: "fornecedores" | "clientes" | "artigos" | "familias") => {
    const { count } = await supabase.from(tabela).select("id", { count: "exact", head: true }).eq("arquivado", false);
    return count ?? 0;
  };
  const [fornecedores, clientes, artigos, familias, obrasR] = await Promise.all([
    contar("fornecedores"),
    contar("clientes"),
    contar("artigos"),
    contar("familias"),
    supabase
      .from("v_obras_resumo")
      .select("id, codigo, nome, cliente_nome, estado, custo_total, venda_total, lucro, margem_pct, linhas_sem_preco")
      .eq("arquivado", false)
      .in("estado", ["orcamento", "em_curso"])
      .order("codigo", { ascending: false })
      .limit(20),
  ]);
  if (obrasR.error) throw new Error("Erro ao carregar obras.");

  const cartoes = [
    { href: "/fornecedores", titulo: "Fornecedores", valor: fornecedores },
    { href: "/clientes", titulo: "Clientes", valor: clientes },
    { href: "/artigos", titulo: "Artigos", valor: artigos },
    { href: "/familias", titulo: "Famílias", valor: familias },
  ];

  return (
    <>
      <CabecalhoPagina
        titulo="Início"
        acoes={
          <>
            <LinkBotao variante="secundario" href="/obras/nova">
              Nova obra
            </LinkBotao>
            <LinkBotao href="/compras/nova">Registar compra</LinkBotao>
          </>
        }
      />
      <div className="space-y-6">
        <Cartao titulo="Obras em curso e em orçamento">
          {obrasR.data.length === 0 ? (
            <Vazio>Sem obras ativas.</Vazio>
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <Th>Obra</Th>
                  <Th>Cliente</Th>
                  <Th direita>Custo</Th>
                  <Th direita>Venda</Th>
                  <Th direita>Lucro</Th>
                  <Th direita>Margem</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {obrasR.data.map((o) => {
                  const est = ESTADOS_OBRA[o.estado ?? "em_curso"];
                  return (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <Td>
                        <Link href={`/obras/${o.id}`} className="text-blue-800 hover:underline">
                          {o.codigo} · {o.nome}
                        </Link>{" "}
                        {o.estado !== "em_curso" && <Distintivo cor={est.cor}>{est.texto}</Distintivo>}
                        {(o.linhas_sem_preco ?? 0) > 0 && (
                          <span className="ml-1">
                            <Distintivo cor="amarelo">{o.linhas_sem_preco} sem preço</Distintivo>
                          </span>
                        )}
                      </Td>
                      <Td className="text-slate-600">{o.cliente_nome}</Td>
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
        </Cartao>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cartoes.map((c) => (
            <Link key={c.href} href={c.href} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-blue-300">
              <p className="text-sm text-slate-600">{c.titulo}</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">{c.valor}</p>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
