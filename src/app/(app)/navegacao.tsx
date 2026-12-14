"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LIGACOES = [
  { href: "/", texto: "Início" },
  { href: "/obras", texto: "Obras" },
  { href: "/compras", texto: "Compras" },
  { href: "/relatorios", texto: "Relatórios" },
  { href: "/fornecedores", texto: "Fornecedores" },
  { href: "/clientes", texto: "Clientes" },
  { href: "/artigos", texto: "Artigos" },
  { href: "/familias", texto: "Famílias" },
] as const;

export function Navegacao() {
  const caminho = usePathname();
  const ativo = (href: string) => (href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(`${href}/`));

  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pb-0" aria-label="Principal">
      {LIGACOES.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={ativo(l.href) ? "page" : undefined}
          className={
            "rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap " +
            (ativo(l.href) ? "bg-blue-50 text-blue-800" : "text-slate-700 hover:bg-slate-100 hover:text-slate-900")
          }
        >
          {l.texto}
        </Link>
      ))}
    </nav>
  );
}
