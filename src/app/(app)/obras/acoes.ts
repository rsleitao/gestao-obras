"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { mensagemErro } from "@/lib/erros";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import { TIPOS_CUSTO, UNIDADES_CUSTO } from "@/lib/formatos";
import {
  dataObrigatoria,
  dataOpcional,
  decimalObrigatorio,
  decimalOpcional,
  idValido,
  lerCampos,
  textoObrigatorio,
  textoOpcional,
  uuidObrigatorio,
  uuidOpcional,
} from "@/lib/validacao";

// --- Obra ---------------------------------------------------------------------

const CAMPOS_OBRA = ["nome", "cliente_id", "morada", "localidade", "concelho_dico", "estado", "data_inicio", "data_fim", "notas"] as const;

const esquemaObra = z
  .object({
    nome: textoObrigatorio(200, "O nome"),
    cliente_id: uuidObrigatorio("O cliente"),
    morada: textoOpcional(300),
    localidade: textoOpcional(100),
    concelho_dico: z.string().trim().regex(/^[0-9]{4}$/, "Escolha o concelho."),
    estado: z.enum(["orcamento", "em_curso", "concluida", "cancelada"], "Estado inválido."),
    data_inicio: dataOpcional,
    data_fim: dataOpcional,
    notas: textoOpcional(4000),
  })
  .refine((o) => !o.data_inicio || !o.data_fim || o.data_fim >= o.data_inicio, {
    path: ["data_fim"],
    message: "A data de fim não pode ser anterior à de início.",
  });

async function guardarObra(id: string | null, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (id !== null && !idValido(id)) return { mensagem: "Registo inválido." };

  const valores = lerCampos(formData, CAMPOS_OBRA);
  const r = esquemaObra.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  if (id) {
    // O código da obra é gerado ao criar e não faz parte da edição.
    const { error } = await supabase.from("obras").update(r.data).eq("id", id);
    if (error) return { mensagem: mensagemErro(error, "guardar obra"), valores };
    revalidatePath("/obras");
    redirect(`/obras/${id}?ok=guardado`);
  }

  const { data, error } = await supabase.from("obras").insert(r.data).select("id").single();
  if (error) return { mensagem: mensagemErro(error, "criar obra"), valores };
  revalidatePath("/obras");
  redirect(`/obras/${data.id}?ok=guardado`);
}

export async function criarObra(_anterior: EstadoFormulario, formData: FormData) {
  return guardarObra(null, formData);
}

export async function atualizarObra(id: string, _anterior: EstadoFormulario, formData: FormData) {
  return guardarObra(id, formData);
}

export async function arquivarObra(id: string, arquivar: boolean): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };
  const { error } = await supabase.from("obras").update({ arquivado: arquivar }).eq("id", id);
  if (error) return { mensagem: mensagemErro(error, "arquivar obra") };
  revalidatePath("/obras");
  redirect(`/obras/${id}?ok=${arquivar ? "arquivado" : "reativado"}`);
}

export async function eliminarObra(id: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };
  const { error, count } = await supabase.from("obras").delete({ count: "exact" }).eq("id", id);
  if (error) return { mensagem: mensagemErro(error, "eliminar obra") };
  if (count === 0) return { mensagem: "Registo não encontrado." };
  revalidatePath("/obras");
  redirect("/obras?ok=eliminado");
}

// --- Preços de venda dos materiais ---------------------------------------------

export async function guardarPrecos(obraId: string, _anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(obraId)) return { mensagem: "Obra inválida." };

  const ids = formData.getAll("material_id").filter((v): v is string => typeof v === "string" && idValido(v));
  if (ids.length === 0 || ids.length > 2000) return { mensagem: "Nada para guardar." };

  const linhas: { id: string; preco: number | null; parte_id: string | null }[] = [];
  const erros: Record<string, string[]> = {};
  const valores: Record<string, string> = {};
  for (const id of ids) {
    const bruto = formData.get(`preco_${id}`);
    const texto = typeof bruto === "string" ? bruto : "";
    valores[`preco_${id}`] = texto;
    const parteBruta = formData.get(`parte_${id}`);
    const parte = typeof parteBruta === "string" && idValido(parteBruta) ? parteBruta : null;
    if (parte) valores[`parte_${id}`] = parte;
    const r = decimalOpcional(4).safeParse(texto);
    if (!r.success) erros[`preco_${id}`] = ["Inválido"];
    else linhas.push({ id, preco: r.data, parte_id: parte });
  }
  if (Object.keys(erros).length) return { mensagem: "Há preços inválidos.", erros, valores };

  // A parte tem de ser desta obra (a BD também o garante).
  const { data, error } = await supabase.rpc("atualizar_linhas_obra", { p_obra_id: obraId, p_linhas: linhas });
  if (error) return { mensagem: mensagemErro(error, "guardar preços"), valores };

  revalidatePath(`/obras/${obraId}`);
  revalidatePath("/obras");
  return { mensagem: data === 0 ? "Sem alterações." : `${data} linha(s) atualizada(s).` };
}

// --- Sobras -----------------------------------------------------------------

const esquemaSobra = z
  .object({
    quantidade: decimalObrigatorio(3, "A quantidade").refine((v) => v > 0, "Tem de ser maior que zero."),
    data: dataObrigatoria(),
    destino: z.enum(["obra", "armazem", "saida", "devolucao"], "Escolha o destino."),
    destino_obra_id: uuidOpcional,
    valor_recuperado_unitario: decimalOpcional(4),
    documento: textoOpcional(60),
    motivo: textoOpcional(500),
  })
  .refine((s) => s.destino !== "obra" || s.destino_obra_id, { path: ["destino_obra_id"], message: "Escolha a obra de destino." });

export async function registarSobra(
  obraId: string,
  materialId: string,
  _anterior: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(obraId) || !idValido(materialId)) return { mensagem: "Registo inválido." };

  const valores = lerCampos(formData, ["quantidade", "data", "destino", "destino_obra_id", "valor_recuperado_unitario", "documento", "motivo"] as const);
  const r = esquemaSobra.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  const paraObra = r.data.destino === "obra";
  const paraArmazem = r.data.destino === "armazem";
  const devolucao = r.data.destino === "devolucao";
  // Só lotes desta obra (o armazém tem o seu próprio fluxo de saídas).
  const { data: lote, error: erroLote } = await supabase.from("materiais").select("id").eq("id", materialId).eq("obra_id", obraId).maybeSingle();
  if (erroLote) return { mensagem: mensagemErro(erroLote, "registar sobra"), valores };
  if (!lote) return { mensagem: "Material não encontrado nesta obra.", valores };

  const { error } = await supabase.from("sobras").insert({
    material_origem_id: materialId,
    quantidade: r.data.quantidade,
    data: r.data.data,
    destino_obra_id: paraObra ? r.data.destino_obra_id : null,
    para_armazem: paraArmazem,
    devolucao,
    // Na devolução, vazio = o fornecedor credita o custo efetivo (a BD preenche).
    valor_recuperado_unitario: r.data.destino === "saida" || devolucao ? r.data.valor_recuperado_unitario : null,
    documento: devolucao ? r.data.documento : null,
    motivo: r.data.motivo,
  });
  if (error) return { mensagem: mensagemErro(error, "registar sobra"), valores };

  revalidatePath("/obras", "layout");
  revalidatePath("/armazem", "layout");
  revalidatePath("/devolucoes", "layout");
  redirect(`/obras/${obraId}?ok=${paraArmazem ? "devolvido" : devolucao ? "devolucao_fornecedor" : "sobra"}#sobras`);
}

export async function anularSobra(obraId: string, sobraId: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(obraId) || !idValido(sobraId)) return { mensagem: "Registo inválido." };
  const { error, count } = await supabase.from("sobras").delete({ count: "exact" }).eq("id", sobraId);
  if (error) {
    if (error.code === "23503") return { mensagem: "Não é possível: esse material já foi usado no destino (obra ou armazém). Anule lá primeiro." };
    return { mensagem: mensagemErro(error, "anular sobra") };
  }
  if (count === 0) return { mensagem: "Sobra não encontrada." };
  revalidatePath("/obras", "layout");
  revalidatePath("/armazem", "layout");
  revalidatePath("/devolucoes", "layout");
  redirect(`/obras/${obraId}?ok=sobra_anulada#sobras`);
}

// --- Outros custos -----------------------------------------------------------

const CAMPOS_CUSTO = ["tipo", "descricao", "data", "quantidade", "unidade", "custo_unitario", "preco_venda_unitario", "fornecedor_id", "funcionario_id", "parte_id", "notas"] as const;

const esquemaCusto = z.object({
  tipo: z.enum(Object.keys(TIPOS_CUSTO) as [keyof typeof TIPOS_CUSTO], "Tipo inválido."),
  descricao: textoObrigatorio(300, "A descrição"),
  data: dataObrigatoria(),
  quantidade: decimalObrigatorio(3, "A quantidade").refine((v) => v > 0, "Tem de ser maior que zero."),
  unidade: z.enum(Object.keys(UNIDADES_CUSTO) as [keyof typeof UNIDADES_CUSTO], "Unidade inválida."),
  custo_unitario: decimalObrigatorio(4, "O custo"),
  preco_venda_unitario: decimalOpcional(4),
  fornecedor_id: uuidOpcional,
  funcionario_id: uuidOpcional,
  // Vazio = Orçamento (a BD preenche e garante que a parte é desta obra).
  parte_id: uuidOpcional,
  notas: textoOpcional(1000),
})
  // O funcionário só se aplica à mão de obra.
  .transform((c) => (c.tipo === "mao_obra" ? c : { ...c, funcionario_id: null }));

export async function guardarCusto(
  obraId: string,
  custoId: string | null,
  _anterior: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(obraId) || (custoId !== null && !idValido(custoId))) return { mensagem: "Registo inválido." };

  const valores = lerCampos(formData, CAMPOS_CUSTO);
  const r = esquemaCusto.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  // Sem parte escolhida (obra sem extras): ao editar mantém a atual; ao criar vai para o Orçamento.
  const { parte_id, ...resto } = r.data;
  let error;
  if (custoId) {
    ({ error } = await supabase.from("obra_custos").update(parte_id ? { ...resto, parte_id } : resto).eq("id", custoId).eq("obra_id", obraId));
  } else {
    const parte = parte_id ?? (await parteOrcamento(supabase, obraId));
    if (!parte) return { mensagem: "Obra não encontrada.", valores };
    ({ error } = await supabase.from("obra_custos").insert({ ...resto, parte_id: parte, obra_id: obraId }));
  }
  if (error) return { mensagem: mensagemErro(error, "guardar custo"), valores };

  revalidatePath(`/obras/${obraId}`);
  revalidatePath("/obras");
  redirect(`/obras/${obraId}?ok=guardado#custos`);
}

export async function eliminarCusto(obraId: string, custoId: string): Promise<void> {
  const { supabase } = await exigirSessao();
  if (!idValido(obraId) || !idValido(custoId)) return;
  await supabase.from("obra_custos").delete().eq("id", custoId).eq("obra_id", obraId);
  revalidatePath(`/obras/${obraId}`);
  revalidatePath("/obras");
}

// --- Partes da obra (Orçamento e extras) --------------------------------------

const esquemaParte = z.object({
  nome: textoObrigatorio(100, "O nome"),
  cobrar: z.enum(["sim", "nao"], "Indique se é cobrado ao cliente."),
  valor_orcamentado: decimalOpcional(2),
  horas_previstas: decimalOpcional(2),
  notas: textoOpcional(1000),
});

/**
 * Cria um extra (parteId nulo) ou edita uma parte. No Orçamento só se mudam o
 * valor orçamentado, as horas previstas e as notas.
 */
export async function guardarParte(
  obraId: string,
  parteId: string | null,
  _anterior: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(obraId) || (parteId !== null && !idValido(parteId))) return { mensagem: "Registo inválido." };

  let base = false;
  if (parteId) {
    const { data: atual, error } = await supabase.from("obra_partes").select("numero").eq("id", parteId).eq("obra_id", obraId).maybeSingle();
    if (error) return { mensagem: mensagemErro(error, "guardar a parte") };
    if (!atual) return { mensagem: "Parte não encontrada." };
    base = atual.numero === 0;
  }

  const valores = lerCampos(formData, ["nome", "cobrar", "valor_orcamentado", "horas_previstas", "notas"] as const);
  if (base) Object.assign(valores, { nome: "Orçamento", cobrar: "sim" });
  const r = esquemaParte.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  const dados = {
    valor_orcamentado: r.data.valor_orcamentado,
    horas_previstas: r.data.horas_previstas,
    notas: r.data.notas,
    ...(base ? {} : { nome: r.data.nome, cobrar: r.data.cobrar === "sim" }),
  };
  const { error } = parteId
    ? await supabase.from("obra_partes").update(dados).eq("id", parteId).eq("obra_id", obraId)
    : await supabase.from("obra_partes").insert({ ...dados, obra_id: obraId, nome: r.data.nome });
  if (error) {
    if (error.code === "23505") return { mensagem: "Já existe uma parte com esse nome nesta obra.", erros: { nome: ["Nome repetido."] }, valores };
    return { mensagem: mensagemErro(error, "guardar a parte"), valores };
  }

  revalidatePath("/obras", "layout");
  revalidatePath("/mao-de-obra", "layout");
  redirect(`/obras/${obraId}?ok=${parteId ? "guardado" : "extra_criado"}#partes`);
}

export async function eliminarParte(obraId: string, parteId: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(obraId) || !idValido(parteId)) return { mensagem: "Registo inválido." };
  const { error, count } = await supabase.from("obra_partes").delete({ count: "exact" }).eq("id", parteId).eq("obra_id", obraId).gt("numero", 0);
  if (error) {
    if (error.code === "23503") return { mensagem: "Este extra tem material ou custos. Passe-os para outra parte antes de o apagar." };
    return { mensagem: mensagemErro(error, "apagar o extra") };
  }
  if (count === 0) return { mensagem: "Extra não encontrado." };
  revalidatePath("/obras", "layout");
  redirect(`/obras/${obraId}?ok=extra_apagado#partes`);
}

/** Id do Orçamento (parte base) de uma obra. */
async function parteOrcamento(supabase: Awaited<ReturnType<typeof exigirSessao>>["supabase"], obraId: string): Promise<string | null> {
  const { data } = await supabase.from("obra_partes").select("id").eq("obra_id", obraId).eq("numero", 0).maybeSingle();
  return data?.id ?? null;
}
