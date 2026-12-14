"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { mensagemErro } from "@/lib/erros";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import { idValido, lerCampos, textoObrigatorio, uuidOpcional } from "@/lib/validacao";

const CAMPOS = ["nome", "prefixo", "familia_pai_id"] as const;

const esquema = z.object({
  nome: textoObrigatorio(100, "O nome"),
  prefixo: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || /^[A-Z]{2,5}$/.test(v), "2 a 5 letras (ex.: TOM).")
    .transform((v) => (v === "" ? null : v)),
  familia_pai_id: uuidOpcional,
});

async function guardar(id: string | null, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (id !== null && !idValido(id)) return { mensagem: "Registo inválido." };

  const valores = lerCampos(formData, CAMPOS);
  const r = esquema.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);
  if (id && r.data.familia_pai_id === id) {
    return { mensagem: "Uma família não pode ser pai de si própria.", valores };
  }

  const { error } = id
    ? await supabase.from("familias").update(r.data).eq("id", id)
    : await supabase.from("familias").insert(r.data);
  if (error) return { mensagem: mensagemErro(error, "guardar família"), valores };

  revalidatePath("/familias");
  redirect("/familias?ok=guardado");
}

export async function criarFamilia(_anterior: EstadoFormulario, formData: FormData) {
  return guardar(null, formData);
}

export async function atualizarFamilia(id: string, _anterior: EstadoFormulario, formData: FormData) {
  return guardar(id, formData);
}

export async function arquivarFamilia(id: string, arquivar: boolean): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };
  const { error } = await supabase.from("familias").update({ arquivado: arquivar }).eq("id", id);
  if (error) return { mensagem: mensagemErro(error, "arquivar família") };
  revalidatePath("/familias");
  redirect(`/familias?ok=${arquivar ? "arquivado" : "reativado"}`);
}

export async function eliminarFamilia(id: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };
  const { error, count } = await supabase.from("familias").delete({ count: "exact" }).eq("id", id);
  if (error) return { mensagem: mensagemErro(error, "eliminar família") };
  if (count === 0) return { mensagem: "Registo não encontrado." };
  revalidatePath("/familias");
  redirect("/familias?ok=eliminado");
}
