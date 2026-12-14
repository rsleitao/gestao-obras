import "server-only";
import { strToU8, zipSync } from "fflate";
import type { Relatorio, Seccao, TipoValor, Valor } from "./modelo";

/*
 * Gerador mínimo de .xlsx (Office Open XML), sem dependências além do zip.
 * Os textos são sempre escritos como texto ("inlineStr"), nunca como
 * fórmulas, pelo que conteúdo começado por "=" não é executado no Excel.
 */

// Índices de estilo em <cellXfs> (ver ESTILOS).
const E = { normal: 0, cabecalho: 1, euro: 2, preco: 3, data: 4, pct: 5, numero: 6, titulo: 7, negrito: 8, euroN: 9, numeroN: 10, pctN: 11, precoN: 12 } as const;

const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="4">
<numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/>
<numFmt numFmtId="165" formatCode="#,##0.00##\\ &quot;€&quot;"/>
<numFmt numFmtId="166" formatCode="dd/mm/yyyy"/>
<numFmt numFmtId="167" formatCode="0.0&quot;%&quot;"/>
</numFmts>
<fonts count="3">
<font><sz val="10"/><name val="Calibri"/></font>
<font><b/><sz val="10"/><name val="Calibri"/></font>
<font><b/><sz val="14"/><name val="Calibri"/></font>
</fonts>
<fills count="3">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left/><right/><top style="thin"><color rgb="FF94A3B8"/></top><bottom/><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="13">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="167" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
<xf numFmtId="164" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
<xf numFmtId="167" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
<xf numFmtId="165" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function esc(texto: string) {
  return texto
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function letra(coluna: number) {
  let s = "";
  for (let n = coluna + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** Data "YYYY-MM-DD" para número de série do Excel. */
function serieData(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return (Date.UTC(a, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000;
}

function estiloPara(tipo: TipoValor, total: boolean) {
  switch (tipo) {
    case "euro":
      return total ? E.euroN : E.euro;
    case "preco":
      return total ? E.precoN : E.preco;
    case "pct":
      return total ? E.pctN : E.pct;
    case "numero":
      return total ? E.numeroN : E.numero;
    case "data":
      return total ? E.negrito : E.data;
    default:
      return total ? E.negrito : E.normal;
  }
}

function celula(ref: string, v: Valor, tipo: TipoValor, estilo: number) {
  if (v == null || v === "") return estilo ? `<c r="${ref}" s="${estilo}"/>` : "";
  if (typeof v === "number" && Number.isFinite(v)) return `<c r="${ref}" s="${estilo}"><v>${v}</v></c>`;
  if (tipo === "data" && typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) return `<c r="${ref}" s="${estilo}"><v>${serieData(v)}</v></c>`;
  return `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`;
}

const linha = (r: number, celulas: string) => `<row r="${r}">${celulas}</row>`;

function folha(conteudo: string, larguras: number[], extra = "", painel = "") {
  const cols = larguras.length
    ? `<cols>${larguras.map((l, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(Math.max(l, 6), 70)}" customWidth="1"/>`).join("")}</cols>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0">${painel}</sheetView></sheetViews>${cols}<sheetData>${conteudo}</sheetData>${extra}</worksheet>`;
}

function folhaResumo(r: Relatorio) {
  const linhas: string[] = [];
  let n = 1;
  linhas.push(linha(n, celula(`A${n}`, r.titulo, "texto", E.titulo)));
  n++;
  if (r.subtitulo) {
    linhas.push(linha(n, celula(`A${n}`, r.subtitulo, "texto", E.normal)));
    n++;
  }
  n++;
  for (const f of r.filtros) {
    linhas.push(linha(n, celula(`A${n}`, f.rotulo, "texto", E.negrito) + celula(`B${n}`, f.valor, "texto", E.normal)));
    n++;
  }
  if (r.filtros.length) n++;
  for (const x of r.resumo) {
    linhas.push(linha(n, celula(`A${n}`, x.rotulo, "texto", E.negrito) + celula(`B${n}`, x.valor, x.tipo, estiloPara(x.tipo, false))));
    n++;
  }
  if (r.notas.length) n++;
  for (const nota of r.notas) {
    linhas.push(linha(n, celula(`A${n}`, nota, "texto", E.normal)));
    n++;
  }
  return folha(linhas.join(""), [32, 40]);
}

function folhaSeccao(s: Seccao) {
  const ultima = letra(s.colunas.length - 1);
  const linhas: string[] = [linha(1, s.colunas.map((c, i) => celula(`${letra(i)}1`, c.titulo, "texto", E.cabecalho)).join(""))];
  s.linhas.forEach((l, j) => {
    const n = j + 2;
    linhas.push(linha(n, s.colunas.map((c, i) => celula(`${letra(i)}${n}`, l[c.chave] ?? null, c.tipo, estiloPara(c.tipo, false))).join("")));
  });
  if (s.totais) {
    const n = s.linhas.length + 2;
    linhas.push(linha(n, s.colunas.map((c, i) => celula(`${letra(i)}${n}`, s.totais?.[c.chave] ?? null, c.tipo, estiloPara(c.tipo, true))).join("")));
  }
  const filtro = s.linhas.length ? `<autoFilter ref="A1:${ultima}${s.linhas.length + 1}"/>` : "";
  const painel = `<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>`;
  return folha(linhas.join(""), s.colunas.map((c) => c.largura), filtro, painel);
}

/** Nomes de folha: máx. 31 caracteres, sem []:*?/\ e únicos. */
function nomesFolhas(nomes: string[]) {
  const usados = new Set<string>();
  return nomes.map((n) => {
    const base = n.replace(/[[\]:*?/\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 28) || "Folha";
    let nome = base;
    for (let i = 2; usados.has(nome.toLowerCase()); i++) nome = `${base} ${i}`;
    usados.add(nome.toLowerCase());
    return nome;
  });
}

export function gerarXlsx(r: Relatorio): Uint8Array {
  const folhas = [folhaResumo(r), ...r.seccoes.map(folhaSeccao)];
  const nomes = nomesFolhas(["Resumo", ...r.seccoes.map((s) => s.titulo)]);
  const ficheiros: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${folhas
        .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
        .join("")}</Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nomes
        .map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
        .join("")}</sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${folhas
        .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
        .join("")}<Relationship Id="rId${folhas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    "xl/styles.xml": strToU8(ESTILOS),
  };
  folhas.forEach((f, i) => (ficheiros[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(f)));
  return zipSync(ficheiros, { level: 6 });
}
