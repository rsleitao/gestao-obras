import type { Metadata } from "next";
import { NovaEntidade } from "@/features/entidades/paginas";
import { criarCliente } from "../acoes";

export const metadata: Metadata = { title: "Novo cliente" };

export default function Pagina() {
  return <NovaEntidade tabela="clientes" guardar={criarCliente} />;
}
