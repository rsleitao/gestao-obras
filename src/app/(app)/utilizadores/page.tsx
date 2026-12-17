import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { MensagemOk } from "@/components/mensagem-ok";
import { CabecalhoPagina, Cartao, Distintivo, Tabela, Td, Th, Vazio } from "@/components/ui";
import { cancelarConvite, reporAcesso, retirarAcesso } from "./acoes";
import { BotaoLinha, FormularioConvite } from "./formularios";

export const metadata: Metadata = { title: "Utilizadores" };

const data = (v: string | null) =>
  v ? new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" }).format(new Date(v)) : "—";

export default async function Pagina({ searchParams }: PageProps<"/utilizadores">) {
  const params = await searchParams;
  const { supabase } = await exigirSessao();
  const [{ data: dadosContas, error: e1 }, { data: dadosConvites, error: e2 }] = await Promise.all([
    supabase.rpc("utilizadores"),
    supabase.rpc("convites_em_aberto"),
  ]);
  if (e1 || e2) throw new Error("Erro ao carregar utilizadores.");
  // Os tipos gerados para funções marcam todas as colunas como anuláveis.
  const contas = dadosContas.map((c) => ({ ...c, user_id: c.user_id ?? "", nome: c.nome ?? "", email: c.email ?? "" }));
  const convites = dadosConvites.map((c) => ({ ...c, id: c.id ?? "", nome: c.nome ?? "", email: c.email ?? "" }));
  const comAcesso = contas.filter((c) => c.com_acesso);
  const semAcesso = contas.filter((c) => !c.com_acesso);

  return (
    <>
      <CabecalhoPagina
        titulo="Utilizadores"
        descricao="Quem pode entrar na aplicação. As contas novas são criadas só por convite; todas têm o mesmo acesso e exigem 2FA."
      />
      <MensagemOk ok={params.ok} />
      <div className="space-y-6">
        <Cartao titulo="Convidar pessoa" tom="verde">
          <FormularioConvite />
        </Cartao>

        <Cartao titulo={`Com acesso (${comAcesso.length})`}>
          <Tabela>
            <thead>
              <tr>
                <Th>Nome</Th>
                <Th>Email</Th>
                <Th>Última entrada</Th>
                <Th>
                  <span className="sr-only">Ações</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {comAcesso.map((c) => (
                <tr key={c.user_id}>
                  <Td>
                    {c.nome} {c.eu && <Distintivo cor="azul">Você</Distintivo>}
                  </Td>
                  <Td className="break-all">{c.email}</Td>
                  <Td className="whitespace-nowrap">{data(c.ultimo_acesso)}</Td>
                  <Td direita>
                    {!c.eu && (
                      <BotaoLinha
                        acao={retirarAcesso.bind(null, c.user_id, c.email)}
                        texto="Retirar acesso"
                        confirmacao={`Retirar o acesso de ${c.nome}? As sessões abertas dessa pessoa terminam já. Pode repor o acesso mais tarde.`}
                      />
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Tabela>
        </Cartao>

        <Cartao titulo={`Convites em aberto (${convites.length})`} tom="ambar">
          {convites.length === 0 ? (
            <Vazio>Não há convites por aceitar.</Vazio>
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <Th>Nome</Th>
                  <Th>Email</Th>
                  <Th>Válido até</Th>
                  <Th>
                    <span className="sr-only">Ações</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {convites.map((c) => (
                  <tr key={c.id}>
                    <Td>{c.nome}</Td>
                    <Td className="break-all">{c.email}</Td>
                    <Td className="whitespace-nowrap">
                      {c.expirado ? <Distintivo cor="vermelho">Expirado</Distintivo> : data(c.expira_em)}
                    </Td>
                    <Td direita>
                      <BotaoLinha
                        acao={cancelarConvite.bind(null, c.id)}
                        texto="Cancelar"
                        confirmacao={`Cancelar o convite de ${c.nome}? O link deixa de funcionar.`}
                      />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          )}
        </Cartao>

        {semAcesso.length > 0 && (
          <Cartao titulo={`Sem acesso (${semAcesso.length})`} tom="cinza">
            <p className="mb-3 text-sm text-slate-600">Contas que existem mas não podem entrar (acesso retirado).</p>
            <Tabela>
              <thead>
                <tr>
                  <Th>Nome</Th>
                  <Th>Email</Th>
                  <Th>Última entrada</Th>
                  <Th>
                    <span className="sr-only">Ações</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {semAcesso.map((c) => (
                  <tr key={c.user_id}>
                    <Td>{c.nome}</Td>
                    <Td className="break-all">{c.email}</Td>
                    <Td className="whitespace-nowrap">{data(c.ultimo_acesso)}</Td>
                    <Td direita>
                      <BotaoLinha
                        acao={reporAcesso.bind(null, c.user_id, c.email)}
                        texto="Repor acesso"
                        variante="secundario"
                        confirmacao={`Repor o acesso de ${c.nome}? Entra com a palavra-passe e o 2FA que já tinha.`}
                      />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          </Cartao>
        )}
      </div>
    </>
  );
}
