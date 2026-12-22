import { Alerta } from "@/components/ui";

const MENSAGENS: Record<string, string> = {
  guardado: "Guardado com sucesso.",
  arquivado: "Registo arquivado.",
  reativado: "Registo reativado.",
  eliminado: "Registo eliminado.",
  sobra: "Sobra registada.",
  extra_criado: "Extra criado. Escolha-o no material (coluna Parte) e nos custos.",
  extra_apagado: "Extra apagado.",
  horas_registadas: "Horas registadas.",
  sobra_anulada: "Sobra anulada.",
  compra: "Compra registada.",
  atribuido: "Material atribuído à obra, ao custo de cada lote do armazém.",
  saida: "Saída do armazém registada.",
  devolvido: "Material devolvido ao armazém.",
  devolucao_fornecedor: "Devolução ao fornecedor registada. O material deixou de contar no custo.",
  devolucao_guardada: "Devolução atualizada.",
  movimento_anulado: "Movimento anulado. As quantidades voltaram à origem.",
  preco: "Preço guardado. As vendas já registadas mantêm o preço com que foram feitas.",
  palavra_passe: "Palavra-passe alterada. As sessões noutros dispositivos foram terminadas.",
  autenticador: "Autenticador adicionado. Pode usá-lo já no próximo início de sessão.",
  autenticador_removido: "Autenticador removido.",
  sessao_terminada: "Sessão terminada. Esse dispositivo já não tem acesso.",
  sessoes_terminadas: "Todas as outras sessões foram terminadas.",
  convite_cancelado: "Convite cancelado. O link deixou de funcionar.",
  acesso_retirado: "Acesso retirado. As sessões dessa pessoa foram terminadas.",
  acesso_reposto: "Acesso reposto.",
  preco_mantido: "Preço confirmado. Volta a ser lembrado no fim do próximo intervalo.",
};

/** Mensagem de confirmação após redirecionamento (?ok=...). */
export function MensagemOk({ ok }: { ok: string | string[] | undefined }) {
  const chave = Array.isArray(ok) ? ok[0] : ok;
  const texto = chave ? MENSAGENS[chave] : undefined;
  return texto ? (
    <div className="mb-4">
      <Alerta tipo="sucesso">{texto}</Alerta>
    </div>
  ) : null;
}
