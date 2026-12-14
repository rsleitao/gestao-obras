import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getEnv } from "@/lib/env";
import type { Database } from "@/lib/database.types";

/**
 * Cliente Supabase para Server Components e Server Actions.
 * Usa a sessão do utilizador (cookies): o RLS da base de dados aplica-se
 * sempre. Nunca usar a service_role key nesta aplicação.
 */
export async function criarClienteSupabase() {
  const cookieStore = await cookies();
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = getEnv();

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Chamado a partir de um Server Component (só leitura). A sessão é
          // renovada no proxy, por isso pode ser ignorado com segurança.
        }
      },
    },
  });
}

export type ClienteSupabase = Awaited<ReturnType<typeof criarClienteSupabase>>;
