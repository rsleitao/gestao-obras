import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { buscarTodos } from "@/lib/supabase/paginar";
import { idValido } from "@/lib/validacao";
import { formatarData, valorDecimalInput } from "@/lib/formatos";
import { ordenarArvore } from "@/features/familias/arvore";
import { AcoesRegisto } from "@/components/acoes-registo";
import { MensagemOk } from "@/components/mensagem-ok";
import { BotaoConfirmar } from "@/components/botoes-formulario";
import { CabecalhoPagina, Cartao, Distintivo, LinkBotao, Tabela, Td, Th, Vazio } from "@/components/ui";
import { adicionarReferencia, arquivarArtigo, atualizarArtigo, eliminarArtigo, removerReferencia } from "../acoes";
import { FormularioArtigo } from "../formulario";
import { FormularioReferencia } from "../referencias";

export const metadata: Metadata = { title: "Artigo" };

export default async function Pagina({ params, searchParams }: PageProps<"/artigos/[id]">) {
  const { id } = await params;
  const { ok } = await searchParams;
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();

  const [artigoR, familiasR, referenciasR, fornecedoresR] = await Promise.all([
    supabase.from("artigos").select("*").eq("id", id).maybeSingle(),
    supabase.from("familias").select("id, nome, familia_pai_id, arquivado").order("nome"),
    supabase.from("artigo_referencias").select("id, fornecedor_id, referencia").eq("artigo_id", id).order("referencia"),
    buscarTodos((de, ate) => supabase.from("fornecedores").select("id, codigo, nome, arquivado").order("nome").order("id").range(de, ate), 50000),
  ]);
  if (artigoR.error || familiasR.error || referenciasR.error) {
    throw new Error("Erro ao carregar o artigo.");
  }
  const artigo = artigoR.data;
  if (!artigo) notFound();

  const opcoesFamilia = ordenarArvore(familiasR.data)
    .filter((f) => !f.arquivado || f.id === artigo.familia_id)
    .map((f) => ({ valor: f.id, texto: f.caminho }));
  const nomeFornecedor = new Map(fornecedoresR.linhas.map((f) => [f.id, f.nome]));
  const opcoesFornecedor = fornecedoresR.linhas.filter((f) => !f.arquivado).map((f) => ({ valor: f.id, texto: f.nome }));
  const opcoesPrincipal = fornecedoresR.linhas
    .filter((f) => !f.arquivado || f.id === artigo.fornecedor_id)
    .map((f) => ({ valor: f.id, texto: `${f.nome} (${f.codigo})` }));
  const ePrincipal = (r: { fornecedor_id: string; referencia: string }) =>
    r.fornecedor_id === artigo.fornecedor_id && r.referencia === artigo.referencia_fornecedor;

  return (
    <>
      <CabecalhoPagina
        titulo={`${artigo.codigo} · ${artigo.descricao}`}
        descricao={artigo.arquivado ? <Distintivo>Arquivado</Distintivo> : undefined}
        acoes={
          <LinkBotao variante="secundario" href={`/relatorios/precos?artigo=${id}`}>
            Histórico de preços
          </LinkBotao>
        }
      />
      <MensagemOk ok={ok} />
      <div className="space-y-6">
        <Cartao titulo="Dados">
          <FormularioArtigo
            acao={atualizarArtigo.bind(null, id)}
            valoresIniciais={{
              ...artigo,
              iva_taxa: String(artigo.iva_taxa),
              preco_venda_habitual: valorDecimalInput(artigo.preco_venda_habitual),
              preco_compra: valorDecimalInput(artigo.preco_compra),
            }}
            opcoesFamilia={opcoesFamilia}
            opcoesFornecedor={opcoesPrincipal}
            novo={false}
            ajudaPreco={
              artigo.preco_venda_revisto_em
                ? `Definido ou confirmado em ${formatarData(artigo.preco_venda_revisto_em)}. Alterar não muda vendas já registadas.`
                : "Opcional. Sugerido ao lançar o artigo numa compra. Alterar não muda vendas já registadas."
            }
          />
        </Cartao>

        <Cartao tom="violeta" titulo="Referências dos fornecedores">
          <p className="mb-4 text-sm text-slate-600">
            O código que cada fornecedor usa para este artigo. Facilita encontrar o artigo ao lançar compras de qualquer um deles.
          </p>
          {referenciasR.data.length === 0 ? (
            <Vazio>Sem referências registadas.</Vazio>
          ) : (
            <div className="mb-5">
              <Tabela>
                <thead>
                  <tr>
                    <Th>Fornecedor</Th>
                    <Th>Referência</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {referenciasR.data.map((r) => (
                    <tr key={r.id}>
                      <Td>{nomeFornecedor.get(r.fornecedor_id) ?? "—"}</Td>
                      <Td className="whitespace-nowrap">
                        {r.referencia} {ePrincipal(r) && <Distintivo cor="azul">Principal</Distintivo>}
                      </Td>
                      <Td direita>
                        {ePrincipal(r) ? (
                          <span className="text-xs text-slate-500">Altera-se nos dados acima</span>
                        ) : (
                          <form action={removerReferencia.bind(null, id, r.id)}>
                            <BotaoConfirmar variante="secundario" mensagem={`Remover a referência ${r.referencia}?`}>
                              Remover
                            </BotaoConfirmar>
                          </form>
                        )}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Tabela>
            </div>
          )}
          {opcoesFornecedor.length > 0 ? (
            <FormularioReferencia acao={adicionarReferencia.bind(null, id)} fornecedores={opcoesFornecedor} />
          ) : (
            <p className="text-sm text-slate-600">Crie primeiro um fornecedor para poder associar referências.</p>
          )}
        </Cartao>

        <Cartao tom="cinza" titulo="Gestão do registo">
          <AcoesRegisto
            nomeRegisto={artigo.codigo}
            arquivado={artigo.arquivado}
            arquivar={arquivarArtigo.bind(null, id, !artigo.arquivado)}
            eliminar={eliminarArtigo.bind(null, id)}
          />
        </Cartao>
      </div>
    </>
  );
}
