import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { descendentes, ordenarArvore } from "@/features/familias/arvore";
import { AcoesRegisto } from "@/components/acoes-registo";
import { CabecalhoPagina, Cartao, Distintivo } from "@/components/ui";
import { arquivarFamilia, atualizarFamilia, eliminarFamilia } from "../acoes";
import { FormularioFamilia } from "../formulario";

export const metadata: Metadata = { title: "Família" };

export default async function Pagina({ params }: PageProps<"/familias/[id]">) {
  const { id } = await params;
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();

  const { data, error } = await supabase.from("familias").select("id, nome, prefixo, familia_pai_id, arquivado").order("nome");
  if (error) throw new Error("Erro ao carregar famílias.");
  const familia = data.find((f) => f.id === id);
  if (!familia) notFound();

  const excluir = descendentes(data, id);
  const arvore = ordenarArvore(data);
  const opcoes = arvore
    .filter((f) => !excluir.has(f.id) && (!f.arquivado || f.id === familia.familia_pai_id))
    .map((f) => ({ valor: f.id, texto: f.caminho }));
  const caminho = arvore.find((f) => f.id === id)?.caminho ?? familia.nome;

  return (
    <>
      <CabecalhoPagina titulo={caminho} descricao={familia.arquivado ? <Distintivo>Arquivada</Distintivo> : undefined} />
      <div className="space-y-6">
        <Cartao titulo="Dados">
          <FormularioFamilia acao={atualizarFamilia.bind(null, id)} valoresIniciais={familia} opcoesPai={opcoes} />
        </Cartao>
        <Cartao titulo="Gestão do registo">
          <AcoesRegisto
            nomeRegisto={familia.nome}
            arquivado={familia.arquivado}
            arquivar={arquivarFamilia.bind(null, id, !familia.arquivado)}
            eliminar={eliminarFamilia.bind(null, id)}
          />
        </Cartao>
      </div>
    </>
  );
}
