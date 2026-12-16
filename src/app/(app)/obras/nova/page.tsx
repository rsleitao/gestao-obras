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
  const [{ linhas: data }, concelhos, { linhas: codigos }] = await Promise.all([
    buscarTodos(
      (de, ate) => supabase.from("clientes").select("id, nome").eq("arquivado", false).order("nome").order("id").range(de, ate),
      50000,
    ),
    opcoesConcelhos(supabase),
    buscarTodos((de, ate) => supabase.from("obras").select("id, codigo").order("id").range(de, ate), 100000),
  ]);
  // Maior número AAAA-NNN de cada ano (a mesma regra da base de dados).
  const maiorPorAno: Record<string, number> = {};
  for (const { codigo } of codigos) {
    const m = /^([0-9]{4})-([0-9]{1,9})$/.exec(codigo);
    if (m) maiorPorAno[m[1]] = Math.max(maiorPorAno[m[1]] ?? 0, Number(m[2]));
  }
  const anoAtual = new Date().toISOString().slice(0, 4);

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
            numeracao={{ anoAtual, maiorPorAno }}
          />
        )}
      </Cartao>
    </>
  );
}
