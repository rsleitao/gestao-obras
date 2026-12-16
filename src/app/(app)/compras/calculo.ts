/** Converte "2,10" / "2.10" em número; NaN se vazio ou inválido. */
export function lerDecimal(v: string) {
  const t = v.replace(/\s/g, "").replace(",", ".");
  return t === "" || !/^\d+(\.\d+)?$/.test(t) ? Number.NaN : Number(t);
}

/** Total da linha, arredondado ao cêntimo como na base de dados. */
export function totalLinha(quantidade: string, custo: string, desconto: string) {
  const q = lerDecimal(quantidade);
  const c = lerDecimal(custo);
  const d = desconto.trim() === "" ? 0 : lerDecimal(desconto);
  if ([q, c, d].some(Number.isNaN)) return null;
  return Math.round(q * c * (1 - d / 100) * 100) / 100;
}

export const decimalParaInput = (v: number | null) => (v == null ? "" : String(v).replace(".", ","));

/** Valor do campo "obra" que representa o armazém (obra_id nulo na base de dados). */
export const ARMAZEM = "armazem";
