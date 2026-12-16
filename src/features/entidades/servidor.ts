import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { mensagemErro } from "@/lib/erros";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import { idValido, lerCampos } from "@/lib/validacao";
import { CAMPOS_ENTIDADE, codigoFornecedor, esquemaEntidade, type TabelaEntidade } from "./esquema";

export async function guardarEntidade(tabela: TabelaEntidade, id: string | null, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (id !== null && !idValido(id)) return { mensagem: "Registo inválido." };

  const comCodigo = tabela === "fornecedores";
  const valores = lerCampos(formData, comCodigo ? [...CAMPOS_ENTIDADE, "codigo"] : CAMPOS_ENTIDADE);
  const esquema = comCodigo ? esquemaEntidade.extend({ codigo: codigoFornecedor(id === null) }) : esquemaEntidade;
  const r = esquema.safeParse(valores);
  if (!r.success) return errosValidacao(r.error, valores);

  const { error } = id
    ? await supabase.from(tabela).update(r.data).eq("id", id)
    : await supabase.from(tabela).insert(r.data);
  if (error) return { mensagem: mensagemErro(error, `guardar ${tabela}`), valores };

  revalidatePath(`/${tabela}`);
  redirect(`/${tabela}?ok=guardado`);
}

export async function arquivarEntidade(tabela: TabelaEntidade, id: string, arquivar: boolean): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };

  const { error } = await supabase.from(tabela).update({ arquivado: arquivar }).eq("id", id);
  if (error) return { mensagem: mensagemErro(error, `arquivar ${tabela}`) };

  revalidatePath(`/${tabela}`);
  redirect(`/${tabela}?ok=${arquivar ? "arquivado" : "reativado"}`);
}

export async function eliminarEntidade(tabela: TabelaEntidade, id: string): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  if (!idValido(id)) return { mensagem: "Registo inválido." };

  const { error, count } = await supabase.from(tabela).delete({ count: "exact" }).eq("id", id);
  if (error) return { mensagem: mensagemErro(error, `eliminar ${tabela}`) };
  if (count === 0) return { mensagem: "Registo não encontrado." };

  revalidatePath(`/${tabela}`);
  redirect(`/${tabela}?ok=eliminado`);
}
