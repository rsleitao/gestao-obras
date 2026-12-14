import { z } from "zod";

/** Mesmo algoritmo de private.nif_valido na base de dados. */
export function nifValido(nif: string): boolean {
  if (/^[0-9]{9}$/.test(nif)) {
    let soma = 0;
    for (let i = 0; i < 8; i++) soma += Number(nif[i]) * (9 - i);
    let controlo = 11 - (soma % 11);
    if (controlo >= 10) controlo = 0;
    return controlo === Number(nif[8]);
  }
  // Estrangeiro: prefixo de país (não PT) + identificador com algarismos.
  return /^[A-Z]{2}[A-Z0-9]{2,13}$/.test(nif) && !nif.startsWith("PT") && /[0-9]/.test(nif.slice(2));
}

/** Texto obrigatório, sem espaços nas pontas. */
export const textoObrigatorio = (max: number, rotulo = "Campo") =>
  z
    .string()
    .trim()
    .min(1, `${rotulo} é obrigatório.`)
    .max(max, `Máximo de ${max} caracteres.`);

/** Texto opcional: string vazia passa a null. */
export const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

export const nifOpcional = z
  .string()
  .transform((v) => v.replace(/[\s.-]/g, "").toUpperCase())
  .refine((v) => v === "" || nifValido(v), "NIF inválido: 9 algarismos com dígito de controlo válido, ou prefixo do país + número (ex.: ES B12345678).")
  .transform((v) => (v === "" ? null : v));

export const emailOpcional = z
  .string()
  .trim()
  .toLowerCase()
  .refine((v) => v === "" || z.email().safeParse(v).success, "Email inválido.")
  .transform((v) => (v === "" ? null : v));

export const telefoneOpcional = z
  .string()
  .trim()
  .refine((v) => v === "" || /^[0-9 +()-]{6,20}$/.test(v), "Telefone inválido.")
  .transform((v) => (v === "" ? null : v));

export const codigoPostalOpcional = z
  .string()
  .trim()
  .refine((v) => v === "" || /^[0-9]{4}-[0-9]{3}$/.test(v), "Formato: 0000-000.")
  .transform((v) => (v === "" ? null : v));

export const uuidOpcional = z
  .string()
  .trim()
  .refine((v) => v === "" || z.uuid().safeParse(v).success, "Seleção inválida.")
  .transform((v) => (v === "" ? null : v));

export const uuidObrigatorio = (rotulo = "Seleção") =>
  z.string().trim().pipe(z.uuid(`${rotulo} é obrigatório(a).`));

/** Decimal escrito à portuguesa ("2,10") ou com ponto. */
function decimal(casas: number) {
  const padrao = new RegExp(`^\\d{1,10}(\\.\\d{1,${casas}})?$`);
  return z
    .string()
    .transform((v) => v.replace(/\s/g, "").replace(",", "."))
    .refine((v) => v === "" || padrao.test(v), `Número inválido (máx. ${casas} casas decimais).`);
}

export const decimalOpcional = (casas = 4) =>
  decimal(casas).transform((v) => (v === "" ? null : Number(v)));

export const decimalObrigatorio = (casas = 4, rotulo = "Valor") =>
  decimal(casas)
    .refine((v) => v !== "", `${rotulo} é obrigatório.`)
    .transform((v) => Number(v));

/** Lê campos de um FormData como strings ("" quando ausentes). */
export function lerCampos<K extends string>(formData: FormData, nomes: readonly K[]): Record<K, string> {
  const resultado = {} as Record<K, string>;
  for (const nome of nomes) {
    const valor = formData.get(nome);
    resultado[nome] = typeof valor === "string" ? valor : "";
  }
  return resultado;
}

/**
 * Limpa um termo de pesquisa para uso seguro em filtros PostgREST
 * (remove caracteres com significado especial na sintaxe .or()/.ilike()).
 */
export function termoPesquisa(q: string | string[] | undefined): string {
  const texto = Array.isArray(q) ? q[0] : q;
  return (texto ?? "").replace(/[,()*%\\:"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

export function idValido(id: string): boolean {
  return z.uuid().safeParse(id).success;
}

export const dataObrigatoria = (rotulo = "A data") =>
  z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${rotulo} é obrigatória.`)
    .refine((v) => !Number.isNaN(Date.parse(v)), "Data inválida.");

export const dataOpcional = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), "Data inválida.")
  .transform((v) => (v === "" ? null : v));
