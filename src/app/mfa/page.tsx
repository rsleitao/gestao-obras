import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { exigirLogin } from "@/lib/auth";
import { sair } from "../login/acoes";
import { FormularioConfigurar, FormularioVerificar } from "./formularios";

export const metadata: Metadata = { title: "Verificação em dois passos" };

export default async function PaginaMfa() {
  const { supabase, claims } = await exigirLogin();
  if (claims.aal === "aal2") redirect("/");

  const { data } = await supabase.auth.mfa.listFactors();
  const temFator = (data?.totp.length ?? 0) > 0;

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Verificação em dois passos</h1>
        <p className="mt-1 mb-6 text-sm text-slate-600">
          {temFator ? "Introduza o código da sua aplicação autenticadora." : "Configure a aplicação autenticadora."}
        </p>
        {temFator ? <FormularioVerificar /> : <FormularioConfigurar />}
        <form action={sair} className="mt-6 text-center">
          <button type="submit" className="text-sm text-slate-500 underline hover:text-slate-800">
            Sair
          </button>
        </form>
      </div>
    </main>
  );
}
