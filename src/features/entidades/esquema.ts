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

export type TabelaEntidade = "fornecedores" | "clientes";
