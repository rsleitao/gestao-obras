import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-xl font-semibold text-slate-900">Página não encontrada</h1>
      <p className="text-sm text-slate-600">O registo pode ter sido eliminado ou o endereço está incorreto.</p>
      <Link href="/" className="text-sm font-medium text-blue-800 hover:underline">
        Voltar ao início
      </Link>
    </main>
  );
}
