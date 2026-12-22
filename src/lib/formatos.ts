const euro = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });
const euroPreciso = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});
const numero = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 3 });
const data = new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeZone: "Europe/Lisbon" });

export const formatarEuro = (v: number | null | undefined) => (v == null ? "—" : euro.format(v));
/** Preços unitários: até 4 casas decimais. */
export const formatarPreco = (v: number | null | undefined) => (v == null ? "—" : euroPreciso.format(v));
export const formatarNumero = (v: number | null | undefined) => (v == null ? "—" : numero.format(v));
export const formatarPercentagem = (v: number | null | undefined) =>
  v == null ? "—" : `${numero.format(v)}%`;

/** Datas "YYYY-MM-DD" (date) ou ISO (timestamptz). */
export function formatarData(v: string | null | undefined) {
  if (!v) return "—";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00Z`) : new Date(v);
  return data.format(d);
}

/** Valor para preencher um input de texto decimal (vírgula decimal). */
const dataHora = new Intl.DateTimeFormat("pt-PT", {
  timeZone: "Europe/Lisbon",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Data e hora de Lisboa ("14/12/2026, 09:05") a partir de um timestamp. */
export function formatarDataHora(v: string | null | undefined) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : dataHora.format(d);
}

export const valorDecimalInput = (v: number | null | undefined) =>
  v == null ? "" : String(v).replace(".", ",");

export const UNIDADES_ARTIGO = {
  un: "Unidade",
  m: "Metro",
  m2: "Metro²",
  m3: "Metro³",
  kg: "Quilograma",
  l: "Litro",
  cx: "Caixa",
  rolo: "Rolo",
  par: "Par",
  conj: "Conjunto",
} as const;

export const TAXAS_IVA = [23, 13, 6, 0] as const;

export const ESTADOS_OBRA = {
  orcamento: { texto: "Orçamento", cor: "cinza" },
  em_curso: { texto: "Em curso", cor: "azul" },
  concluida: { texto: "Concluída", cor: "verde" },
  cancelada: { texto: "Cancelada", cor: "vermelho" },
} as const;

export const TIPOS_CUSTO = {
  mao_obra: "Mão de obra",
  deslocacao: "Deslocação",
  subempreitada: "Subempreitada",
  outro: "Outro",
} as const;

export const UNIDADES_CUSTO = {
  un: "Unidade",
  h: "Hora",
  dia: "Dia",
  km: "Km",
  viagem: "Viagem",
  servico: "Serviço",
} as const;

/** Data de hoje (Lisboa) no formato YYYY-MM-DD, para inputs type="date". */
export function hojeISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date());
}

/** Nome de uma parte da obra: "Orçamento" ou "Extra 1 · Instalação de AC". */
export const nomeParte = (numero: number | null | undefined, nome: string | null | undefined) =>
  !numero ? "Orçamento" : `Extra ${numero} · ${nome ?? ""}`;
