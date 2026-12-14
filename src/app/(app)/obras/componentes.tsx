import type { ReactNode } from "react";

/** Lucro a verde (positivo), vermelho (negativo) ou neutro. */
export function CorLucro({ valor, children }: { valor: number | null; children: ReactNode }) {
  const cor = valor == null || valor === 0 ? "text-slate-700" : valor > 0 ? "text-green-700" : "text-red-700";
  return <span className={`font-medium ${cor}`}>{children}</span>;
}

export function Indicador({ rotulo, valor, destaque }: { rotulo: string; valor: ReactNode; destaque?: boolean }) {
  return (
    <div className={`rounded-lg border bg-white p-4 shadow-sm ${destaque ? "border-blue-200" : "border-slate-200"}`}>
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{rotulo}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{valor}</p>
    </div>
  );
}
