import { Cartao, Td, Th, Tabela as TabelaUi, Vazio } from "@/components/ui";
import { alinhaDireita, formatarCelula, formatarValor, type Relatorio } from "./modelo";

/** Pré-visualização HTML de um relatório (mesmos dados do PDF/Excel). */
export function PreVisualizacao({ relatorio: r }: { relatorio: Relatorio }) {
  return (
    <div className="space-y-6">
      {r.resumo.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {r.resumo.map((x) => (
            <div key={x.rotulo} className={`rounded-lg border bg-white p-4 shadow-sm ${x.destaque ? "border-blue-200" : "border-slate-200"}`}>
              <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{x.rotulo}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{formatarValor(x.valor, x.tipo)}</p>
            </div>
          ))}
        </div>
      )}
      {r.seccoes.map((sec) => (
        <Cartao key={sec.titulo} titulo={sec.titulo}>
          {sec.linhas.length === 0 ? (
            <Vazio>{sec.vazio ?? "Sem registos."}</Vazio>
          ) : (
            <TabelaUi>
              <thead>
                <tr>
                  {sec.colunas.map((c) => (
                    <Th key={c.chave} direita={alinhaDireita(c.tipo)}>
                      {c.titulo}
                    </Th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sec.linhas.map((l, i) => (
                  <tr key={i}>
                    {sec.colunas.map((c) => (
                      <Td key={c.chave} direita={alinhaDireita(c.tipo)} className={c.tipo === "data" ? "whitespace-nowrap" : undefined}>
                        {formatarCelula(l[c.chave], c)}
                      </Td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {sec.totais && (
                <tfoot className="border-t-2 border-slate-300 font-semibold">
                  <tr>
                    {sec.colunas.map((c) => (
                      <Td key={c.chave} direita={alinhaDireita(c.tipo)}>
                        {sec.totais?.[c.chave] == null ? "" : formatarValor(sec.totais[c.chave], c.tipo)}
                      </Td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </TabelaUi>
          )}
        </Cartao>
      ))}
      {r.notas.length > 0 && (
        <ul className="list-inside list-disc text-sm text-slate-600">
          {r.notas.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
