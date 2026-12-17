import type { NextRequest } from "next/server";
import { exigirSessao } from "@/lib/auth";
import { gerarXlsx } from "@/features/relatorios/xlsx";
import type { Relatorio } from "@/features/relatorios/modelo";
import { TIPOS, type TipoImportacao } from "@/features/importacao/analise";

export const runtime = "nodejs";

type Coluna = [titulo: string, largura: number, explicacao: string];

const ATIVO: Coluna = ["Ativo?", 9, "Ativo? — «Não» importa o registo como arquivado. Vazio = ativo."];
const CONTACTOS: Coluna[] = [
  ["Email", 28, "Email — opcional."],
  ["Telefone", 14, "Telefone — opcional (6 a 20 algarismos; pode ter espaços, +, parênteses)."],
  ["Telemóvel", 14, "Telemóvel — usado se não houver telefone."],
  ["Morada", 34, "Morada — opcional."],
  ["Código postal", 13, "Código postal — formato 0000-000."],
  ["Localidade", 18, "Localidade — opcional."],
  ["Observações internas", 34, "Observações internas — ficam nas notas."],
];

const COLUNAS: Record<TipoImportacao, Coluna[]> = {
  clientes: [
    ["NIF", 12, "NIF — opcional; reconhece clientes que já existam. 999999990 (consumidor final) fica sem NIF."],
    ["Nome *", 34, "Nome * — obrigatório."],
    ...CONTACTOS,
    ATIVO,
  ],
  fornecedores: [
    ["Nº fornecedor", 13, "Nº fornecedor — opcional. Número livre a usar como código; vazio = número seguinte ao maior existente."],
    ["NIF", 12, "NIF — opcional; reconhece fornecedores que já existam."],
    ["Nome *", 34, "Nome * — obrigatório."],
    ...CONTACTOS,
    ATIVO,
  ],
  artigos: [
    ["Fornecedor", 14, "Fornecedor — nº de fornecedor (ou NIF, ou nome exato). O fornecedor já tem de existir na app."],
    ["Código fornecedor", 18, "Código fornecedor — o código que esse fornecedor usa. Com Fornecedor, o código do produto fica <nº fornecedor>-<código fornecedor>."],
    ["Código", 16, "Código — só para artigos sem fornecedor (ex.: o código do TOC). Ignorado quando há Fornecedor e Código fornecedor."],
    ["Descrição *", 40, "Descrição * — obrigatória."],
    ["Família", 16, "Família — opcional; criada se não existir."],
    ["Unidade", 9, "Unidade — un, m, m2, m3, kg, l, cx, rolo, par, conj (vazio = un)."],
    ["Taxa de IVA", 11, "Taxa de IVA — 23, 13, 6 ou 0 (ou Normal, Intermédia, Reduzida, Isenta). Vazio = 23."],
    ["IVA incluído nos preços?", 12, "IVA incluído nos preços? — «Sim» se os preços tiverem IVA (é retirado)."],
    ["Preço de venda", 13, "Preço de venda — preço de tabela, sem IVA (vírgula ou ponto)."],
    ["Preço de compra", 13, "Preço de compra — opcional; num artigo existente só preenche se estiver vazio."],
    ["Notas", 30, "Notas — opcional."],
    ATIVO,
  ],
};

export async function GET(request: NextRequest) {
  await exigirSessao();
  const t = request.nextUrl.searchParams.get("tipo") ?? "";
  if (!Object.hasOwn(TIPOS, t)) return new Response("Tipo inválido.", { status: 404 });
  const tipo = t as TipoImportacao;
  const colunas = COLUNAS[tipo];
  const folha = TIPOS[tipo].folha.charAt(0).toUpperCase() + TIPOS[tipo].folha.slice(1);

  const modelo: Relatorio = {
    titulo: `Modelo de importação — ${TIPOS[tipo].titulo}`,
    subtitulo: `Preencha a folha «${folha}» a partir da linha 2 (não altere os cabeçalhos) e importe em Definições › Importar Excel.`,
    filtros: [],
    resumo: [],
    seccoes: [{ titulo: folha, colunas: colunas.map(([titulo, largura], i) => ({ chave: `c${i}`, titulo, tipo: "texto", largura })), linhas: [] }],
    notas: [
      "Colunas (* = obrigatória; as outras podem ficar vazias ou ser apagadas):",
      ...colunas.map(([, , explicacao]) => explicacao),
      "Nos registos que já existem, as células vazias não apagam o que está na app.",
      "Máximo de 5000 linhas por ficheiro.",
    ],
    ficheiro: `modelo_${folha.toLowerCase()}`,
  };

  return new Response(new Blob([gerarXlsx(modelo) as BlobPart]), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="modelo_importacao_${folha.toLowerCase()}.xlsx"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
