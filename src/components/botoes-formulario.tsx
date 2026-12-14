"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps } from "react";
import { classeBotao } from "@/components/ui";

/** Botão de submissão que fica desativado enquanto o pedido decorre. */
export function BotaoSubmeter({
  children,
  variante = "primario",
  textoPendente = "A guardar…",
  className,
  ...props
}: ComponentProps<"button"> & { variante?: "primario" | "secundario" | "perigo"; textoPendente?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className={classeBotao(variante, className)} {...props}>
      {pending ? textoPendente : children}
    </button>
  );
}

/** Botão de submissão que pede confirmação antes de enviar. */
export function BotaoConfirmar({
  children,
  mensagem,
  variante = "perigo",
}: {
  children: React.ReactNode;
  mensagem: string;
  variante?: "primario" | "secundario" | "perigo";
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={classeBotao(variante)}
      onClick={(e) => {
        if (!window.confirm(mensagem)) e.preventDefault();
      }}
    >
      {pending ? "Aguarde…" : children}
    </button>
  );
}
