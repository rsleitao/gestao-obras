import type { Metadata } from "next";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default function PaginaLogin() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Gestão de Obras</h1>
        <p className="mt-1 mb-6 text-sm text-slate-600">Aceda com a sua conta.</p>
        <FormularioLogin />
      </div>
    </main>
  );
}
