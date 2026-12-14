import type { Metadata } from "next";
import { NovaEntidade } from "@/features/entidades/paginas";
import { criarFornecedor } from "../acoes";

export const metadata: Metadata = { title: "Novo fornecedor" };

export default function Pagina() {
  return <NovaEntidade tabela="fornecedores" guardar={criarFornecedor} />;
}
