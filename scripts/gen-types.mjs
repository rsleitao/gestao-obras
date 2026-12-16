#!/usr/bin/env node
// Gera src/lib/database.types.ts a partir do esquema real (formato compatível
// com supabase-js). Uso: scripts/db-types.sh (cria BD temporária com as
// migrações e chama este script com o JSON do catálogo no stdin).
//
// Em alternativa, com o projeto Supabase criado:
//   npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts

import { readFileSync, writeFileSync } from "node:fs";

const meta = JSON.parse(readFileSync(0, "utf8"));
const enums = meta.enums ?? {};

function tsType(col) {
  const t = col.udt_name;
  let base;
  if (enums[t]) base = `Database["public"]["Enums"]["${t}"]`;
  else if (["int2", "int4", "float4", "float8", "numeric", "int8"].includes(t)) base = "number";
  else if (t === "bool") base = "boolean";
  else if (["json", "jsonb"].includes(t)) base = "Json";
  else base = "string"; // text, uuid, date, timestamptz, ...
  return base;
}

const byRel = {};
for (const c of meta.columns) {
  (byRel[c.table_name] ??= { kind: c.kind, cols: [] }).cols.push(c);
}

const lines = [];
lines.push("// GERADO AUTOMATICAMENTE por scripts/gen-types.mjs — não editar à mão.");
lines.push("");
lines.push("export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];");
lines.push("");
lines.push("export type Database = {");
lines.push("  public: {");

function emitRel(name, rel) {
  const out = [];
  out.push(`      ${name}: {`);
  out.push("        Row: {");
  for (const c of rel.cols) {
    const nullable = rel.kind === "v" || c.is_nullable;
    out.push(`          ${c.column_name}: ${tsType(c)}${nullable ? " | null" : ""};`);
  }
  out.push("        };");
  if (rel.kind === "r") {
    for (const mode of ["Insert", "Update"]) {
      out.push(`        ${mode}: {`);
      for (const c of rel.cols) {
        if (c.is_generated) continue;
        const optional = mode === "Update" || c.is_nullable || c.has_default;
        out.push(`          ${c.column_name}${optional ? "?" : ""}: ${tsType(c)}${c.is_nullable ? " | null" : ""};`);
      }
      out.push("        };");
    }
  }
  out.push("        Relationships: [];");
  out.push("      };");
  return out;
}

lines.push("    Tables: {");
for (const [name, rel] of Object.entries(byRel).filter(([, r]) => r.kind === "r")) lines.push(...emitRel(name, rel));
lines.push("    };");
lines.push("    Views: {");
for (const [name, rel] of Object.entries(byRel).filter(([, r]) => r.kind === "v")) lines.push(...emitRel(name, rel));
lines.push("    };");
lines.push("    Functions: {");
for (const f of meta.functions ?? []) {
  // Em SQL qualquer argumento pode ser nulo (as funções validam-no).
  const arg = (a) => `${a.name}: ${tsType({ udt_name: a.type })} | null`;
  lines.push(`      ${f.name}: {`);
  lines.push(`        Args: ${f.args.length ? `{ ${f.args.map(arg).join("; ")} }` : "Record<string, never>"};`);
  // Funções "returns table (...)": cada linha é um objeto com essas colunas.
  const ret = f.returns_table
    ? `{ ${f.returns_table.map((c) => `${c.column_name}: ${tsType(c)} | null`).join("; ")} }[]`
    : tsType({ udt_name: f.returns });
  lines.push(`        Returns: ${ret};`);
  lines.push("      };");
}
lines.push("    };");
lines.push("    Enums: {");
for (const [name, values] of Object.entries(enums)) {
  lines.push(`      ${name}: ${values.map((v) => JSON.stringify(v)).join(" | ")};`);
}
lines.push("    };");
lines.push("    CompositeTypes: Record<never, never>;");
lines.push("  };");
lines.push("};");
lines.push("");
lines.push('type PublicSchema = Database["public"];');
lines.push('export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];');
lines.push('export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];');
lines.push('export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];');
lines.push('export type Views<T extends keyof PublicSchema["Views"]> = PublicSchema["Views"][T]["Row"];');
lines.push('export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];');
lines.push("");

writeFileSync(process.argv[2], lines.join("\n"));
console.log(`Tipos gerados em ${process.argv[2]}`);
