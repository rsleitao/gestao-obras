"use server";

import type { EstadoFormulario } from "@/lib/formulario";
import { arquivarEntidade, eliminarEntidade, guardarEntidade } from "@/features/entidades/servidor";

export async function criarFornecedor(_anterior: EstadoFormulario, formData: FormData) {
  return guardarEntidade("fornecedores", null, formData);
}

export async function atualizarFornecedor(id: string, _anterior: EstadoFormulario, formData: FormData) {
  return guardarEntidade("fornecedores", id, formData);
}

export async function arquivarFornecedor(id: string, arquivar: boolean) {
  return arquivarEntidade("fornecedores", id, arquivar);
}

export async function eliminarFornecedor(id: string) {
  return eliminarEntidade("fornecedores", id);
}
