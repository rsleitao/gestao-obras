import "server-only";
import { z } from "zod";
import type { criarClienteSupabase } from "@/lib/supabase/server";
import { buscarTodos } from "@/lib/supabase/paginar";
import { nifValido } from "@/lib/validacao";
import { ErroFicheiro, MAX_LINHAS, type Folha } from "./xlsx";

/**
 * Lê as folhas de um Excel exportado do TOC Online (ou com cabeçalhos
 * equivalentes), valida cada linha e compara com o que já existe na base de
 * dados. Não grava nada: devolve o plano que `importar_*` executa.
 */

type Cliente = Awaited<ReturnType<typeof criarClienteSupabase>>;

export type TipoImportacao = "clientes" | "fornecedores" | "artigos";

export const TIPOS: Record<TipoImportacao, { titulo: string; singular: string; folha: string }> = {
  clientes: { titulo: "Clientes", singular: "cliente", folha: "clientes" },
  fornecedores: { titulo: "Fornecedores", singular: "fornecedor", folha: "fornecedores" },
  artigos: { titulo: "Artigos (produtos)", singular: "artigo", folha: "produtos" },
};

export type Mensagem = { linha: number; nivel: "erro" | "aviso"; texto: string };
export type LinhaAmostra = { linha: number; acao: "novo" | "atualizar"; chave: string; nome: string; detalhe: string };

export type Analise = {
  tipo: TipoImportacao;
  folha: string;
  linhasLidas: number;
  novos: number;
  atualizar: number;
  iguais: number;
  comErros: number;
  avisos: number;
  familiasNovas: string[];
  mensagens: Mensagem[];
  mensagensOmitidas: number;
  amostra: LinhaAmostra[];
};

type ValorJson = string | number | boolean | null;
export type Plano = { analise: Analise; linhas: Record<string, ValorJson>[] };

const MAX_MENSAGENS = 300;
const MAX_AMOSTRA = 50;

// -----------------------------------------------------------------------------
// Cabeçalhos
// -----------------------------------------------------------------------------

function normalizar(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[*?:]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

type Campo =
  | "nif" | "nome" | "email" | "telefone" | "telemovel" | "morada" | "codigo_postal" | "localidade"
  | "observacoes" | "notas" | "ativo" | "codigo" | "descricao" | "familia" | "unidade" | "iva"
  | "iva_incluido" | "preco_venda" | "preco_compra" | "fornecedor" | "codigo_fornecedor";

const SINONIMOS: Record<Campo, string[]> = {
  nif: ["nif", "nif/nipc", "nipc", "contribuinte", "n contribuinte", "no contribuinte", "nº contribuinte", "numero de contribuinte"],
  nome: ["nome", "nome / designacao", "designacao", "razao social", "nome / razao social"],
  email: ["email", "e-mail", "correio eletronico"],
  telefone: ["telefone", "tel", "telefone fixo"],
  telemovel: ["telemovel", "tlm"],
  morada: ["morada", "endereco"],
  codigo_postal: ["codigo postal", "cod. postal", "cod postal", "cp"],
  localidade: ["localidade", "cidade"],
  observacoes: ["observacoes internas"],
  notas: ["notas", "observacoes"],
  ativo: ["ativo", "activo"],
  codigo: ["codigo", "codigo do produto", "codigo produto", "referencia", "ref"],
  descricao: ["descricao / nome", "descricao", "designacao do produto"],
  familia: ["familia"],
  unidade: ["uni", "unidade", "un", "unid"],
  iva: ["taxa de iva", "iva", "taxa iva"],
  iva_incluido: ["iva incluido nos precos", "iva incluido", "precos com iva"],
  preco_venda: ["preco de venda", "pvp", "preco venda", "preco"],
  preco_compra: ["preco de compra", "custo", "preco custo", "preco de custo"],
  fornecedor: ["fornecedor", "n fornecedor", "nº fornecedor", "n.º fornecedor", "no fornecedor", "numero fornecedor", "fornecedor principal"],
  codigo_fornecedor: [
    "codigo fornecedor", "codigo do fornecedor", "codigo no fornecedor", "ref. fornecedor", "ref fornecedor",
    "referencia fornecedor", "referencia do fornecedor",
  ],
};

const CAMPOS_TIPO: Record<TipoImportacao, Campo[]> = {
  clientes: ["nif", "nome", "email", "telefone", "telemovel", "morada", "codigo_postal", "localidade", "observacoes", "notas", "ativo"],
  fornecedores: ["codigo", "nif", "nome", "email", "telefone", "telemovel", "morada", "codigo_postal", "localidade", "observacoes", "notas", "ativo"],
  artigos: ["fornecedor", "codigo_fornecedor", "codigo", "descricao", "familia", "unidade", "iva", "iva_incluido", "preco_venda", "preco_compra", "notas", "observacoes", "ativo"],
};

/** Colunas obrigatórias; nos artigos, «Código» pode ser substituído por «Fornecedor» + «Código fornecedor». */
function cabecalhoCompleto(tipo: TipoImportacao, c: Colunas): boolean {
  if (tipo !== "artigos") return c.nome !== undefined;
  return c.descricao !== undefined && (c.codigo !== undefined || (c.fornecedor !== undefined && c.codigo_fornecedor !== undefined));
}
const FALTA_CABECALHO: Record<TipoImportacao, string> = {
  clientes: "«Nome»",
  fornecedores: "«Nome»",
  artigos: "«Descrição» e «Código» (ou «Fornecedor» e «Código fornecedor»)",
};

function sinonimos(tipo: TipoImportacao, campo: Campo): string[] {
  // Na folha de produtos do TOC, "Nome" é a descrição.
  if (tipo === "artigos" && campo === "descricao") return [...SINONIMOS.descricao, "nome"];
  // Nos fornecedores, o "código" é o nº de fornecedor.
  if (tipo === "fornecedores" && campo === "codigo") {
    return ["codigo", "codigo fornecedor", "codigo do fornecedor", "n fornecedor", "nº fornecedor", "n.º fornecedor", "numero"];
  }
  return SINONIMOS[campo];
}

type Colunas = Partial<Record<Campo, number>>;

function mapearCabecalho(tipo: TipoImportacao, celulas: string[]): Colunas {
  const normal = celulas.map(normalizar);
  const colunas: Colunas = {};
  for (const campo of CAMPOS_TIPO[tipo]) {
    for (const s of sinonimos(tipo, campo)) {
      const i = normal.indexOf(normalizar(s));
      if (i >= 0 && !Object.values(colunas).includes(i)) {
        colunas[campo] = i;
        break;
      }
    }
  }
  return colunas;
}

/** Escolhe a folha e a linha de cabeçalho (procura nas primeiras 15 linhas). */
function encontrarTabela(tipo: TipoImportacao, folhas: Folha[]) {
  const ordenadas = [...folhas].sort(
    (a, b) => Number(normalizar(b.nome) === TIPOS[tipo].folha) - Number(normalizar(a.nome) === TIPOS[tipo].folha),
  );
  for (const folha of ordenadas) {
    for (let i = 0; i < Math.min(15, folha.linhas.length); i++) {
      const colunas = mapearCabecalho(tipo, folha.linhas[i].celulas);
      if (cabecalhoCompleto(tipo, colunas)) {
        return { folha, colunas, dados: folha.linhas.slice(i + 1) };
      }
    }
  }
  throw new ErroFicheiro(
    `Não encontrei a tabela de ${TIPOS[tipo].titulo.toLowerCase()} no ficheiro: falta a linha de cabeçalhos com ${FALTA_CABECALHO[tipo]}. ` +
      "Confirme que escolheu o tipo certo, ou use o modelo desta página.",
  );
}

// -----------------------------------------------------------------------------
// Valores
// -----------------------------------------------------------------------------

function sim(v: string): boolean | null {
  const n = normalizar(v);
  if (["sim", "s", "yes", "y", "true", "verdadeiro", "1", "x"].includes(n)) return true;
  if (["nao", "n", "no", "false", "falso", "0"].includes(n)) return false;
  return null;
}

/** "1.234,56", "1234,56", "1234.56", "12,5 €" → número. */
function lerNumero(v: string): number | null {
  let s = v.replace(/[\s€%]/g, "");
  if (s === "") return null;
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else s = s.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

const UNIDADES: Record<string, string[]> = {
  un: ["un", "uni", "unid", "unidade", "unidades", "u", "ud", "und", "uns", "pc", "pcs", "pç", "pc.", "peca", "pecas", "ex"],
  m: ["m", "mt", "mts", "metro", "metros", "ml", "m.l.", "m.l"],
  m2: ["m2", "m²", "mq", "metro quadrado", "metros quadrados"],
  m3: ["m3", "m³", "metro cubico", "metros cubicos"],
  kg: ["kg", "kgs", "quilo", "quilos", "kilo", "kilos", "quilograma", "quilogramas"],
  l: ["l", "lt", "lts", "litro", "litros"],
  cx: ["cx", "cxs", "caixa", "caixas"],
  rolo: ["rolo", "rolos", "rl"],
  par: ["par", "pares"],
  conj: ["conj", "conjunto", "conjuntos", "cj", "kit", "jg", "jogo"],
};
const MAPA_UNIDADES = new Map(Object.entries(UNIDADES).flatMap(([u, ls]) => ls.map((l) => [normalizar(l), u] as const)));

function lerIva(v: string): number | null {
  const n = normalizar(v);
  if (n === "") return null;
  if (n.includes("isent")) return 0;
  if (n.includes("intermed")) return 13;
  if (n.includes("reduzid")) return 6;
  if (n.includes("normal")) return 23;
  const x = lerNumero(v);
  if (x === null) return null;
  const pct = x > 0 && x < 1 ? x * 100 : x;
  return pct >= 0 && pct <= 100 ? Math.round(pct * 100) / 100 : null;
}

const arred4 = (n: number) => Math.round(n * 10000) / 10000;
const emailOk = (v: string) => z.email().safeParse(v).success && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);

/** NIF normalizado; null quando vazio ou "consumidor final" (999999990). */
function lerNif(v: string): { nif: string | null; erro?: string } {
  let s = v.replace(/[\s.-]/g, "").toUpperCase();
  if (s === "") return { nif: null };
  if (/^PT[0-9]{9}$/.test(s)) s = s.slice(2);
  if (s === "999999990") return { nif: null };
  return nifValido(s) ? { nif: s } : { nif: null, erro: `NIF inválido (${v}).` };
}

function cortar(v: string, max: number): string | null {
  const s = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
  return s === "" ? null : s.slice(0, max);
}

// -----------------------------------------------------------------------------
// Análise
// -----------------------------------------------------------------------------

type Entidade = {
  id: string; nome: string; nif: string | null; email: string | null; telefone: string | null; morada: string | null;
  codigo_postal: string | null; localidade: string | null; notas: string | null; arquivado: boolean; codigo?: number;
};
type Artigo = {
  id: string; codigo: string; descricao: string; unidade: string; iva_taxa: number; preco_venda_habitual: number | null;
  preco_compra: number | null; familia_id: string | null; notas: string | null; arquivado: boolean; fornecedor_id: string | null;
};

class Registo {
  mensagens: Mensagem[] = [];
  omitidas = 0;
  avisos = 0;
  erros = new Set<number>();
  add(linha: number, nivel: Mensagem["nivel"], texto: string) {
    if (nivel === "erro") this.erros.add(linha);
    else this.avisos++;
    if (this.mensagens.length < MAX_MENSAGENS) this.mensagens.push({ linha, nivel, texto });
    else this.omitidas++;
  }
}

export async function analisar(supabase: Cliente, tipo: TipoImportacao, folhas: Folha[]): Promise<Plano> {
  const { folha, colunas, dados } = encontrarTabela(tipo, folhas);
  const reg = new Registo();
  const linhasDados = dados.filter(
    // Linha-modelo dos ficheiros de importação do TOC ($P{...}).
    (l) => !l.celulas.some((c) => c.startsWith("$P{")),
  );
  if (linhasDados.length > MAX_LINHAS) {
    throw new ErroFicheiro(`O ficheiro tem ${linhasDados.length} linhas; o máximo é ${MAX_LINHAS}. Divida-o em vários ficheiros.`);
  }
  const valor = (celulas: string[], campo: Campo) => {
    const i = colunas[campo];
    return i === undefined ? "" : (celulas[i] ?? "").trim();
  };
  const tem = (campo: Campo) => colunas[campo] !== undefined;

  const base = { tipo, folha: folha.nome, linhasLidas: linhasDados.length };
  const resultado =
    tipo === "artigos"
      ? await analisarArtigos(supabase, linhasDados, valor, tem, reg)
      : await analisarEntidades(supabase, tipo, linhasDados, valor, tem, reg);

  const analise: Analise = {
    ...base,
    ...resultado.contagens,
    comErros: reg.erros.size,
    avisos: reg.avisos,
    familiasNovas: resultado.familiasNovas,
    mensagens: reg.mensagens.sort((a, b) => a.linha - b.linha || (a.nivel === "erro" ? -1 : 1)),
    mensagensOmitidas: reg.omitidas,
    amostra: resultado.amostra,
  };
  return { analise, linhas: resultado.linhas };
}

type Valor = (celulas: string[], campo: Campo) => string;
type Tem = (campo: Campo) => boolean;
type Linha = Folha["linhas"][number];

async function analisarEntidades(
  supabase: Cliente, tipo: "clientes" | "fornecedores", dados: Linha[], valor: Valor, tem: Tem, reg: Registo,
) {
  const colunasSelect = "id, nome, nif, email, telefone, morada, codigo_postal, localidade, notas, arquivado";
  const { linhas: existentes } =
    tipo === "fornecedores"
      ? await buscarTodos(
          (de, ate) => supabase.from("fornecedores").select(`${colunasSelect}, codigo`).order("id").range(de, ate),
          100000,
        )
      : await buscarTodos((de, ate) => supabase.from("clientes").select(colunasSelect).order("id").range(de, ate), 100000);

  const porNif = new Map<string, Entidade>();
  const porNome = new Map<string, Entidade[]>();
  const codigosUsados = new Set<number>();
  for (const e of existentes as Entidade[]) {
    if (e.nif) porNif.set(e.nif, e);
    const k = normalizar(e.nome);
    porNome.set(k, [...(porNome.get(k) ?? []), e]);
    if (e.codigo) codigosUsados.add(e.codigo);
  }

  const vistosNif = new Map<string, number>();
  const vistosId = new Map<string, number>();
  const vistosNome = new Map<string, number>();
  const codigosFicheiro = new Set<number>();
  const linhas: Plano["linhas"] = [];
  const amostra: LinhaAmostra[] = [];
  let novos = 0, atualizar = 0, iguais = 0;

  for (const { numero, celulas } of dados) {
    const v = (c: Campo) => valor(celulas, c);
    const nome = cortar(v("nome"), 200);
    if (!nome) {
      reg.add(numero, "erro", "Falta o nome.");
      continue;
    }
    const { nif, erro: erroNif } = lerNif(v("nif"));
    if (erroNif) {
      reg.add(numero, "erro", erroNif);
      continue;
    }
    if (nif && vistosNif.has(nif)) {
      reg.add(numero, "erro", `NIF repetido no ficheiro (igual à linha ${vistosNif.get(nif)}).`);
      continue;
    }

    // Registo existente: pelo NIF; sem NIF (ou NIF novo), pelo nome, se for único e sem NIF diferente.
    let atual: Entidade | undefined = nif ? porNif.get(nif) : undefined;
    if (!atual) {
      const mesmos = (porNome.get(normalizar(nome)) ?? []).filter((e) => !nif || !e.nif);
      if (mesmos.length > 1) {
        reg.add(numero, "erro", `Há ${mesmos.length} ${TIPOS[tipo].titulo.toLowerCase()} com o nome «${nome}». Indique o NIF no ficheiro.`);
        continue;
      }
      atual = mesmos[0];
    }
    if (atual && vistosId.has(atual.id)) {
      reg.add(numero, "erro", `Corresponde ao mesmo registo que a linha ${vistosId.get(atual.id)}.`);
      continue;
    }
    if (!atual && !nif) {
      const k = normalizar(nome);
      if (vistosNome.has(k)) {
        reg.add(numero, "erro", `Nome repetido sem NIF (igual à linha ${vistosNome.get(k)}).`);
        continue;
      }
      vistosNome.set(k, numero);
    }

    const ficheiro: Partial<Omit<Entidade, "id">> = { nome };
    if (nif) ficheiro.nif = nif;
    const email = v("email").toLowerCase();
    if (email) {
      if (emailOk(email) && email.length <= 254) ficheiro.email = email;
      else reg.add(numero, "aviso", `Email inválido ignorado (${v("email")}).`);
    }
    const tel = v("telefone") || v("telemovel");
    if (tel) {
      const t = tel.replace(/\s+/g, " ");
      if (/^[0-9 +()-]{6,20}$/.test(t)) ficheiro.telefone = t;
      else reg.add(numero, "aviso", `Telefone inválido ignorado (${tel}).`);
    }
    const morada = cortar(v("morada"), 300);
    if (morada) ficheiro.morada = morada;
    const cp = v("codigo_postal").replace(/\s/g, "");
    if (cp) {
      const m = /^(\d{4})-?(\d{3})$/.exec(cp);
      if (m) ficheiro.codigo_postal = `${m[1]}-${m[2]}`;
      else reg.add(numero, "aviso", `Código postal ignorado (${v("codigo_postal")}): formato 0000-000.`);
    }
    const localidade = cortar(v("localidade"), 100);
    if (localidade) ficheiro.localidade = localidade;
    const notas = cortar(v("observacoes") || v("notas"), 2000);
    if (notas) ficheiro.notas = notas;
    if (tem("ativo") && v("ativo")) {
      const a = sim(v("ativo"));
      if (a !== null) ficheiro.arquivado = !a;
    }

    if (nif) vistosNif.set(nif, numero);
    if (atual) {
      vistosId.set(atual.id, numero);
      const final = { ...atual, ...ficheiro };
      const campos = ["nome", "nif", "email", "telefone", "morada", "codigo_postal", "localidade", "notas", "arquivado"] as const;
      const mudou = campos.filter((c) => final[c] !== atual[c]);
      if (mudou.length === 0) {
        iguais++;
        continue;
      }
      atualizar++;
      linhas.push({
        id: final.id, nome: final.nome, nif: final.nif, email: final.email, telefone: final.telefone, morada: final.morada,
        codigo_postal: final.codigo_postal, localidade: final.localidade, notas: final.notas, arquivado: final.arquivado, ordem: numero,
      });
      if (amostra.length < MAX_AMOSTRA) {
        amostra.push({ linha: numero, acao: "atualizar", chave: nif ?? atual.nif ?? "—", nome, detalhe: `Muda: ${mudou.map(rotuloCampo).join(", ")}` });
      }
    } else {
      let codigo: number | null = null;
      if (tipo === "fornecedores" && v("codigo")) {
        const c = Number(v("codigo"));
        if (Number.isInteger(c) && c >= 1 && c <= 2147483647 && !codigosUsados.has(c) && !codigosFicheiro.has(c)) {
          codigo = c;
          codigosFicheiro.add(c);
        } else {
          reg.add(numero, "aviso", `Código «${v("codigo")}» não usado (tem de ser um número ainda livre); será atribuído o seguinte.`);
        }
      }
      novos++;
      linhas.push({
        nome, nif: nif ?? null, email: ficheiro.email ?? null, telefone: ficheiro.telefone ?? null, morada: ficheiro.morada ?? null,
        codigo_postal: ficheiro.codigo_postal ?? null, localidade: ficheiro.localidade ?? null, notas: ficheiro.notas ?? null,
        arquivado: ficheiro.arquivado ?? false, ...(tipo === "fornecedores" ? { codigo } : {}), ordem: numero,
      });
      if (amostra.length < MAX_AMOSTRA) {
        amostra.push({ linha: numero, acao: "novo", chave: nif ?? "—", nome, detalhe: [ficheiro.localidade, ficheiro.telefone].filter(Boolean).join(" · ") });
      }
    }
  }

  return { contagens: { novos, atualizar, iguais }, linhas, amostra, familiasNovas: [] as string[] };
}

const ROTULOS: Record<string, string> = {
  nome: "nome", nif: "NIF", email: "email", telefone: "telefone", morada: "morada", codigo_postal: "código postal",
  localidade: "localidade", notas: "notas", arquivado: "ativo/arquivado", descricao: "descrição", unidade: "unidade",
  iva_taxa: "IVA", preco_venda_habitual: "preço de tabela", preco_compra: "preço de compra", familia: "família",
  fornecedor: "fornecedor",
};
const rotuloCampo = (c: string) => ROTULOS[c] ?? c;

async function analisarArtigos(supabase: Cliente, dados: Linha[], valor: Valor, tem: Tem, reg: Registo) {
  const [{ linhas: existentes }, { linhas: familias }, { linhas: fornecedores }, { linhas: referencias }] = await Promise.all([
    buscarTodos(
      (de, ate) =>
        supabase.from("artigos")
          .select("id, codigo, descricao, unidade, iva_taxa, preco_venda_habitual, preco_compra, familia_id, notas, arquivado, fornecedor_id")
          .order("id").range(de, ate),
      200000,
    ),
    buscarTodos((de, ate) => supabase.from("familias").select("id, nome, familia_pai_id").order("id").range(de, ate), 50000),
    buscarTodos((de, ate) => supabase.from("fornecedores").select("id, codigo, nome, nif").order("id").range(de, ate), 100000),
    buscarTodos((de, ate) => supabase.from("artigo_referencias").select("artigo_id, fornecedor_id, referencia").order("id").range(de, ate), 400000),
  ]);
  const porCodigo = new Map((existentes as Artigo[]).map((a) => [a.codigo.toUpperCase(), a]));
  const porId = new Map((existentes as Artigo[]).map((a) => [a.id, a]));
  const chaveRef = (fornecedorId: string, ref: string) => `${fornecedorId}\u0000${ref}`;
  const porRef = new Map(referencias.map((r) => [chaveRef(r.fornecedor_id, r.referencia), r.artigo_id]));

  // Fornecedor: pelo nº de fornecedor, pelo NIF ou pelo nome (se for único).
  const fornPorNumero = new Map(fornecedores.map((f) => [f.codigo, f]));
  const fornPorNif = new Map(fornecedores.filter((f) => f.nif).map((f) => [f.nif as string, f]));
  const fornPorNome = new Map<string, typeof fornecedores>();
  for (const f of fornecedores) fornPorNome.set(normalizar(f.nome), [...(fornPorNome.get(normalizar(f.nome)) ?? []), f]);
  const resolverFornecedor = (t: string): { f?: (typeof fornecedores)[number]; erro?: string } => {
    if (/^\d{1,9}$/.test(t)) {
      const f = fornPorNumero.get(Number(t));
      return f ? { f } : { erro: `Não existe o fornecedor nº ${t}. Importe primeiro os fornecedores.` };
    }
    const { nif } = lerNif(t);
    if (nif && fornPorNif.has(nif)) return { f: fornPorNif.get(nif) };
    const mesmos = fornPorNome.get(normalizar(t)) ?? [];
    if (mesmos.length === 1) return { f: mesmos[0] };
    if (mesmos.length > 1) return { erro: `Há ${mesmos.length} fornecedores com o nome «${t}». Use o nº de fornecedor.` };
    return { erro: `Fornecedor «${t}» não encontrado. Importe primeiro os fornecedores ou use o nº de fornecedor.` };
  };
  // Mesma regra da BD: por nome, preferindo a família de topo.
  const familiaPorNome = new Map<string, string>();
  for (const f of [...familias].sort((a, b) => Number(a.familia_pai_id !== null) - Number(b.familia_pai_id !== null))) {
    const k = f.nome.toLowerCase().trim();
    if (!familiaPorNome.has(k)) familiaPorNome.set(k, f.id);
  }
  const familiasNovas = new Map<string, string>();

  const vistos = new Map<string, number>();
  const linhas: Plano["linhas"] = [];
  const amostra: LinhaAmostra[] = [];
  let novos = 0, atualizar = 0, iguais = 0;

  for (const { numero, celulas } of dados) {
    const v = (c: Campo) => valor(celulas, c);
    const limpo = (c: Campo) => v(c).replace(/[\u0000-\u001f\u007f]/g, "").trim();
    const codigoFicheiro = limpo("codigo");
    const ref = limpo("codigo_fornecedor");
    const textoForn = limpo("fornecedor");

    let forn: (typeof fornecedores)[number] | undefined;
    if (textoForn) {
      const r = resolverFornecedor(textoForn);
      if (r.erro) {
        reg.add(numero, "erro", r.erro);
        continue;
      }
      forn = r.f;
    } else if (ref) {
      reg.add(numero, "erro", `Tem «Código fornecedor» (${ref.slice(0, 60)}) mas falta o «Fornecedor».`);
      continue;
    }
    if (ref.length > 60) {
      reg.add(numero, "erro", "«Código fornecedor» com mais de 60 caracteres.");
      continue;
    }

    // Com fornecedor e código do fornecedor, o código do produto é <nº fornecedor>-<código fornecedor>.
    const codigo = forn && ref ? `${forn.codigo}-${ref}` : codigoFicheiro;
    if (!codigo) {
      reg.add(numero, "erro", "Falta o código (ou o fornecedor e o código fornecedor).");
      continue;
    }
    if (codigo.length < 2 || codigo.length > 70) {
      reg.add(numero, "erro", `Código «${codigo.slice(0, 80)}» inválido: entre 2 e 70 caracteres.`);
      continue;
    }
    const descricao = cortar(v("descricao"), 300);
    if (!descricao) {
      reg.add(numero, "erro", "Falta a descrição.");
      continue;
    }

    // Artigo existente: pelo código do fornecedor, pelo código do produto ou pelo código do ficheiro
    // (ex.: importado antes só com o código do TOC).
    const idPorRef = forn && ref ? porRef.get(chaveRef(forn.id, ref)) : undefined;
    const atual =
      (idPorRef ? porId.get(idPorRef) : undefined) ??
      porCodigo.get(codigo.toUpperCase()) ??
      (codigoFicheiro ? porCodigo.get(codigoFicheiro.toUpperCase()) : undefined);
    const chave = atual ? `id:${atual.id}` : `novo:${codigo.toUpperCase()}`;
    if (vistos.has(chave)) {
      reg.add(numero, "erro", `Artigo repetido no ficheiro (igual à linha ${vistos.get(chave)}).`);
      continue;
    }
    if (forn && ref && idPorRef === undefined) {
      const k = `ref:${chaveRef(forn.id, ref)}`;
      if (vistos.has(k)) {
        reg.add(numero, "erro", `Código fornecedor repetido no ficheiro (igual à linha ${vistos.get(k)}).`);
        continue;
      }
      vistos.set(k, numero);
    }
    vistos.set(chave, numero);

    const ficheiro: { descricao: string; unidade?: string; iva_taxa?: number; preco_venda_habitual?: number; preco_compra?: number; notas?: string; arquivado?: boolean } = { descricao };

    const uni = v("unidade");
    if (uni) {
      const u = MAPA_UNIDADES.get(normalizar(uni));
      if (u) ficheiro.unidade = u;
      else reg.add(numero, "aviso", `Unidade «${uni}» desconhecida: fica «un». Unidades da app: un, m, m2, m3, kg, l, cx, rolo, par, conj.`);
    }
    const ivaTxt = v("iva");
    let iva: number | null = null;
    if (ivaTxt) {
      iva = lerIva(ivaTxt);
      if (iva === null) reg.add(numero, "aviso", `Taxa de IVA «${ivaTxt}» não reconhecida: fica 23%.`);
      else ficheiro.iva_taxa = iva;
    }
    const comIva = tem("iva_incluido") && sim(v("iva_incluido")) === true;
    const preco = (campo: Campo, rotulo: string): number | undefined => {
      const t = v(campo);
      if (!t) return undefined;
      const n = lerNumero(t);
      if (n === null || n < 0 || n >= 1e10) {
        reg.add(numero, "aviso", `${rotulo} inválido ignorado (${t}).`);
        return undefined;
      }
      return arred4(comIva ? n / (1 + (iva ?? atual?.iva_taxa ?? 23) / 100) : n);
    };
    const pv = preco("preco_venda", "Preço de venda");
    if (pv !== undefined) ficheiro.preco_venda_habitual = pv;
    const pc = preco("preco_compra", "Preço de compra");
    // O preço de compra de um artigo existente vem das compras: só se preenche se estiver vazio.
    if (pc !== undefined && pc > 0 && (!atual || atual.preco_compra === null)) ficheiro.preco_compra = pc;
    const notas = cortar(v("observacoes") || v("notas"), 2000);
    if (notas) ficheiro.notas = notas;
    if (tem("ativo") && v("ativo")) {
      const a = sim(v("ativo"));
      if (a !== null) ficheiro.arquivado = !a;
    }

    const nomeFamilia = cortar(v("familia"), 100);
    let familiaId: string | null | undefined;
    if (nomeFamilia) {
      const k = nomeFamilia.toLowerCase();
      familiaId = familiaPorNome.get(k) ?? null;
      if (!familiaId && !familiasNovas.has(k)) familiasNovas.set(k, nomeFamilia);
    }

    if (atual) {
      const final = { ...atual, ...ficheiro };
      const mudou: string[] = (["descricao", "unidade", "iva_taxa", "preco_venda_habitual", "preco_compra", "notas", "arquivado"] as const)
        .filter((c) => final[c] !== atual[c]);
      if (nomeFamilia && familiaId !== atual.familia_id) mudou.push("familia");
      const refNova = forn && ref && idPorRef === undefined;
      if ((forn && !atual.fornecedor_id) || refNova) mudou.push("fornecedor");
      if (mudou.length === 0) {
        iguais++;
        continue;
      }
      atualizar++;
      linhas.push({
        id: atual.id, descricao: final.descricao, unidade: final.unidade, iva_taxa: final.iva_taxa,
        preco_venda_habitual: final.preco_venda_habitual, preco_compra: final.preco_compra, notas: final.notas,
        arquivado: final.arquivado, familia: nomeFamilia, ordem: numero,
        fornecedor_id: forn?.id ?? null, referencia_fornecedor: forn && ref ? ref : null,
      });
      if (amostra.length < MAX_AMOSTRA) {
        amostra.push({ linha: numero, acao: "atualizar", chave: atual.codigo, nome: descricao, detalhe: `Muda: ${mudou.map(rotuloCampo).join(", ")}` });
      }
    } else {
      novos++;
      linhas.push({
        codigo, descricao, unidade: ficheiro.unidade ?? "un", iva_taxa: ficheiro.iva_taxa ?? 23,
        preco_venda_habitual: ficheiro.preco_venda_habitual ?? null, preco_compra: ficheiro.preco_compra ?? null,
        notas: ficheiro.notas ?? null, arquivado: ficheiro.arquivado ?? false, familia: nomeFamilia, ordem: numero,
        fornecedor_id: forn?.id ?? null, referencia_fornecedor: forn && ref ? ref : null,
      });
      if (amostra.length < MAX_AMOSTRA) {
        const p = ficheiro.preco_venda_habitual;
        amostra.push({
          linha: numero, acao: "novo", chave: codigo, nome: descricao,
          detalhe: [forn?.nome, nomeFamilia, ficheiro.unidade ?? "un", `IVA ${ficheiro.iva_taxa ?? 23}%`, p !== undefined ? `${p.toFixed(2).replace(".", ",")} €` : null]
            .filter(Boolean).join(" · "),
        });
      }
    }
  }

  // Só as famílias novas que vão mesmo ser usadas.
  const usadas = new Set(linhas.map((l) => (typeof l.familia === "string" ? l.familia.toLowerCase() : "")));
  return {
    contagens: { novos, atualizar, iguais },
    linhas,
    amostra,
    familiasNovas: [...familiasNovas].filter(([k]) => usadas.has(k)).map(([, n]) => n),
  };
}
