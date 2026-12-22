import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { CabecalhoPagina } from "@/components/ui";

export const metadata: Metadata = { title: "Relatórios" };

const RELATORIOS = [
  { href: "/relatorios/obras", titulo: "Resultados por obra", texto: "Custo, venda, lucro e margem de cada obra, com filtros por período, estado e cliente." },
  { href: "/relatorios/compras", titulo: "Compras", texto: "Compras de um período, com totais por fornecedor e por obra e todas as linhas." },
  { href: "/mao-de-obra", titulo: "Mão de obra", texto: "Horas de cada funcionário por dia e por obra num mês, com alertas de dias sem horas ou com horas a mais." },
  { href: "/relatorios/precos", titulo: "Histórico de preços", texto: "Quanto custou um artigo em cada compra e em cada fornecedor: mínimo, médio e último." },
];

export default async function Pagina() {
  await exigirSessao();
  return (
    <>
      <CabecalhoPagina titulo="Relatórios" descricao="Todos podem ser exportados em PDF e Excel." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {RELATORIOS.map((r) => (
          <Link key={r.href} href={r.href} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-blue-300">
            <h2 className="font-semibold text-slate-900">{r.titulo}</h2>
            <p className="mt-1 text-sm text-slate-600">{r.texto}</p>
          </Link>
        ))}
      </div>
      <p className="mt-6 text-sm text-slate-600">
        O relatório de cada obra (interno, com custos e lucro; a discriminação para o cliente, só com preços de venda; ou a lista de material, só com quantidades) está na página da própria obra.
      </p>
    </>
  );
}
