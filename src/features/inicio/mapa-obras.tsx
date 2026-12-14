"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CONCELHOS_VISEU, MAPA_VISEU_VIEWBOX } from "@/features/mapa/viseu";
import { formatarEuro } from "@/lib/formatos";

export type ObraMapa = {
  id: string;
  codigo: string;
  nome: string;
  concelho: string | null;
  grupo: "em_curso" | "orcamento" | "concluida";
  lucro: number;
};

const FILTROS = [
  { valor: "em_curso", texto: "Em curso" },
  { valor: "orcamento", texto: "Orçamentos" },
  { valor: "concluida", texto: "Concluídas (12 meses)" },
  { valor: "todas", texto: "Todas" },
] as const;
type Filtro = (typeof FILTROS)[number]["valor"];

// Escala sequencial (um só tom, claro → escuro). 0 obras = neutro.
const ESCALA = [
  { min: 1, max: 1, cor: "#bfdbfe", texto: "1" },
  { min: 2, max: 2, cor: "#60a5fa", texto: "2" },
  { min: 3, max: 4, cor: "#2563eb", texto: "3–4" },
  { min: 5, max: Infinity, cor: "#1e3a8a", texto: "5+" },
];
const corDe = (n: number) => (n === 0 ? "#f1f5f9" : (ESCALA.find((e) => n >= e.min && n <= e.max)?.cor ?? "#1e3a8a"));

export function MapaObras({ obras }: { obras: ObraMapa[] }) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<Filtro>("em_curso");
  const [foco, setFoco] = useState<string | null>(null);

  const visiveis = useMemo(() => (filtro === "todas" ? obras : obras.filter((o) => o.grupo === filtro)), [obras, filtro]);
  const porConcelho = useMemo(() => {
    const m = new Map<string, ObraMapa[]>();
    for (const o of visiveis) if (o.concelho) m.set(o.concelho, [...(m.get(o.concelho) ?? []), o]);
    return m;
  }, [visiveis]);
  const semConcelho = visiveis.filter((o) => !o.concelho).length;
  const ranking = CONCELHOS_VISEU.filter((c) => porConcelho.has(c.dico)).sort(
    (a, b) => porConcelho.get(b.dico)!.length - porConcelho.get(a.dico)!.length || a.nome.localeCompare(b.nome, "pt"),
  );
  const focado = CONCELHOS_VISEU.find((c) => c.dico === foco);
  const obrasFoco = foco ? (porConcelho.get(foco) ?? []) : [];
  const abrir = (dico: string) => router.push(`/obras?concelho=${dico}`);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Obras a mostrar no mapa">
        {FILTROS.map((f) => (
          <button
            key={f.valor}
            type="button"
            aria-pressed={filtro === f.valor}
            onClick={() => setFiltro(f.valor)}
            className={
              "rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset transition-colors " +
              (filtro === f.valor ? "bg-blue-600 text-white ring-blue-600" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50")
            }
          >
            {f.texto}
          </button>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <svg viewBox={MAPA_VISEU_VIEWBOX} className="h-auto w-full max-w-xl" role="img" aria-label="Mapa do distrito de Viseu com o número de obras por concelho">
          {CONCELHOS_VISEU.map((c) => {
            const n = porConcelho.get(c.dico)?.length ?? 0;
            const ativo = foco === c.dico;
            return (
              <path
                key={c.dico}
                d={c.d}
                fill={corDe(n)}
                stroke={ativo ? "#0f172a" : "#ffffff"}
                strokeWidth={ativo ? 5 : 2.5}
                strokeLinejoin="round"
                tabIndex={0}
                role="link"
                aria-label={`${c.nome}: ${n} obra(s). Abrir lista.`}
                className="cursor-pointer outline-none transition-[fill] hover:opacity-90"
                onMouseEnter={() => setFoco(c.dico)}
                onFocus={() => setFoco(c.dico)}
                onMouseLeave={() => setFoco((f) => (f === c.dico ? null : f))}
                onClick={() => abrir(c.dico)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    abrir(c.dico);
                  }
                }}
              />
            );
          })}
          {/* O concelho em foco é redesenhado por cima, para o contorno não ficar tapado. */}
          {focado && <path d={focado.d} fill="none" stroke="#0f172a" strokeWidth={5} strokeLinejoin="round" pointerEvents="none" />}
          {CONCELHOS_VISEU.filter((c) => porConcelho.has(c.dico)).map((c) => {
            const n = porConcelho.get(c.dico)!.length;
            return (
              <g key={c.dico} pointerEvents="none" aria-hidden="true">
                <circle cx={c.x} cy={c.y} r={27} fill="#ffffff" stroke="#1e3a8a" strokeWidth={3} />
                <text x={c.x} y={c.y + 10} textAnchor="middle" fontSize={28} fontWeight={700} fill="#0f172a">
                  {n}
                </text>
                <text x={c.x} y={c.y + 58} textAnchor="middle" fontSize={24} fontWeight={600} fill="#0f172a" stroke="#ffffff" strokeWidth={6} paintOrder="stroke">
                  {c.nome}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="space-y-4 text-sm">
          <div className="min-h-28 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 ring-inset" aria-live="polite">
            {focado ? (
              <>
                <p className="font-semibold text-slate-900">
                  {focado.nome} · {obrasFoco.length} obra(s)
                </p>
                <ul className="mt-1 space-y-0.5 text-slate-700">
                  {obrasFoco.slice(0, 5).map((o) => (
                    <li key={o.id} className="flex justify-between gap-3">
                      <span className="truncate">
                        {o.codigo} · {o.nome}
                      </span>
                      <span className={"shrink-0 tabular-nums " + (o.lucro < 0 ? "text-red-700" : "text-slate-700")}>{formatarEuro(o.lucro)}</span>
                    </li>
                  ))}
                  {obrasFoco.length > 5 && <li className="text-slate-500">e mais {obrasFoco.length - 5}…</li>}
                  {obrasFoco.length === 0 && <li className="text-slate-500">Sem obras neste filtro.</li>}
                </ul>
              </>
            ) : (
              <p className="text-slate-500">Passe o rato (ou use Tab) sobre um concelho para ver as obras. Clique para abrir a lista.</p>
            )}
          </div>

          <div>
            <p className="mb-1 font-medium text-slate-700">Concelhos com obras</p>
            {ranking.length === 0 ? (
              <p className="text-slate-500">Nenhuma obra neste filtro.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {ranking.map((c) => (
                  <li key={c.dico}>
                    <Link href={`/obras?concelho=${c.dico}`} className="flex items-center justify-between py-1.5 hover:text-blue-700" onMouseEnter={() => setFoco(c.dico)}>
                      <span>{c.nome}</span>
                      <span className="font-semibold tabular-nums">{porConcelho.get(c.dico)!.length}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {semConcelho > 0 && (
              <Link href="/obras?concelho=sem" className="mt-2 block text-amber-700 hover:underline">
                {semConcelho} obra(s) sem concelho: indicar na obra
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600" aria-label="Legenda">
            <span>Obras:</span>
            <span className="flex items-center gap-1">
              <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
                <rect width="10" height="10" rx="2" fill="#f1f5f9" stroke="#cbd5e1" />
              </svg>
              0
            </span>
            {ESCALA.map((e) => (
              <span key={e.texto} className="flex items-center gap-1">
                <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
                  <rect width="10" height="10" rx="2" fill={e.cor} />
                </svg>
                {e.texto}
              </span>
            ))}
          </div>
          <p className="text-xs text-slate-400">Limites: CAOP © Direção-Geral do Território (CC BY 4.0).</p>
        </div>
      </div>
    </div>
  );
}
