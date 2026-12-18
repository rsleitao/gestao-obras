import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { idValido } from "@/lib/validacao";
import {
  ESTADOS_OBRA,
  TIPOS_CUSTO,
  formatarData,
  formatarEuro,
  formatarNumero,
  formatarPercentagem,
  formatarPreco,
} from "@/lib/formatos";
import { MensagemOk } from "@/components/mensagem-ok";
import { BotaoConfirmar } from "@/components/botoes-formulario";
import { Alerta, CabecalhoPagina, Cartao, Distintivo, Indicador, LinkBotao, Tabela, Td, Th, Vazio } from "@/components/ui";
import { anularSobra, eliminarCusto, guardarPrecos } from "../acoes";
import { CorLucro } from "../componentes";
import { BotaoAnular } from "@/components/botao-acao";
import { TabelaMateriais, type LinhaMaterial } from "./precos";

export const metadata: Metadata = { title: "Obra" };

const n = (v: number | null | undefined) => v ?? 0;

export default async function Pagina({ params, searchParams }: PageProps<"/obras/[id]">) {
  const { id } = await params;
  const { ok } = await searchParams;
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();

  const [resumoR, obraR, materiaisR, custosR, sobrasR] = await Promise.all([
    supabase.from("v_obras_resumo").select("*").eq("id", id).maybeSingle(),
    supabase.from("obras").select("morada, localidade, notas").eq("id", id).maybeSingle(),
    buscarTodos((de, ate) => supabase.from("v_materiais").select("*").eq("obra_id", id).order("criado_em").order("id").range(de, ate), 20000),
    buscarTodos((de, ate) => supabase.from("obra_custos").select("*").eq("obra_id", id).order("data").order("id").range(de, ate), 20000),
    supabase.from("v_sobras").select("*").or(`origem_obra_id.eq.${id},destino_obra_id.eq.${id}`).order("data"),
  ]);
  if (resumoR.error || obraR.error || sobrasR.error) {
    throw new Error("Erro ao carregar a obra.");
  }
  const r = resumoR.data;
  if (!r || !obraR.data) notFound();
  const estado = ESTADOS_OBRA[r.estado ?? "em_curso"];

  const linhas: LinhaMaterial[] = materiaisR.linhas.map((m) => ({
    id: m.id!,
    codigo: m.artigo_codigo ?? "",
    artigo: m.artigo_descricao ?? "",
    data: m.compra_data ?? "",
    unidade: m.artigo_unidade ?? "",
    origem: m.origem_armazem ? "Armazém" : m.origem_material_id ? `Sobra de ${m.origem_obra_codigo}` : (m.fornecedor_nome ?? "—"),
    origemDetalhe: m.origem_armazem
      ? `Do armazém · comprado a ${m.fornecedor_nome ?? "—"} · ${m.compra_documento ?? "sem nº de documento"}`
      : m.origem_material_id
        ? `Sobra da obra ${m.origem_obra_codigo}`
        : `${m.fornecedor_nome ?? "—"} · ${m.compra_documento ?? "sem nº de documento"} · ${formatarData(m.compra_data)}`,
    origemHref: m.origem_armazem
      ? `/armazem/${m.artigo_id}`
      : m.origem_material_id
        ? `/obras/${m.origem_obra_id}`
        : m.compra_id
          ? `/compras/${m.compra_id}`
          : null,
    quantidade: n(m.quantidade),
    sobras: n(m.quantidade_sobras),
    usada: n(m.quantidade_usada),
    custoUnitario: n(m.custo_efetivo_unitario),
    precoVenda: m.preco_venda_unitario,
    custoTotal: n(m.custo_total),
    vendaTotal: n(m.venda_total),
    transferido: m.origem_material_id != null,
    fornecedorId: m.fornecedor_id,
    fornecedorNome: m.fornecedor_nome ?? "—",
  }));

  const custos = custosR.linhas;
  const idsFornecedores = [...new Set(custos.map((c) => c.fornecedor_id).filter((v): v is string => v != null))];
  const nomesFornecedores = new Map<string, string>();
  if (idsFornecedores.length > 0) {
    const { data, error } = await supabase.from("fornecedores").select("id, nome").in("id", idsFornecedores);
    if (error) throw new Error("Erro ao carregar fornecedores.");
    for (const f of data) nomesFornecedores.set(f.id, f.nome);
  }
  const sobrasSaida = sobrasR.data.filter((s) => s.origem_obra_id === id);
  // Entradas vindas de outras obras (as do armazém já aparecem no material).
  const sobrasEntrada = sobrasR.data.filter((s) => s.destino_obra_id === id && !s.origem_armazem);

  return (
    <>
      <CabecalhoPagina
        titulo={`${r.codigo} · ${r.nome}`}
        descricao={
          <span className="flex flex-wrap items-center gap-2">
            <Distintivo cor={estado.cor}>{estado.texto}</Distintivo>
            {r.arquivado && <Distintivo>Arquivada</Distintivo>}
            <Link href={`/clientes/${r.cliente_id}`} className="hover:underline">
              {r.cliente_nome}
            </Link>
            {(obraR.data.morada || obraR.data.localidade || r.concelho_nome) && (
              <span>
                ·{" "}
                {[obraR.data.morada, obraR.data.localidade, r.concelho_nome !== obraR.data.localidade ? r.concelho_nome : null]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            )}
            {r.data_inicio && (
              <span>
                · {formatarData(r.data_inicio)}
                {r.data_fim && ` a ${formatarData(r.data_fim)}`}
              </span>
            )}
          </span>
        }
        acoes={
          <>
            <LinkBotao variante="secundario" href={`/obras/${id}/editar`}>
              Editar obra
            </LinkBotao>
            {!r.arquivado && (
              <LinkBotao variante="secundario" href={`/armazem?obra=${id}`}>
                Material do armazém
              </LinkBotao>
            )}
            {!r.arquivado && <LinkBotao href={`/compras/nova?obra=${id}`}>Registar compra</LinkBotao>}
          </>
        }
      />
      <MensagemOk ok={ok} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador
          rotulo="Custo"
          icone="compras"
          tom="ambar"
          valor={formatarEuro(r.custo_total)}
          detalhe={`Material ${formatarEuro(r.custo_materiais)} · outros ${formatarEuro(r.custo_outros)}`}
        />
        <Indicador
          rotulo="Venda"
          icone="euro"
          tom="azul"
          valor={formatarEuro(r.venda_total)}
          detalhe={`Material ${formatarEuro(r.venda_materiais)} · outros ${formatarEuro(r.venda_outros)}`}
        />
        <Indicador
          rotulo="Lucro"
          icone="lucro"
          tom={n(r.lucro) < 0 ? "vermelho" : "verde"}
          valor={<CorLucro valor={r.lucro}>{formatarEuro(r.lucro)}</CorLucro>}
        />
        <Indicador rotulo="Margem" icone="margem" tom="violeta" valor={formatarPercentagem(r.margem_pct)} />
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="font-medium text-slate-700">Exportar</span>
        <span className="text-slate-600">
          Relatório interno:{" "}
          <a href={`/relatorios/exportar?r=obra&id=${id}&formato=pdf`} download className="font-medium text-blue-800 hover:underline">
            PDF
          </a>{" "}
          ·{" "}
          <a href={`/relatorios/exportar?r=obra&id=${id}&formato=xlsx`} download className="font-medium text-blue-800 hover:underline">
            Excel
          </a>
        </span>
        <span className="text-slate-600">
          Lista de material:{" "}
          <a href={`/relatorios/exportar?r=obra&id=${id}&variante=material&formato=pdf`} download className="font-medium text-blue-800 hover:underline">
            PDF
          </a>{" "}
          ·{" "}
          <a href={`/relatorios/exportar?r=obra&id=${id}&variante=material&formato=xlsx`} download className="font-medium text-blue-800 hover:underline">
            Excel
          </a>
        </span>
        <span className="text-slate-600">
          Discriminação para o cliente:{" "}
          <a href={`/relatorios/exportar?r=obra&id=${id}&variante=cliente&formato=pdf`} download className="font-medium text-blue-800 hover:underline">
            PDF
          </a>{" "}
          ·{" "}
          <a href={`/relatorios/exportar?r=obra&id=${id}&variante=cliente&formato=xlsx`} download className="font-medium text-blue-800 hover:underline">
            Excel
          </a>
        </span>
      </div>

      {n(r.linhas_sem_preco) > 0 && (
        <div className="mb-6">
          <Alerta tipo="aviso">
            Há {r.linhas_sem_preco} linha(s) sem preço de venda: o lucro apresentado está incompleto.
          </Alerta>
        </div>
      )}

      <div className="space-y-6">
        <Cartao
          titulo={`Material · custo ${formatarEuro(r.custo_materiais)} · venda ${formatarEuro(r.venda_materiais)}`}
          acoes={
            !r.arquivado && (
              <span className="flex gap-4">
                <Link href={`/armazem?obra=${id}`} className="text-sm font-medium text-blue-800 hover:underline">
                  + Do armazém
                </Link>
                <Link href={`/compras/nova?obra=${id}`} className="text-sm font-medium text-blue-800 hover:underline">
                  + Registar compra
                </Link>
              </span>
            )
          }
        >
          {linhas.length === 0 ? (
            <Vazio>Ainda não há material nesta obra. O material entra através das compras ou do armazém.</Vazio>
          ) : (
            <TabelaMateriais obraId={id} linhas={linhas} acao={guardarPrecos.bind(null, id)} />
          )}
        </Cartao>

        <div id="custos">
          <Cartao
            tom="ciano"
            titulo={`Mão de obra, deslocações e outros · custo ${formatarEuro(r.custo_outros)} · venda ${formatarEuro(r.venda_outros)}`}
            acoes={
              !r.arquivado && (
                <Link href={`/obras/${id}/custos/novo`} className="text-sm font-medium text-blue-800 hover:underline">
                  + Adicionar
                </Link>
              )
            }
          >
            {custos.length === 0 ? (
              <Vazio>Sem custos registados.</Vazio>
            ) : (
              <Tabela>
                <thead>
                  <tr>
                    <Th>Data</Th>
                    <Th>Tipo</Th>
                    <Th>Descrição</Th>
                    <Th direita>Qtd.</Th>
                    <Th direita>Custo un.</Th>
                    <Th direita>Venda un.</Th>
                    <Th direita>Custo</Th>
                    <Th direita>Venda</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {custos.map((c) => (
                    <tr key={c.id} className={c.preco_venda_unitario == null ? "bg-amber-50/60" : undefined}>
                      <Td className="whitespace-nowrap">{formatarData(c.data)}</Td>
                      <Td>{TIPOS_CUSTO[c.tipo]}</Td>
                      <Td>
                        <Link href={`/obras/${id}/custos/${c.id}`} className="text-blue-800 hover:underline">
                          {c.descricao}
                        </Link>
                        {c.fornecedor_id && (
                          <span className="block text-slate-500">{nomesFornecedores.get(c.fornecedor_id)}</span>
                        )}
                      </Td>
                      <Td direita>
                        {formatarNumero(c.quantidade)} {c.unidade}
                      </Td>
                      <Td direita>{formatarPreco(c.custo_unitario)}</Td>
                      <Td direita>{formatarPreco(c.preco_venda_unitario)}</Td>
                      <Td direita>{formatarEuro(Math.round(c.quantidade * c.custo_unitario * 100) / 100)}</Td>
                      <Td direita>{formatarEuro(Math.round(c.quantidade * (c.preco_venda_unitario ?? 0) * 100) / 100)}</Td>
                      <Td direita>
                        <form action={eliminarCusto.bind(null, id, c.id)}>
                          <BotaoConfirmar variante="secundario" mensagem={`Eliminar "${c.descricao}"?`}>
                            Eliminar
                          </BotaoConfirmar>
                        </form>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Tabela>
            )}
          </Cartao>
        </div>

        <div id="sobras">
          <Cartao tom="ambar" titulo="Sobras e devoluções (informação interna)">
            {sobrasSaida.length === 0 && sobrasEntrada.length === 0 ? (
              <Vazio>
                Sem sobras registadas. Use “Sobra” numa linha de material para registar o que não foi usado (pode voltar ao armazém) ou
                “Devolver” para o que voltou ao fornecedor.
              </Vazio>
            ) : (
              <div className="space-y-4">
                {sobrasSaida.length > 0 && (
                  <Tabela>
                    <thead>
                      <tr>
                        <Th>Data</Th>
                        <Th>Artigo</Th>
                        <Th direita>Qtd.</Th>
                        <Th direita>Custo</Th>
                        <Th>Destino</Th>
                        <Th />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sobrasSaida.map((s) => (
                        <tr key={s.id}>
                          <Td className="whitespace-nowrap">{formatarData(s.data)}</Td>
                          <Td>
                            {s.artigo_codigo} · {s.artigo_descricao}
                          </Td>
                          <Td direita>
                            {formatarNumero(s.quantidade)} {s.artigo_unidade}
                          </Td>
                          <Td direita>{formatarEuro(s.custo_total)}</Td>
                          <Td>
                            {s.para_armazem ? (
                              <Link href={`/armazem/${s.artigo_id}`} className="text-blue-800 hover:underline">
                                → Armazém
                              </Link>
                            ) : s.destino_obra_id ? (
                              <Link href={`/obras/${s.destino_obra_id}`} className="text-blue-800 hover:underline">
                                → Obra {s.destino_obra_codigo}
                              </Link>
                            ) : s.devolucao ? (
                              <>
                                <Link href={`/devolucoes/${s.id}`} className="text-blue-800 hover:underline">
                                  Devolvido a {s.fornecedor_nome}
                                </Link>
                                {" · "}
                                {s.documento ? `NC ${s.documento}` : <Distintivo cor="amarelo">Nota de crédito por receber</Distintivo>}
                                {` · creditado ${formatarEuro(s.valor_recuperado_total)}`}
                              </>
                            ) : (
                              <>
                                Outra saída
                                {n(s.valor_recuperado_total) > 0 && ` · recuperado ${formatarEuro(s.valor_recuperado_total)}`}
                              </>
                            )}
                            {s.motivo && <span className="block text-slate-500">{s.motivo}</span>}
                          </Td>
                          <Td direita>
                            <BotaoAnular
                              acao={anularSobra.bind(null, id, s.id!)}
                              mensagem={
                                s.devolucao
                                  ? "Anular esta devolução ao fornecedor? A quantidade volta a contar como usada nesta obra."
                                  : "Anular esta sobra? A quantidade volta a contar como usada nesta obra."
                              }
                            />
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Tabela>
                )}
                {sobrasEntrada.length > 0 && (
                  <p className="text-sm text-slate-600">
                    Recebeu sobras de:{" "}
                    {sobrasEntrada.map((s, i) => (
                      <span key={s.id}>
                        {i > 0 && ", "}
                        <Link href={`/obras/${s.origem_obra_id}`} className="text-blue-800 hover:underline">
                          {s.origem_obra_codigo}
                        </Link>{" "}
                        ({formatarNumero(s.quantidade)} {s.artigo_unidade} {s.artigo_codigo})
                      </span>
                    ))}
                    .
                  </p>
                )}
                {n(r.custo_devolucoes) > 0 && (
                  <p className="text-sm text-slate-600">
                    Devolvido ao fornecedor: custo {formatarEuro(r.custo_devolucoes)}, creditado {formatarEuro(r.valor_creditado_devolucoes)}.
                    Não entra no custo da obra.
                  </p>
                )}
                {n(r.custo_outras_saidas) > 0 && (
                  <p className="text-sm text-slate-600">
                    Outras saídas: custo {formatarEuro(r.custo_outras_saidas)}, recuperado{" "}
                    {formatarEuro(r.valor_recuperado_outras_saidas)}. Não entram no lucro da obra.
                  </p>
                )}
              </div>
            )}
          </Cartao>
        </div>

        {obraR.data.notas && (
          <Cartao titulo="Notas">
            <p className="text-sm whitespace-pre-line text-slate-700">{obraR.data.notas}</p>
          </Cartao>
        )}
      </div>
    </>
  );
}
