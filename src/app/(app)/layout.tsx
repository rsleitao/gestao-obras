import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { Icone } from "@/components/icones";
import { sair } from "../login/acoes";
import { Navegacao } from "./navegacao";

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const { utilizador } = await exigirSessao();

  return (
    <div className="min-h-screen lg:flex">
      <aside className="bg-slate-900 lg:fixed lg:inset-y-0 lg:w-60">
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-3 px-5 py-5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow">
              <Icone nome="obras" className="size-5" />
            </span>
            <span className="text-base font-semibold text-white">Gestão de Obras</span>
          </div>
          <Navegacao />
          <div className="mt-auto hidden border-t border-white/10 px-5 py-4 lg:block">
            <Link href="/conta" className="block truncate text-xs text-slate-400 hover:text-white" title={utilizador.email}>
              {utilizador.email}
            </Link>
            <form action={sair}>
              <button type="submit" className="mt-2 flex items-center gap-2 text-sm text-slate-300 hover:text-white">
                <Icone nome="sair" className="size-4" />
                Terminar sessão
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main className="flex-1 px-4 py-6 sm:px-8 lg:ml-60 lg:py-8">
        <div className="mx-auto max-w-[96rem]">{children}</div>
      </main>
    </div>
  );
}
