"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import { lerCampos, textoObrigatorio } from "@/lib/validacao";
import { registarEvento } from "@/features/conta/seguranca";

export type EstadoConvite = EstadoFormulario & { link?: string; nome?: string; email?: string };

const esquemaConvite = z.object({
  nome: textoObrigatorio(100, "O nome"),
  email: z.string().trim().toLowerCase().max(254, "Email demasiado longo.").pipe(z.email("Email inválido.")),
});

/** Endereço público da app, para montar o link do convite. */
async function origem(): Promise<string> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim();
  const proto = (h.get("x-forwarded-proto") ?? "").split(",")[0].trim() || (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function criarConvite(_anterior: EstadoConvite, formData: FormData): Promise<EstadoConvite> {
  const { supabase } = await exigirSessao();
  const valores = lerCampos(formData, ["nome", "email"] as const);
  const r = esquemaConvite.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  const { data: token, error } = await supabase.rpc("criar_convite", { p_email: r.data.email, p_nome: r.data.nome });
  if (error || !token) {
    if (error?.code === "P0001") return { mensagem: error.message, erros: { email: [error.message] }, valores };
    console.error("[criarConvite]", error?.code, error?.message);
    return { mensagem: "Não foi possível criar o convite. Tente de novo.", valores };
  }
  await registarEvento(supabase, "convite_criado", r.data.email);
  revalidatePath("/utilizadores");
  return { link: `${await origem()}/convite/${token}`, nome: r.data.nome, email: r.data.email };
}

const id = z.uuid();

export async function cancelarConvite(convite: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!id.safeParse(convite).success) return { mensagem: "Convite inválido." };
  const { data, error } = await supabase.rpc("cancelar_convite", { p_id: convite });
  if (error) {
    console.error("[cancelarConvite]", error.code, error.message);
    return { mensagem: "Não foi possível cancelar o convite." };
  }
  if (data) await registarEvento(supabase, "convite_cancelado");
  redirect("/utilizadores?ok=convite_cancelado");
}

export async function retirarAcesso(utilizador: string, email: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!id.safeParse(utilizador).success) return { mensagem: "Utilizador inválido." };
  const { data, error } = await supabase.rpc("retirar_acesso", { p_user: utilizador });
  if (error) {
    if (error.code !== "P0001") console.error("[retirarAcesso]", error.code, error.message);
    return { mensagem: error.code === "P0001" ? error.message : "Não foi possível retirar o acesso." };
  }
  if (data) await registarEvento(supabase, "acesso_retirado", email.slice(0, 200));
  redirect("/utilizadores?ok=acesso_retirado");
}

export async function reporAcesso(utilizador: string, email: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!id.safeParse(utilizador).success) return { mensagem: "Utilizador inválido." };
  const { data, error } = await supabase.rpc("repor_acesso", { p_user: utilizador });
  if (error) {
    console.error("[reporAcesso]", error.code, error.message);
    return { mensagem: "Não foi possível repor o acesso." };
  }
  if (data) await registarEvento(supabase, "acesso_reposto", email.slice(0, 200));
  redirect("/utilizadores?ok=acesso_reposto");
}
