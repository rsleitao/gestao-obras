"use client";

import { CampoPalavraPasse } from "@/components/campo-palavra-passe";
import { useActionState, useState } from "react";
import { Alerta, Botao, Campo } from "@/components/ui";
import { BotaoConfirmar, BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import {
  alterarPalavraPasse,
  cancelarAutenticador,
  confirmarAutenticador,
  iniciarAutenticador,
  removerAutenticador,
  terminarOutrasSessoes,
  terminarSessao,
  type EstadoAutenticador,
} from "./acoes";

// -----------------------------------------------------------------------------
// Palavra-passe
// -----------------------------------------------------------------------------
export function FormularioPalavraPasse() {
  const [estado, acao] = useActionState(alterarPalavraPasse, estadoInicial);
  return (
    <form action={acao} className="space-y-4">
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <CampoPalavraPasse rotulo="Palavra-passe atual" nome="atual" autoComplete="current-password" required erros={estado.erros?.atual} />
      <CampoPalavraPasse
        rotulo="Nova palavra-passe"
        nome="nova"
       
        autoComplete="new-password"
        minLength={12}
        required
        erros={estado.erros?.nova}
        ajuda="Pelo menos 12 caracteres. Uma frase longa é mais segura e fácil de lembrar. É recusada se aparecer em fugas de dados conhecidas."
      />
      <CampoPalavraPasse rotulo="Repetir a nova palavra-passe" nome="confirmacao" autoComplete="new-password" required erros={estado.erros?.confirmacao} />
      <div className="flex flex-wrap items-center gap-3">
        <BotaoSubmeter textoPendente="A alterar…">Alterar palavra-passe</BotaoSubmeter>
        <span className="text-xs text-slate-500">As sessões noutros dispositivos são terminadas.</span>
      </div>
    </form>
  );
}

// -----------------------------------------------------------------------------
// Autenticadores
// -----------------------------------------------------------------------------
export function AdicionarAutenticador({ sugestao }: { sugestao: string }) {
  const [aberto, setAberto] = useState(false);
  const [estado, acao, pendente] = useActionState(
    async (anterior: EstadoAutenticador, formData: FormData | null) => {
      if (formData === null) return cancelarAutenticador(anterior);
      return anterior.factorId ? confirmarAutenticador(anterior, formData) : iniciarAutenticador(anterior, formData);
    },
    {} as EstadoAutenticador,
  );

  if (!aberto) {
    return (
      <Botao type="button" variante="secundario" onClick={() => setAberto(true)}>
        + Adicionar autenticador
      </Botao>
    );
  }

  if (!estado.factorId) {
    return (
      <form action={acao} className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-medium text-slate-900">Novo autenticador</p>
        {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
        <Campo
          rotulo="Nome"
          nome="nome"
          required
          maxLength={50}
          defaultValue={estado.valores?.nome ?? sugestao}
          erros={estado.erros?.nome}
          ajuda="Para o distinguir no início de sessão (ex.: Telemóvel de reserva, Tablet do escritório)."
        />
        <CampoPalavraPasse rotulo="Palavra-passe atual" nome="palavra_passe" autoComplete="current-password" required erros={estado.erros?.palavra_passe} />
        <div className="flex gap-3">
          <BotaoSubmeter textoPendente="Aguarde…">Continuar</BotaoSubmeter>
          <Botao type="button" variante="secundario" onClick={() => setAberto(false)}>
            Cancelar
          </Botao>
        </div>
      </form>
    );
  }

  return (
    <form action={acao} className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm font-medium text-slate-900">Novo autenticador: {estado.nome}</p>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <p className="text-sm text-slate-700">1. No outro telemóvel (ou noutra aplicação), leia este código QR.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG em data URI gerado pelo Supabase */}
      <img src={estado.qrCode} alt="Código QR para a aplicação autenticadora" className="size-44 rounded bg-white p-2" />
      <p className="text-xs break-all text-slate-500">
        Se não conseguir ler o QR, introduza manualmente: <code className="font-mono">{estado.segredo}</code>
      </p>
      <p className="text-sm text-slate-700">2. Introduza o código que aparece nesse autenticador.</p>
      <Campo rotulo="Código de 6 dígitos" nome="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus />
      <div className="flex gap-3">
        <BotaoSubmeter textoPendente="A verificar…">Ativar</BotaoSubmeter>
        <Botao
          type="button"
          variante="secundario"
          disabled={pendente}
          onClick={() => {
            setAberto(false);
            acao(null);
          }}
        >
          Cancelar
        </Botao>
      </div>
    </form>
  );
}

export function RemoverAutenticador({ id, nome }: { id: string; nome: string }) {
  const [aberto, setAberto] = useState(false);
  const [estado, acao] = useActionState(removerAutenticador, estadoInicial);
  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} className="text-sm font-medium text-red-700 hover:underline">
        Remover
      </button>
    );
  }
  return (
    <form action={acao} className="mt-3 space-y-3 rounded-lg border border-red-200 bg-red-50/50 p-3">
      <input type="hidden" name="fator" value={id} />
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <CampoPalavraPasse rotulo={`Palavra-passe atual, para remover "${nome}"`} nome="palavra_passe" autoComplete="current-password" required autoFocus />
      <div className="flex gap-3">
        <BotaoSubmeter variante="perigo" textoPendente="A remover…">
          Remover autenticador
        </BotaoSubmeter>
        <Botao type="button" variante="secundario" onClick={() => setAberto(false)}>
          Cancelar
        </Botao>
      </div>
    </form>
  );
}

// -----------------------------------------------------------------------------
// Sessões
// -----------------------------------------------------------------------------
function ErroCurto({ estado }: { estado: EstadoFormulario }) {
  return estado.mensagem ? (
    <span role="alert" className="text-xs text-red-700">
      {estado.mensagem}
    </span>
  ) : null;
}

export function BotaoTerminarSessao({ id, descricao }: { id: string; descricao: string }) {
  const [estado, acao] = useActionState(terminarSessao, estadoInicial);
  return (
    <form action={acao} className="inline-flex flex-col items-end gap-1">
      <input type="hidden" name="sessao" value={id} />
      <BotaoConfirmar variante="secundario" mensagem={`Terminar a sessão em ${descricao}? Esse dispositivo perde o acesso de imediato.`}>
        Terminar
      </BotaoConfirmar>
      <ErroCurto estado={estado} />
    </form>
  );
}

export function BotaoTerminarOutras() {
  const [estado, acao] = useActionState(terminarOutrasSessoes, estadoInicial);
  return (
    <form action={acao} className="inline-flex flex-col items-end gap-1">
      <BotaoConfirmar variante="perigo" mensagem="Terminar todas as outras sessões? Só esta continua com acesso.">
        Terminar todas as outras
      </BotaoConfirmar>
      <ErroCurto estado={estado} />
    </form>
  );
}
