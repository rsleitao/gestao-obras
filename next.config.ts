import type { NextConfig } from "next";

// Cabeçalhos de segurança aplicados a todas as respostas. A Content Security
// Policy (com nonce por pedido) é definida em src/proxy.ts.
const cabecalhosSeguranca = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Aplicação interna: não deve aparecer em motores de pesquisa.
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  // Aplicação privada: todas as páginas dependem da sessão e de um nonce CSP
  // por pedido, logo são sempre dinâmicas. Cache Components não traz ganho
  // aqui e acrescenta complexidade, por isso fica desligado.
  cacheComponents: false,
  partialPrefetching: false,
  poweredByHeader: false,
  experimental: {
    // Importação de Excel: ficheiros até 3,5 MB (validado na Server Action).
    // O limite dos pedidos na Vercel é 4,5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: cabecalhosSeguranca }];
  },
};

export default nextConfig;
