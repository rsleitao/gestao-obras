import type { Metadata } from "next";
import { ListaEntidades } from "@/features/entidades/paginas";

export const metadata: Metadata = { title: "Fornecedores" };

export default async function Pagina({ searchParams }: PageProps<"/fornecedores">) {
  return <ListaEntidades tabela="fornecedores" searchParams={await searchParams} />;
}
