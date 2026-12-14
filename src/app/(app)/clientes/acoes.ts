"use server";

import type { EstadoFormulario } from "@/lib/formulario";
import { arquivarEntidade, eliminarEntidade, guardarEntidade } from "@/features/entidades/servidor";

export async function criarCliente(_anterior: EstadoFormulario, formData: FormData) {
  return guardarEntidade("clientes", null, formData);
}

export async function atualizarCliente(id: string, _anterior: EstadoFormulario, formData: FormData) {
  return guardarEntidade("clientes", id, formData);
}

export async function arquivarCliente(id: string, arquivar: boolean) {
  return arquivarEntidade("clientes", id, arquivar);
}

export async function eliminarCliente(id: string) {
  return eliminarEntidade("clientes", id);
}
