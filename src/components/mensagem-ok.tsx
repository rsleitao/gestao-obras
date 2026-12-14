import { Alerta } from "@/components/ui";

const MENSAGENS: Record<string, string> = {
  guardado: "Guardado com sucesso.",
  arquivado: "Registo arquivado.",
  reativado: "Registo reativado.",
  eliminado: "Registo eliminado.",
  sobra: "Sobra registada.",
  sobra_anulada: "Sobra anulada.",
  compra: "Compra registada.",
  preco: "Preço guardado. As vendas já registadas mantêm o preço com que foram feitas.",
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
