import { Alerta } from "@/components/ui";

const MENSAGENS: Record<string, string> = {
  guardado: "Guardado com sucesso.",
  arquivado: "Registo arquivado.",
  reativado: "Registo reativado.",
  eliminado: "Registo eliminado.",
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
