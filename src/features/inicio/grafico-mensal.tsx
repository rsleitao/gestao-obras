"use client";

import { useEffect, useRef, useState } from "react";
import { formatarEuro } from "@/lib/formatos";

export type Mes = { chave: string; rotulo: string; rotuloLongo: string; venda: number; custo: number; obras: number };

// Paleta validada (scripts/validate_palette.js da skill dataviz): venda e custo
// distinguem-se também com daltonismo e têm contraste >= 3:1 sobre branco.
const COR_VENDA = "#2563eb";
const COR_CUSTO = "#d97706";

const L = 640;
const A = 240;
const M = { topo: 12, dir: 8, base: 28, esq: 56 };

/** Barras com os cantos de cima arredondados, assentes na linha de base. */
function barra(x: number, y: number, w: number, h: number) {
  if (h <= 0) return "";
  const r = Math.min(4, w / 2, h);
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
}

function passo(max: number) {
  const bruto = max / 4;
  const p = 10 ** Math.floor(Math.log10(bruto || 1));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= bruto) ?? bruto;
}

export function GraficoMensal({ meses }: { meses: Mes[] }) {
  const [foco, setFoco] = useState<number | null>(null);
  const rolagem = useRef<HTMLDivElement>(null);
  // Em ecrãs estreitos o gráfico desliza na horizontal: começar nos meses mais recentes.
  useEffect(() => {
    const el = rolagem.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);
  const max = Math.max(1, ...meses.flatMap((m) => [m.venda, m.custo]));
  const p = passo(max);
  const topo = Math.ceil(max / p) * p;
  const linhas = Array.from({ length: Math.round(topo / p) + 1 }, (_, i) => i * p);
  const larguraPlot = L - M.esq - M.dir;
  const alturaPlot = A - M.topo - M.base;
  const coluna = larguraPlot / meses.length;
  const wBarra = Math.min(18, (coluna - 10) / 2);
  const y = (v: number) => M.topo + alturaPlot - (v / topo) * alturaPlot;
  const ativo = foco != null ? meses[foco] : null;
  const total = meses.reduce((t, m) => ({ venda: t.venda + m.venda, custo: t.custo + m.custo }), { venda: 0, custo: 0 });
  const mostrado = ativo ?? { rotuloLongo: "Últimos 12 meses", venda: total.venda, custo: total.custo, obras: meses.reduce((t, m) => t + m.obras, 0) };
  const lucro = Math.round((mostrado.venda - mostrado.custo) * 100) / 100;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div aria-live="polite">
          <p className="text-sm font-medium text-slate-900">{mostrado.rotuloLongo}</p>
          <p className="text-sm text-slate-600">
            Venda {formatarEuro(mostrado.venda)} · Custo {formatarEuro(mostrado.custo)} · Lucro{" "}
            <span className={lucro < 0 ? "font-semibold text-red-700" : "font-semibold text-green-700"}>{formatarEuro(lucro)}</span> ·{" "}
            {mostrado.obras} obra(s)
          </p>
        </div>
        <div className="flex gap-4 text-xs text-slate-700" aria-label="Legenda">
          {[
            ["Venda", COR_VENDA],
            ["Custo", COR_CUSTO],
          ].map(([t, c]) => (
            <span key={t} className="flex items-center gap-1.5">
              <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
                <rect width="10" height="10" rx="2" fill={c} />
              </svg>
              {t}
            </span>
          ))}
        </div>
      </div>

      <div ref={rolagem} className="-mx-1 overflow-x-auto px-1">
      <svg viewBox={`0 0 ${L} ${A}`} className="h-auto w-full min-w-[480px]" role="img" aria-label="Venda e custo das obras concluídas, por mês de conclusão" onMouseLeave={() => setFoco(null)}>
        {linhas.map((v) => (
          <g key={v}>
            <line x1={M.esq} x2={L - M.dir} y1={y(v)} y2={y(v)} stroke={v === 0 ? "#94a3b8" : "#e2e8f0"} strokeWidth={1} />
            <text x={M.esq - 6} y={y(v) + 4} textAnchor="end" fontSize={11} fill="#64748b">
              {v >= 1000 ? `${(v / 1000).toLocaleString("pt-PT")} mil` : v.toLocaleString("pt-PT")}
            </text>
          </g>
        ))}
        {meses.map((m, i) => {
          const x0 = M.esq + i * coluna;
          const xc = x0 + coluna / 2;
          return (
            <g key={m.chave}>
              {foco === i && <rect x={x0 + 2} y={M.topo} width={coluna - 4} height={alturaPlot} rx={4} fill="#f1f5f9" />}
              <path d={barra(xc - wBarra - 1, y(m.venda), wBarra, y(0) - y(m.venda))} fill={COR_VENDA} />
              <path d={barra(xc + 1, y(m.custo), wBarra, y(0) - y(m.custo))} fill={COR_CUSTO} />
              <text x={xc} y={A - 10} textAnchor="middle" fontSize={11} fill={foco === i ? "#0f172a" : "#64748b"} fontWeight={foco === i ? 600 : 400}>
                {m.rotulo}
              </text>
              {/* Área de toque maior do que as barras. */}
              <rect
                x={x0}
                y={M.topo}
                width={coluna}
                height={alturaPlot + M.base}
                fill="transparent"
                tabIndex={0}
                aria-label={`${m.rotuloLongo}: venda ${formatarEuro(m.venda)}, custo ${formatarEuro(m.custo)}`}
                className="outline-none"
                onMouseEnter={() => setFoco(i)}
                onFocus={() => setFoco(i)}
                onBlur={() => setFoco(null)}
              />
            </g>
          );
        })}
      </svg>
      </div>

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-slate-600 hover:text-slate-900">Ver em tabela</summary>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-left text-slate-600">
              <th className="py-1 font-medium">Mês</th>
              <th className="py-1 text-right font-medium">Obras</th>
              <th className="py-1 text-right font-medium">Venda</th>
              <th className="py-1 text-right font-medium">Custo</th>
              <th className="py-1 text-right font-medium">Lucro</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {meses.map((m) => (
              <tr key={m.chave}>
                <td className="py-1">{m.rotuloLongo}</td>
                <td className="py-1 text-right">{m.obras}</td>
                <td className="py-1 text-right">{formatarEuro(m.venda)}</td>
                <td className="py-1 text-right">{formatarEuro(m.custo)}</td>
                <td className="py-1 text-right">{formatarEuro(Math.round((m.venda - m.custo) * 100) / 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
