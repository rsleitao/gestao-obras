import { formatarData, formatarEuro, formatarNumero, formatarPercentagem, formatarPreco } from "@/lib/formatos";

/**
 * Modelo único de relatório: cada relatório é construído uma vez e
 * apresentado em HTML, PDF e Excel pelos respetivos renderizadores.
 */
export type TipoValor = "texto" | "data" | "numero" | "euro" | "preco" | "pct";
export type Valor = string | number | null;

export type Coluna = {
  chave: string;
  titulo: string;
  tipo: TipoValor;
  /** Peso relativo da largura (PDF) e largura aproximada em caracteres (Excel). */
  largura: number;
  /** Células sem valor ficam em branco em vez de "—" (ex.: grelhas de dias). */
  vazioEmBranco?: boolean;
};

export type Seccao = {
  titulo: string;
  colunas: Coluna[];
  linhas: Record<string, Valor>[];
  totais?: Record<string, Valor>;
  vazio?: string;
};

export type Relatorio = {
  titulo: string;
  subtitulo?: string;
  filtros: { rotulo: string; valor: string }[];
  resumo: { rotulo: string; valor: Valor; tipo: TipoValor; destaque?: boolean }[];
  seccoes: Seccao[];
  notas: string[];
  /** Nome base do ficheiro exportado (sem extensão). */
  ficheiro: string;
  paisagem?: boolean;
};

export const MAX_LINHAS = 5000;

export function formatarValor(v: Valor, tipo: TipoValor): string {
  if (v == null || v === "") return tipo === "texto" ? "" : "—";
  if (typeof v === "string") return tipo === "data" ? formatarData(v) : v;
  switch (tipo) {
    case "euro":
      return formatarEuro(v);
    case "preco":
      return formatarPreco(v);
    case "pct":
      return formatarPercentagem(v);
    case "numero":
      return formatarNumero(v);
    default:
      return String(v);
  }
}

/** Valor de uma célula de tabela, respeitando as opções da coluna. */
export const formatarCelula = (v: Valor | undefined, c: Coluna) =>
  v == null && c.vazioEmBranco ? "" : formatarValor(v ?? null, c.tipo);

export const alinhaDireita = (tipo: TipoValor) => tipo !== "texto" && tipo !== "data";

/** Nome de ficheiro seguro (ASCII, sem separadores). */
export function nomeFicheiro(...partes: (string | null | undefined)[]) {
  return (
    partes
      .filter(Boolean)
      .join("_")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^A-Za-z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 120) || "relatorio"
  );
}

/** Soma com arredondamento ao cêntimo (evita 0,1 + 0,2). */
export const somar = (valores: (number | null | undefined)[], casas = 2) => {
  const f = 10 ** casas;
  return Math.round(valores.reduce<number>((s, v) => s + (v ?? 0) * f, 0)) / f;
};
