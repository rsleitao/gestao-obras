"use client";

import { useActionState } from "react";
import { Alerta, Botao, Campo, CampoSelecao } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial } from "@/lib/formulario";
import { confirmarConfiguracao, iniciarConfiguracao, verificarCodigo, type EstadoConfiguracao } from "./acoes";

const campoCodigo = (
  <Campo
    rotulo="Código de 6 dígitos"
    nome="codigo"
    inputMode="numeric"
    autoComplete="one-time-code"
    pattern="[0-9]{6}"
    maxLength={6}
    required
    autoFocus
  />
);

export function FormularioVerificar({ fatores }: { fatores: { id: string; nome: string }[] }) {
  const [estado, acao] = useActionState(verificarCodigo, estadoInicial);
  return (
    <form action={acao} className="space-y-4">
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      {fatores.length > 1 && (
        <CampoSelecao
          rotulo="Autenticador"
          nome="fator"
          opcoes={fatores.map((f) => ({ valor: f.id, texto: f.nome }))}
          defaultValue={estado.valores?.fator ?? fatores[0].id}
          key={estado.valores?.fator}
        />
      )}
      {campoCodigo}
      <BotaoSubmeter className="w-full" textoPendente="A verificar…">
        Verificar
      </BotaoSubmeter>
    </form>
  );
}

export function FormularioConfigurar() {
  const [estado, acao, pendente] = useActionState(
    async (anterior: EstadoConfiguracao, formData: FormData | null) =>
      formData ? confirmarConfiguracao(anterior, formData) : iniciarConfiguracao(),
    {} as EstadoConfiguracao,
  );

  if (!estado.factorId) {
    return (
      <form action={() => acao(null)} className="space-y-4">
        {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
        <p className="text-sm text-slate-700">
          Por segurança, o acesso exige um segundo fator. Instale uma aplicação autenticadora no telemóvel
          (Google Authenticator, Microsoft Authenticator, 1Password, …) e clique em continuar.
        </p>
        <Botao type="submit" className="w-full" disabled={pendente}>
          {pendente ? "Aguarde…" : "Continuar"}
        </Botao>
      </form>
    );
  }

  return (
    <form action={acao} className="space-y-4">
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <p className="text-sm text-slate-700">1. Leia este código QR com a aplicação autenticadora.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG em data URI gerado pelo Supabase */}
      <img src={estado.qrCode} alt="Código QR para a aplicação autenticadora" className="mx-auto size-48" />
      <p className="text-xs break-all text-slate-500">
        Se não conseguir ler o QR, introduza manualmente: <code className="font-mono">{estado.segredo}</code>
      </p>
      <p className="text-sm text-slate-700">2. Introduza o código que aparece na aplicação.</p>
      {campoCodigo}
      <BotaoSubmeter className="w-full" textoPendente="A verificar…">
        Ativar e entrar
      </BotaoSubmeter>
    </form>
  );
}
