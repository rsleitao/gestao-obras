"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { mensagemErro } from "@/lib/erros";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import { TAXAS_IVA, UNIDADES_ARTIGO } from "@/lib/formatos";
import {
  decimalOpcional,
  idValido,
  lerCampos,
  textoObrigatorio,
  textoOpcional,
  uuidObrigatorio,
  uuidOpcional,
} from "@/lib/validacao";

const CAMPOS = [
  "codigo",
  "descricao",
  "fornecedor_id",
  "referencia_fornecedor",
  "familia_id",
  "unidade",
  "iva_taxa",
  "preco_venda_habitual",
  "preco_compra",
  "notas",
] as const;

const esquema = z
  .object({
    codigo: z
      .string()
      .trim()
      .max(70, "Máximo de 70 caracteres.")
      .refine((v) => v === "" || (v.length >= 2 && !/[\u0000-\u001f\u007f]/.test(v)), "Mínimo de 2 caracteres."),
    descricao: textoObrigatorio(300, "A descrição"),
    fornecedor_id: uuidOpcional,
    referencia_fornecedor: textoOpcional(60),
    familia_id: uuidOpcional,
    unidade: z.enum(Object.keys(UNIDADES_ARTIGO) as [keyof typeof UNIDADES_ARTIGO], "Unidade inválida."),
    iva_taxa: z.coerce
      .number()
      .refine((v) => (TAXAS_IVA as readonly number[]).includes(v), "Taxa de IVA inválida."),
    preco_venda_habitual: decimalOpcional(4),
    preco_compra: decimalOpcional(4),
    notas: textoOpcional(2000),
  })
  .refine((a) => !a.referencia_fornecedor || a.fornecedor_id, {
    path: ["fornecedor_id"],
    message: "Escolha o fornecedor deste código.",
  });

async function guardar(id: string | null, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (id !== null && !idValido(id)) return { mensagem: "Registo inválido." };

  const valores = lerCampos(formData, CAMPOS);
  const r = esquema.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  if (id) {
    if (r.data.codigo === "") {
      return errosValidacao(
        new z.ZodError([{ code: "custom", path: ["codigo"], message: "O código é obrigatório.", input: "" }]),
        valores,
      );
    }
    const { error } = await supabase.from("artigos").update(r.data).eq("id", id);
    if (error) return { mensagem: mensagemErro(error, "guardar artigo"), valores };
    revalidatePath("/artigos");
    redirect(`/artigos/${id}?ok=guardado`);
  }

  // Ao criar, o código é sempre gerado pela base de dados:
  // <nº do fornecedor>-<código do fornecedor> ou, sem este, a partir da família.
  const { data, error } = await supabase
    .from("artigos")
    .insert({ ...r.data, codigo: "" })
    .select("id")
    .single();
  if (error) return { mensagem: mensagemErro(error, "criar artigo"), valores };
  revalidatePath("/artigos");
  redirect(`/artigos/${data.id}?ok=guardado`);
}

export async function criarArtigo(_anterior: EstadoFormulario, formData: FormData) {
  return guardar(null, formData);
}

export async function atualizarArtigo(id: string, _anterior: EstadoFormulario, formData: FormData) {
  return guardar(id, formData);
}

export async function arquivarArtigo(id: string, arquivar: boolean): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };
  const { error } = await supabase.from("artigos").update({ arquivado: arquivar }).eq("id", id);
  if (error) return { mensagem: mensagemErro(error, "arquivar artigo") };
  revalidatePath("/artigos");
  redirect(`/artigos?ok=${arquivar ? "arquivado" : "reativado"}`);
}

export async function eliminarArtigo(id: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };
  const { error, count } = await supabase.from("artigos").delete({ count: "exact" }).eq("id", id);
  if (error) return { mensagem: mensagemErro(error, "eliminar artigo") };
  if (count === 0) return { mensagem: "Registo não encontrado." };
  revalidatePath("/artigos");
  redirect("/artigos?ok=eliminado");
}

// --- Referências por fornecedor ---------------------------------------------

const esquemaReferencia = z.object({
  fornecedor_id: uuidObrigatorio("O fornecedor"),
  referencia: textoObrigatorio(60, "A referência"),
});

export async function adicionarReferencia(artigoId: string, _anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(artigoId)) return { mensagem: "Artigo inválido." };

  const valores = lerCampos(formData, ["fornecedor_id", "referencia"] as const);
  const r = esquemaReferencia.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  const { error } = await supabase.from("artigo_referencias").insert({ artigo_id: artigoId, ...r.data });
  if (error) return { mensagem: mensagemErro(error, "adicionar referência"), valores };

  revalidatePath(`/artigos/${artigoId}`);
  return {};
}

export async function removerReferencia(artigoId: string, referenciaId: string): Promise<void> {
  const { supabase } = await exigirSessao();
  if (!idValido(artigoId) || !idValido(referenciaId)) return;
  await supabase.from("artigo_referencias").delete().eq("id", referenciaId).eq("artigo_id", artigoId);
  revalidatePath(`/artigos/${artigoId}`);
}
