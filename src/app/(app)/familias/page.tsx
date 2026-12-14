import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { ordenarArvore } from "@/features/familias/arvore";
import { MensagemOk } from "@/components/mensagem-ok";
import { CabecalhoPagina, Cartao, Distintivo, LinkBotao, Tabela, Td, Th, Vazio } from "@/components/ui";

export const metadata: Metadata = { title: "Famílias" };

export default async function Pagina({ searchParams }: PageProps<"/familias">) {
  const params = await searchParams;
  const arquivados = params.arquivados === "1";
  const { supabase } = await exigirSessao();

  const [{ data: familias, error }, { linhas: artigos }] = await Promise.all([
    supabase.from("familias").select("id, nome, prefixo, familia_pai_id, arquivado").order("nome"),
    buscarTodos((de, ate) => supabase.from("artigos").select("familia_id").eq("arquivado", false).order("id").range(de, ate), 200000),
  ]);
  if (error) throw new Error("Erro ao carregar famílias.");

  const contagem = new Map<string, number>();
  for (const a of artigos) if (a.familia_id) contagem.set(a.familia_id, (contagem.get(a.familia_id) ?? 0) + 1);

  const lista = ordenarArvore(familias).filter((f) => arquivados || !f.arquivado);

  return (
    <>
      <CabecalhoPagina
        titulo="Famílias"
        descricao="Organização dos artigos (ex.: Elétrico › Tomadas)."
        acoes={
          <>
            <LinkBotao variante="secundario" href={arquivados ? "/familias" : "/familias?arquivados=1"}>
              {arquivados ? "Ocultar arquivadas" : "Mostrar arquivadas"}
            </LinkBotao>
            <LinkBotao href="/familias/novo">Nova família</LinkBotao>
          </>
        }
      />
      <MensagemOk ok={params.ok} />
      {lista.length === 0 ? (
        <Cartao>
          <Vazio>Ainda não há famílias.</Vazio>
        </Cartao>
      ) : (
        <Tabela>
          <thead>
            <tr>
              <Th>Nome</Th>
              <Th>Prefixo</Th>
              <Th direita>Artigos</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lista.map((f) => (
              <tr key={f.id} className="hover:bg-blue-50/40">
                <Td>
                  <span className="inline-block">
                    <span className="text-slate-300">{"— ".repeat(f.nivel)}</span>
                    <Link href={`/familias/${f.id}`} className="font-medium text-blue-800 hover:underline">
                      {f.nome}
                    </Link>{" "}
                    {f.arquivado && <Distintivo>Arquivada</Distintivo>}
                  </span>
                </Td>
                <Td>{f.prefixo ?? "—"}</Td>
                <Td direita>{contagem.get(f.id) ?? 0}</Td>
              </tr>
            ))}
          </tbody>
        </Tabela>
      )}
    </>
  );
}
