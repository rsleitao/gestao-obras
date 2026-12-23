"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { mensagemErro } from "@/lib/erros";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import { dataObrigatoria, decimalObrigatorio, decimalOpcional, idValido, lerCampos, textoOpcional, uuidObrigatorio, uuidOpcional } from "@/lib/validacao";

const esquemaSaida = z
  .object({
    destino: z.enum(["obra", "saida"], "Escolha o destino."),
    destino_obra_id: uuidOpcional,
    parte_id: uuidOpcional,
    quantidade: decimalObrigatorio(3, "A quantidade").refine((v) => v > 0, "Tem de ser maior que zero."),
    data: dataObrigatoria(),
    preco_venda_unitario: decimalOpcional(4),
    motivo: textoOpcional(500),
  })
  .refine((s) => s.destino !== "obra" || s.destino_obra_id, { path: ["destino_obra_id"], message: "Escolha a obra." })
  .refine((s) => s.destino !== "saida" || s.motivo, { path: ["motivo"], message: "Indique o motivo (ex.: partido, uso interno, acerto de contagem)." });

/** Saída de stock de um artigo (FIFO, atómica): para uma obra ou outra saída. */
export async function registarSaida(artigoId: string, _anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(artigoId)) return { mensagem: "Artigo inválido." };

  const valores = lerCampos(formData, ["destino", "destino_obra_id", "parte_id", "quantidade", "data", "preco_venda_unitario", "motivo"] as const);
  const r = esquemaSaida.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);
  const paraObra = r.data.destino === "obra";

  const { error } = await supabase.rpc("saida_stock", {
    p_artigo_id: artigoId,
    p_destino_obra_id: paraObra ? r.data.destino_obra_id : null,
    p_quantidade: r.data.quantidade,
    p_data: r.data.data,
    p_preco_venda: paraObra ? r.data.preco_venda_unitario : null,
    p_motivo: r.data.motivo,
    p_parte_id: paraObra ? r.data.parte_id : null,
  });
  if (error) return { mensagem: mensagemErro(error, "saída de stock"), valores };

  revalidatePath("/armazem", "layout");
  revalidatePath("/obras", "layout");
  if (paraObra) redirect(`/obras/${r.data.destino_obra_id}?ok=atribuido`);
  redirect(`/armazem/${artigoId}?ok=saida`);
}

const esquemaDevolucao = z.object({
  fornecedor_id: uuidObrigatorio("O fornecedor"),
  quantidade: decimalObrigatorio(3, "A quantidade").refine((v) => v > 0, "Tem de ser maior que zero."),
  data: dataObrigatoria(),
  documento: textoOpcional(60),
  valor_recuperado_unitario: decimalOpcional(4),
  motivo: textoOpcional(500),
});

/** Devolução de stock ao fornecedor (só lotes comprados a ele, FIFO, atómica). */
export async function registarDevolucao(artigoId: string, _anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(artigoId)) return { mensagem: "Artigo inválido." };

  const valores = lerCampos(formData, ["fornecedor_id", "quantidade", "data", "documento", "valor_recuperado_unitario", "motivo"] as const);
  const r = esquemaDevolucao.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  const { error } = await supabase.rpc("devolucao_stock", {
    p_artigo_id: artigoId,
    p_fornecedor_id: r.data.fornecedor_id,
    p_quantidade: r.data.quantidade,
    p_data: r.data.data,
    p_documento: r.data.documento,
    // Vazio = cada lote é creditado ao seu custo.
    p_valor_unitario: r.data.valor_recuperado_unitario,
    p_motivo: r.data.motivo,
  });
  if (error) return { mensagem: mensagemErro(error, "devolução ao fornecedor"), valores };

  revalidatePath("/armazem", "layout");
  revalidatePath("/devolucoes", "layout");
  redirect(`/armazem/${artigoId}?ok=devolucao_fornecedor`);
}

/**
 * Anula um movimento do armazém (atribuição a uma obra, outra saída ou
 * devolução). As quantidades voltam ao lote de origem.
 */
export async function anularMovimento(sobraId: string, voltar: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(sobraId)) return { mensagem: "Registo inválido." };
  const destino = /^\/(armazem|obras|devolucoes)(\/[0-9a-f-]{36})?$/.test(voltar) ? voltar : "/armazem";

  const { error, count } = await supabase.from("sobras").delete({ count: "exact" }).eq("id", sobraId);
  if (error) {
    if (error.code === "23503") {
      return { mensagem: "Não é possível: esse material já tem sobras ou saídas registadas no destino. Anule-as primeiro." };
    }
    return { mensagem: mensagemErro(error, "anular movimento") };
  }
  if (count === 0) return { mensagem: "Movimento não encontrado." };

  revalidatePath("/armazem", "layout");
  revalidatePath("/obras", "layout");
  revalidatePath("/devolucoes", "layout");
  redirect(`${destino}?ok=movimento_anulado`);
}
