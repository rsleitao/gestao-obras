"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone, type NomeIcone } from "@/components/icones";

const GRUPOS: { titulo?: string; ligacoes: { href: string; texto: string; icone: NomeIcone }[] }[] = [
  {
    ligacoes: [
      { href: "/", texto: "Início", icone: "inicio" },
      { href: "/obras", texto: "Obras", icone: "obras" },
      { href: "/compras", texto: "Compras", icone: "compras" },
      { href: "/armazem", texto: "Armazém", icone: "armazem" },
      { href: "/devolucoes", texto: "Devoluções", icone: "devolucoes" },
      { href: "/mao-de-obra", texto: "Mão de obra", icone: "calendario" },
      { href: "/relatorios", texto: "Relatórios", icone: "relatorios" },
    ],
  },
  {
    titulo: "Dados base",
    ligacoes: [
      { href: "/fornecedores", texto: "Fornecedores", icone: "fornecedores" },
      { href: "/clientes", texto: "Clientes", icone: "clientes" },
      { href: "/funcionarios", texto: "Funcionários", icone: "funcionarios" },
      { href: "/artigos", texto: "Artigos", icone: "artigos" },
      { href: "/familias", texto: "Famílias", icone: "familias" },
    ],
  },
  {
    titulo: "Definições",
    ligacoes: [
      { href: "/conta", texto: "Conta", icone: "conta" },
      { href: "/utilizadores", texto: "Utilizadores", icone: "utilizadores" },
      { href: "/importar", texto: "Importar Excel", icone: "importar" },
    ],
  },
];

export function Navegacao() {
  const caminho = usePathname();
  const ativo = (href: string) => (href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(`${href}/`));

  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:gap-5 lg:pb-0" aria-label="Principal">
      {GRUPOS.map((g, i) => (
        <div key={i} className="flex gap-1 lg:flex-col">
          {g.titulo && (
            <p className="hidden px-3 pb-1 text-xs font-semibold tracking-wider text-slate-400 uppercase lg:block">{g.titulo}</p>
          )}
          {g.ligacoes.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={ativo(l.href) ? "page" : undefined}
              className={
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors " +
                (ativo(l.href) ? "bg-blue-600 text-white shadow-sm" : "text-slate-300 hover:bg-white/10 hover:text-white")
              }
            >
              <Icone nome={l.icone} className="size-5 shrink-0" />
              {l.texto}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
