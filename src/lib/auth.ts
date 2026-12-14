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

  // O token pode ainda dizer "2FA" depois de a sessão ter sido terminada
  // noutro dispositivo (ou por mudança de palavra-passe), ou baixada para aal1
  // (autenticador removido). O nível real vem do servidor de autenticação.
  const { data: nivel, error: erroSessao } = await supabase.rpc("nivel_sessao");
  if (erroSessao) console.error("[exigirSessao]", erroSessao.code, erroSessao.message);
  if (nivel !== "aal2") redirect("/verificar-sessao");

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
