"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { mensagemErro } from "@/lib/erros";
import type { EstadoFormulario } from "@/lib/formulario";
import { dataObrigatoria, decimalObrigatorio, textoOpcional, uuidObrigatorio, uuidOpcional } from "@/lib/validacao";

const MAX_LINHAS = 60;

const esquemaLinha = z.object({
  funcionario_id: uuidObrigatorio("O funcionário"),
  obra_id: uuidObrigatorio("A obra"),
  parte_id: uuidOpcional,
  horas: decimalObrigatorio(2, "As horas").refine((v) => v > 0 && v <= 24, "Entre 0 e 24 horas."),
  notas: textoOpcional(300),
});

/**
 * Regista de uma vez as horas de vários funcionários num dia (tudo ou nada).
 * O custo e o preço por hora são copiados de cada funcionário, como no lançamento manual.
 */
export async function registarHoras(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  const dataBruta = formData.get("data");
  const linhasBrutas = formData.get("linhas");
  const valores = { data: typeof dataBruta === "string" ? dataBruta : "", linhas: typeof linhasBrutas === "string" ? linhasBrutas : "[]" };

  const data = dataObrigatoria().safeParse(valores.data);
  if (!data.success) return { mensagem: "Indique a data.", erros: { data: ["Data inválida."] }, valores };

  let json: unknown;
  try {
    json = JSON.parse(valores.linhas);
  } catch {
    return { mensagem: "Pedido inválido.", valores };
  }
  if (!Array.isArray(json)) return { mensagem: "Pedido inválido.", valores };
  // Ignora as linhas totalmente em branco.
  const preenchidas = json.filter(
    (l) => l && typeof l === "object" && ["funcionario_id", "obra_id", "horas"].some((k) => typeof l[k] === "string" && l[k].trim() !== ""),
  );
  if (preenchidas.length === 0) return { mensagem: "Preencha pelo menos uma linha.", valores };
  if (preenchidas.length > MAX_LINHAS) return { mensagem: `No máximo ${MAX_LINHAS} linhas de cada vez.`, valores };

  const erros: Record<string, string[]> = {};
  const linhas: z.infer<typeof esquemaLinha>[] = [];
  preenchidas.forEach((l, i) => {
    const r = esquemaLinha.safeParse({
      funcionario_id: String(l.funcionario_id ?? ""),
      obra_id: String(l.obra_id ?? ""),
      parte_id: String(l.parte_id ?? ""),
      horas: String(l.horas ?? ""),
      notas: String(l.notas ?? ""),
    });
    if (r.success) linhas.push(r.data);
    else erros[`linha_${i}`] = [...new Set(r.error.issues.map((x) => x.message))];
  });
  if (Object.keys(erros).length) {
    const lista = Object.entries(erros).map(([k, m]) => `linha ${Number(k.slice(6)) + 1}: ${m.join(" ")}`);
    return { mensagem: `Corrija: ${lista.join("; ")}`, erros, valores: { ...valores, linhas: JSON.stringify(preenchidas) } };
  }

  const idsFunc = [...new Set(linhas.map((l) => l.funcionario_id))];
  const idsObra = [...new Set(linhas.map((l) => l.obra_id))];
  const [funcR, baseR] = await Promise.all([
    supabase.from("funcionarios").select("id, nome, custo_hora, preco_hora").in("id", idsFunc),
    supabase.from("obra_partes").select("id, obra_id").in("obra_id", idsObra).eq("numero", 0),
  ]);
  if (funcR.error || baseR.error) return { mensagem: mensagemErro(funcR.error ?? baseR.error!, "registar horas"), valores };
  const func = new Map(funcR.data.map((x) => [x.id, x]));
  const base = new Map(baseR.data.map((x) => [x.obra_id, x.id]));
  const semCusto = idsFunc.filter((id) => func.get(id)?.custo_hora == null).map((id) => func.get(id)?.nome ?? "funcionário desconhecido");
  if (semCusto.length) {
    return { mensagem: `Indique o custo por hora em Funcionários: ${semCusto.join(", ")}.`, valores: { ...valores, linhas: JSON.stringify(preenchidas) } };
  }
  if (idsObra.some((id) => !base.has(id))) return { mensagem: "Obra não encontrada.", valores };

  const { error } = await supabase.from("obra_custos").insert(
    linhas.map((l) => {
      const f = func.get(l.funcionario_id)!;
      return {
        obra_id: l.obra_id,
        parte_id: l.parte_id ?? base.get(l.obra_id)!,
        tipo: "mao_obra" as const,
        descricao: `Mão de obra – ${f.nome}`,
        data: data.data,
        quantidade: l.horas,
        unidade: "h" as const,
        custo_unitario: f.custo_hora!,
        preco_venda_unitario: f.preco_hora,
        funcionario_id: f.id,
        notas: l.notas,
      };
    }),
  );
  if (error) return { mensagem: mensagemErro(error, "registar horas"), valores: { ...valores, linhas: JSON.stringify(preenchidas) } };

  revalidatePath("/mao-de-obra", "layout");
  revalidatePath("/obras", "layout");
  redirect(`/mao-de-obra/registar?data=${data.data}&ok=horas_registadas`);
}
