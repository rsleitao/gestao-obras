"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteSupabase } from "@/lib/supabase/server";
import type { EstadoFormulario } from "@/lib/formulario";
import { lerCampos } from "@/lib/validacao";
import { registarEvento } from "@/features/conta/seguranca";

const esquema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(200),
});

export async function entrar(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const campos = lerCampos(formData, ["email", "password"] as const);
  const r = esquema.safeParse(campos);
  if (!r.success) {
    return { mensagem: "Indique o email e a palavra-passe.", valores: { email: campos.email } };
  }

  const supabase = await criarClienteSupabase();
  const { error } = await supabase.auth.signInWithPassword(r.data);
  if (error) {
    // Mensagem genérica: não revela se o email existe.
    const mensagem =
      error.status === 429
        ? "Demasiadas tentativas. Aguarde alguns minutos e tente de novo."
        : "Email ou palavra-passe incorretos.";
    return { mensagem, valores: { email: campos.email } };
  }

  await registarEvento(supabase, "palavra_passe_aceite");
  redirect("/mfa");
}

export async function sair() {
  const supabase = await criarClienteSupabase();
  await supabase.auth.signOut();
  redirect("/login");
}
