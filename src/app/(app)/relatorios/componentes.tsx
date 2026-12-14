import type { ReactNode } from "react";
import { Botao, Cartao, classeBotao } from "@/components/ui";

/** Botões de exportação (descarregam o ficheiro com os mesmos filtros). */
export function BotoesExportar({ query }: { query: string }) {
  const href = (formato: "pdf" | "xlsx") => `/relatorios/exportar?${query}${query ? "&" : ""}formato=${formato}`;
  return (
    <>
      <a className={classeBotao("secundario")} href={href("pdf")} download>
        Exportar PDF
      </a>
      <a className={classeBotao("secundario")} href={href("xlsx")} download>
        Exportar Excel
      </a>
    </>
  );
}

/** Formulário de filtros (GET: o URL fica com os filtros e pode ser guardado). */
export function FormularioFiltros({ children }: { children: ReactNode }) {
  return (
    <Cartao>
      <form method="get" className="flex flex-wrap items-end gap-4">
        {children}
        <Botao type="submit">Ver relatório</Botao>
      </form>
    </Cartao>
  );
}
