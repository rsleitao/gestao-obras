import type { Metadata } from "next";
import { Alerta } from "@/components/ui";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaLogin({ searchParams }: PageProps<"/login">) {
  const { motivo } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Gestão de Obras</h1>
        <p className="mt-1 mb-6 text-sm text-slate-600">Aceda com a sua conta.</p>
        {motivo === "conta_criada" && (
          <div className="mb-4">
            <Alerta tipo="sucesso">Conta criada. Entre com o seu email e a palavra-passe que escolheu.</Alerta>
          </div>
        )}
        {motivo === "sessao" && (
          <div className="mb-4">
            <Alerta tipo="info">A sessão foi terminada (noutro dispositivo ou por mudança de palavra-passe). Entre de novo.</Alerta>
          </div>
        )}
        <FormularioLogin />
      </div>
    </main>
  );
}
