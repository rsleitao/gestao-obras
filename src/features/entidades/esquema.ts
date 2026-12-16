import { z } from "zod";
import {
  codigoPostalOpcional,
  emailOpcional,
  nifOpcional,
  telefoneOpcional,
  textoObrigatorio,
  textoOpcional,
} from "@/lib/validacao";

export const CAMPOS_ENTIDADE = [
  "nome",
  "nif",
  "email",
  "telefone",
  "morada",
  "codigo_postal",
  "localidade",
  "notas",
] as const;

export const esquemaEntidade = z.object({
  nome: textoObrigatorio(200, "O nome"),
  nif: nifOpcional,
  email: emailOpcional,
  telefone: telefoneOpcional,
  morada: textoOpcional(300),
  codigo_postal: codigoPostalOpcional,
  localidade: textoOpcional(100),
  notas: textoOpcional(2000),
});

/** Código do fornecedor: número inteiro único (vazio = número seguinte, só ao criar). */
export const codigoFornecedor = (novo: boolean) =>
  z
    .string()
    .trim()
    .refine((v) => (v === "" ? novo : /^[0-9]{1,6}$/.test(v) && Number(v) >= 1), novo ? "Número inteiro entre 1 e 999999." : "O código é obrigatório (número inteiro entre 1 e 999999).")
    .transform((v) => (v === "" ? undefined : Number(v)));

export type TabelaEntidade = "fornecedores" | "clientes";
