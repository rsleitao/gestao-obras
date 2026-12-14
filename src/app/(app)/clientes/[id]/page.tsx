import type { Metadata } from "next";
import { EditarEntidade } from "@/features/entidades/paginas";
import { arquivarCliente, atualizarCliente, eliminarCliente } from "../acoes";

export const metadata: Metadata = { title: "Cliente" };

export default async function Pagina({ params }: PageProps<"/clientes/[id]">) {
  const { id } = await params;
  return (
    <EditarEntidade
      tabela="clientes"
      id={id}
      acoes={{ guardar: atualizarCliente, arquivar: arquivarCliente, eliminar: eliminarCliente }}
    />
  );
}
