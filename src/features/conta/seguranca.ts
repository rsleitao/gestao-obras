import "server-only";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { getEnv } from "@/lib/env";
import type { ClienteSupabase } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

export type TipoEvento = Database["public"]["Tables"]["eventos_seguranca"]["Insert"]["tipo"];

/** IP e navegador do pedido (na Vercel, x-forwarded-for é definido pela própria plataforma). */
export async function origemPedido() {
  const h = await headers();
  const candidato = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim();
  return {
    ip: isIP(candidato) ? candidato : null,
    navegador: (h.get("user-agent") ?? "").slice(0, 400) || null,
  };
}

/**
 * Acrescenta um evento ao registo de segurança. Nunca interrompe a operação
 * principal: se falhar, fica apenas no log do servidor.
 */
export async function registarEvento(supabase: ClienteSupabase, tipo: TipoEvento, detalhe?: string) {
  try {
    const { ip, navegador } = await origemPedido();
    const { error } = await supabase
      .from("eventos_seguranca")
      .insert({ tipo, ip, navegador, detalhe: detalhe?.slice(0, 200) ?? null });
    if (error) console.error("[registarEvento]", tipo, error.code, error.message);
  } catch (e) {
    console.error("[registarEvento]", tipo, e);
  }
}

/**
 * Confirma a palavra-passe atual sem tocar na sessão do utilizador: entra com
 * um cliente temporário (sem cookies) e termina logo essa sessão auxiliar.
 * Devolve "limite" quando o Supabase recusa por excesso de tentativas.
 */
export async function confirmarPalavraPasse(email: string, password: string): Promise<"ok" | "errada" | "limite"> {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = getEnv();
  const temporario = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await temporario.auth.signInWithPassword({ email, password });
  if (error || !data.session) return error?.status === 429 ? "limite" : "errada";
  await temporario.auth.signOut({ scope: "local" });
  return "ok";
}

/**
 * Quantas vezes a palavra-passe aparece em fugas de dados conhecidas
 * (Have I Been Pwned, k-anonimato: só os 5 primeiros caracteres do SHA-1
 * saem do servidor; a palavra-passe nunca é enviada). Devolve null se o
 * serviço não responder: a verificação é uma ajuda, não bloqueia a mudança.
 */
export async function vezesExposta(password: string): Promise<number | null> {
  const hash = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
  const prefixo = hash.slice(0, 5);
  const sufixo = hash.slice(5);
  try {
    const r = await fetch(`https://api.pwnedpasswords.com/range/${prefixo}`, {
      headers: { "Add-Padding": "true", "User-Agent": "gestao-obras" },
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!r.ok) {
      console.warn("[vezesExposta] resposta", r.status);
      return null;
    }
    for (const linha of (await r.text()).split("\n")) {
      const [s, n] = linha.trim().split(":");
      if (s === sufixo) return Number(n) || 0;
    }
    return 0;
  } catch (e) {
    console.warn("[vezesExposta] indisponível", e instanceof Error ? e.message : e);
    return null;
  }
}
