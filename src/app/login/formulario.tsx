"use client";

import { CampoPalavraPasse } from "@/components/campo-palavra-passe";
import { useActionState } from "react";
import { Alerta, Campo } from "@/components/ui";
import { BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial } from "@/lib/formulario";
import { entrar } from "./acoes";

export function FormularioLogin() {
  const [estado, acao] = useActionState(entrar, estadoInicial);
  return (
    <form action={acao} className="space-y-4" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <Campo rotulo="Email" nome="email" type="email" autoComplete="username" required defaultValue={estado.valores?.email} />
      <CampoPalavraPasse rotulo="Palavra-passe" nome="password" autoComplete="current-password" required />
      <BotaoSubmeter className="w-full" textoPendente="A entrar…">
        Entrar
      </BotaoSubmeter>
    </form>
  );
}
