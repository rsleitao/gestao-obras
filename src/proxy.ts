import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";

const ROTA_LOGIN = "/login";
const ROTA_MFA = "/mfa";

function politicaSeguranca(nonce: string) {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    dev ? "" : "upgrade-insecure-requests",
  ]
    .filter(Boolean)
    .join("; ");
}

/**
 * Corre antes de cada página:
 *  1. Gera um nonce e a Content Security Policy.
 *  2. Renova a sessão Supabase (cookies).
 *  3. Encaminha: sem sessão → /login; sessão sem 2FA → /mfa.
 * A verificação definitiva é feita outra vez no servidor (src/lib/auth.ts) e
 * na base de dados (RLS exige aal2).
 */
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = politicaSeguranca(nonce);

  const cabecalhosPedido = () => {
    const h = new Headers(request.headers);
    h.set("x-nonce", nonce);
    h.set("Content-Security-Policy", csp);
    return h;
  };

  let resposta = NextResponse.next({ request: { headers: cabecalhosPedido() } });

  const url = process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !chave) {
    return new NextResponse("Configuração do servidor incompleta.", { status: 500 });
  }

  const supabase = createServerClient<Database>(url, chave, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        resposta = NextResponse.next({ request: { headers: cabecalhosPedido() } });
        for (const { name, value, options } of cookiesToSet) resposta.cookies.set(name, value, options);
        for (const [chaveH, valor] of Object.entries(headers)) resposta.headers.set(chaveH, valor);
      },
    },
  });

  // getClaims valida a assinatura do JWT (não confiar em getSession no servidor).
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const caminho = request.nextUrl.pathname;

  const redirecionar = (destino: string) => {
    const r = NextResponse.redirect(new URL(destino, request.url));
    for (const c of resposta.cookies.getAll()) r.cookies.set(c);
    r.headers.set("Cache-Control", "private, no-store");
    return r;
  };

  // Página pública de aceitar convite: a própria página trata quem tem sessão.
  if (caminho.startsWith("/convite/")) {
    resposta.headers.set("Content-Security-Policy", csp);
    resposta.headers.set("Cache-Control", "private, no-store");
    return resposta;
  }

  if (!claims) {
    if (caminho !== ROTA_LOGIN) return redirecionar(ROTA_LOGIN);
  } else if (claims.aal !== "aal2") {
    if (caminho !== ROTA_MFA) return redirecionar(ROTA_MFA);
  } else if (caminho === ROTA_LOGIN || caminho === ROTA_MFA) {
    return redirecionar("/");
  }

  resposta.headers.set("Content-Security-Policy", csp);
  return resposta;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|robots.txt).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
