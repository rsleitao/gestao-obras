import { exigirSessao } from "@/lib/auth";
import { sair } from "../login/acoes";
import { Navegacao } from "./navegacao";

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const { utilizador } = await exigirSessao();

  return (
    <div className="min-h-screen lg:flex">
      <aside className="border-b border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:w-60 lg:border-r lg:border-b-0">
        <div className="flex h-full flex-col">
          <div className="px-5 py-4 text-base font-semibold text-slate-900">Gestão de Obras</div>
          <Navegacao />
          <div className="mt-auto hidden border-t border-slate-200 px-5 py-4 lg:block">
            <p className="truncate text-xs text-slate-500" title={utilizador.email}>
              {utilizador.email}
            </p>
            <form action={sair}>
              <button type="submit" className="mt-1 text-sm text-slate-600 hover:text-slate-900">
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
