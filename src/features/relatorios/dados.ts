import "server-only";
import type { criarClienteSupabase } from "@/lib/supabase/server";
import { buscarTodos } from "@/lib/supabase/paginar";
import { ESTADOS_OBRA, TIPOS_CUSTO, formatarData, nomeParte } from "@/lib/formatos";
import { MAX_LINHAS, nomeFicheiro, somar, type Coluna, type Relatorio, type Valor } from "./modelo";
import type { FiltrosCompras, FiltrosObra, FiltrosObras, FiltrosPrecos } from "./filtros";

type Cliente = Awaited<ReturnType<typeof criarClienteSupabase>>;
type Linha = Record<string, Valor>;

const col = (chave: string, titulo: string, tipo: Coluna["tipo"], largura: number): Coluna => ({ chave, titulo, tipo, largura });
const NOTA_IVA = "Valores sem IVA.";
const notaTruncado = (truncado: boolean) =>
  truncado ? [`Atenção: só são apresentadas as primeiras ${MAX_LINHAS} linhas. Restrinja os filtros.`] : [];
const cent = (v: number) => Math.round(v * 100) / 100;
const periodo = (de: string, ate: string) =>
  de && ate ? `${formatarData(de)} a ${formatarData(ate)}` : de ? `desde ${formatarData(de)}` : ate ? `até ${formatarData(ate)}` : "";

async function nome(supabase: Cliente, tabela: "clientes" | "fornecedores", id: string) {
  if (!id) return "";
  const { data } = await supabase.from(tabela).select("nome").eq("id", id).maybeSingle();
  return data?.nome ?? "";
}

// =============================================================================
// Obra (interna ou para o cliente)
// =============================================================================

export async function relatorioObra(supabase: Cliente, f: FiltrosObra): Promise<Relatorio | null> {
  if (!f.id) return null;
  const [resumoR, obraR, materiaisR, custosR, sobrasR, partesR] = await Promise.all([
    supabase.from("v_obras_resumo").select("*").eq("id", f.id).maybeSingle(),
    supabase.from("obras").select("morada, localidade").eq("id", f.id).maybeSingle(),
    buscarTodos((de, ate) => supabase.from("v_materiais").select("*").eq("obra_id", f.id).order("artigo_codigo").order("id").range(de, ate), MAX_LINHAS),
    buscarTodos((de, ate) => supabase.from("v_obra_custos").select("*").eq("obra_id", f.id).order("data").order("id").range(de, ate), MAX_LINHAS),
    buscarTodos((de, ate) => supabase.from("v_sobras").select("*").eq("origem_obra_id", f.id).order("data").order("id").range(de, ate), MAX_LINHAS),
    supabase.from("v_obra_partes").select("*").eq("obra_id", f.id).order("numero"),
  ]);
  if (resumoR.error || obraR.error || partesR.error) throw new Error("Erro ao carregar a obra.");
  const partes = partesR.data;
  const comExtras = partes.length > 1;
  const r = resumoR.data;
  if (!r || !obraR.data) return null;
  const morada = [obraR.data.morada, obraR.data.localidade].filter(Boolean).join(", ");
  const truncado = materiaisR.truncado || custosR.truncado || sobrasR.truncado;

  if (f.variante === "material") {
    // Lista de material: tudo o que ficou na obra, somado por artigo, sem preços.
    const grupos = new Map<string, Linha & { quantidade: number }>();
    const soFornecedores = f.fornecedores.length > 0 ? new Set(f.fornecedores) : null;
    const nomesFornecedores = new Map<string, string>();
    for (const m of materiaisR.linhas) {
      const usada = m.quantidade_usada ?? 0;
      if (usada <= 0) continue;
      if (soFornecedores && !(m.fornecedor_id && soFornecedores.has(m.fornecedor_id))) continue;
      if (m.fornecedor_id) nomesFornecedores.set(m.fornecedor_id, m.fornecedor_nome ?? "");
      const chave = m.artigo_id ?? "";
      const g = grupos.get(chave) ?? { codigo: m.artigo_codigo, descricao: m.artigo_descricao, unidade: m.artigo_unidade, quantidade: 0 };
      g.quantidade = Math.round((g.quantidade + usada) * 1000) / 1000;
      grupos.set(chave, g);
    }
    const material = [...grupos.values()].sort((a, b) => String(a.descricao).localeCompare(String(b.descricao), "pt"));
    return {
      titulo: "Lista de material",
      subtitulo: `Obra ${r.codigo} · ${r.nome}`,
      filtros: [
        { rotulo: "Cliente", valor: r.cliente_nome ?? "" },
        ...(morada ? [{ rotulo: "Local", valor: morada }] : []),
        ...(r.data_inicio ? [{ rotulo: "Período", valor: periodo(r.data_inicio, r.data_fim ?? "") }] : []),
        ...(soFornecedores
          ? [{ rotulo: "Fornecedores", valor: [...nomesFornecedores.values()].sort((a, b) => a.localeCompare(b, "pt")).join(", ") || "—" }]
          : []),
      ],
      resumo: [{ rotulo: "Artigos diferentes", valor: material.length, tipo: "numero" }],
      seccoes: [
        {
          titulo: "Material aplicado",
          colunas: [
            col("codigo", "Código", "texto", 16),
            col("descricao", "Descrição", "texto", 56),
            col("quantidade", "Quantidade", "numero", 12),
            col("unidade", "Un.", "texto", 8),
          ],
          linhas: material,
          vazio: "Sem material.",
        },
      ],
      notas: ["Quantidades efetivamente aplicadas na obra (já descontadas as sobras).", ...notaTruncado(truncado)],
      ficheiro: nomeFicheiro("Lista-material", r.codigo),
    };
  }

  if (f.variante === "cliente") {
    // Agrupa lotes do mesmo artigo vendidos ao mesmo preço. Num extra não
    // cobrado mostra-se o custo (o que custou à empresa), não o preço de venda.
    const materialDe = (lotes: typeof materiaisR.linhas, aoCusto: boolean) => {
      const grupos = new Map<string, Linha & { quantidade: number }>();
      for (const m of lotes) {
        const usada = m.quantidade_usada ?? 0;
        if (usada <= 0) continue;
        const preco = aoCusto ? m.custo_efetivo_unitario : m.preco_venda_unitario;
        const chave = `${m.artigo_id}|${preco ?? ""}`;
        const g = grupos.get(chave) ?? { codigo: m.artigo_codigo, descricao: m.artigo_descricao, unidade: m.artigo_unidade, quantidade: 0, preco, total: null };
        g.quantidade = Math.round((g.quantidade + usada) * 1000) / 1000;
        grupos.set(chave, g);
      }
      return [...grupos.values()].map((g) => ({ ...g, total: g.preco == null ? null : cent(g.quantidade * Number(g.preco)) }));
    };
    const servicosDe = (custos: typeof custosR.linhas, aoCusto: boolean) =>
      custos.map((c) => {
        const preco = aoCusto ? c.custo_unitario : c.preco_venda_unitario;
        return {
          data: c.data,
          tipo: c.tipo ? TIPOS_CUSTO[c.tipo] : "",
          descricao: c.descricao,
          quantidade: c.quantidade,
          unidade: c.unidade,
          preco,
          total: preco == null ? null : cent((c.quantidade ?? 0) * preco),
        };
      });
    const colunasMaterial = [
      col("codigo", "Código", "texto", 12),
      col("descricao", "Descrição", "texto", 40),
      col("quantidade", "Qtd.", "numero", 9),
      col("unidade", "Un.", "texto", 6),
      col("preco", "Preço un.", "preco", 12),
      col("total", "Total", "euro", 13),
    ];
    const colunasServicos = [
      col("data", "Data", "data", 10),
      col("tipo", "Tipo", "texto", 14),
      col("descricao", "Descrição", "texto", 34),
      col("quantidade", "Qtd.", "numero", 8),
      col("unidade", "Un.", "texto", 7),
      col("preco", "Preço un.", "preco", 12),
      col("total", "Total", "euro", 13),
    ];
    const cabecalho = {
      titulo: "Discriminação de materiais e serviços",
      subtitulo: `Obra ${r.codigo} · ${r.nome}`,
      filtros: [
        { rotulo: "Cliente", valor: r.cliente_nome ?? "" },
        ...(morada ? [{ rotulo: "Local", valor: morada }] : []),
        ...(r.data_inicio ? [{ rotulo: "Período", valor: periodo(r.data_inicio, r.data_fim ?? "") }] : []),
      ],
      ficheiro: nomeFicheiro("Discriminacao", r.codigo),
    };

    if (!comExtras) {
      const material = materialDe(materiaisR.linhas, false);
      const servicos = servicosDe(custosR.linhas, false);
      const totalMaterial = somar(material.map((l) => l.total));
      const totalServicos = somar(servicos.map((l) => l.total));
      return {
        ...cabecalho,
        resumo: [
          { rotulo: "Materiais", valor: totalMaterial, tipo: "euro" },
          { rotulo: "Mão de obra e serviços", valor: totalServicos, tipo: "euro" },
          { rotulo: "Total (sem IVA)", valor: somar([totalMaterial, totalServicos]), tipo: "euro", destaque: true },
        ],
        seccoes: [
          { titulo: "Materiais", colunas: colunasMaterial, linhas: material, totais: { descricao: "Total materiais", total: totalMaterial }, vazio: "Sem materiais." },
          { titulo: "Mão de obra e serviços", colunas: colunasServicos, linhas: servicos, totais: { descricao: "Total serviços", total: totalServicos }, vazio: "Sem serviços." },
        ],
        notas: [NOTA_IVA, ...notaTruncado(truncado)],
      };
    }

    // Com extras: uma secção de material e outra de serviços por parte.
    const resumo: Relatorio["resumo"] = [];
    const seccoes: Relatorio["seccoes"] = [];
    const cobrados: number[] = [];
    let haNaoCobrados = false;
    for (const p of partes) {
      const aoCusto = !p.cobrar;
      const material = materialDe(materiaisR.linhas.filter((m) => m.parte_id === p.id), aoCusto);
      const servicos = servicosDe(custosR.linhas.filter((c) => c.parte_id === p.id), aoCusto);
      if (p.numero !== 0 && material.length === 0 && servicos.length === 0) continue;
      const nomeP = nomeParte(p.numero, p.nome);
      const totalMaterial = somar(material.map((l) => l.total));
      const totalServicos = somar(servicos.map((l) => l.total));
      const total = somar([totalMaterial, totalServicos]);
      const sufixo = aoCusto ? " — não cobrado (custo)" : "";
      if (aoCusto) haNaoCobrados = true;
      else cobrados.push(total);
      resumo.push({ rotulo: `${nomeP}${aoCusto ? " (não cobrado, custo)" : ""}`, valor: total, tipo: "euro" });
      if (material.length > 0 || p.numero === 0)
        seccoes.push({ titulo: `${nomeP} — Materiais${sufixo}`, colunas: colunasMaterial, linhas: material, totais: { descricao: "Total materiais", total: totalMaterial }, vazio: "Sem materiais." });
      if (servicos.length > 0 || p.numero === 0)
        seccoes.push({ titulo: `${nomeP} — Mão de obra e serviços${sufixo}`, colunas: colunasServicos, linhas: servicos, totais: { descricao: "Total serviços", total: totalServicos }, vazio: "Sem serviços." });
    }
    resumo.push({ rotulo: "Total a pagar (sem IVA)", valor: somar(cobrados), tipo: "euro", destaque: true });
    return {
      ...cabecalho,
      resumo,
      seccoes,
      notas: [
        NOTA_IVA,
        ...(haNaoCobrados ? ["Os extras não cobrados são apresentados ao custo, apenas para informação, e não entram no total a pagar."] : []),
        ...notaTruncado(truncado),
      ],
    };
  }

  // --- Interna -----------------------------------------------------------------
  const material = materiaisR.linhas.map((m) => ({
    codigo: m.artigo_codigo,
    descricao: m.artigo_descricao,
    parte: nomeParte(m.parte_numero, m.parte_nome),
    origem: m.origem_armazem
      ? ["Armazém", m.fornecedor_nome].filter(Boolean).join(" · ")
      : m.origem_material_id
        ? `Sobra da obra ${m.origem_obra_codigo}`
        : [m.fornecedor_nome, m.compra_documento].filter(Boolean).join(" · "),
    data: m.compra_data,
    quantidade: m.quantidade,
    sobras: m.quantidade_sobras,
    usada: m.quantidade_usada,
    unidade: m.artigo_unidade,
    custo_un: m.custo_efetivo_unitario,
    venda_un: m.preco_venda_unitario,
    custo: m.custo_total,
    venda: m.venda_total,
    lucro: cent((m.venda_total ?? 0) - (m.custo_total ?? 0)),
  }));
  const outros = custosR.linhas.map((c) => ({
    data: c.data,
    tipo: c.tipo ? TIPOS_CUSTO[c.tipo] : "",
    descricao: c.funcionario_nome && !c.descricao?.includes(c.funcionario_nome) ? `${c.descricao} (${c.funcionario_nome})` : c.descricao,
    parte: nomeParte(c.parte_numero, c.parte_nome),
    quantidade: c.quantidade,
    unidade: c.unidade,
    custo_un: c.custo_unitario,
    venda_un: c.preco_venda_unitario,
    custo: c.custo_total,
    venda: c.venda_total,
    lucro: cent((c.venda_total ?? 0) - (c.custo_total ?? 0)),
  }));
  const sobras = sobrasR.linhas.map((s) => ({
    data: s.data,
    artigo: `${s.artigo_codigo} · ${s.artigo_descricao}`,
    quantidade: s.quantidade,
    unidade: s.artigo_unidade,
    custo: s.custo_total,
    destino: s.para_armazem
      ? "Armazém"
      : s.destino_obra_id
        ? `Obra ${s.destino_obra_codigo}`
        : s.devolucao
          ? `Devolução a ${s.fornecedor_nome ?? "fornecedor"}${s.documento ? ` (NC ${s.documento})` : " (NC por receber)"}`
          : "Outra saída",
    recuperado: s.valor_recuperado_total,
    motivo: s.motivo,
  }));
  const tot = (linhas: Linha[], ...chaves: string[]) => Object.fromEntries(chaves.map((k) => [k, somar(linhas.map((l) => l[k] as number | null))]));
  const semPreco = r.linhas_sem_preco ?? 0;

  return {
    titulo: `Obra ${r.codigo} · ${r.nome}`,
    subtitulo: "Relatório interno de custos, vendas e lucro",
    filtros: [
      { rotulo: "Cliente", valor: r.cliente_nome ?? "" },
      { rotulo: "Estado", valor: ESTADOS_OBRA[r.estado ?? "em_curso"].texto },
      ...(morada ? [{ rotulo: "Local", valor: morada }] : []),
      ...(r.data_inicio ? [{ rotulo: "Período", valor: periodo(r.data_inicio, r.data_fim ?? "") }] : []),
    ],
    resumo: [
      { rotulo: "Custo", valor: r.custo_total, tipo: "euro" },
      { rotulo: "Venda", valor: r.venda_total, tipo: "euro" },
      { rotulo: "Lucro", valor: r.lucro, tipo: "euro", destaque: true },
      { rotulo: "Margem", valor: r.margem_pct, tipo: "pct" },
      ...((r.custo_outras_saidas ?? 0) > 0
        ? [
            { rotulo: "Outras saídas (custo)", valor: r.custo_outras_saidas, tipo: "euro" as const },
            { rotulo: "Valor recuperado", valor: r.valor_recuperado_outras_saidas, tipo: "euro" as const },
          ]
        : []),
      ...((r.custo_devolucoes ?? 0) > 0
        ? [
            { rotulo: "Devolvido ao fornecedor (custo)", valor: r.custo_devolucoes, tipo: "euro" as const },
            { rotulo: "Creditado", valor: r.valor_creditado_devolucoes, tipo: "euro" as const },
          ]
        : []),
      ...((r.custo_extras_nao_cobrados ?? 0) > 0
        ? [{ rotulo: "Extras não cobrados (custo)", valor: r.custo_extras_nao_cobrados, tipo: "euro" as const }]
        : []),
    ],
    seccoes: [
      ...(comExtras || partes.some((p) => p.valor_orcamentado != null || p.horas_previstas != null)
        ? [
            {
              titulo: "Orçamento e extras",
              colunas: [
                col("parte", "Parte", "texto", 30),
                col("cobrado", "Cobrado", "texto", 8),
                col("orcamentado", "Orçamentado", "euro", 11),
                col("custo", "Custo", "euro", 11),
                col("venda", "Venda", "euro", 11),
                col("lucro", "Lucro", "euro", 11),
                col("horas", "Horas", "numero", 8),
                col("horas_previstas", "Horas previstas", "numero", 9),
              ],
              linhas: partes.map((p) => ({
                parte: nomeParte(p.numero, p.nome),
                cobrado: p.cobrar ? "Sim" : "Não",
                orcamentado: p.valor_orcamentado,
                custo: p.custo_total,
                venda: p.venda_total,
                lucro: p.lucro,
                horas: p.horas,
                horas_previstas: p.horas_previstas,
              })),
              totais: {
                parte: "Total",
                custo: r.custo_total,
                venda: r.venda_total,
                lucro: r.lucro,
                horas: somar(partes.map((p) => p.horas)),
              },
              vazio: "",
            },
          ]
        : []),
      {
        titulo: "Material",
        colunas: [
          col("codigo", "Código", "texto", 9),
          col("descricao", "Descrição", "texto", comExtras ? 20 : 26),
          ...(comExtras ? [col("parte", "Parte", "texto", 12)] : []),
          col("origem", "Origem", "texto", comExtras ? 12 : 18),
          col("data", "Data", "data", 8),
          col("quantidade", "Qtd.", "numero", 6),
          col("sobras", "Sobras", "numero", 6),
          col("usada", "Usada", "numero", 6),
          col("unidade", "Un.", "texto", 4),
          col("custo_un", "Custo un.", "preco", 9),
          col("venda_un", "Venda un.", "preco", 9),
          col("custo", "Custo", "euro", 10),
          col("venda", "Venda", "euro", 10),
          col("lucro", "Lucro", "euro", 10),
        ],
        linhas: material,
        totais: { descricao: "Total material", ...tot(material, "custo", "venda", "lucro") },
        vazio: "Sem material.",
      },
      {
        titulo: "Mão de obra, deslocações e outros",
        colunas: [
          col("data", "Data", "data", 8),
          col("tipo", "Tipo", "texto", 11),
          col("descricao", "Descrição", "texto", comExtras ? 22 : 30),
          ...(comExtras ? [col("parte", "Parte", "texto", 12)] : []),
          col("quantidade", "Qtd.", "numero", 6),
          col("unidade", "Un.", "texto", 5),
          col("custo_un", "Custo un.", "preco", 9),
          col("venda_un", "Venda un.", "preco", 9),
          col("custo", "Custo", "euro", 10),
          col("venda", "Venda", "euro", 10),
          col("lucro", "Lucro", "euro", 10),
        ],
        linhas: outros,
        totais: { descricao: "Total", ...tot(outros, "custo", "venda", "lucro") },
        vazio: "Sem custos registados.",
      },
      {
        titulo: "Sobras e devoluções",
        colunas: [
          col("data", "Data", "data", 8),
          col("artigo", "Artigo", "texto", 34),
          col("quantidade", "Qtd.", "numero", 7),
          col("unidade", "Un.", "texto", 5),
          col("custo", "Custo", "euro", 10),
          col("destino", "Destino", "texto", 20),
          col("recuperado", "Recuperado / creditado", "euro", 11),
          col("motivo", "Motivo", "texto", 22),
        ],
        linhas: sobras,
        totais: { artigo: "Total", ...tot(sobras, "custo", "recuperado") },
        vazio: "Sem sobras.",
      },
    ],
    notas: [
      NOTA_IVA,
      "O lucro conta só a quantidade usada na obra. As sobras para outras obras ou para o armazém passam ao mesmo custo; as devoluções ao fornecedor e as outras saídas não entram no lucro.",
      ...(comExtras ? ["Extras não cobrados: o custo conta na obra e a venda é 0. Horas: 1 dia = 8 h."] : []),
      ...(semPreco > 0 ? [`Há ${semPreco} linha(s) sem preço de venda: o lucro está incompleto.`] : []),
      ...notaTruncado(truncado),
    ],
    ficheiro: nomeFicheiro("Obra", r.codigo, "interno"),
    paisagem: true,
  };
}

// =============================================================================
// Resultados por obra
// =============================================================================

export async function relatorioObras(supabase: Cliente, f: FiltrosObras): Promise<Relatorio> {
  const { linhas, truncado } = await buscarTodos((de, ate) => {
    let q = supabase.from("v_obras_resumo").select("*");
    if (!f.arquivadas) q = q.eq("arquivado", false);
    if (f.estado) q = q.eq("estado", f.estado);
    if (f.cliente) q = q.eq("cliente_id", f.cliente);
    if (f.de) q = q.gte("data_inicio", f.de);
    if (f.ate) q = q.lte("data_inicio", f.ate);
    return q.order("codigo").order("id").range(de, ate);
  }, MAX_LINHAS);

  const dados = linhas.map((o) => ({
    codigo: o.codigo,
    nome: o.nome,
    cliente: o.cliente_nome,
    estado: ESTADOS_OBRA[o.estado ?? "em_curso"].texto,
    inicio: o.data_inicio,
    fim: o.data_fim,
    custo_materiais: o.custo_materiais,
    custo_outros: o.custo_outros,
    custo: o.custo_total,
    venda: o.venda_total,
    lucro: o.lucro,
    margem: o.margem_pct,
    sem_preco: o.linhas_sem_preco,
  }));
  const custo = somar(dados.map((d) => d.custo));
  const venda = somar(dados.map((d) => d.venda));
  const lucro = somar([venda, -custo]);
  const margem = venda > 0 ? Math.round((lucro / venda) * 1000) / 10 : null;
  const semPreco = dados.filter((d) => (d.sem_preco ?? 0) > 0).length;
  const clienteNome = await nome(supabase, "clientes", f.cliente);

  return {
    titulo: "Resultados por obra",
    filtros: [
      ...(f.de || f.ate ? [{ rotulo: "Início da obra", valor: periodo(f.de, f.ate) }] : []),
      ...(f.estado ? [{ rotulo: "Estado", valor: ESTADOS_OBRA[f.estado].texto }] : []),
      ...(clienteNome ? [{ rotulo: "Cliente", valor: clienteNome }] : []),
      ...(f.arquivadas ? [{ rotulo: "Inclui", valor: "obras arquivadas" }] : []),
    ],
    resumo: [
      { rotulo: "Obras", valor: dados.length, tipo: "numero" },
      { rotulo: "Custo", valor: custo, tipo: "euro" },
      { rotulo: "Venda", valor: venda, tipo: "euro" },
      { rotulo: "Lucro", valor: lucro, tipo: "euro", destaque: true },
      { rotulo: "Margem", valor: margem, tipo: "pct" },
    ],
    seccoes: [
      {
        titulo: "Obras",
        colunas: [
          col("codigo", "Código", "texto", 8),
          col("nome", "Obra", "texto", 24),
          col("cliente", "Cliente", "texto", 18),
          col("estado", "Estado", "texto", 9),
          col("inicio", "Início", "data", 8),
          col("fim", "Fim", "data", 8),
          col("custo_materiais", "Custo mat.", "euro", 10),
          col("custo_outros", "Custo outros", "euro", 10),
          col("custo", "Custo", "euro", 10),
          col("venda", "Venda", "euro", 10),
          col("lucro", "Lucro", "euro", 10),
          col("margem", "Margem", "pct", 7),
        ],
        linhas: dados,
        totais: {
          nome: "Total",
          custo_materiais: somar(dados.map((d) => d.custo_materiais)),
          custo_outros: somar(dados.map((d) => d.custo_outros)),
          custo,
          venda,
          lucro,
          margem,
        },
        vazio: "Nenhuma obra com estes filtros.",
      },
    ],
    notas: [
      NOTA_IVA,
      ...(f.de || f.ate ? ["Obras sem data de início não entram quando se filtra por período."] : []),
      ...(semPreco > 0 ? [`${semPreco} obra(s) têm linhas sem preço de venda: o lucro dessas obras está incompleto.`] : []),
      ...notaTruncado(truncado),
    ],
    ficheiro: nomeFicheiro("Resultados-obras", f.de, f.ate),
    paisagem: true,
  };
}

// =============================================================================
// Compras
// =============================================================================

export async function relatorioCompras(supabase: Cliente, f: FiltrosCompras): Promise<Relatorio> {
  const { linhas, truncado } = await buscarTodos((de, ate) => {
    let q = supabase.from("v_materiais").select("*").not("compra_id", "is", null).gte("compra_data", f.de).lte("compra_data", f.ate);
    if (f.fornecedor) q = q.eq("fornecedor_id", f.fornecedor);
    if (f.obra) q = q.eq("obra_id", f.obra);
    return q.order("compra_data").order("compra_id").order("id").range(de, ate);
  }, MAX_LINHAS);

  const obraIds = [...new Set(linhas.map((l) => l.obra_id).filter((v): v is string => v != null))];
  const obras = new Map<string, string>();
  for (let i = 0; i < obraIds.length; i += 200) {
    const { data, error } = await supabase.from("obras").select("id, codigo, nome").in("id", obraIds.slice(i, i + 200));
    if (error) throw new Error("Erro ao carregar obras.");
    for (const o of data) obras.set(o.id, `${o.codigo} · ${o.nome}`);
  }

  const dados = linhas.map((l) => ({
    data: l.compra_data,
    fornecedor: l.fornecedor_nome,
    documento: l.compra_documento,
    codigo: l.artigo_codigo,
    artigo: l.artigo_descricao,
    obra: l.obra_id ? (obras.get(l.obra_id) ?? "") : "Armazém",
    quantidade: l.quantidade,
    unidade: l.artigo_unidade,
    custo_un: l.custo_unitario,
    desconto: (l.desconto_pct ?? 0) > 0 ? l.desconto_pct : null,
    total: cent((l.quantidade ?? 0) * (l.custo_efetivo_unitario ?? 0)),
    compra_id: l.compra_id,
  }));
  const total = somar(dados.map((d) => d.total));

  const agrupar = (chave: (d: (typeof dados)[number]) => string) => {
    const m = new Map<string, { compras: Set<string>; linhas: number; total: number }>();
    for (const d of dados) {
      const k = chave(d);
      const g = m.get(k) ?? { compras: new Set<string>(), linhas: 0, total: 0 };
      g.compras.add(d.compra_id ?? "");
      g.linhas++;
      g.total = cent(g.total + d.total);
      m.set(k, g);
    }
    return [...m.entries()].sort((a, b) => b[1].total - a[1].total).map(([nome, g]) => ({ nome, compras: g.compras.size, linhas: g.linhas, total: g.total }));
  };
  const porFornecedor = agrupar((d) => d.fornecedor ?? "");
  const porObra = agrupar((d) => d.obra);
  const nCompras = new Set(dados.map((d) => d.compra_id)).size;

  // Devoluções ao fornecedor (notas de crédito) com data no período.
  const devolucoesR = await buscarTodos((de, ate) => {
    let q = supabase.from("v_sobras").select("*").eq("devolucao", true).gte("data", f.de).lte("data", f.ate);
    if (f.fornecedor) q = q.eq("fornecedor_id", f.fornecedor);
    if (f.obra) q = q.eq("origem_obra_id", f.obra);
    return q.order("data").order("id").range(de, ate);
  }, MAX_LINHAS);
  const devolucoes = devolucoesR.linhas.map((d) => ({
    data: d.data,
    fornecedor: d.fornecedor_nome,
    documento: d.documento ?? "Por receber",
    codigo: d.artigo_codigo,
    artigo: d.artigo_descricao,
    origem: d.origem_armazem ? "Armazém" : `Obra ${d.origem_obra_codigo}`,
    quantidade: d.quantidade,
    unidade: d.artigo_unidade,
    custo: d.custo_total,
    creditado: d.valor_recuperado_total,
  }));
  const creditado = somar(devolucoes.map((d) => d.creditado));

  const [fornecedorNome, obraNome] = await Promise.all([
    nome(supabase, "fornecedores", f.fornecedor),
    f.obra ? supabase.from("obras").select("codigo, nome").eq("id", f.obra).maybeSingle().then((r) => (r.data ? `${r.data.codigo} · ${r.data.nome}` : "")) : "",
  ]);
  const colunasGrupo = (titulo: string) => [
    col("nome", titulo, "texto", 40),
    col("compras", "Compras", "numero", 10),
    col("linhas", "Linhas", "numero", 10),
    col("total", "Total", "euro", 14),
  ];

  return {
    titulo: "Compras",
    filtros: [
      { rotulo: "Período", valor: periodo(f.de, f.ate) },
      ...(fornecedorNome ? [{ rotulo: "Fornecedor", valor: fornecedorNome }] : []),
      ...(obraNome ? [{ rotulo: "Obra", valor: obraNome }] : []),
    ],
    resumo: [
      { rotulo: "Compras", valor: nCompras, tipo: "numero" },
      { rotulo: "Linhas", valor: dados.length, tipo: "numero" },
      ...(devolucoes.length > 0
        ? [
            { rotulo: "Total comprado", valor: total, tipo: "euro" as const },
            { rotulo: "Notas de crédito", valor: -creditado, tipo: "euro" as const },
            { rotulo: "Total líquido", valor: cent(total - creditado), tipo: "euro" as const, destaque: true },
          ]
        : [{ rotulo: "Total", valor: total, tipo: "euro" as const, destaque: true }]),
    ],
    seccoes: [
      {
        titulo: "Por fornecedor",
        colunas: colunasGrupo("Fornecedor"),
        linhas: porFornecedor,
        totais: { nome: "Total", compras: nCompras, linhas: dados.length, total },
        vazio: "Sem compras no período.",
      },
      {
        titulo: "Por obra",
        colunas: colunasGrupo("Obra"),
        linhas: porObra,
        totais: { nome: "Total", linhas: dados.length, total },
        vazio: "Sem compras no período.",
      },
      {
        titulo: "Linhas de compra",
        colunas: [
          col("data", "Data", "data", 8),
          col("fornecedor", "Fornecedor", "texto", 16),
          col("documento", "Documento", "texto", 10),
          col("codigo", "Código", "texto", 9),
          col("artigo", "Artigo", "texto", 24),
          col("obra", "Obra", "texto", 16),
          col("quantidade", "Qtd.", "numero", 6),
          col("unidade", "Un.", "texto", 4),
          col("custo_un", "Custo un.", "preco", 9),
          col("desconto", "Desc. %", "numero", 6),
          col("total", "Total", "euro", 10),
        ],
        linhas: dados,
        totais: { artigo: "Total", total },
        vazio: "Sem compras no período.",
      },
      ...(devolucoes.length > 0
        ? [
            {
              titulo: "Devoluções ao fornecedor (notas de crédito)",
              colunas: [
                col("data", "Data", "data", 8),
                col("fornecedor", "Fornecedor", "texto", 16),
                col("documento", "Nota de crédito", "texto", 11),
                col("codigo", "Código", "texto", 9),
                col("artigo", "Artigo", "texto", 24),
                col("origem", "Origem", "texto", 14),
                col("quantidade", "Qtd.", "numero", 6),
                col("unidade", "Un.", "texto", 4),
                col("custo", "Custo", "euro", 10),
                col("creditado", "Creditado", "euro", 10),
              ],
              linhas: devolucoes,
              totais: { artigo: "Total", custo: somar(devolucoes.map((d) => d.custo)), creditado },
              vazio: "Sem devoluções no período.",
            },
          ]
        : []),
    ],
    notas: [
      NOTA_IVA,
      ...(devolucoes.length > 0 ? ["As devoluções contam pela data da devolução; o total líquido desconta o valor creditado."] : []),
      ...notaTruncado(truncado || devolucoesR.truncado),
    ],
    ficheiro: nomeFicheiro("Compras", f.de, f.ate),
    paisagem: true,
  };
}

// =============================================================================
// Histórico de preços de um artigo
// =============================================================================

export async function relatorioPrecos(supabase: Cliente, f: FiltrosPrecos): Promise<Relatorio | null> {
  if (!f.artigo) return null;
  const [artigoR, refsR, comprasR] = await Promise.all([
    supabase.from("artigos").select("codigo, descricao, unidade, preco_venda_habitual").eq("id", f.artigo).maybeSingle(),
    supabase.from("artigo_referencias").select("fornecedor_id, referencia").eq("artigo_id", f.artigo),
    buscarTodos(
      (de, ate) =>
        supabase
          .from("v_materiais")
          .select("*")
          .eq("artigo_id", f.artigo)
          .not("compra_id", "is", null)
          .order("compra_data", { ascending: false })
          .order("id")
          .range(de, ate),
      MAX_LINHAS,
    ),
  ]);
  if (artigoR.error || refsR.error) throw new Error("Erro ao carregar o artigo.");
  const a = artigoR.data;
  if (!a) return null;
  const refs = new Map((refsR.data ?? []).map((r) => [r.fornecedor_id, r.referencia]));
  const compras = comprasR.linhas;

  const obraIds = [...new Set(compras.map((l) => l.obra_id).filter((v): v is string => v != null))];
  const obras = new Map<string, string>();
  for (let i = 0; i < obraIds.length; i += 200) {
    const { data, error } = await supabase.from("obras").select("id, codigo").in("id", obraIds.slice(i, i + 200));
    if (error) throw new Error("Erro ao carregar obras.");
    for (const o of data) obras.set(o.id, o.codigo);
  }

  const dados = compras.map((l) => ({
    data: l.compra_data,
    fornecedor: l.fornecedor_nome,
    referencia: refs.get(l.fornecedor_id ?? "") ?? null,
    documento: l.compra_documento,
    obra: l.obra_id ? (obras.get(l.obra_id) ?? "") : "Armazém",
    quantidade: l.quantidade,
    custo_un: l.custo_unitario,
    desconto: (l.desconto_pct ?? 0) > 0 ? l.desconto_pct : null,
    custo_efetivo: l.custo_efetivo_unitario,
    venda_un: l.preco_venda_unitario,
  }));

  const media = (ls: typeof dados) => {
    const q = ls.reduce((s, l) => s + (l.quantidade ?? 0), 0);
    return q > 0 ? Math.round((ls.reduce((s, l) => s + (l.quantidade ?? 0) * (l.custo_efetivo ?? 0), 0) / q) * 10000) / 10000 : null;
  };
  const custos = dados.map((d) => d.custo_efetivo).filter((v): v is number => v != null);

  const porFornecedor = new Map<string, typeof dados>();
  for (const d of dados) porFornecedor.set(d.fornecedor ?? "", [...(porFornecedor.get(d.fornecedor ?? "") ?? []), d]);
  const resumoFornecedores = [...porFornecedor.entries()]
    .map(([fornecedor, ls]) => ({
      fornecedor,
      referencia: ls[0].referencia,
      compras: ls.length,
      quantidade: Math.round(ls.reduce((s, l) => s + (l.quantidade ?? 0), 0) * 1000) / 1000,
      minimo: Math.min(...ls.map((l) => l.custo_efetivo ?? Infinity)),
      media: media(ls),
      ultimo: ls[0].custo_efetivo,
      ultima_data: ls[0].data,
    }))
    .sort((x, y) => (x.media ?? 0) - (y.media ?? 0));

  return {
    titulo: `Histórico de preços · ${a.codigo}`,
    subtitulo: a.descricao,
    filtros: [{ rotulo: "Unidade", valor: a.unidade }],
    resumo: [
      { rotulo: "Último custo", valor: dados[0]?.custo_efetivo ?? null, tipo: "preco" },
      { rotulo: "Custo mínimo", valor: custos.length ? Math.min(...custos) : null, tipo: "preco" },
      { rotulo: "Custo máximo", valor: custos.length ? Math.max(...custos) : null, tipo: "preco" },
      { rotulo: "Custo médio (ponderado)", valor: media(dados), tipo: "preco", destaque: true },
      { rotulo: "Preço de tabela", valor: a.preco_venda_habitual, tipo: "preco" },
    ],
    seccoes: [
      {
        titulo: "Por fornecedor",
        colunas: [
          col("fornecedor", "Fornecedor", "texto", 24),
          col("referencia", "Código no fornecedor", "texto", 16),
          col("compras", "Compras", "numero", 8),
          col("quantidade", "Qtd. total", "numero", 9),
          col("minimo", "Mínimo", "preco", 10),
          col("media", "Médio", "preco", 10),
          col("ultimo", "Último", "preco", 10),
          col("ultima_data", "Data último", "data", 10),
        ],
        linhas: resumoFornecedores,
        vazio: "Este artigo ainda não foi comprado.",
      },
      {
        titulo: "Compras",
        colunas: [
          col("data", "Data", "data", 9),
          col("fornecedor", "Fornecedor", "texto", 20),
          col("referencia", "Ref.", "texto", 10),
          col("documento", "Documento", "texto", 11),
          col("obra", "Obra", "texto", 9),
          col("quantidade", "Qtd.", "numero", 7),
          col("custo_un", "Custo un.", "preco", 10),
          col("desconto", "Desc. %", "numero", 7),
          col("custo_efetivo", "Custo efetivo", "preco", 11),
          col("venda_un", "Venda un.", "preco", 10),
        ],
        linhas: dados,
        vazio: "Este artigo ainda não foi comprado.",
      },
    ],
    notas: [NOTA_IVA, "Custo efetivo = custo unitário com desconto. Média ponderada pela quantidade.", ...notaTruncado(comprasR.truncado)],
    ficheiro: nomeFicheiro("Precos", a.codigo),
    paisagem: true,
  };
}
