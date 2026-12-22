import "server-only";
import type { criarClienteSupabase } from "@/lib/supabase/server";
import { buscarTodos } from "@/lib/supabase/paginar";
import { hojeISO, nomeParte } from "@/lib/formatos";
import { MAX_LINHAS, nomeFicheiro, somar, type Coluna, type Relatorio } from "@/features/relatorios/modelo";
import type { Parametros } from "@/features/relatorios/filtros";
import { z } from "zod";

type Cliente = Awaited<ReturnType<typeof criarClienteSupabase>>;

/** Acima disto, num dia, as horas de um funcionário ficam assinaladas. */
export const HORAS_DIA_ALERTA = 10;
const SEM_FUNCIONARIO = "sem";

export type FiltrosMaoObra = { mes: string; funcionario: string; obra: string };

const um = (p: Parametros, k: string) => {
  const v = p[k];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};
const uuidOuVazio = (v: string) => (z.uuid().safeParse(v).success ? v : "");

export function lerFiltrosMaoObra(p: Parametros): FiltrosMaoObra {
  const mes = um(p, "mes");
  const valido = /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) && Number(mes.slice(0, 4)) >= 2000 && Number(mes.slice(0, 4)) <= 2100;
  return { mes: valido ? mes : hojeISO().slice(0, 7), funcionario: uuidOuVazio(um(p, "funcionario")), obra: uuidOuVazio(um(p, "obra")) };
}

/** Dias do mês ("AAAA-MM-DD"), com o dia da semana (0 = domingo). */
export function diasDoMes(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return Array.from({ length: total }, (_, i) => {
    const d = new Date(Date.UTC(a, m - 1, i + 1));
    return { data: d.toISOString().slice(0, 10), dia: i + 1, semana: d.getUTCDay() };
  });
}

export const mesAnterior = (mes: string) => deslocarMes(mes, -1);
export const mesSeguinte = (mes: string) => deslocarMes(mes, 1);
function deslocarMes(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export type Lancamento = {
  id: string;
  data: string;
  funcionarioId: string;
  funcionario: string;
  obraId: string;
  obra: string;
  parte: string;
  descricao: string;
  horas: number;
  custo: number;
  venda: number;
};

export type LinhaFuncionario = {
  id: string;
  nome: string;
  arquivado: boolean;
  porDia: Map<string, number>;
  horas: number;
  custo: number;
  venda: number;
  diasTrabalhados: number;
  /** Dias com mais de HORAS_DIA_ALERTA horas. */
  diasExcesso: string[];
  /** Dias úteis (seg.–sex.) já passados sem horas registadas (só funcionários ativos). */
  diasUteisSemHoras: string[];
};

export async function dadosMaoObra(supabase: Cliente, f: FiltrosMaoObra) {
  const dias = diasDoMes(f.mes);
  const de = dias[0].data;
  const ate = dias[dias.length - 1].data;
  const hoje = hojeISO();

  const [lancR, funcR] = await Promise.all([
    buscarTodos((i, j) => {
      let q = supabase
        .from("v_obra_custos")
        .select("id, data, funcionario_id, funcionario_nome, obra_id, obra_codigo, obra_nome, parte_numero, parte_nome, descricao, horas, custo_total, venda_total")
        .eq("tipo", "mao_obra")
        .gte("data", de)
        .lte("data", ate);
      if (f.funcionario) q = q.eq("funcionario_id", f.funcionario);
      if (f.obra) q = q.eq("obra_id", f.obra);
      return q.order("data").order("id").range(i, j);
    }, MAX_LINHAS),
    buscarTodos((i, j) => supabase.from("funcionarios").select("id, nome, arquivado").order("nome").order("id").range(i, j), 10000),
  ]);

  const lancamentos: Lancamento[] = lancR.linhas.map((l) => ({
    id: l.id ?? "",
    data: l.data ?? "",
    funcionarioId: l.funcionario_id ?? SEM_FUNCIONARIO,
    funcionario: l.funcionario_nome ?? "Sem funcionário",
    obraId: l.obra_id ?? "",
    obra: `${l.obra_codigo ?? ""} · ${l.obra_nome ?? ""}`,
    parte: nomeParte(l.parte_numero, l.parte_nome),
    descricao: l.descricao ?? "",
    horas: Number(l.horas ?? 0),
    custo: Number(l.custo_total ?? 0),
    venda: Number(l.venda_total ?? 0),
  }));

  // Linhas da grelha: funcionários ativos (para ver quem não tem horas) e os que têm lançamentos.
  const linhas = new Map<string, LinhaFuncionario>();
  const nova = (id: string, nome: string, arquivado: boolean): LinhaFuncionario => ({
    id, nome, arquivado, porDia: new Map(), horas: 0, custo: 0, venda: 0, diasTrabalhados: 0, diasExcesso: [], diasUteisSemHoras: [],
  });
  if (!f.obra) {
    for (const fu of funcR.linhas) {
      if (fu.arquivado || (f.funcionario && fu.id !== f.funcionario)) continue;
      linhas.set(fu.id, nova(fu.id, fu.nome, false));
    }
  }
  const arquivados = new Set(funcR.linhas.filter((x) => x.arquivado).map((x) => x.id));
  for (const l of lancamentos) {
    let lf = linhas.get(l.funcionarioId);
    if (!lf) {
      lf = nova(l.funcionarioId, l.funcionario, arquivados.has(l.funcionarioId));
      linhas.set(l.funcionarioId, lf);
    }
    lf.porDia.set(l.data, cent(( lf.porDia.get(l.data) ?? 0) + l.horas));
    lf.horas += l.horas;
    lf.custo += l.custo;
    lf.venda += l.venda;
  }
  for (const lf of linhas.values()) {
    lf.horas = cent(lf.horas);
    lf.custo = cent(lf.custo);
    lf.venda = cent(lf.venda);
    lf.diasTrabalhados = lf.porDia.size;
    for (const d of dias) {
      const h = lf.porDia.get(d.data) ?? 0;
      if (h > HORAS_DIA_ALERTA) lf.diasExcesso.push(d.data);
      // Só faz sentido sem filtro de obra (com filtro, o funcionário pode ter estado noutra obra).
      if (!f.obra && !lf.arquivado && lf.id !== SEM_FUNCIONARIO && h === 0 && d.semana >= 1 && d.semana <= 5 && d.data < hoje) lf.diasUteisSemHoras.push(d.data);
    }
  }
  const funcionarios = [...linhas.values()].sort((a, b) =>
    a.id === SEM_FUNCIONARIO ? 1 : b.id === SEM_FUNCIONARIO ? -1 : a.nome.localeCompare(b.nome, "pt"),
  );

  // Totais por obra.
  const obras = new Map<string, { obra: string; horas: number; custo: number; venda: number; funcionarios: Set<string> }>();
  for (const l of lancamentos) {
    const o = obras.get(l.obraId) ?? { obra: l.obra, horas: 0, custo: 0, venda: 0, funcionarios: new Set<string>() };
    o.horas += l.horas;
    o.custo += l.custo;
    o.venda += l.venda;
    o.funcionarios.add(l.funcionarioId);
    obras.set(l.obraId, o);
  }
  const porObra = [...obras.entries()]
    .map(([id, o]) => ({ id, obra: o.obra, horas: cent(o.horas), custo: cent(o.custo), venda: cent(o.venda), funcionarios: o.funcionarios.size }))
    .sort((a, b) => b.horas - a.horas);

  const totalDia = new Map<string, number>();
  for (const l of lancamentos) totalDia.set(l.data, cent((totalDia.get(l.data) ?? 0) + l.horas));

  return {
    dias,
    hoje,
    lancamentos,
    funcionarios,
    porObra,
    totalDia,
    totais: {
      horas: cent(somar(lancamentos.map((l) => l.horas)) ?? 0),
      custo: cent(somar(lancamentos.map((l) => l.custo)) ?? 0),
      venda: cent(somar(lancamentos.map((l) => l.venda)) ?? 0),
    },
    truncado: lancR.truncado,
  };
}

const cent = (v: number) => Math.round(v * 100) / 100;
const col = (chave: string, titulo: string, tipo: Coluna["tipo"], largura: number): Coluna => ({ chave, titulo, tipo, largura });
const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const nomeMes = (mes: string) => `${NOMES_MES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;

/** Relatório para PDF / Excel: resumo, grelha funcionário × dia, por obra e lançamentos. */
export async function relatorioMaoObra(supabase: Cliente, f: FiltrosMaoObra): Promise<Relatorio> {
  const d = await dadosMaoObra(supabase, f);
  const [funcNome, obraNome] = await Promise.all([
    f.funcionario ? supabase.from("funcionarios").select("nome").eq("id", f.funcionario).maybeSingle() : null,
    f.obra ? supabase.from("obras").select("codigo, nome").eq("id", f.obra).maybeSingle() : null,
  ]);
  const grelha = d.funcionarios.map((fu) => {
    const linha: Record<string, string | number | null> = { funcionario: fu.nome };
    for (const dia of d.dias) linha[`d${dia.dia}`] = fu.porDia.get(dia.data) ?? null;
    linha.total = fu.horas;
    return linha;
  });
  const totaisGrelha: Record<string, string | number | null> = { funcionario: "Total" };
  for (const dia of d.dias) totaisGrelha[`d${dia.dia}`] = d.totalDia.get(dia.data) ?? null;
  totaisGrelha.total = d.totais.horas;
  const letra = ["D", "S", "T", "Q", "Q", "S", "S"];

  return {
    titulo: "Mão de obra",
    subtitulo: nomeMes(f.mes),
    filtros: [
      ...(funcNome?.data ? [{ rotulo: "Funcionário", valor: funcNome.data.nome }] : []),
      ...(obraNome?.data ? [{ rotulo: "Obra", valor: `${obraNome.data.codigo} · ${obraNome.data.nome}` }] : []),
    ],
    resumo: [
      { rotulo: "Horas", valor: d.totais.horas, tipo: "numero" },
      { rotulo: "Custo", valor: d.totais.custo, tipo: "euro" },
      { rotulo: "Venda", valor: d.totais.venda, tipo: "euro" },
    ],
    seccoes: [
      {
        titulo: "Por funcionário",
        colunas: [
          col("funcionario", "Funcionário", "texto", 28),
          col("horas", "Horas", "numero", 9),
          col("dias", "Dias c/ horas", "numero", 9),
          col("excesso", `Dias > ${HORAS_DIA_ALERTA} h`, "numero", 9),
          col("sem", "Dias úteis sem horas", "numero", 11),
          col("custo", "Custo", "euro", 12),
          col("venda", "Venda", "euro", 12),
        ],
        linhas: d.funcionarios.map((fu) => ({
          funcionario: fu.nome,
          horas: fu.horas,
          dias: fu.diasTrabalhados,
          excesso: fu.diasExcesso.length || null,
          sem: f.obra ? null : fu.diasUteisSemHoras.length || null,
          custo: fu.custo,
          venda: fu.venda,
        })),
        totais: { funcionario: "Total", horas: d.totais.horas, custo: d.totais.custo, venda: d.totais.venda },
        vazio: "Sem funcionários.",
      },
      {
        titulo: "Horas por dia",
        colunas: [
          col("funcionario", "Funcionário", "texto", 16),
          ...d.dias.map((dia) => ({ ...col(`d${dia.dia}`, `${dia.dia} ${letra[dia.semana]}`, "numero", 3), vazioEmBranco: true })),
          col("total", "Total", "numero", 5),
        ],
        linhas: grelha,
        totais: totaisGrelha,
        vazio: "Sem horas registadas.",
      },
      {
        titulo: "Por obra",
        colunas: [
          col("obra", "Obra", "texto", 34),
          col("funcionarios", "Funcionários", "numero", 10),
          col("horas", "Horas", "numero", 9),
          col("custo", "Custo", "euro", 12),
          col("venda", "Venda", "euro", 12),
        ],
        linhas: d.porObra,
        totais: { obra: "Total", horas: d.totais.horas, custo: d.totais.custo, venda: d.totais.venda },
        vazio: "Sem horas registadas.",
      },
      {
        titulo: "Lançamentos",
        colunas: [
          col("data", "Data", "data", 9),
          col("funcionario", "Funcionário", "texto", 20),
          col("obra", "Obra", "texto", 26),
          col("parte", "Parte", "texto", 16),
          col("horas", "Horas", "numero", 7),
          col("custo", "Custo", "euro", 10),
          col("venda", "Venda", "euro", 10),
        ],
        linhas: d.lancamentos,
        totais: { funcionario: "Total", horas: d.totais.horas, custo: d.totais.custo, venda: d.totais.venda },
        vazio: "Sem lançamentos.",
      },
    ],
    notas: [
      "Valores sem IVA. Lançamentos de mão de obra em dias são contados a 8 h por dia.",
      `Dias úteis sem horas: segunda a sexta já passados, sem contar feriados nem férias.`,
      ...(d.truncado ? [`Atenção: só são apresentadas as primeiras ${MAX_LINHAS} linhas.`] : []),
    ],
    ficheiro: nomeFicheiro("Mao_de_obra", f.mes),
    paisagem: true,
  };
}
