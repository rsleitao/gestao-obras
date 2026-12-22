import "server-only";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { alinhaDireita, formatarCelula, formatarValor, type Relatorio, type Seccao } from "./modelo";

const cinza = "#475569";

/** O Intl pt-PT usa U+202F (espaço fino) nos milhares; a Helvetica do PDF não o tem. */
const txt = (v: string) => v.replace(/\u202F/g, "\u00A0");
const borda = "#cbd5e1";

const s = StyleSheet.create({
  pagina: { paddingTop: 36, paddingBottom: 44, paddingHorizontal: 32, fontFamily: "Helvetica", fontSize: 8, color: "#0f172a" },
  titulo: { fontSize: 15, fontFamily: "Helvetica-Bold" },
  subtitulo: { fontSize: 10, color: cinza, marginTop: 2 },
  filtros: { flexDirection: "row", flexWrap: "wrap", marginTop: 8, columnGap: 14, rowGap: 2 },
  filtro: { fontSize: 8, color: cinza },
  resumo: { flexDirection: "row", flexWrap: "wrap", marginTop: 12, gap: 6 },
  caixa: { borderWidth: 1, borderColor: borda, borderRadius: 3, paddingVertical: 5, paddingHorizontal: 8, minWidth: 90 },
  caixaDestaque: { borderColor: "#1d4ed8" },
  caixaRotulo: { fontSize: 7, color: cinza, textTransform: "uppercase" },
  caixaValor: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 2 },
  seccao: { marginTop: 16 },
  seccaoTitulo: { fontSize: 10, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  linha: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
  cabecalho: { flexDirection: "row", backgroundColor: "#e2e8f0" },
  total: { flexDirection: "row", borderTopWidth: 1, borderTopColor: "#64748b" },
  celula: { paddingVertical: 3, paddingHorizontal: 3 },
  negrito: { fontFamily: "Helvetica-Bold" },
  direita: { textAlign: "right" },
  vazio: { color: cinza, fontStyle: "italic" },
  notas: { marginTop: 14 },
  nota: { fontSize: 7.5, color: cinza, marginBottom: 2 },
  rodape: { position: "absolute", bottom: 20, left: 32, right: 32, flexDirection: "row", justifyContent: "space-between", fontSize: 7, color: "#64748b" },
});

function Tabela({ seccao }: { seccao: Seccao }) {
  const soma = seccao.colunas.reduce((t, c) => t + c.largura, 0);
  const largura = (l: number) => `${((l / soma) * 100).toFixed(3)}%`;
  return (
    <View style={s.seccao}>
      <Text style={s.seccaoTitulo} minPresenceAhead={40}>
        {seccao.titulo}
      </Text>
      {seccao.linhas.length === 0 ? (
        <Text style={s.vazio}>{seccao.vazio ?? "Sem registos."}</Text>
      ) : (
        <View>
          <View style={s.cabecalho} fixed>
            {seccao.colunas.map((c) => (
              <Text key={c.chave} style={[s.celula, s.negrito, { width: largura(c.largura) }, alinhaDireita(c.tipo) ? s.direita : {}]}>
                {c.titulo}
              </Text>
            ))}
          </View>
          {seccao.linhas.map((l, i) => (
            <View key={i} style={s.linha} wrap={false}>
              {seccao.colunas.map((c) => (
                <Text key={c.chave} style={[s.celula, { width: largura(c.largura) }, alinhaDireita(c.tipo) ? s.direita : {}]}>
                  {txt(formatarCelula(l[c.chave], c))}
                </Text>
              ))}
            </View>
          ))}
          {seccao.totais && (
            <View style={s.total} wrap={false}>
              {seccao.colunas.map((c) => (
                <Text key={c.chave} style={[s.celula, s.negrito, { width: largura(c.largura) }, alinhaDireita(c.tipo) ? s.direita : {}]}>
                  {seccao.totais?.[c.chave] == null ? "" : txt(formatarValor(seccao.totais[c.chave], c.tipo))}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function Documento({ r, geradoEm }: { r: Relatorio; geradoEm: string }) {
  return (
    <Document title={r.titulo} author="Gestão de Obras" creator="Gestão de Obras" producer="Gestão de Obras" language="pt-PT">
      <Page size="A4" orientation={r.paisagem ? "landscape" : "portrait"} style={s.pagina}>
        <Text style={s.titulo}>{r.titulo}</Text>
        {r.subtitulo && <Text style={s.subtitulo}>{r.subtitulo}</Text>}
        {r.filtros.length > 0 && (
          <View style={s.filtros}>
            {r.filtros.map((f) => (
              <Text key={f.rotulo} style={s.filtro}>
                <Text style={s.negrito}>{f.rotulo}:</Text> {f.valor}
              </Text>
            ))}
          </View>
        )}
        {r.resumo.length > 0 && (
          <View style={s.resumo} wrap={false}>
            {r.resumo.map((x) => (
              <View key={x.rotulo} style={x.destaque ? [s.caixa, s.caixaDestaque] : s.caixa}>
                <Text style={s.caixaRotulo}>{x.rotulo}</Text>
                <Text style={s.caixaValor}>{txt(formatarValor(x.valor, x.tipo))}</Text>
              </View>
            ))}
          </View>
        )}
        {r.seccoes.map((sec) => (
          <Tabela key={sec.titulo} seccao={sec} />
        ))}
        {r.notas.length > 0 && (
          <View style={s.notas} wrap={false}>
            {r.notas.map((n) => (
              <Text key={n} style={s.nota}>
                {n}
              </Text>
            ))}
          </View>
        )}
        <View style={s.rodape} fixed>
          <Text>Gerado em {geradoEm}</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function gerarPdf(r: Relatorio): Promise<Uint8Array> {
  const geradoEm = new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" }).format(new Date());
  const buffer = await renderToBuffer(<Documento r={r} geradoEm={geradoEm} />);
  return new Uint8Array(buffer);
}
