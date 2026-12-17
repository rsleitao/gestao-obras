import "server-only";
import { unzipSync } from "fflate";

/**
 * Leitor mínimo de ficheiros .xlsx (só valores, sem fórmulas nem estilos).
 *
 * Porquê não uma biblioteca: as habituais (ex.: SheetJS na versão do npm) têm
 * vulnerabilidades conhecidas e trazem muito mais do que precisamos. Aqui só se
 * descomprimem as partes necessárias, com limites de tamanho (contra "zip
 * bombs"), e o XML é lido com expressões regulares sem DTD nem entidades
 * externas (não há XXE possível).
 */

export class ErroFicheiro extends Error {}

export type Folha = {
  nome: string;
  /** Linhas não vazias; `numero` é o nº da linha no Excel (1 = primeira). */
  linhas: { numero: number; celulas: string[] }[];
};

const MAX_DESCOMPRIMIDO = 40 * 1024 * 1024; // por parte
const MAX_TOTAL = 80 * 1024 * 1024;
export const MAX_LINHAS = 5000;
const MAX_COLUNAS = 80;
const INVALIDO = "O ficheiro não é um Excel (.xlsx) válido. No Excel, use «Guardar como» › «Livro do Excel (.xlsx)».";

const decoder = new TextDecoder("utf-8");

function partesNecessarias(nome: string): boolean {
  return (
    nome === "xl/workbook.xml" ||
    nome === "xl/_rels/workbook.xml.rels" ||
    nome === "xl/sharedStrings.xml" ||
    /^xl\/worksheets\/[^/]+\.xml$/.test(nome)
  );
}

function descomprimir(dados: Uint8Array): Map<string, string> {
  let total = 0;
  let ficheiros: Record<string, Uint8Array>;
  try {
    ficheiros = unzipSync(dados, {
      filter: (f) => {
        if (!partesNecessarias(f.name)) return false;
        if (f.originalSize > MAX_DESCOMPRIMIDO) throw new ErroFicheiro("O ficheiro é demasiado grande.");
        total += f.originalSize;
        if (total > MAX_TOTAL) throw new ErroFicheiro("O ficheiro é demasiado grande.");
        return true;
      },
    });
  } catch (e) {
    if (e instanceof ErroFicheiro) throw e;
    throw new ErroFicheiro(INVALIDO);
  }
  const partes = new Map<string, string>();
  for (const [nome, conteudo] of Object.entries(ficheiros)) {
    // O tamanho declarado no zip pode mentir: confirma o real.
    if (conteudo.length > MAX_DESCOMPRIMIDO) throw new ErroFicheiro("O ficheiro é demasiado grande.");
    partes.set(nome, decoder.decode(conteudo));
  }
  return partes;
}

/** Descodifica entidades XML e os escapes _xHHHH_ do Office. */
function texto(xml: string): string {
  return xml
    .replace(/&(lt|gt|amp|quot|apos|#\d{1,7}|#x[0-9a-fA-F]{1,6});/g, (_, e: string) => {
      switch (e) {
        case "lt": return "<";
        case "gt": return ">";
        case "amp": return "&";
        case "quot": return '"';
        case "apos": return "'";
      }
      const n = e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
    })
    .replace(/_x([0-9a-fA-F]{4})_/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
}

function atributo(atributos: string, nome: string): string | null {
  const m = new RegExp(`(?:^|\\s)${nome}\\s*=\\s*("([^"]*)"|'([^']*)')`).exec(atributos);
  return m ? texto(m[2] ?? m[3] ?? "") : null;
}

/** Junta os <t> de um texto rico, ignorando as leituras fonéticas (<rPh>). */
function textoRico(xml: string): string {
  const semFonetica = xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "");
  let r = "";
  for (const m of semFonetica.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)) r += texto(m[1]);
  return r;
}

function textosPartilhados(xml: string | undefined): string[] {
  if (!xml) return [];
  const r: string[] = [];
  for (const m of xml.matchAll(/<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)) r.push(textoRico(m[1] ?? ""));
  return r;
}

function indiceColuna(ref: string | null): number | null {
  const m = ref ? /^([A-Z]{1,3})/.exec(ref) : null;
  if (!m) return null;
  let n = 0;
  for (const c of m[1]) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

/** Números guardados como número: normaliza (ex.: 1.2E-3 → 0.0012; 12.299999999 → 12.3). */
function numero(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v.trim();
  return String(Math.round(n * 1e6) / 1e6);
}

function lerFolha(xml: string, partilhados: string[]): Folha["linhas"] {
  const linhas: Folha["linhas"] = [];
  let ultimaLinha = 0;
  for (const mLinha of xml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    const numeroLinha = Number(atributo(mLinha[1], "r")) || ultimaLinha + 1;
    ultimaLinha = numeroLinha;
    if (!mLinha[2]) continue;
    const celulas: string[] = [];
    let proxima = 0;
    for (const mCel of mLinha[2].matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const col = indiceColuna(atributo(mCel[1], "r")) ?? proxima;
      proxima = col + 1;
      if (col >= MAX_COLUNAS || !mCel[2]) continue;
      const tipo = atributo(mCel[1], "t");
      const v = /<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/.exec(mCel[2]);
      let valor = "";
      if (tipo === "inlineStr") valor = textoRico(mCel[2]);
      else if (!v) continue;
      else if (tipo === "s") valor = partilhados[Number(v[1])] ?? "";
      else if (tipo === "b") valor = v[1].trim() === "1" ? "Sim" : "Não";
      else if (tipo === "e") valor = "";
      else if (tipo === "str") valor = texto(v[1]);
      else valor = numero(texto(v[1]));
      while (celulas.length < col) celulas.push("");
      celulas[col] = valor.trim();
    }
    if (celulas.some((c) => c !== "")) {
      linhas.push({ numero: numeroLinha, celulas });
      if (linhas.length > MAX_LINHAS + 20) {
        throw new ErroFicheiro(`O ficheiro tem mais de ${MAX_LINHAS} linhas. Divida-o em vários ficheiros.`);
      }
    }
  }
  return linhas;
}

/** Lê todas as folhas, pela ordem do livro. */
export function lerXlsx(dados: Uint8Array): Folha[] {
  // Assinatura zip ("PK\3\4"): rejeita logo .xls antigos, CSV, PDF...
  if (dados.length < 4 || dados[0] !== 0x50 || dados[1] !== 0x4b || dados[2] !== 3 || dados[3] !== 4) {
    throw new ErroFicheiro(INVALIDO);
  }
  const partes = descomprimir(dados);
  const livro = partes.get("xl/workbook.xml");
  if (!livro) throw new ErroFicheiro(INVALIDO);

  const alvos = new Map<string, string>();
  for (const m of (partes.get("xl/_rels/workbook.xml.rels") ?? "").matchAll(/<(?:\w+:)?Relationship\b([^>]*)>/g)) {
    const id = atributo(m[1], "Id");
    const alvo = atributo(m[1], "Target");
    if (id && alvo) alvos.set(id, alvo.startsWith("/") ? alvo.slice(1) : `xl/${alvo}`);
  }

  const partilhados = textosPartilhados(partes.get("xl/sharedStrings.xml"));
  const folhas: Folha[] = [];
  for (const m of livro.matchAll(/<(?:\w+:)?sheet\b([^>]*)>/g)) {
    const nome = atributo(m[1], "name") ?? "";
    const rid = atributo(m[1], "r:id") ?? atributo(m[1], "id");
    const caminho = rid ? alvos.get(rid) : undefined;
    const xml = caminho ? partes.get(caminho.replace(/\/\.\//g, "/")) : undefined;
    if (xml) folhas.push({ nome, linhas: lerFolha(xml, partilhados) });
  }
  if (folhas.length === 0) throw new ErroFicheiro(INVALIDO);
  return folhas;
}
