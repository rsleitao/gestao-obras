import { z } from "zod";
import { ESTADOS_OBRA } from "@/lib/formatos";

/** Parâmetros de pesquisa (página ou URL de exportação). */
export type Parametros = Record<string, string | string[] | undefined>;

const um = (p: Parametros, k: string) => {
  const v = p[k];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};
const uuidOuVazio = (v: string) => (z.uuid().safeParse(v).success ? v : "");
const dataOuVazio = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : "");

export type EstadoObra = keyof typeof ESTADOS_OBRA;

export type FiltrosObras = { de: string; ate: string; estado: EstadoObra | ""; cliente: string; arquivadas: boolean };
export function lerFiltrosObras(p: Parametros): FiltrosObras {
  const estado = um(p, "estado");
  return {
    de: dataOuVazio(um(p, "de")),
    ate: dataOuVazio(um(p, "ate")),
    estado: estado in ESTADOS_OBRA ? (estado as EstadoObra) : "",
    cliente: uuidOuVazio(um(p, "cliente")),
    arquivadas: um(p, "arquivadas") === "1",
  };
}

export type FiltrosCompras = { de: string; ate: string; fornecedor: string; obra: string };
export function lerFiltrosCompras(p: Parametros, hoje: string): FiltrosCompras {
  return {
    de: dataOuVazio(um(p, "de")) || `${hoje.slice(0, 4)}-01-01`,
    ate: dataOuVazio(um(p, "ate")) || hoje,
    fornecedor: uuidOuVazio(um(p, "fornecedor")),
    obra: uuidOuVazio(um(p, "obra")),
  };
}

export type FiltrosPrecos = { artigo: string };
export const lerFiltrosPrecos = (p: Parametros): FiltrosPrecos => ({ artigo: uuidOuVazio(um(p, "artigo")) });

export type VarianteObra = "interna" | "cliente" | "material";
export type FiltrosObra = { id: string; variante: VarianteObra; fornecedores: string[] };
export const lerFiltrosObra = (p: Parametros): FiltrosObra => {
  const v = um(p, "variante");
  // Fornecedores separados por vírgulas (só a lista de material usa este filtro).
  const fornecedores = [...new Set(um(p, "fornecedores").split(",").map(uuidOuVazio).filter(Boolean))].slice(0, 200);
  return { id: uuidOuVazio(um(p, "id")), variante: v === "cliente" || v === "material" ? v : "interna", fornecedores };
};

/** Converte filtros em query string (omite vazios). */
export function paraQuery(filtros: Record<string, string | boolean>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(filtros)) {
    if (v === true) q.set(k, "1");
    else if (typeof v === "string" && v) q.set(k, v);
  }
  return q.toString();
}
