import { NextResponse, type NextRequest } from "next/server";
import { criarClienteSupabase } from "@/lib/supabase/server";

/**
 * Chamado quando o token diz "2FA" mas o servidor de autenticação já não
 * concorda (ver exigirSessao):
 *  - sessão terminada noutro lado → limpa os cookies e volta ao login;
 *  - sessão baixada para aal1 (removeu-se o autenticador com que foi
 *    confirmada) → renova o token e pede de novo o código 2FA.
 */
export async function GET(request: NextRequest) {
  const supabase = await criarClienteSupabase();
  const { data: nivel } = await supabase.rpc("nivel_sessao");
  const destino = (caminho: string) => {
    const r = NextResponse.redirect(new URL(caminho, request.url));
    r.headers.set("Cache-Control", "private, no-store");
    return r;
  };

  if (nivel === "aal2") return destino("/");
  if (nivel === "aal1") {
    const { error } = await supabase.auth.refreshSession();
    if (!error) return destino("/mfa?motivo=reverificar");
  }

  await supabase.auth.signOut({ scope: "local" });
  const resposta = destino("/login?motivo=sessao");
  // Garante a limpeza mesmo que o Supabase já não reconheça a sessão.
  for (const c of request.cookies.getAll()) {
    if (c.name.startsWith("sb-")) resposta.cookies.delete(c.name);
  }
  return resposta;
}
