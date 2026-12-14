import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { ESTADOS_OBRA } from "@/lib/formatos";
import { CabecalhoPagina, Campo, CampoSelecao } from "@/components/ui";
import { relatorioObras } from "@/features/relatorios/dados";
import { lerFiltrosObras, paraQuery } from "@/features/relatorios/filtros";
import { PreVisualizacao } from "@/features/relatorios/tabela";
import { BotoesExportar, FormularioFiltros } from "../componentes";

export const metadata: Metadata = { title: "Resultados por obra" };

export default async function Pagina({ searchParams }: PageProps<"/relatorios/obras">) {
  const f = lerFiltrosObras(await searchParams);
  const { supabase } = await exigirSessao();
  const [relatorio, clientes] = await Promise.all([
    relatorioObras(supabase, f),
    buscarTodos((de, ate) => supabase.from("clientes").select("id, nome").order("nome").order("id").range(de, ate), 50000),
  ]);
  const query = paraQuery({ r: "obras", ...f });

  return (
    <>
      <CabecalhoPagina titulo="Resultados por obra" descricao="Valores sem IVA." acoes={<BotoesExportar query={query} />} />
      <div className="space-y-6">
        <FormularioFiltros>
          <Campo rotulo="Início de" nome="de" type="date" defaultValue={f.de} />
          <Campo rotulo="até" nome="ate" type="date" defaultValue={f.ate} />
          <CampoSelecao
            rotulo="Estado"
            nome="estado"
            vazio="Todos"
            opcoes={Object.entries(ESTADOS_OBRA).map(([valor, e]) => ({ valor, texto: e.texto }))}
            defaultValue={f.estado}
          />
          <CampoSelecao
            rotulo="Cliente"
            nome="cliente"
            vazio="Todos"
            opcoes={clientes.linhas.map((c) => ({ valor: c.id, texto: c.nome }))}
            defaultValue={f.cliente}
            className="min-w-56"
          />
          <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
            <input type="checkbox" name="arquivadas" value="1" defaultChecked={f.arquivadas} />
            Incluir arquivadas
          </label>
        </FormularioFiltros>
        <PreVisualizacao relatorio={relatorio} />
      </div>
    </>
  );
}
