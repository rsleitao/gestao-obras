import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { formatarData, valorDecimalInput } from "@/lib/formatos";
import { AcoesRegisto } from "@/components/acoes-registo";
import { CabecalhoPagina, Cartao, Distintivo } from "@/components/ui";
import { arquivarFuncionario, atualizarFuncionario, eliminarFuncionario } from "../acoes";
import { FormularioFuncionario } from "../formulario";

export const metadata: Metadata = { title: "Funcionário" };

export default async function Pagina({ params }: PageProps<"/funcionarios/[id]">) {
  const { id } = await params;
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();
  const { data: f, error } = await supabase.from("funcionarios").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error("Erro ao carregar o funcionário.");
  if (!f) notFound();

  return (
    <>
      <CabecalhoPagina
        titulo={f.nome}
        descricao={
          <>
            Criado em {formatarData(f.criado_em)} · atualizado em {formatarData(f.atualizado_em)}
            {f.arquivado && (
              <>
                {" "}
                · <Distintivo>Arquivado</Distintivo>
              </>
            )}
          </>
        }
      />
      <div className="space-y-6">
        <Cartao titulo="Dados">
          <FormularioFuncionario
            acao={atualizarFuncionario.bind(null, id)}
            valoresIniciais={{
              ...f,
              custo_hora: valorDecimalInput(f.custo_hora),
              preco_hora: valorDecimalInput(f.preco_hora),
            }}
          />
        </Cartao>
        <Cartao titulo="Gestão do registo">
          <AcoesRegisto
            nomeRegisto={f.nome}
            arquivado={f.arquivado}
            arquivar={arquivarFuncionario.bind(null, id, !f.arquivado)}
            eliminar={eliminarFuncionario.bind(null, id)}
          />
        </Cartao>
      </div>
    </>
  );
}
