import type { Metadata } from "next";
import { ListaEntidades } from "@/features/entidades/paginas";

export const metadata: Metadata = { title: "Clientes" };

export default async function Pagina({ searchParams }: PageProps<"/clientes">) {
  return <ListaEntidades tabela="clientes" searchParams={await searchParams} />;
}
