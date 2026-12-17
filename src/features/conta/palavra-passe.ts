import "server-only";
import { z } from "zod";

/** Regras de uma nova palavra-passe. Máximo de 72 bytes: o limite do bcrypt usado pelo Supabase. */
export const novaPalavraPasse = z
  .string()
  .min(12, "Use pelo menos 12 caracteres.")
  .refine((v) => Buffer.byteLength(v, "utf8") <= 72, "Máximo de 72 caracteres.")
  .refine((v) => new Set(v).size >= 5, "Use mais variedade de caracteres.");
