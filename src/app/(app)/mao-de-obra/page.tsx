import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { formatarData, formatarEuro, formatarNumero } from "@/lib/formatos";
import { Alerta, CabecalhoPagina, Campo, CampoSelecao, Cartao, Indicador, Tabela, Td, Th, classeBotao } from "@/components/ui";
import { MensagemOk } from "@/components/mensagem-ok";
import { paraQuery } from "@/features/relatorios/filtros";
import { BotoesExportar, FormularioFiltros } from "../relatorios/componentes";
import { HORAS_DIA_ALERTA, dadosMaoObra, lerFiltrosMaoObra, mesAnterior, mesSeguinte, nomeMes } from "@/features/mao-de-obra/dados";

export const metadata: Metadata = { title: "Mão de obra" };

const LETRA_DIA = ["D", "S", "T", "Q", "Q", "S", "S"];
const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
const listaDias = (datas: string[]) => datas.map((d) => Number(d.slice(8))).join(", ");

export default async function Pagina({ searchParams }: PageProps<"/mao-de-obra">) {
  const sp = await searchParams;
  const f = lerFiltrosMaoObra(sp);
  const { supabase } = await exigirSessao();
  const [d, funcionarios, obras] = await Promise.all([
    dadosMaoObra(supabase, f),
    buscarTodos((de, ate) => supabase.from("funcionarios").select("id, nome").order("nome").order("id").range(de, ate), 10000),
    buscarTodos((de, ate) => supabase.from("obras").select("id, codigo, nome").order("codigo", { ascending: false }).order("id").range(de, ate), 50000),
  ]);
  const query = paraQuery({ r: "mao_obra", ...f });
  const ligacaoMes = (mes: string) => `/mao-de-obra?${paraQuery({ ...f, mes })}`;
  const comAlertas = d.funcionarios.filter((x) => x.diasExcesso.length > 0 || x.diasUteisSemHoras.length > 0);
  const registarHoje = d.hoje.startsWith(f.mes) ? d.hoje : d.dias[0].data;

  return (
    <>
      <CabecalhoPagina
        titulo="Mão de obra"
        descricao="Onde esteve cada funcionário, dia a dia. Horas registadas nos custos das obras (1 dia = 8 h)."
        acoes={
          <>
            <Link href={`/mao-de-obra/registar?data=${registarHoje}`} className={classeBotao()}>
              Registar horas
            </Link>
            <BotoesExportar query={query} />
          </>
        }
      />
      <MensagemOk ok={sp.ok} />
      <div className="space-y-6">
        <FormularioFiltros>
          <Campo rotulo="Mês" nome="mes" type="month" defaultValue={f.mes} required />
          <CampoSelecao
            rotulo="Funcionário"
            nome="funcionario"
            vazio="Todos"
            opcoes={funcionarios.linhas.map((x) => ({ valor: x.id, texto: x.nome }))}
            defaultValue={f.funcionario}
            className="min-w-56"
          />
          <CampoSelecao
            rotulo="Obra"
            nome="obra"
            vazio="Todas"
            opcoes={obras.linhas.map((o) => ({ valor: o.id, texto: `${o.codigo} · ${o.nome}` }))}
            defaultValue={f.obra}
            className="min-w-56"
          />
        </FormularioFiltros>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={ligacaoMes(mesAnterior(f.mes))} className="text-sm font-medium text-blue-800 hover:underline">
            ← {nomeMes(mesAnterior(f.mes))}
          </Link>
          <h2 className="text-lg font-semibold text-slate-900 first-letter:uppercase">{nomeMes(f.mes)}</h2>
          <Link href={ligacaoMes(mesSeguinte(f.mes))} className="text-sm font-medium text-blue-800 hover:underline">
            {nomeMes(mesSeguinte(f.mes))} →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Indicador rotulo="Horas" valor={`${formatarNumero(d.totais.horas)} h`} icone="calendario" />
          <Indicador rotulo="Custo" valor={formatarEuro(d.totais.custo)} icone="euro" tom="ambar" />
          <Indicador rotulo="Venda" valor={formatarEuro(d.totais.venda)} icone="lucro" tom="verde" />
        </div>

        {d.truncado && <Alerta tipo="aviso">Há demasiados lançamentos: só são mostrados os primeiros. Restrinja os filtros.</Alerta>}

        {comAlertas.length > 0 && (
          <Cartao titulo="A verificar" tom="ambar">
            <ul className="space-y-1.5 text-sm text-slate-700">
              {comAlertas.map((x) => (
                <li key={x.id}>
                  <strong className="font-medium text-slate-900">{x.nome}</strong>
                  {x.diasUteisSemHoras.length > 0 && (
                    <>
                      {" "}— {x.diasUteisSemHoras.length} dia(s) útil(eis) sem horas (dia {listaDias(x.diasUteisSemHoras)})
                    </>
                  )}
                  {x.diasExcesso.length > 0 && (
                    <span className="text-red-700">
                      {" "}— mais de {HORAS_DIA_ALERTA} h no dia {listaDias(x.diasExcesso)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">Os dias úteis sem horas não contam feriados, férias nem faltas: confirme caso a caso.</p>
          </Cartao>
        )}

        <Cartao titulo="Horas por dia" tom="violeta">
          {d.funcionarios.length === 0 ? (
            <p className="text-sm text-slate-600">
              Sem funcionários nem horas neste período. Crie os funcionários em{" "}
              <Link href="/funcionarios" className="text-blue-800 hover:underline">
                Dados base › Funcionários
              </Link>
              .
            </p>
          ) : (
            <>
              <div className="relative overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full border-collapse text-xs tabular-nums">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th scope="col" className="sticky left-0 z-10 bg-slate-100 px-3 py-2 text-left text-sm font-semibold">
                        Funcionário
                      </th>
                      {d.dias.map((dia) => (
                        <th
                          key={dia.data}
                          scope="col"
                          className={cx("min-w-8 px-1 py-2 text-center font-medium", (dia.semana === 0 || dia.semana === 6) && "bg-slate-200/70", dia.data === d.hoje && "text-blue-800")}
                        >
                          <span className="block">{dia.dia}</span>
                          <span className="block font-normal text-slate-500">{LETRA_DIA[dia.semana]}</span>
                        </th>
                      ))}
                      <th scope="col" className="px-3 py-2 text-right text-sm font-semibold">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {d.funcionarios.map((fu) => (
                      <tr key={fu.id}>
                        <th scope="row" className="sticky left-0 z-10 bg-white px-3 py-1.5 text-left text-sm font-medium whitespace-nowrap text-slate-900">
                          {fu.nome}
                          {fu.arquivado && <span className="ml-1 text-xs font-normal text-slate-500">(arquivado)</span>}
                        </th>
                        {d.dias.map((dia) => {
                          const h = fu.porDia.get(dia.data);
                          const fimSemana = dia.semana === 0 || dia.semana === 6;
                          const falta = fu.diasUteisSemHoras.includes(dia.data);
                          return (
                            <td
                              key={dia.data}
                              title={`${fu.nome} · ${formatarData(dia.data)}${h ? ` · ${formatarNumero(h)} h` : falta ? " · sem horas" : ""}`}
                              className={cx(
                                "px-1 py-1.5 text-center",
                                fimSemana && "bg-slate-100/80",
                                h && h > HORAS_DIA_ALERTA ? "bg-red-100 font-semibold text-red-800" : h ? "bg-emerald-50 text-emerald-900" : falta ? "bg-amber-50 text-amber-700" : "text-slate-300",
                              )}
                            >
                              {h ? formatarNumero(h) : falta ? "·" : ""}
                            </td>
                          );
                        })}
                        <td className="px-3 py-1.5 text-right text-sm font-semibold text-slate-900">{formatarNumero(fu.horas)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-slate-300 bg-slate-50 font-semibold text-slate-900">
                      <th scope="row" className="sticky left-0 z-10 bg-slate-50 px-3 py-2 text-left text-sm">
                        Total
                      </th>
                      {d.dias.map((dia) => (
                        <td key={dia.data} className="px-1 py-2 text-center">
                          {d.totalDia.get(dia.data) ? formatarNumero(d.totalDia.get(dia.data)) : ""}
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right text-sm">{formatarNumero(d.totais.horas)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                <span><span aria-hidden="true" className="mr-1 inline-block size-3 rounded-sm bg-emerald-100 align-middle" />Com horas</span>
                <span><span aria-hidden="true" className="mr-1 inline-block size-3 rounded-sm bg-amber-100 align-middle" />Dia útil sem horas</span>
                <span><span aria-hidden="true" className="mr-1 inline-block size-3 rounded-sm bg-red-200 align-middle" />Mais de {HORAS_DIA_ALERTA} h</span>
                <span><span aria-hidden="true" className="mr-1 inline-block size-3 rounded-sm bg-slate-200 align-middle" />Fim de semana</span>
              </p>
            </>
          )}
        </Cartao>

        <div className="grid gap-6 xl:grid-cols-2">
          <Cartao titulo="Por funcionário" className="min-w-0">
            <Tabela>
              <thead>
                <tr>
                  <Th>Funcionário</Th>
                  <Th direita>Horas</Th>
                  <Th direita>Dias</Th>
                  <Th direita>Custo</Th>
                  <Th direita>Venda</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.funcionarios.map((fu) => (
                  <tr key={fu.id}>
                    <Td>
                      {fu.id === "sem" ? (
                        fu.nome
                      ) : (
                        <Link href={`/mao-de-obra?${paraQuery({ ...f, funcionario: fu.id })}`} className="font-medium text-blue-800 hover:underline">
                          {fu.nome}
                        </Link>
                      )}
                    </Td>
                    <Td direita>{formatarNumero(fu.horas)} h</Td>
                    <Td direita>{fu.diasTrabalhados}</Td>
                    <Td direita>{formatarEuro(fu.custo)}</Td>
                    <Td direita>{formatarEuro(fu.venda)}</Td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          </Cartao>
          <Cartao titulo="Por obra" tom="verde" className="min-w-0">
            {d.porObra.length === 0 ? (
              <p className="text-sm text-slate-600">Sem horas neste período.</p>
            ) : (
              <Tabela>
                <thead>
                  <tr>
                    <Th>Obra</Th>
                    <Th direita>Funcionários</Th>
                    <Th direita>Horas</Th>
                    <Th direita>Custo</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {d.porObra.map((o) => (
                    <tr key={o.id}>
                      <Td>
                        <Link href={`/obras/${o.id}#custos`} className="font-medium text-blue-800 hover:underline">
                          {o.obra}
                        </Link>
                      </Td>
                      <Td direita>{o.funcionarios}</Td>
                      <Td direita>{formatarNumero(o.horas)} h</Td>
                      <Td direita>{formatarEuro(o.custo)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Tabela>
            )}
          </Cartao>
        </div>

        <Cartao titulo={`Lançamentos (${d.lancamentos.length})`} tom="cinza">
          {d.lancamentos.length === 0 ? (
            <p className="text-sm text-slate-600">Sem lançamentos de mão de obra neste período.</p>
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <Th>Data</Th>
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
                {d.lancamentos.map((l) => (
                  <tr key={l.id}>
                    <Td className="whitespace-nowrap">{formatarData(l.data)}</Td>
                    <Td>{l.funcionario}</Td>
                    <Td>{l.obra}</Td>
                    <Td className="text-slate-600">{l.parte}</Td>
                    <Td direita>{formatarNumero(l.horas)}</Td>
                    <Td direita>{formatarEuro(l.custo)}</Td>
                    <Td direita>
                      <Link href={`/obras/${l.obraId}/custos/${l.id}`} className="font-medium text-blue-800 hover:underline">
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
