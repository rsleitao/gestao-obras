"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { mensagemErro } from "@/lib/erros";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import { decimalObrigatorio, idValido, lerCampos } from "@/lib/validacao";
import { MESES_REVISAO_OPCOES } from "@/features/precos/constantes";

const esquemaPreco = z.object({ preco: decimalObrigatorio(4, "O preço") });

function atualizarPaginas(id: string) {
  revalidatePath("/artigos/precos");
  revalidatePath("/artigos");
  revalidatePath(`/artigos/${id}`);
  revalidatePath("/");
}

/**
 * Novo preço de venda habitual (ou o mesmo, confirmado). A data de revisão é
 * sempre posta pela base de dados. Vendas já registadas não mudam.
 */
export async function guardarPrecoRevisto(id: string, _anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Artigo inválido." };
  const valores = lerCampos(formData, ["preco"] as const);
  const r = esquemaPreco.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  const { error } = await supabase
    .from("artigos")
    .update({ preco_venda_habitual: r.data.preco, preco_venda_revisto_em: new Date().toISOString() })
    .eq("id", id);
  if (error) return { mensagem: mensagemErro(error, "guardar o preço"), valores };
  atualizarPaginas(id);
  redirect("/artigos/precos?ok=preco");
}

/** Confirma que o preço atual se mantém (renova a data de revisão). */
export async function manterPreco(id: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Artigo inválido." };
  const { error } = await supabase
    .from("artigos")
    .update({ preco_venda_revisto_em: new Date().toISOString() })
    .eq("id", id)
    .not("preco_venda_habitual", "is", null);
  if (error) return { mensagem: mensagemErro(error, "confirmar o preço") };
  atualizarPaginas(id);
  redirect("/artigos/precos?ok=preco_mantido");
}

const esquemaIntervalo = z.object({
  meses: z.coerce
    .number()
    .int()
    .refine((v) => (MESES_REVISAO_OPCOES as readonly number[]).includes(v), "Intervalo inválido."),
});

export async function guardarIntervaloRevisao(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  const valores = lerCampos(formData, ["meses"] as const);
  const r = esquemaIntervalo.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);
  const { error } = await supabase.from("definicoes").update({ meses_rever_precos: r.data.meses }).eq("unica", true);
  if (error) return { mensagem: mensagemErro(error, "guardar a definição"), valores };
  revalidatePath("/artigos/precos");
  revalidatePath("/");
  redirect("/artigos/precos?ok=guardado");
}
