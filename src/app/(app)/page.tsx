import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { ESTADOS_OBRA, formatarEuro, formatarPercentagem } from "@/lib/formatos";
import { CabecalhoPagina, Cartao, Distintivo, Indicador, LinkBotao, Tabela, Td, Th, Vazio } from "@/components/ui";
import { Icone, type NomeIcone } from "@/components/icones";
import { artigosARever, mesesRevisao } from "@/features/precos/revisao";
import { CorLucro } from "./obras/componentes";

export default async function PaginaInicio() {
  const { supabase } = await exigirSessao();

  const contar = async (tabela: "fornecedores" | "clientes" | "artigos" | "familias") => {
    const { count } = await supabase.from(tabela).select("id", { count: "exact", head: true }).eq("arquivado", false);
    return count ?? 0;
  };
  const [fornecedores, clientes, artigos, familias, obrasR, aRever] = await Promise.all([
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
      .limit(200),
    mesesRevisao(supabase).then((m) => artigosARever(supabase, m)),
  ]);
  if (obrasR.error) throw new Error("Erro ao carregar obras.");

  const obras = obrasR.data;
  const emCurso = obras.filter((o) => o.estado === "em_curso");
  const soma = (v: (number | null)[]) => Math.round(v.reduce<number>((t, x) => t + (x ?? 0), 0) * 100) / 100;
  const vendaEmCurso = soma(emCurso.map((o) => o.venda_total));
  const lucroEmCurso = soma(emCurso.map((o) => o.lucro));
  const semPreco = obras.reduce((t, o) => t + (o.linhas_sem_preco ?? 0), 0);
  const precosUrgentes = aRever.filter((a) => a.motivos.includes("abaixo_custo") || a.motivos.includes("custo_subiu")).length;

  const cartoes: { href: string; titulo: string; valor: number; icone: NomeIcone; cor: string }[] = [
    { href: "/fornecedores", titulo: "Fornecedores", valor: fornecedores, icone: "fornecedores", cor: "bg-violet-50 text-violet-700" },
    { href: "/clientes", titulo: "Clientes", valor: clientes, icone: "clientes", cor: "bg-cyan-50 text-cyan-700" },
    { href: "/artigos", titulo: "Artigos", valor: artigos, icone: "artigos", cor: "bg-blue-50 text-blue-700" },
    { href: "/familias", titulo: "Famílias", valor: familias, icone: "familias", cor: "bg-amber-50 text-amber-700" },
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
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Indicador
            rotulo="Obras em curso"
            icone="obras"
            tom="azul"
            valor={emCurso.length}
            detalhe={`${obras.length - emCurso.length} em orçamento`}
          />
          <Indicador rotulo="Venda das obras em curso" icone="euro" tom="violeta" valor={formatarEuro(vendaEmCurso)} detalhe="Sem IVA" />
          <Indicador
            rotulo="Lucro das obras em curso"
            icone="lucro"
            tom={lucroEmCurso < 0 ? "vermelho" : "verde"}
            valor={<CorLucro valor={lucroEmCurso}>{formatarEuro(lucroEmCurso)}</CorLucro>}
            detalhe={semPreco > 0 ? `Incompleto: ${semPreco} linha(s) sem preço de venda` : "Todas as linhas têm preço"}
          />
          <Link href="/artigos/precos" className="rounded-xl transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-blue-600">
            <Indicador
              rotulo="Preços a rever"
              icone="precos"
              tom={aRever.length > 0 ? "ambar" : "verde"}
              valor={aRever.length}
              detalhe={precosUrgentes > 0 ? `${precosUrgentes} com custo acima ou a subir` : aRever.length > 0 ? "Ver lista" : "Tudo em dia"}
            />
          </Link>
        </div>

        <Cartao titulo="Obras em curso e em orçamento">
          {obras.length === 0 ? (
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
                {obras.slice(0, 20).map((o) => {
                  const est = ESTADOS_OBRA[o.estado ?? "em_curso"];
                  return (
                    <tr key={o.id} className="hover:bg-blue-50/40">
                      <Td>
                        <Link href={`/obras/${o.id}`} className="font-medium text-blue-700 hover:underline">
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
            <Link
              key={c.href}
              href={c.href}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm transition-colors hover:border-blue-300"
            >
              <span className={`flex size-9 items-center justify-center rounded-lg ${c.cor}`}>
                <Icone nome={c.icone} className="size-5" />
              </span>
              <span className="text-sm text-slate-600">{c.titulo}</span>
              <span className="ml-auto text-xl font-semibold tabular-nums text-slate-900">{c.valor}</span>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
