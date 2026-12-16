"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { mensagemErro } from "@/lib/erros";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import { decimalOpcional, idValido, lerCampos, telefoneOpcional, textoObrigatorio, textoOpcional } from "@/lib/validacao";

const CAMPOS = ["nome", "funcao", "telefone", "custo_hora", "preco_hora", "notas"] as const;

const esquema = z.object({
  nome: textoObrigatorio(200, "O nome"),
  funcao: textoOpcional(100),
  telefone: telefoneOpcional,
  custo_hora: decimalOpcional(4),
  preco_hora: decimalOpcional(4),
  notas: textoOpcional(2000),
});

async function guardar(id: string | null, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (id !== null && !idValido(id)) return { mensagem: "Registo inválido." };

  const valores = lerCampos(formData, CAMPOS);
  const r = esquema.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  const { error } = id
    ? await supabase.from("funcionarios").update(r.data).eq("id", id)
    : await supabase.from("funcionarios").insert(r.data);
  if (error) {
    if (error.code === "23505") {
      return { mensagem: "Corrija os campos assinalados.", erros: { nome: ["Já existe um funcionário com este nome."] }, valores };
    }
    return { mensagem: mensagemErro(error, "guardar funcionário"), valores };
  }

  revalidatePath("/funcionarios");
  redirect("/funcionarios?ok=guardado");
}

export async function criarFuncionario(_anterior: EstadoFormulario, formData: FormData) {
  return guardar(null, formData);
}

export async function atualizarFuncionario(id: string, _anterior: EstadoFormulario, formData: FormData) {
  return guardar(id, formData);
}

export async function arquivarFuncionario(id: string, arquivar: boolean): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };
  const { error } = await supabase.from("funcionarios").update({ arquivado: arquivar }).eq("id", id);
  if (error) return { mensagem: mensagemErro(error, "arquivar funcionário") };
  revalidatePath("/funcionarios");
  redirect(`/funcionarios?ok=${arquivar ? "arquivado" : "reativado"}`);
}

export async function eliminarFuncionario(id: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };
  const { error, count } = await supabase.from("funcionarios").delete({ count: "exact" }).eq("id", id);
  if (error) {
    if (error.code === "23503") return { mensagem: "Este funcionário tem mão de obra lançada em obras. Arquive-o em vez de o eliminar." };
    return { mensagem: mensagemErro(error, "eliminar funcionário") };
  }
  if (count === 0) return { mensagem: "Registo não encontrado." };
  revalidatePath("/funcionarios");
  redirect("/funcionarios?ok=eliminado");
}
