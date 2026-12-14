import type { Metadata } from "next";
import { EditarEntidade } from "@/features/entidades/paginas";
import { arquivarFornecedor, atualizarFornecedor, eliminarFornecedor } from "../acoes";

export const metadata: Metadata = { title: "Fornecedor" };

export default async function Pagina({ params }: PageProps<"/fornecedores/[id]">) {
  const { id } = await params;
  return (
    <EditarEntidade
      tabela="fornecedores"
      id={id}
      acoes={{ guardar: atualizarFornecedor, arquivar: arquivarFornecedor, eliminar: eliminarFornecedor }}
    />
  );
}
