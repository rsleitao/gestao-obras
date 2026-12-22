import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { formatarData, formatarEuro, formatarNumero, hojeISO, nomeParte } from "@/lib/formatos";
import { CabecalhoPagina, Cartao, Tabela, Td, Th } from "@/components/ui";
import { MensagemOk } from "@/components/mensagem-ok";
import { registarHoras } from "../acoes";
import { FormularioRegistoHoras } from "./formulario";

export const metadata: Metadata = { title: "Registar horas" };

export default async function Pagina({ searchParams }: PageProps<"/mao-de-obra/registar">) {
  const sp = await searchParams;
  const pedido = typeof sp.data === "string" ? sp.data : "";
  const data = /^\d{4}-\d{2}-\d{2}$/.test(pedido) && !Number.isNaN(Date.parse(pedido)) ? pedido : hojeISO();
  const obraPedida = typeof sp.obra === "string" ? sp.obra : "";
  const { supabase } = await exigirSessao();

  const [funcR, obrasR, partesR, diaR] = await Promise.all([
    buscarTodos((de, ate) => supabase.from("funcionarios").select("id, nome, funcao, custo_hora").eq("arquivado", false).order("nome").order("id").range(de, ate), 10000),
    buscarTodos(
      (de, ate) => supabase.from("obras").select("id, codigo, nome").eq("arquivado", false).order("codigo", { ascending: false }).order("id").range(de, ate),
      50000,
    ),
    buscarTodos((de, ate) => supabase.from("obra_partes").select("id, obra_id, numero, nome, cobrar").gt("numero", 0).order("obra_id").order("numero").order("id").range(de, ate), 50000),
    supabase
      .from("v_obra_custos")
      .select("id, obra_id, obra_codigo, obra_nome, parte_numero, parte_nome, funcionario_nome, descricao, horas, custo_total")
      .eq("tipo", "mao_obra")
      .eq("data", data)
      .order("funcionario_nome")
      .order("id"),
  ]);
  if (diaR.error) throw new Error("Erro ao carregar as horas do dia.");

  const partes: Record<string, { valor: string; texto: string }[]> = {};
  for (const p of partesR.linhas) (partes[p.obra_id] ??= []).push({ valor: p.id, texto: nomeParte(p.numero, p.nome) + (p.cobrar ? "" : " (não cobrado)") });
  const obras = obrasR.linhas.map((o) => ({ valor: o.id, texto: `${o.codigo} · ${o.nome}` }));
  const semCusto = funcR.linhas.filter((f) => f.custo_hora == null);
  const totalDia = diaR.data.reduce((t, l) => t + Number(l.horas ?? 0), 0);

  return (
    <>
      <CabecalhoPagina
        titulo="Registar horas"
        descricao="As horas de todos os funcionários num dia, de uma vez. Cada linha fica como um custo de mão de obra na obra."
        acoes={
          <Link href={`/mao-de-obra?mes=${data.slice(0, 7)}`} className="text-sm font-medium text-blue-800 hover:underline">
            Ver o mês
          </Link>
        }
      />
      <MensagemOk ok={sp.ok} />
      <div className="space-y-6">
        <Cartao>
          {funcR.linhas.length === 0 ? (
            <p className="text-sm text-slate-600">
              Ainda não há funcionários. Crie-os em{" "}
              <Link href="/funcionarios" className="text-blue-800 hover:underline">
                Dados base › Funcionários
              </Link>{" "}
              com o custo por hora.
            </p>
          ) : (
            <FormularioRegistoHoras
              acao={registarHoras}
              data={data}
              funcionarios={funcR.linhas.map((f) => ({ valor: f.id, texto: f.funcao ? `${f.nome} (${f.funcao})` : f.nome }))}
              obras={obras}
              partes={partes}
              obraInicial={obras.some((o) => o.valor === obraPedida) ? obraPedida : ""}
            />
          )}
          {semCusto.length > 0 && (
            <p className="mt-4 text-sm text-amber-800">
              Sem custo por hora (não é possível registar): {semCusto.map((f) => f.nome).join(", ")}.{" "}
              <Link href="/funcionarios" className="underline">
                Corrigir
              </Link>
            </p>
          )}
        </Cartao>

        <Cartao titulo={`Já registado em ${formatarData(data)} · ${formatarNumero(totalDia)} h`} tom="cinza">
          {diaR.data.length === 0 ? (
            <p className="text-sm text-slate-600">Nada registado neste dia.</p>
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <Th>Funcionário</Th>
                  <Th>Obra</Th>
                  <Th>Parte</Th>
                  <Th direita>Horas</Th>
                  <Th direita>Custo</Th>
                  <Th>
                    <span className="sr-only">Ações</span>
                  </Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {diaR.data.map((l) => (
                  <tr key={l.id}>
                    <Td>{l.funcionario_nome ?? l.descricao}</Td>
                    <Td>
                      {l.obra_codigo} · {l.obra_nome}
                    </Td>
                    <Td className="text-slate-600">{nomeParte(l.parte_numero, l.parte_nome)}</Td>
                    <Td direita>{formatarNumero(l.horas)}</Td>
                    <Td direita>{formatarEuro(l.custo_total)}</Td>
                    <Td direita>
                      <Link href={`/obras/${l.obra_id}/custos/${l.id}`} className="font-medium text-blue-800 hover:underline">
                        Editar
                      </Link>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          )}
        </Cartao>
      </div>
    </>
  );
}
