import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { opcoesConcelhos } from "@/features/mapa/concelhos";
import { CabecalhoPagina, Cartao, LinkBotao, Vazio } from "@/components/ui";
import { criarObra } from "../acoes";
import { FormularioObra } from "../formulario";

export const metadata: Metadata = { title: "Nova obra" };

export default async function Pagina() {
  const { supabase } = await exigirSessao();
  const [{ linhas: data }, concelhos] = await Promise.all([
    buscarTodos(
      (de, ate) => supabase.from("clientes").select("id, nome").eq("arquivado", false).order("nome").order("id").range(de, ate),
      50000,
    ),
    opcoesConcelhos(supabase),
  ]);

  return (
    <>
      <CabecalhoPagina titulo="Nova obra" />
      <Cartao>
        {data.length === 0 ? (
          <div className="text-center">
            <Vazio>Crie primeiro o cliente da obra.</Vazio>
            <LinkBotao href="/clientes/novo">Novo cliente</LinkBotao>
          </div>
        ) : (
          <FormularioObra
            acao={criarObra}
            valoresIniciais={{}}
            clientes={data.map((c) => ({ valor: c.id, texto: c.nome }))}
            concelhos={concelhos}
            novo
            voltar="/obras"
          />
        )}
      </Cartao>
    </>
  );
}
