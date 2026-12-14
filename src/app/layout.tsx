import type { Metadata } from "next";
import { connection } from "next/server";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Gestão de Obras", template: "%s · Gestão de Obras" },
  description: "Controlo de custos e margens por obra.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Render sempre dinâmico: o nonce da Content Security Policy (src/proxy.ts)
  // é diferente em cada pedido e só é aplicado em páginas renderizadas a pedido.
  await connection();

  return (
    <html lang="pt-PT" className="h-full">
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
