"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { mensagemErro } from "@/lib/erros";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import { dataObrigatoria, decimalOpcional, idValido, lerCampos, textoOpcional } from "@/lib/validacao";

const esquema = z.object({
  documento: textoOpcional(60),
  valor_recuperado_unitario: decimalOpcional(4),
  data: dataObrigatoria(),
  motivo: textoOpcional(500),
});

/** Atualiza a nota de crédito de uma devolução (nº, valor creditado, data, notas). */
export async function guardarDevolucao(id: string, _anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };

  const valores = lerCampos(formData, ["documento", "valor_recuperado_unitario", "data", "motivo"] as const);
  const r = esquema.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  // Valor vazio = o custo efetivo do lote (a BD preenche).
  const { error, count } = await supabase.from("sobras").update(r.data, { count: "exact" }).eq("id", id).eq("devolucao", true);
  if (error) return { mensagem: mensagemErro(error, "guardar devolução"), valores };
  if (count === 0) return { mensagem: "Devolução não encontrada.", valores };

  revalidatePath("/devolucoes", "layout");
  revalidatePath("/obras", "layout");
  revalidatePath("/armazem", "layout");
  redirect(`/devolucoes/${id}?ok=devolucao_guardada`);
}
