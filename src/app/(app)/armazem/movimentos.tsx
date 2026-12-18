import Link from "next/link";
import { formatarData, formatarEuro, formatarNumero } from "@/lib/formatos";
import { BotaoAnular } from "@/components/botao-acao";
import { Distintivo, Tabela, Td, Th } from "@/components/ui";
import type { Database } from "@/lib/database.types";
import { anularMovimento } from "./acoes";

type Movimento = Database["public"]["Views"]["v_sobras"]["Row"];

/** Entradas por devolução de obras e saídas do armazém (atribuições a obras, devoluções ao fornecedor e outras saídas). */
export function TabelaMovimentos({ movimentos, voltar, comArtigo }: { movimentos: Movimento[]; voltar: string; comArtigo: boolean }) {
  return (
    <Tabela>
      <thead>
        <tr>
          <Th>Data</Th>
          {comArtigo && <Th>Artigo</Th>}
          <Th>Movimento</Th>
          <Th direita>Qtd.</Th>
          <Th direita>Custo</Th>
          <Th />
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {movimentos.map((m) => (
          <tr key={m.id}>
            <Td className="whitespace-nowrap">{formatarData(m.data)}</Td>
            {comArtigo && (
              <Td>
                <Link href={`/armazem/${m.artigo_id}`} className="text-blue-800 hover:underline">
                  {m.artigo_codigo}
                </Link>{" "}
                · {m.artigo_descricao}
              </Td>
            )}
            <Td>
              {m.para_armazem ? (
                <>
                  <Distintivo cor="verde">Entrada</Distintivo> devolvido da obra{" "}
                  <Link href={`/obras/${m.origem_obra_id}`} className="text-blue-800 hover:underline">
                    {m.origem_obra_codigo}
                  </Link>
                </>
              ) : m.destino_obra_id ? (
                <>
                  <Distintivo cor="azul">Saída</Distintivo> para a obra{" "}
                  <Link href={`/obras/${m.destino_obra_id}`} className="text-blue-800 hover:underline">
                    {m.destino_obra_codigo} · {m.destino_obra_nome}
                  </Link>
                </>
              ) : m.devolucao ? (
                <>
                  <Distintivo cor="vermelho">Devolução</Distintivo> a{" "}
                  <Link href={`/devolucoes/${m.id}`} className="text-blue-800 hover:underline">
                    {m.fornecedor_nome}
                  </Link>
                  {m.documento ? ` · NC ${m.documento}` : " · nota de crédito por receber"}
                </>
              ) : (
                <>
                  <Distintivo cor="amarelo">Outra saída</Distintivo>
                </>
              )}
              {m.motivo && <span className="block text-slate-500">{m.motivo}</span>}
            </Td>
            <Td direita className="whitespace-nowrap">
              {m.para_armazem ? "+" : "−"}
              {formatarNumero(m.quantidade)} {m.artigo_unidade}
            </Td>
            <Td direita>{formatarEuro(m.custo_total)}</Td>
            <Td direita>
              <BotaoAnular
                acao={anularMovimento.bind(null, m.id!, voltar)}
                mensagem={
                  m.para_armazem
                    ? "Anular esta devolução? O material volta a contar na obra."
                    : "Anular esta saída? O material volta ao armazém."
                }
              />
            </Td>
          </tr>
        ))}
      </tbody>
    </Tabela>
  );
}
