import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { CabecalhoPagina } from "@/components/ui";

export default async function PaginaInicio() {
  const { supabase } = await exigirSessao();

  const contar = async (tabela: "fornecedores" | "clientes" | "artigos" | "familias") => {
    const { count } = await supabase.from(tabela).select("id", { count: "exact", head: true }).eq("arquivado", false);
    return count ?? 0;
  };
  const [fornecedores, clientes, artigos, familias] = await Promise.all([
    contar("fornecedores"),
    contar("clientes"),
    contar("artigos"),
    contar("familias"),
  ]);

  const cartoes = [
    { href: "/fornecedores", titulo: "Fornecedores", valor: fornecedores },
    { href: "/clientes", titulo: "Clientes", valor: clientes },
    { href: "/artigos", titulo: "Artigos", valor: artigos },
    { href: "/familias", titulo: "Famílias", valor: familias },
  ];

  return (
    <>
      <CabecalhoPagina titulo="Início" descricao="Resumo dos dados base. Obras, compras e relatórios chegam nas próximas fases." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cartoes.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-blue-300"
          >
            <p className="text-sm text-slate-600">{c.titulo}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">{c.valor}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
