import type { ReactNode } from "react";

/** Lucro a verde (positivo), vermelho (negativo) ou neutro. */
export function CorLucro({ valor, children }: { valor: number | null; children: ReactNode }) {
  const cor = valor == null || valor === 0 ? "text-slate-700" : valor > 0 ? "text-green-700" : "text-red-700";
  return <span className={`font-medium ${cor}`}>{children}</span>;
}
