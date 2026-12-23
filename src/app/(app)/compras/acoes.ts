"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { mensagemErro } from "@/lib/erros";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import {
  dataObrigatoria,
  decimalObrigatorio,
  decimalOpcional,
  idValido,
  lerCampos,
  textoOpcional,
  uuidObrigatorio,
  uuidOpcional,
} from "@/lib/validacao";
import { ARMAZEM } from "./calculo";

const MAX_LINHAS = 500;

const esquemaCabecalho = z.object({
  fornecedor_id: uuidObrigatorio("O fornecedor"),
  data: dataObrigatoria(),
  documento: textoOpcional(60),
  notas: textoOpcional(2000),
});
const CAMPOS_CABECALHO = ["fornecedor_id", "data", "documento", "notas"] as const;

// Destino da linha: uma obra ou o armazém (obra_id nulo).
const destino = z
  .string()
  .trim()
  .refine((v) => v === ARMAZEM || idValido(v), "Escolha a obra ou o armazém.")
  .transform((v) => (v === ARMAZEM ? null : v));

const esquemaLinha = z.object({
  artigo_id: uuidObrigatorio("O artigo"),
  obra_id: destino,
  // Vazio = Orçamento (a BD garante que a parte é da obra).
  parte_id: uuidOpcional,
  quantidade: decimalObrigatorio(3, "A quantidade").refine((v) => v > 0, "Tem de ser maior que zero."),
  custo_unitario: decimalObrigatorio(4, "O custo"),
  desconto_pct: decimalOpcional(2).refine((v) => v == null || v <= 100, "Máximo 100%."),
  preco_venda_unitario: decimalOpcional(4),
  notas: textoOpcional(500),
});
const CAMPOS_LINHA = ["artigo_id", "obra_id", "parte_id", "quantidade", "custo_unitario", "desconto_pct", "preco_venda_unitario", "notas"] as const;

type LinhaBruta = Record<(typeof CAMPOS_LINHA)[number], string>;

function lerLinhas(json: string): LinhaBruta[] | null {
  try {
    const dados: unknown = JSON.parse(json);
    if (!Array.isArray(dados) || dados.length > MAX_LINHAS) return null;
    return dados.map((d) => {
      const o = (typeof d === "object" && d !== null ? d : {}) as Record<string, unknown>;
      const l = {} as LinhaBruta;
      for (const c of CAMPOS_LINHA) l[c] = typeof o[c] === "string" ? (o[c] as string) : "";
      return l;
    });
  } catch {
    return null;
  }
}

// --- Nova compra (cabeçalho + linhas numa só transação) ---------------------

export async function registarCompra(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  const valores = lerCampos(formData, [...CAMPOS_CABECALHO, "linhas"] as const);

  const erros: Record<string, string[]> = {};
  const cab = esquemaCabecalho.safeParse(valores);
  if (!cab.success) Object.assign(erros, errosValidacao(cab.error, valores).erros);

  const brutas = lerLinhas(valores.linhas);
  if (!brutas) return { mensagem: "Linhas inválidas.", valores };
  if (brutas.length === 0) return { mensagem: "Adicione pelo menos uma linha.", erros, valores };

  const linhas: z.infer<typeof esquemaLinha>[] = [];
  brutas.forEach((b, i) => {
    const r = esquemaLinha.safeParse(b);
    if (r.success) linhas.push(r.data);
    else for (const issue of r.error.issues) (erros[`linha_${i}_${String(issue.path[0])}`] ??= []).push(issue.message);
  });
  if (!cab.success || Object.keys(erros).length) return { mensagem: "Corrija os campos assinalados.", erros, valores };

  const { data: id, error } = await supabase.rpc("registar_compra", {
    p_fornecedor_id: cab.data.fornecedor_id,
    p_data: cab.data.data,
    p_documento: cab.data.documento ?? "",
    p_notas: cab.data.notas ?? "",
    p_linhas: linhas.map((l) => ({ ...l, parte_id: l.obra_id ? l.parte_id : null })),
  });
  if (error) return { mensagem: mensagemErro(error, "registar compra"), valores };

  revalidatePath("/compras");
  revalidatePath("/obras", "layout");
  revalidatePath("/armazem", "layout");
  redirect(`/compras/${id}?ok=compra`);
}

// --- Cabeçalho ---------------------------------------------------------------

export async function atualizarCompra(id: string, _anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };
  const valores = lerCampos(formData, CAMPOS_CABECALHO);
  const r = esquemaCabecalho.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  const { error } = await supabase.from("compras").update(r.data).eq("id", id);
  if (error) return { mensagem: mensagemErro(error, "atualizar compra"), valores };
  revalidatePath("/compras", "layout");
  revalidatePath("/obras", "layout");
  revalidatePath("/armazem", "layout");
  redirect(`/compras/${id}?ok=guardado`);
}

export async function eliminarCompra(id: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };
  const { error, count } = await supabase.from("compras").delete({ count: "exact" }).eq("id", id);
  if (error) {
    if (error.code === "23503") return { mensagem: "Não é possível: há sobras registadas sobre material desta compra. Anule-as primeiro." };
    return { mensagem: mensagemErro(error, "eliminar compra") };
  }
  if (count === 0) return { mensagem: "Compra não encontrada." };
  revalidatePath("/compras", "layout");
  revalidatePath("/obras", "layout");
  revalidatePath("/armazem", "layout");
  redirect("/compras?ok=eliminado");
}

// --- Linhas ------------------------------------------------------------------

export async function guardarLinha(
  compraId: string,
  materialId: string | null,
  _anterior: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(compraId) || (materialId !== null && !idValido(materialId))) return { mensagem: "Registo inválido." };
  const valores = lerCampos(formData, CAMPOS_LINHA);
  const r = esquemaLinha.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);
  // Parte só numa obra; sem parte, ao editar mantém-se a atual (ou o Orçamento, se mudar de obra).
  const { parte_id, ...resto } = r.data;
  const linha = { ...resto, desconto_pct: resto.desconto_pct ?? 0, ...(resto.obra_id && parte_id ? { parte_id } : {}) };

  const { error } = materialId
    ? await supabase.from("materiais").update(linha).eq("id", materialId).eq("compra_id", compraId)
    : await supabase.from("materiais").insert({ ...linha, compra_id: compraId });
  if (error) return { mensagem: mensagemErro(error, "guardar linha"), valores };

  revalidatePath("/compras", "layout");
  revalidatePath("/obras", "layout");
  revalidatePath("/armazem", "layout");
  redirect(`/compras/${compraId}?ok=guardado`);
}

export async function eliminarLinha(compraId: string, materialId: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(compraId) || !idValido(materialId)) return { mensagem: "Registo inválido." };
  const { error, count } = await supabase.from("materiais").delete({ count: "exact" }).eq("id", materialId).eq("compra_id", compraId);
  if (error) {
    if (error.code === "23503") return { mensagem: "Há sobras registadas sobre esta linha. Anule-as primeiro." };
    return { mensagem: mensagemErro(error, "eliminar linha") };
  }
  if (count === 0) return { mensagem: "Linha não encontrada." };
  revalidatePath("/compras", "layout");
  revalidatePath("/obras", "layout");
  revalidatePath("/armazem", "layout");
  redirect(`/compras/${compraId}?ok=eliminado`);
}
