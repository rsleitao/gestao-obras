"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import { lerCampos } from "@/lib/validacao";
import { novaPalavraPasse } from "@/features/conta/palavra-passe";
import { vezesExposta } from "@/features/conta/seguranca";

const TOKEN = /^[0-9a-f]{64}$/;
const INVALIDO = "Este convite já não é válido (foi usado, cancelado ou expirou). Peça um novo a quem o enviou.";

export async function aceitarConvite(token: string, _anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  if (!TOKEN.test(token)) return { mensagem: INVALIDO };
  const supabase = await criarClienteSupabase();

  const { data: convite } = await supabase.rpc("ver_convite", { p_token: token });
  const email = convite?.[0]?.email;
  if (!email) return { mensagem: INVALIDO };

  const campos = lerCampos(formData, ["nova", "confirmacao"] as const);
  const r = z
    .object({ nova: novaPalavraPasse, confirmacao: z.string() })
    .refine((d) => d.nova === d.confirmacao, { path: ["confirmacao"], message: "Não coincide com a palavra-passe." })
    .refine((d) => !d.nova.toLowerCase().includes(email.split("@")[0].toLowerCase()), {
      path: ["nova"],
      message: "Não use o seu email na palavra-passe.",
    })
    .safeParse(campos);
  if (!r.success) return { ...errosValidacao(r.error, {}), valores: {} };

  const exposta = await vezesExposta(r.data.nova);
  if (exposta && exposta > 0) {
    const m = "Esta palavra-passe aparece em fugas de dados conhecidas. Escolha outra.";
    return { mensagem: m, erros: { nova: [m] } };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password: r.data.nova,
    options: { data: { convite: token } },
  });
  if (error) {
    if (error.code === "user_already_exists" || error.code === "email_exists") {
      return { mensagem: "Já existe uma conta com este email. Entre com a sua palavra-passe." };
    }
    if (error.code === "weak_password") return { mensagem: "A palavra-passe não cumpre as regras. Escolha outra mais longa." };
    if (error.status === 429) return { mensagem: "Demasiadas tentativas. Aguarde alguns minutos e tente de novo." };
    console.error("[aceitarConvite]", error.code, error.status, error.message);
    return { mensagem: "Não foi possível criar a conta. Confirme que o convite ainda é válido ou peça um novo." };
  }
  // Com a confirmação de email desligada no Supabase, a sessão começa já: segue para o 2FA.
  if (data.session) redirect("/mfa");
  redirect("/login?motivo=conta_criada");
}

/** Termina a sessão atual e volta ao convite (para o aceitar com a conta nova). */
export async function sairParaConvite(token: string) {
  const supabase = await criarClienteSupabase();
  await supabase.auth.signOut();
  redirect(TOKEN.test(token) ? `/convite/${token}` : "/login");
}
