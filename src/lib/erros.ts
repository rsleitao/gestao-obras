import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";

/**
 * Converte erros da base de dados em mensagens claras para o utilizador.
 * Detalhes técnicos ficam apenas no log do servidor.
 */
export function mensagemErro(erro: PostgrestError, contexto: string): string {
  switch (erro.code) {
    case "23505":
      if (erro.message.includes("nif")) return "Já existe um registo com este NIF.";
      if (erro.message.includes("codigo")) return "Já existe um registo com este código.";
      if (erro.message.includes("referencia")) return "Este fornecedor já tem um artigo com esta referência.";
      if (erro.message.includes("documento")) return "Já existe uma compra deste fornecedor com este nº de documento.";
      if (erro.message.includes("familias_nome")) return "Já existe uma família com este nome neste nível.";
      return "Já existe um registo com estes dados.";
    case "23503":
      return "Não é possível: este registo está a ser usado noutro lado. Pode arquivá-lo em vez de o eliminar.";
    case "23514":
      // Mensagens dos nossos triggers já vêm em português; as de constraints não.
      if (erro.message.includes("violates check constraint")) return "Há dados inválidos no formulário.";
      return erro.message;
    case "42501":
      return "Sem permissão para esta operação.";
    default:
      console.error(`[${contexto}]`, erro.code, erro.message, erro.details);
      return "Ocorreu um erro inesperado. Tente novamente.";
  }
}
