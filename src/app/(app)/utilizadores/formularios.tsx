"use client";

import { useActionState, useState } from "react";
import { Alerta, Botao, Campo, classeBotao } from "@/components/ui";
import { BotaoConfirmar, BotaoSubmeter } from "@/components/botoes-formulario";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { criarConvite, type EstadoConvite } from "./acoes";

/** Ao concluir, volta a montar o formulário (limpa o link mostrado). */
export function FormularioConvite() {
  const [chave, setChave] = useState(0);
  return <Convite key={chave} concluir={() => setChave((c) => c + 1)} />;
}

function Convite({ concluir }: { concluir: () => void }) {
  const [estado, acao] = useActionState(criarConvite, estadoInicial as EstadoConvite);
  const [copiado, setCopiado] = useState(false);

  if (estado.link) {
    const mensagem = `Olá ${estado.nome}, foi convidado(a) para a aplicação Gestão de Obras. Crie a sua conta neste link (válido 7 dias, só pode ser usado uma vez): ${estado.link}`;
    return (
      <div className="space-y-4">
        <Alerta tipo="sucesso">
          Convite criado para <strong>{estado.email}</strong>. Envie este link à pessoa: é a única vez que é mostrado.
        </Alerta>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            readOnly
            value={estado.link}
            aria-label="Link do convite"
            onFocus={(e) => e.currentTarget.select()}
            className="block w-full min-w-0 rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 ring-1 ring-inset ring-slate-300"
          />
          <Botao
            type="button"
            className="shrink-0"
            onClick={async () => {
              await navigator.clipboard.writeText(estado.link!);
              setCopiado(true);
            }}
          >
            {copiado ? "Copiado ✓" : "Copiar link"}
          </Botao>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={classeBotao("secundario", "shrink-0")}
          >
            Enviar por WhatsApp
          </a>
        </div>
        <p className="text-xs text-slate-500">
          A pessoa abre o link, escolhe a palavra-passe e configura a verificação em dois passos (2FA). Fica logo com acesso.
          Se o link se perder, crie um convite novo para o mesmo email: o anterior deixa de funcionar.
        </p>
        <button
          type="button"
          className="text-sm text-blue-700 underline hover:text-blue-900"
          onClick={concluir}
        >
          Concluído
        </button>
      </div>
    );
  }

  return (
    <form action={acao} className="space-y-4" noValidate>
      {estado.mensagem && <Alerta>{estado.mensagem}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome" nome="nome" required maxLength={100} defaultValue={estado.valores?.nome} erros={estado.erros?.nome} />
        <Campo
          rotulo="Email"
          nome="email"
          type="email"
          required
          maxLength={254}
          defaultValue={estado.valores?.email}
          erros={estado.erros?.email}
          ajuda="Será o email de entrada da pessoa."
        />
      </div>
      <BotaoSubmeter textoPendente="A criar…">Criar convite</BotaoSubmeter>
    </form>
  );
}

/** Botão de uma linha da tabela (cancelar convite, retirar/repor acesso), com confirmação. */
export function BotaoLinha({
  acao,
  texto,
  confirmacao,
  variante = "perigo",
}: {
  acao: () => Promise<EstadoFormulario>;
  texto: string;
  confirmacao: string;
  variante?: "perigo" | "secundario";
}) {
  const [estado, executar] = useActionState(acao, estadoInicial);
  return (
    <form action={executar} className="inline-flex flex-col items-end gap-1">
      <BotaoConfirmar mensagem={confirmacao} variante={variante}>
        {texto}
      </BotaoConfirmar>
      {estado.mensagem && <span className="text-xs text-red-700">{estado.mensagem}</span>}
    </form>
  );
}
