import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido } from "@/lib/validacao";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { guardarParte } from "../../../acoes";
import { FormularioParte } from "../formulario";

export const metadata: Metadata = { title: "Novo extra" };

export default async function Pagina({ params }: PageProps<"/obras/[id]/partes/nova">) {
  const { id } = await params;
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();
  const [obraR, maxR] = await Promise.all([
    supabase.from("obras").select("codigo, nome").eq("id", id).maybeSingle(),
    supabase.from("obra_partes").select("numero").eq("obra_id", id).order("numero", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (obraR.error || maxR.error) throw new Error("Erro ao carregar a obra.");
  if (!obraR.data) notFound();

  return (
    <>
      <CabecalhoPagina
        titulo={`Novo extra · Extra ${(maxR.data?.numero ?? 0) + 1}`}
        descricao={`${obraR.data.codigo} · ${obraR.data.nome} — trabalho fora do orçamento. Depois de criado, escolha-o no material e nos custos.`}
      />
      <Cartao>
        <FormularioParte
          acao={guardarParte.bind(null, id, null)}
          inicial={{ nome: "", cobrar: "sim", valor_orcamentado: "", horas_previstas: "", notas: "" }}
          base={false}
          voltar={`/obras/${id}#partes`}
        />
      </Cartao>
    </>
  );
}
