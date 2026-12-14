import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { opcoesConcelhos } from "@/features/mapa/concelhos";
import { idValido } from "@/lib/validacao";
import { AcoesRegisto } from "@/components/acoes-registo";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { arquivarObra, atualizarObra, eliminarObra } from "../../acoes";
import { FormularioObra } from "../../formulario";

export const metadata: Metadata = { title: "Editar obra" };

export default async function Pagina({ params }: PageProps<"/obras/[id]/editar">) {
  const { id } = await params;
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();

  const [obraR, clientesR, concelhos] = await Promise.all([
    supabase.from("obras").select("*").eq("id", id).maybeSingle(),
    buscarTodos((de, ate) => supabase.from("clientes").select("id, nome, arquivado").order("nome").order("id").range(de, ate), 50000),
    opcoesConcelhos(supabase),
  ]);
  if (obraR.error) throw new Error("Erro ao carregar a obra.");
  const obra = obraR.data;
  if (!obra) notFound();

  const clientes = clientesR.linhas
    .filter((c) => !c.arquivado || c.id === obra.cliente_id)
    .map((c) => ({ valor: c.id, texto: c.nome }));

  return (
    <>
      <CabecalhoPagina titulo={`Editar ${obra.codigo}`} descricao={obra.nome} />
      <div className="space-y-6">
        <Cartao titulo="Dados da obra">
          <FormularioObra acao={atualizarObra.bind(null, id)} valoresIniciais={obra} clientes={clientes} concelhos={concelhos} novo={false} voltar={`/obras/${id}`} />
        </Cartao>
        <Cartao titulo="Gestão do registo">
          <AcoesRegisto
            nomeRegisto={obra.codigo}
            arquivado={obra.arquivado}
            arquivar={arquivarObra.bind(null, id, !obra.arquivado)}
            eliminar={eliminarObra.bind(null, id)}
          />
        </Cartao>
      </div>
    </>
  );
}
