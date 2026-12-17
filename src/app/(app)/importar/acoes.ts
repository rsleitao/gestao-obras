"use server";

import { revalidatePath } from "next/cache";
import { exigirSessao } from "@/lib/auth";
import { mensagemErro } from "@/lib/erros";
import { analisar, TIPOS, type Analise, type TipoImportacao } from "@/features/importacao/analise";
import { ErroFicheiro, lerXlsx } from "@/features/importacao/xlsx";

/** Tamanho máximo do ficheiro (o limite do pedido em next.config.ts é 4 MB). */
const MAX_BYTES = 3.5 * 1024 * 1024;

export type EstadoImportacao =
  | { fase: "inicio" }
  | { fase: "erro"; mensagem: string }
  | { fase: "analise"; analise: Analise; ficheiro: string }
  | { fase: "feito"; tipo: TipoImportacao; novos: number; atualizados: number; familias: number; ignoradas: number };

function tipoValido(v: FormDataEntryValue | null): v is TipoImportacao {
  return typeof v === "string" && Object.hasOwn(TIPOS, v);
}

/**
 * "analisar" só lê e compara; "importar" volta a ler o ficheiro e a comparar
 * com a base de dados nesse momento (não confia em nada vindo do browser) e
 * grava tudo numa só transação.
 */
export async function processarImportacao(_anterior: EstadoImportacao, formData: FormData): Promise<EstadoImportacao> {
  const { supabase } = await exigirSessao();
  const tipo = formData.get("tipo");
  const intencao = formData.get("intencao");
  const ficheiro = formData.get("ficheiro");
  if (!tipoValido(tipo)) return { fase: "erro", mensagem: "Escolha o que quer importar." };
  if (intencao !== "analisar" && intencao !== "importar") return { fase: "erro", mensagem: "Pedido inválido." };
  if (!(ficheiro instanceof File) || ficheiro.size === 0) return { fase: "erro", mensagem: "Escolha o ficheiro Excel." };
  if (ficheiro.size > MAX_BYTES) {
    return { fase: "erro", mensagem: "O ficheiro tem mais de 3,5 MB. Divida-o em vários ficheiros mais pequenos." };
  }

  let plano;
  try {
    const folhas = lerXlsx(new Uint8Array(await ficheiro.arrayBuffer()));
    plano = await analisar(supabase, tipo, folhas);
  } catch (e) {
    if (e instanceof ErroFicheiro) return { fase: "erro", mensagem: e.message };
    console.error("[importação: análise]", e);
    return { fase: "erro", mensagem: "Não foi possível ler o ficheiro. Confirme que é um Excel (.xlsx) exportado do TOC Online." };
  }

  const nome = ficheiro.name.slice(0, 120);
  if (intencao === "analisar") return { fase: "analise", analise: plano.analise, ficheiro: nome };

  if (plano.linhas.length === 0) {
    return { fase: "erro", mensagem: "Não há nada para importar: todas as linhas estão iguais ao que já existe ou têm erros." };
  }
  const { data, error } =
    tipo === "artigos"
      ? await supabase.rpc("importar_artigos", { p_linhas: plano.linhas })
      : await supabase.rpc("importar_entidades", { p_tabela: tipo, p_linhas: plano.linhas });
  if (error) {
    return { fase: "erro", mensagem: `Nada foi importado. ${mensagemErro(error, "importar")}` };
  }

  const r = (data ?? {}) as { novos?: number; atualizados?: number; familias?: number };
  revalidatePath(`/${tipo}`);
  if (tipo === "artigos") revalidatePath("/familias");
  revalidatePath("/");
  return {
    fase: "feito",
    tipo,
    novos: r.novos ?? 0,
    atualizados: r.atualizados ?? 0,
    familias: r.familias ?? 0,
    ignoradas: plano.analise.comErros,
  };
}
