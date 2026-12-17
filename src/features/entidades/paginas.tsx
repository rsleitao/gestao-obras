import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { idValido, termoPesquisa } from "@/lib/validacao";
import { formatarData } from "@/lib/formatos";
import type { EstadoFormulario } from "@/lib/formulario";
import { MensagemOk } from "@/components/mensagem-ok";
import { AcoesRegisto } from "@/components/acoes-registo";
import {
  BarraPesquisa,
  CabecalhoPagina,
  Cartao,
  Distintivo,
  LinkBotao,
  Paginacao,
  POR_PAGINA,
  Tabela,
  Td,
  Th,
  Vazio,
  lerPagina,
} from "@/components/ui";
import { FormularioEntidade } from "./formulario-entidade";
import type { TabelaEntidade } from "./esquema";

const TEXTOS = {
  fornecedores: { titulo: "Fornecedores", singular: "fornecedor", novo: "Novo fornecedor" },
  clientes: { titulo: "Clientes", singular: "cliente", novo: "Novo cliente" },
} as const;

type Params = Record<string, string | string[] | undefined>;

type LinhaEntidade = {
  id: string;
  codigo?: number;
  nome: string;
  nif: string | null;
  telefone: string | null;
  email: string | null;
  morada: string | null;
  codigo_postal: string | null;
  localidade: string | null;
  notas: string | null;
  arquivado: boolean;
};

export async function ListaEntidades({ tabela, searchParams }: { tabela: TabelaEntidade; searchParams: Params }) {
  const { supabase } = await exigirSessao();
  const t = TEXTOS[tabela];
  const q = termoPesquisa(searchParams.q);
  const arquivados = searchParams.arquivados === "1";
  const pagina = lerPagina(searchParams.pagina);

  const fornecedores = tabela === "fornecedores";
  // Só fornecedores têm código; a coluna é pedida só aí.
  let consulta = supabase
    .from(tabela)
    .select(fornecedores ? "id, codigo, nome, nif, telefone, email, morada, codigo_postal, localidade, notas, arquivado" : "id, nome, nif, telefone, email, morada, codigo_postal, localidade, notas, arquivado", { count: "exact" })
    .order(fornecedores ? "codigo" : "nome")
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  if (!arquivados) consulta = consulta.eq("arquivado", false);
  if (q) {
    const porCodigo = fornecedores && /^[0-9]{1,6}$/.test(q) ? `,codigo.eq.${q}` : "";
    consulta = consulta.or(`nome.ilike.%${q}%,nif.ilike.%${q}%,localidade.ilike.%${q}%${porCodigo}`);
  }

  const { data: dados, count, error } = await consulta;
  if (error) throw new Error(`Erro ao carregar ${tabela}.`);
  const data = dados as unknown as LinhaEntidade[];

  return (
    <>
      <CabecalhoPagina titulo={t.titulo} acoes={
          <>
            <LinkBotao variante="secundario" href={`/importar?tipo=${tabela}`}>
              Importar Excel
            </LinkBotao>
            <LinkBotao href={`/${tabela}/novo`}>{t.novo}</LinkBotao>
          </>
        }
      />
      <MensagemOk ok={searchParams.ok} />
      <BarraPesquisa q={q} placeholder={fornecedores ? "Código, nome, NIF ou localidade" : "Nome, NIF ou localidade"} arquivados={arquivados} />
      {data.length === 0 ? (
        <Cartao>
          <Vazio>{q ? "Nenhum resultado para a pesquisa." : `Ainda não há ${t.titulo.toLowerCase()}.`}</Vazio>
        </Cartao>
      ) : (
        <Tabela>
          <thead>
            <tr>
              {fornecedores && <Th direita>Código</Th>}
              <Th>Nome</Th>
              <Th>NIF</Th>
              <Th>Telefone</Th>
              <Th>Email</Th>
              <Th>Morada</Th>
              <Th>Cód. postal</Th>
              <Th>Localidade</Th>
              <Th>Notas</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((r) => (
              <tr key={r.id} className="hover:bg-blue-50/40">
                {fornecedores && (
                  <Td direita>
                    <Link href={`/${tabela}/${r.id}`} className="font-medium text-blue-800 hover:underline">
                      {r.codigo}
                    </Link>
                  </Td>
                )}
                <Td>
                  <Link href={`/${tabela}/${r.id}`} className="font-medium text-blue-800 hover:underline">
                    {r.nome}
                  </Link>{" "}
                  {r.arquivado && <Distintivo>Arquivado</Distintivo>}
                </Td>
                <Td className="whitespace-nowrap">{r.nif ?? "—"}</Td>
                <Td className="whitespace-nowrap">{r.telefone ?? "—"}</Td>
                <Td>{r.email ?? "—"}</Td>
                <Td>{r.morada ?? "—"}</Td>
                <Td className="whitespace-nowrap">{r.codigo_postal ?? "—"}</Td>
                <Td>{r.localidade ?? "—"}</Td>
                <Td>
                  {r.notas ? (
                    <span className="line-clamp-1 max-w-48 text-slate-600" title={r.notas}>
                      {r.notas}
                    </span>
                  ) : (
                    "—"
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Tabela>
      )}
      <Paginacao
        pagina={pagina}
        total={count ?? 0}
        porPagina={POR_PAGINA}
        parametros={{ ...(q && { q }), ...(arquivados && { arquivados: "1" }) }}
      />
    </>
  );
}

export async function NovaEntidade({
  tabela,
  guardar,
}: {
  tabela: TabelaEntidade;
  guardar: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
}) {
  const t = TEXTOS[tabela];
  // Próximo código do fornecedor = maior existente + 1 (a mesma regra da base de dados).
  let proximo: number | undefined;
  if (tabela === "fornecedores") {
    const { supabase } = await exigirSessao();
    const { data, error } = await supabase.from("fornecedores").select("codigo").order("codigo", { ascending: false }).limit(1);
    if (error) throw new Error("Erro ao carregar fornecedores.");
    proximo = (data[0]?.codigo ?? 0) + 1;
  }
  return (
    <>
      <CabecalhoPagina titulo={t.novo} />
      <Cartao>
        <FormularioEntidade
          acao={guardar}
          valoresIniciais={{ codigo: proximo === undefined ? null : String(proximo) }}
          voltar={`/${tabela}`}
          codigo={tabela === "fornecedores" ? "novo" : undefined}
        />
      </Cartao>
    </>
  );
}

export async function EditarEntidade({
  tabela,
  id,
  acoes,
}: {
  tabela: TabelaEntidade;
  id: string;
  acoes: {
    guardar: (id: string, anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
    arquivar: (id: string, arquivar: boolean) => Promise<EstadoFormulario>;
    eliminar: (id: string) => Promise<EstadoFormulario>;
  };
}) {
  if (!idValido(id)) notFound();
  const { supabase } = await exigirSessao();
  const { data: registo, error } = await supabase.from(tabela).select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Erro ao carregar ${TEXTOS[tabela].singular}.`);
  if (!registo) notFound();

  return (
    <>
      <CabecalhoPagina
        titulo={"codigo" in registo ? `${registo.codigo} · ${registo.nome}` : registo.nome}
        descricao={
          <>
            Criado em {formatarData(registo.criado_em)} · atualizado em {formatarData(registo.atualizado_em)}
            {registo.arquivado && (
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
          <FormularioEntidade
            acao={acoes.guardar.bind(null, id)}
            valoresIniciais={{ ...registo, codigo: "codigo" in registo ? String(registo.codigo) : null }}
            voltar={`/${tabela}`}
            codigo={tabela === "fornecedores" ? "editar" : undefined}
          />
        </Cartao>
        <Cartao titulo="Gestão do registo">
          <AcoesRegisto
            nomeRegisto={registo.nome}
            arquivado={registo.arquivado}
            arquivar={acoes.arquivar.bind(null, id, !registo.arquivado)}
            eliminar={acoes.eliminar.bind(null, id)}
          />
        </Cartao>
      </div>
    </>
  );
}
