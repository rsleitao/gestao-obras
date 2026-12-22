import type { NextRequest } from "next/server";
import { exigirSessao } from "@/lib/auth";
import { hojeISO } from "@/lib/formatos";
import { relatorioCompras, relatorioObra, relatorioObras, relatorioPrecos } from "@/features/relatorios/dados";
import { lerFiltrosCompras, lerFiltrosObra, lerFiltrosObras, lerFiltrosPrecos, type Parametros } from "@/features/relatorios/filtros";
import { lerFiltrosMaoObra, relatorioMaoObra } from "@/features/mao-de-obra/dados";
import { gerarPdf } from "@/features/relatorios/pdf";
import { gerarXlsx } from "@/features/relatorios/xlsx";
import type { Relatorio } from "@/features/relatorios/modelo";

export const runtime = "nodejs";
export const maxDuration = 60;

const TIPOS = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const;

export async function GET(request: NextRequest) {
  const { supabase } = await exigirSessao();
  const p = Object.fromEntries(request.nextUrl.searchParams) as Parametros;
  const formato = p.formato === "xlsx" ? "xlsx" : "pdf";

  let relatorio: Relatorio | null;
  switch (p.r) {
    case "obra":
      relatorio = await relatorioObra(supabase, lerFiltrosObra(p));
      break;
    case "obras":
      relatorio = await relatorioObras(supabase, lerFiltrosObras(p));
      break;
    case "compras":
      relatorio = await relatorioCompras(supabase, lerFiltrosCompras(p, hojeISO()));
      break;
    case "mao_obra":
      relatorio = await relatorioMaoObra(supabase, lerFiltrosMaoObra(p));
      break;
    case "precos":
      relatorio = await relatorioPrecos(supabase, lerFiltrosPrecos(p));
      break;
    default:
      relatorio = null;
  }
  if (!relatorio) return new Response("Relatório não encontrado.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });

  const conteudo = formato === "xlsx" ? gerarXlsx(relatorio) : await gerarPdf(relatorio);
  const nome = `${relatorio.ficheiro}_${hojeISO()}.${formato}`;
  return new Response(new Blob([conteudo as BlobPart]), {
    headers: {
      "Content-Type": TIPOS[formato],
      "Content-Disposition": `attachment; filename="${nome}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
