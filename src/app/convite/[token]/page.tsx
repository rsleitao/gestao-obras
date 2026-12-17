import type { Metadata } from "next";
import Link from "next/link";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { Alerta } from "@/components/ui";
import { aceitarConvite, sairParaConvite } from "./acoes";
import { FormularioConvite } from "./formulario";

export const metadata: Metadata = { title: "Convite", referrer: "no-referrer" };

function Moldura({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">{titulo}</h1>
        <div className="mt-4">{children}</div>
      </div>
    </main>
  );
}

export default async function PaginaConvite({ params }: PageProps<"/convite/[token]">) {
  const { token } = await params;
  const supabase = await criarClienteSupabase();

  const { data: sessao } = await supabase.auth.getClaims();
  if (sessao?.claims) {
    return (
      <Moldura titulo="Convite">
        <p className="text-sm text-slate-600">
          Tem uma sessão iniciada como <strong>{String(sessao.claims.email ?? "")}</strong>. Para aceitar este convite, termine
          primeiro a sessão.
        </p>
        <form action={sairParaConvite.bind(null, token)} className="mt-4 flex flex-wrap gap-3">
          <button type="submit" className="rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700">
            Terminar sessão e continuar
          </button>
          <Link href="/" className="px-1 py-2 text-sm text-slate-600 underline">
            Voltar à aplicação
          </Link>
        </form>
      </Moldura>
    );
  }

  const valido = /^[0-9a-f]{64}$/.test(token);
  const { data } = valido ? await supabase.rpc("ver_convite", { p_token: token }) : { data: null };
  const convite = data?.[0];
  if (!convite) {
    return (
      <Moldura titulo="Convite inválido">
        <Alerta tipo="aviso">Este convite já não é válido: foi usado, cancelado ou expirou. Peça um novo a quem o enviou.</Alerta>
        <p className="mt-4 text-sm">
          <Link href="/login" className="text-blue-700 underline">
            Já tem conta? Entrar
          </Link>
        </p>
      </Moldura>
    );
  }

  return (
    <Moldura titulo="Criar a sua conta">
      <p className="mb-5 text-sm text-slate-600">
        Olá <strong>{convite.nome}</strong>, foi convidado(a) para a Gestão de Obras. A sua conta é <strong className="break-all">{convite.email}</strong>.
        Escolha a palavra-passe; a seguir configura a verificação em dois passos (2FA) no telemóvel.
      </p>
      <FormularioConvite acao={aceitarConvite.bind(null, token)} />
    </Moldura>
  );
}
