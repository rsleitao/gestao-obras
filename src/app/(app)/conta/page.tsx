import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { formatarDataHora } from "@/lib/formatos";
import { Alerta, Cartao, CabecalhoPagina, Distintivo, Indicador, Tabela, Td, Th, Vazio } from "@/components/ui";
import { MensagemOk } from "@/components/mensagem-ok";
import { Icone } from "@/components/icones";
import { descreverNavegador } from "@/features/conta/navegador";
import { sair } from "../../login/acoes";
import {
  AdicionarAutenticador,
  BotaoTerminarOutras,
  BotaoTerminarSessao,
  FormularioPalavraPasse,
  RemoverAutenticador,
} from "./formularios";

export const metadata: Metadata = { title: "Conta" };

const EVENTOS: Record<string, { texto: string; cor: "cinza" | "verde" | "vermelho" | "amarelo" | "azul" }> = {
  palavra_passe_aceite: { texto: "Palavra-passe certa, sem 2FA", cor: "amarelo" },
  codigo_errado: { texto: "Código 2FA errado", cor: "vermelho" },
  entrada: { texto: "Entrada", cor: "verde" },
  palavra_passe_alterada: { texto: "Palavra-passe alterada", cor: "azul" },
  fator_adicionado: { texto: "Autenticador adicionado", cor: "azul" },
  fator_removido: { texto: "Autenticador removido", cor: "amarelo" },
  sessao_terminada: { texto: "Sessão terminada", cor: "amarelo" },
  outras_sessoes_terminadas: { texto: "Outras sessões terminadas", cor: "amarelo" },
  convite_criado: { texto: "Convite criado", cor: "azul" },
  convite_cancelado: { texto: "Convite cancelado", cor: "cinza" },
  acesso_retirado: { texto: "Acesso retirado a outra pessoa", cor: "amarelo" },
  acesso_reposto: { texto: "Acesso reposto a outra pessoa", cor: "azul" },
};

const DIAS_ALERTA = 30;

/** Início da janela de alerta (ISO), calculado no servidor em cada pedido. */
function inicioJanelaAlerta() {
  return new Date(Date.now() - DIAS_ALERTA * 86_400_000).toISOString();
}

export default async function PaginaConta({ searchParams }: PageProps<"/conta">) {
  const { supabase, utilizador } = await exigirSessao();
  const { ok } = await searchParams;
  const desde = inicioJanelaAlerta();

  const [fatoresR, sessoesR, eventosR, errosR] = await Promise.all([
    supabase.auth.mfa.listFactors(),
    supabase.rpc("sessoes_ativas"),
    supabase
      .from("eventos_seguranca")
      .select("id, tipo, criado_em, ip, navegador, detalhe, session_id")
      .order("criado_em", { ascending: false })
      .limit(60),
    supabase
      .from("eventos_seguranca")
      .select("id", { count: "exact", head: true })
      .eq("tipo", "codigo_errado")
      .gte("criado_em", desde),
  ]);
  for (const [nome, r] of [["sessoes", sessoesR], ["eventos", eventosR], ["erros", errosR]] as const) {
    if (r.error) console.error(`[conta:${nome}]`, r.error.code, r.error.message);
  }

  const fatores = (fatoresR.data?.totp ?? []).toSorted((a, b) => a.created_at.localeCompare(b.created_at));
  const sessoes = (sessoesR.data ?? []).filter((s): s is typeof s & { id: string } => s.id !== null);
  // Cada entrada normal tem 2 passos; o 1.º só interessa se o 2FA não foi concluído.
  const todos = eventosR.data ?? [];
  const comEntrada = new Set(todos.filter((e) => e.tipo === "entrada").map((e) => e.session_id));
  const eventos = todos.filter((e) => e.tipo !== "palavra_passe_aceite" || !comEntrada.has(e.session_id)).slice(0, 30);
  const atual = sessoes.find((s) => s.atual);
  const outras = sessoes.filter((s) => !s.atual);
  const semDoisFatores = sessoes.filter((s) => s.nivel !== "aal2");
  const codigosErrados = errosR.count ?? 0;

  // Entrada anterior: a mais recente que não é a desta sessão.
  const anterior = eventos.find((e) => e.tipo === "entrada" && e.session_id !== atual?.id);

  return (
    <>
      <CabecalhoPagina titulo="Conta" descricao={utilizador.email} />
      <MensagemOk ok={ok} />

      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Indicador
            rotulo="Entrada anterior"
            icone="calendario"
            tom="azul"
            valor={<span className="text-lg">{anterior ? formatarDataHora(anterior.criado_em) : "—"}</span>}
            detalhe={anterior ? `${descreverNavegador(anterior.navegador)}${anterior.ip ? ` · ${anterior.ip}` : ""}` : "Sem registo anterior"}
          />
          <Indicador
            rotulo="Autenticadores (2FA)"
            icone="escudo"
            tom={fatores.length > 1 ? "verde" : "ambar"}
            valor={fatores.length}
            detalhe={fatores.length > 1 ? "Com autenticador de reserva" : "Sem autenticador de reserva"}
          />
          <Indicador
            rotulo="Sessões ativas"
            icone="dispositivo"
            tom={outras.length ? "violeta" : "ciano"}
            valor={sessoes.length}
            detalhe={outras.length ? `${outras.length} noutro(s) dispositivo(s)` : "Só esta"}
          />
        </div>

        {(semDoisFatores.length > 0 || codigosErrados > 0) && (
          <Alerta tipo="aviso">
            <strong>Atenção:</strong>{" "}
            {semDoisFatores.length > 0 &&
              `${semDoisFatores.length} sessão(ões) entraram com a palavra-passe certa mas não concluíram o 2FA. `}
            {codigosErrados > 0 && `${codigosErrados} código(s) 2FA errado(s) nos últimos ${DIAS_ALERTA} dias. `}
            Se não foi o próprio, altere já a palavra-passe e termine as outras sessões.
          </Alerta>
        )}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Cartao titulo="Palavra-passe" tom="violeta">
            <FormularioPalavraPasse />
          </Cartao>

          <Cartao titulo="Verificação em dois passos (2FA)" tom="verde">
            {fatores.length < 2 && (
              <div className="mb-4">
                <Alerta tipo="aviso">
                  Só tem um autenticador. Se perder ou trocar de telemóvel, fica sem acesso à aplicação. Adicione um de reserva
                  (outro telemóvel, um tablet ou um gestor de palavras-passe com códigos, como o 1Password ou o Bitwarden).
                </Alerta>
              </div>
            )}
            <ul className="mb-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {fatores.map((f) => (
                <li key={f.id} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 ring-inset">
                        <Icone nome="escudo" className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{f.friendly_name || "Aplicação autenticadora"}</p>
                        <p className="text-xs text-slate-500">Adicionado em {formatarDataHora(f.created_at)}</p>
                      </div>
                    </div>
                    {fatores.length > 1 ? null : <Distintivo cor="verde">Único</Distintivo>}
                  </div>
                  {fatores.length > 1 && (
                    <div className="mt-1 pl-11">
                      <RemoverAutenticador id={f.id} nome={f.friendly_name || "Aplicação autenticadora"} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <AdicionarAutenticador sugestao={fatores.length ? "Telemóvel de reserva" : "Aplicação autenticadora"} />
          </Cartao>
        </div>

        <Cartao titulo="Sessões ativas" tom="ciano" acoes={outras.length > 0 ? <BotaoTerminarOutras /> : undefined}>
          <p className="mb-4 text-sm text-slate-600">
            Dispositivos com sessão iniciada. Terminar uma sessão corta o acesso desse dispositivo de imediato.
          </p>
          {sessoes.length === 0 ? (
            <Vazio>Sem sessões.</Vazio>
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <Th>Dispositivo</Th>
                  <Th>IP</Th>
                  <Th>Início</Th>
                  <Th>Última atividade</Th>
                  <Th>Estado</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {sessoes.map((s) => {
                  const dispositivo = descreverNavegador(s.navegador);
                  return (
                    <tr key={s.id} className="border-t border-slate-100">
                      <Td className="font-medium text-slate-900">{dispositivo}</Td>
                      <Td className="tabular-nums">{s.ip ?? "—"}</Td>
                      <Td className="whitespace-nowrap">{formatarDataHora(s.criada_em)}</Td>
                      <Td className="whitespace-nowrap">{formatarDataHora(s.ultima_atividade)}</Td>
                      <Td>
                        {s.atual ? (
                          <Distintivo cor="azul">Esta sessão</Distintivo>
                        ) : s.nivel === "aal2" ? (
                          <Distintivo cor="verde">Com 2FA</Distintivo>
                        ) : (
                          <Distintivo cor="vermelho">Sem 2FA concluído</Distintivo>
                        )}
                      </Td>
                      <Td direita>{s.atual ? null : <BotaoTerminarSessao id={s.id} descricao={dispositivo} />}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </Tabela>
          )}
        </Cartao>

        <Cartao titulo="Registo de segurança" tom="cinza">
          <p className="mb-4 text-sm text-slate-600">Últimos 30 acontecimentos da conta. Não pode ser alterado nem apagado.</p>
          {eventos.length === 0 ? (
            <Vazio>Sem registos.</Vazio>
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <Th>Data</Th>
                  <Th>Acontecimento</Th>
                  <Th>Dispositivo</Th>
                  <Th>IP</Th>
                </tr>
              </thead>
              <tbody>
                {eventos.map((e) => {
                  const ev = EVENTOS[e.tipo] ?? { texto: e.tipo, cor: "cinza" as const };
                  return (
                    <tr key={e.id} className="border-t border-slate-100">
                      <Td className="whitespace-nowrap tabular-nums">{formatarDataHora(e.criado_em)}</Td>
                      <Td>
                        <Distintivo cor={ev.cor}>{ev.texto}</Distintivo>
                        {e.detalhe && <span className="ml-2 text-xs text-slate-500">{e.detalhe}</span>}
                      </Td>
                      <Td>{descreverNavegador(e.navegador)}</Td>
                      <Td className="tabular-nums">{e.ip ?? "—"}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </Tabela>
          )}
        </Cartao>

        <Cartao titulo="Email e sessão" tom="azul">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-slate-700">
              <p>
                Email de acesso: <strong className="text-slate-900">{utilizador.email}</strong>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Para mudar o email: painel do Supabase → Authentication → Users (fica fora da aplicação, de propósito).
              </p>
            </div>
            <form action={sair}>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Icone nome="sair" className="size-4" />
                Terminar sessão
              </button>
            </form>
          </div>
        </Cartao>
      </div>
    </>
  );
}
