import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { CabecalhoPagina } from "@/components/ui";
import { TIPOS, type TipoImportacao } from "@/features/importacao/analise";
import { Importador } from "./importador";

export const metadata: Metadata = { title: "Importar Excel" };

export default async function Pagina({ searchParams }: PageProps<"/importar">) {
  const params = await searchParams;
  await exigirSessao();
  const t = typeof params.tipo === "string" ? params.tipo : "";
  const tipo: TipoImportacao = Object.hasOwn(TIPOS, t) ? (t as TipoImportacao) : "clientes";

  return (
    <>
      <CabecalhoPagina
        titulo="Importar Excel"
        descricao="Carregar clientes, fornecedores ou artigos a partir das listas exportadas do TOC Online."
      />
      <Importador tipoInicial={tipo} />
    </>
  );
}
