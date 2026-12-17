"use client";

import { useActionState } from "react";
import { Alerta } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { CampoPalavraPasse } from "@/components/campo-palavra-passe";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

export function FormularioConvite({ acao }: { acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario> }) {
  const [estado, executar] = useActionState(acao, estadoInicial);
  return (
    <form action={executar} className="space-y-4" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <CampoPalavraPasse
        rotulo="Palavra-passe"
        nome="nova"
        autoComplete="new-password"
        minLength={12}
        required
        erros={estado.erros?.nova}
        ajuda="Pelo menos 12 caracteres. Uma frase longa é mais segura e fácil de lembrar."
      />
      <CampoPalavraPasse rotulo="Repetir a palavra-passe" nome="confirmacao" autoComplete="new-password" required erros={estado.erros?.confirmacao} />
      <BotaoSubmeter className="w-full" textoPendente="A criar a conta…">
        Criar conta
      </BotaoSubmeter>
    </form>
  );
}
