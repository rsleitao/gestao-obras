import "server-only";
import { redirect } from "next/navigation";
import { criarClienteSupabase } from "@/lib/supabase/server";

/**
 * Garante sessão válida com 2FA (aal2). Usar no início de cada página e de
 * cada Server Action protegida. Devolve o cliente Supabase do utilizador.
 */
export async function exigirSessao() {
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (error || !claims) redirect("/login");
  if (claims.aal !== "aal2") redirect("/mfa");

  return {
    supabase,
    utilizador: { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" },
  };
}

/** Sessão iniciada (aal1 ou aal2) — usado apenas no fluxo de 2FA. */
export async function exigirLogin() {
  const supabase = await criarClienteSupabase();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");
  return { supabase, claims: data.claims };
}
