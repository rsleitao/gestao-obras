import "server-only";
import { z } from "zod";

// Todas as chamadas ao Supabase são feitas no servidor: as variáveis não têm
// prefixo NEXT_PUBLIC_ e nunca chegam ao browser.
const esquema = z.object({
  SUPABASE_URL: z.url({ message: "SUPABASE_URL em falta ou inválido." }),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(20, "SUPABASE_PUBLISHABLE_KEY em falta."),
});

let cache: z.infer<typeof esquema> | null = null;

export function getEnv() {
  if (!cache) {
    const resultado = esquema.safeParse({
      SUPABASE_URL: process.env.SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
    });
    if (!resultado.success) {
      throw new Error(
        `Configuração inválida: ${resultado.error.issues.map((i) => i.message).join(" ")}`,
      );
    }
    cache = resultado.data;
  }
  return cache;
}
