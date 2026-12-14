import type { ZodError } from "zod";

/** Estado devolvido pelas Server Actions de formulários. */
export type EstadoFormulario = {
  mensagem?: string;
  erros?: Record<string, string[] | undefined>;
  /** Valores submetidos, para repor o formulário em caso de erro. */
  valores?: Record<string, string>;
};

export const estadoInicial: EstadoFormulario = {};

export function errosValidacao(erro: ZodError, valores: Record<string, string>): EstadoFormulario {
  const erros: Record<string, string[]> = {};
  for (const issue of erro.issues) {
    const campo = String(issue.path[0] ?? "_");
    (erros[campo] ??= []).push(issue.message);
  }
  return { mensagem: "Corrija os campos assinalados.", erros, valores };
}
