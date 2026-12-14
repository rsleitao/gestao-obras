import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { hojeISO } from "@/lib/formatos";
import { CabecalhoPagina, Campo, CampoSelecao } from "@/components/ui";
import { relatorioCompras } from "@/features/relatorios/dados";
import { lerFiltrosCompras, paraQuery } from "@/features/relatorios/filtros";
import { PreVisualizacao } from "@/features/relatorios/tabela";
import { BotoesExportar, FormularioFiltros } from "../componentes";

export const metadata: Metadata = { title: "Relatório de compras" };

export default async function Pagina({ searchParams }: PageProps<"/relatorios/compras">) {
  const f = lerFiltrosCompras(await searchParams, hojeISO());
  const { supabase } = await exigirSessao();
  const [relatorio, fornecedores, obras] = await Promise.all([
    relatorioCompras(supabase, f),
    buscarTodos((de, ate) => supabase.from("fornecedores").select("id, nome").order("nome").order("id").range(de, ate), 50000),
    buscarTodos((de, ate) => supabase.from("obras").select("id, codigo, nome").order("codigo", { ascending: false }).order("id").range(de, ate), 50000),
  ]);
  const query = paraQuery({ r: "compras", ...f });

  return (
    <>
      <CabecalhoPagina titulo="Compras" descricao="Valores sem IVA." acoes={<BotoesExportar query={query} />} />
      <div className="space-y-6">
        <FormularioFiltros>
          <Campo rotulo="De" nome="de" type="date" defaultValue={f.de} />
          <Campo rotulo="até" nome="ate" type="date" defaultValue={f.ate} />
          <CampoSelecao
            rotulo="Fornecedor"
            nome="fornecedor"
            vazio="Todos"
            opcoes={fornecedores.linhas.map((x) => ({ valor: x.id, texto: x.nome }))}
            defaultValue={f.fornecedor}
            className="min-w-56"
          />
          <CampoSelecao
            rotulo="Obra"
            nome="obra"
            vazio="Todas"
            opcoes={obras.linhas.map((o) => ({ valor: o.id, texto: `${o.codigo} · ${o.nome}` }))}
            defaultValue={f.obra}
            className="min-w-56"
          />
        </FormularioFiltros>
        <PreVisualizacao relatorio={relatorio} />
      </div>
    </>
  );
}
