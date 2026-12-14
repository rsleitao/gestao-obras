import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { ESTADOS_OBRA, formatarEuro, formatarPercentagem } from "@/lib/formatos";
import { CabecalhoPagina, Cartao, Distintivo, Indicador, LinkBotao, Tabela, Td, Th, Vazio } from "@/components/ui";
import { Icone, type NomeIcone } from "@/components/icones";
import { artigosARever, mesesRevisao } from "@/features/precos/revisao";
import { MapaObras, type ObraMapa } from "@/features/inicio/mapa-obras";
import { GraficoMensal, type Mes } from "@/features/inicio/grafico-mensal";
import { CorLucro } from "./obras/componentes";

const cent = (v: number) => Math.round(v * 100) / 100;
const mesCurto = new Intl.DateTimeFormat("pt-PT", { month: "short", timeZone: "UTC" });
const mesLongo = new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric", timeZone: "UTC" });

/** Ano e mês atuais em Lisboa. */
function hojeLisboa() {
  const [a, m] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit" }).format(new Date()).split("-");
  return { ano: Number(a), mes: Number(m) };
}

/** Os últimos 12 meses (incluindo o atual), do mais antigo para o mais recente. */
function ultimos12Meses(): Mes[] {
  const { ano, mes } = hojeLisboa();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(ano, mes - 1 - (11 - i), 1));
    const chave = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const curto = mesCurto.format(d).replace(".", "");
    return {
      chave,
      rotulo: d.getUTCMonth() === 0 || i === 0 ? `${curto} ${String(d.getUTCFullYear()).slice(2)}` : curto,
      rotuloLongo: mesLongo.format(d).replace(/^./, (c) => c.toUpperCase()),
      venda: 0,
      custo: 0,
      obras: 0,
    };
  });
}

export default async function PaginaInicio() {
  const { supabase } = await exigirSessao();
  const meses = ultimos12Meses();
  const { ano, mes } = hojeLisboa();
  const inicioMes = `${ano}-${String(mes).padStart(2, "0")}-01`;

  const contar = async (tabela: "fornecedores" | "clientes" | "artigos" | "familias") => {
    const { count } = await supabase.from(tabela).select("id", { count: "exact", head: true }).eq("arquivado", false);
    return count ?? 0;
  };
  const [fornecedores, clientes, artigos, familias, obrasR, comprasMesR, aRever] = await Promise.all([
    contar("fornecedores"),
    contar("clientes"),
    contar("artigos"),
    contar("familias"),
    buscarTodos(
      (de, ate) =>
        supabase
          .from("v_obras_resumo")
          .select("id, codigo, nome, cliente_nome, estado, concelho_dico, data_fim, custo_total, venda_total, lucro, margem_pct, linhas_sem_preco")
          .eq("arquivado", false)
          .order("codigo", { ascending: false })
          .order("id")
          .range(de, ate),
      20000,
    ),
    buscarTodos(
      (de, ate) => supabase.from("v_compras").select("fornecedor_id, fornecedor_nome, total").gte("data", inicioMes).order("id").range(de, ate),
      20000,
    ),
    mesesRevisao(supabase).then((m) => artigosARever(supabase, m)),
  ]);

  const obras = obrasR.linhas;
  const ativas = obras.filter((o) => o.estado === "em_curso" || o.estado === "orcamento");
  const emCurso = obras.filter((o) => o.estado === "em_curso");
  const soma = (v: (number | null)[]) => cent(v.reduce<number>((t, x) => t + (x ?? 0), 0));
  const vendaEmCurso = soma(emCurso.map((o) => o.venda_total));
  const lucroEmCurso = soma(emCurso.map((o) => o.lucro));
  const semPreco = emCurso.reduce((t, o) => t + (o.linhas_sem_preco ?? 0), 0);
  const precosUrgentes = aRever.filter((a) => a.motivos.includes("abaixo_custo") || a.motivos.includes("custo_subiu")).length;

  // Obras concluídas por mês de conclusão (últimos 12 meses).
  const indiceMes = new Map(meses.map((m, i) => [m.chave, i]));
  const concluidas12 = obras.filter((o) => o.estado === "concluida" && o.data_fim && indiceMes.has(o.data_fim.slice(0, 7)));
  for (const o of concluidas12) {
    const m = meses[indiceMes.get(o.data_fim!.slice(0, 7))!];
    m.venda = cent(m.venda + (o.venda_total ?? 0));
    m.custo = cent(m.custo + (o.custo_total ?? 0));
    m.obras += 1;
  }

  const obrasMapa: ObraMapa[] = [
    ...ativas.map((o) => ({ o, grupo: o.estado as "em_curso" | "orcamento" })),
    ...concluidas12.map((o) => ({ o, grupo: "concluida" as const })),
  ].map(({ o, grupo }) => ({
    id: o.id!,
    codigo: o.codigo ?? "",
    nome: o.nome ?? "",
    concelho: o.concelho_dico,
    grupo,
    lucro: o.lucro ?? 0,
  }));

  // Margens: obras em curso e concluídas nos últimos 12 meses, com venda.
  const comVenda = [...emCurso, ...concluidas12].filter((o) => (o.venda_total ?? 0) > 0 && o.margem_pct != null);
  const porMargem = [...comVenda].sort((a, b) => b.margem_pct! - a.margem_pct!);
  const melhores = porMargem.slice(0, 3);
  const piores = porMargem.slice(-3).reverse().filter((o) => !melhores.includes(o));

  // Compras do mês por fornecedor.
  const porFornecedor = new Map<string, { nome: string; total: number; n: number }>();
  for (const c of comprasMesR.linhas) {
    const f = porFornecedor.get(c.fornecedor_id ?? "") ?? { nome: c.fornecedor_nome ?? "—", total: 0, n: 0 };
    f.total = cent(f.total + (c.total ?? 0));
    f.n += 1;
    porFornecedor.set(c.fornecedor_id ?? "", f);
  }
  const fornecedoresMes = [...porFornecedor.entries()].sort((a, b) => b[1].total - a[1].total);
  const totalComprasMes = soma(comprasMesR.linhas.map((c) => c.total));
  const maxFornecedor = Math.max(1, ...fornecedoresMes.map(([, f]) => f.total));

  const cartoes: { href: string; titulo: string; valor: number; icone: NomeIcone; cor: string }[] = [
    { href: "/fornecedores", titulo: "Fornecedores", valor: fornecedores, icone: "fornecedores", cor: "bg-violet-50 text-violet-700" },
    { href: "/clientes", titulo: "Clientes", valor: clientes, icone: "clientes", cor: "bg-cyan-50 text-cyan-700" },
    { href: "/artigos", titulo: "Artigos", valor: artigos, icone: "artigos", cor: "bg-blue-50 text-blue-700" },
    { href: "/familias", titulo: "Famílias", valor: familias, icone: "familias", cor: "bg-amber-50 text-amber-700" },
  ];

  const linhaMargem = (o: (typeof comVenda)[number]) => (
    <li key={o.id}>
      <Link href={`/obras/${o.id}`} className="flex items-center justify-between gap-3 py-1.5 hover:text-blue-700">
        <span className="truncate">
          {o.codigo} · {o.nome}
        </span>
        <span className={"shrink-0 font-semibold tabular-nums " + ((o.margem_pct ?? 0) < 0 ? "text-red-700" : "text-slate-900")}>
          {formatarPercentagem(o.margem_pct)}
        </span>
      </Link>
    </li>
  );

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
          <Indicador rotulo="Obras em curso" icone="obras" tom="azul" valor={emCurso.length} detalhe={`${ativas.length - emCurso.length} em orçamento`} />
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

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Cartao titulo="Obras no distrito de Viseu" className="xl:col-span-2">
            <MapaObras obras={obrasMapa} />
          </Cartao>
          <Cartao tom="violeta" titulo="Margens (em curso e concluídas há menos de 12 meses)">
            {comVenda.length === 0 ? (
              <Vazio>Ainda não há obras com venda.</Vazio>
            ) : (
              <div className="space-y-4 text-sm">
                <div>
                  <p className="mb-1 flex items-center gap-1.5 font-medium text-green-700">
                    <Icone nome="lucro" className="size-4" /> Melhores
                  </p>
                  <ul className="divide-y divide-slate-100">{melhores.map(linhaMargem)}</ul>
                </div>
                {piores.length > 0 && (
                  <div>
                    <p className="mb-1 flex items-center gap-1.5 font-medium text-red-700">
                      <Icone nome="aviso" className="size-4" /> Piores
                    </p>
                    <ul className="divide-y divide-slate-100">{piores.map(linhaMargem)}</ul>
                  </div>
                )}
              </div>
            )}
          </Cartao>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Cartao tom="azul" titulo="Obras concluídas por mês" className="xl:col-span-2">
            {concluidas12.length === 0 ? (
              <Vazio>Nenhuma obra concluída nos últimos 12 meses.</Vazio>
            ) : (
              <GraficoMensal meses={meses} />
            )}
          </Cartao>
          <Cartao tom="ambar" titulo={`Compras do mês · ${formatarEuro(totalComprasMes)}`}>
            {fornecedoresMes.length === 0 ? (
              <Vazio>Sem compras este mês.</Vazio>
            ) : (
              <ul className="space-y-3 text-sm">
                {fornecedoresMes.slice(0, 6).map(([id, f]) => (
                  <li key={id}>
                    <div className="flex justify-between gap-3">
                      <Link href={`/fornecedores/${id}`} className="truncate hover:text-blue-700">
                        {f.nome}
                      </Link>
                      <span className="shrink-0 font-medium tabular-nums">{formatarEuro(f.total)}</span>
                    </div>
                    {/* Barra proporcional (SVG: sem estilos inline, por causa da CSP). */}
                    <svg viewBox="0 0 100 4" preserveAspectRatio="none" className="mt-1 h-1.5 w-full" aria-hidden="true">
                      <rect width="100" height="4" rx="2" fill="#f1f5f9" />
                      <rect width={Math.max(2, (f.total / maxFornecedor) * 100)} height="4" rx="2" fill="#d97706" />
                    </svg>
                    <p className="mt-0.5 text-xs text-slate-500">{f.n} compra(s)</p>
                  </li>
                ))}
                {fornecedoresMes.length > 6 && (
                  <li className="text-xs text-slate-500">e mais {fornecedoresMes.length - 6} fornecedor(es)</li>
                )}
              </ul>
            )}
            <Link href="/relatorios/compras" className="mt-4 inline-block text-sm font-medium text-blue-700 hover:underline">
              Relatório de compras
            </Link>
          </Cartao>
        </div>

        <Cartao titulo="Obras em curso e em orçamento">
          {ativas.length === 0 ? (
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
                {ativas.slice(0, 20).map((o) => {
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
