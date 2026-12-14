import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { CabecalhoPagina, Cartao, LinkBotao, Vazio } from "@/components/ui";
import { criarObra } from "../acoes";
import { FormularioObra } from "../formulario";

export const metadata: Metadata = { title: "Nova obra" };

export default async function Pagina() {
  const { supabase } = await exigirSessao();
  const { data, error } = await supabase.from("clientes").select("id, nome").eq("arquivado", false).order("nome");
  if (error) throw new Error("Erro ao carregar clientes.");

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
            novo
            voltar="/obras"
          />
        )}
      </Cartao>
    </>
  );
}
