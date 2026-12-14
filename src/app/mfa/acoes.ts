"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirLogin } from "@/lib/auth";
import type { EstadoFormulario } from "@/lib/formulario";
import { lerCampos } from "@/lib/validacao";
import { registarEvento } from "@/features/conta/seguranca";

export type EstadoConfiguracao = EstadoFormulario & {
  factorId?: string;
  qrCode?: string;
  segredo?: string;
};

const codigo = z.string().trim().regex(/^[0-9]{6}$/, "O código tem 6 dígitos.");

/** Inicia o registo de uma aplicação autenticadora (TOTP). */
export async function iniciarConfiguracao(): Promise<EstadoConfiguracao> {
  const { supabase } = await exigirLogin();

  const { data: fatores, error: erroLista } = await supabase.auth.mfa.listFactors();
  if (erroLista) return { mensagem: "Não foi possível iniciar a configuração." };
  if (fatores.totp.length > 0) redirect("/mfa");

  // Remove tentativas anteriores não concluídas.
  for (const f of fatores.all.filter((f) => f.status === "unverified")) {
    await supabase.auth.mfa.unenroll({ factorId: f.id });
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Aplicação autenticadora",
  });
  if (error) return { mensagem: "Não foi possível iniciar a configuração." };

  return { factorId: data.id, qrCode: data.totp.qr_code, segredo: data.totp.secret };
}

/** Confirma o registo com o primeiro código gerado pela aplicação. */
export async function confirmarConfiguracao(
  anterior: EstadoConfiguracao,
  formData: FormData,
): Promise<EstadoConfiguracao> {
  const { supabase } = await exigirLogin();
  const campos = lerCampos(formData, ["codigo"] as const);
  const r = codigo.safeParse(campos.codigo);
  if (!r.success || !anterior.factorId) {
    return { ...anterior, mensagem: "Introduza o código de 6 dígitos." };
  }

  // O fator tem de pertencer ao utilizador com sessão iniciada.
  const { data: fatores } = await supabase.auth.mfa.listFactors();
  if (!fatores?.all.some((f) => f.id === anterior.factorId)) {
    return { mensagem: "Configuração inválida. Recomece." };
  }

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: anterior.factorId, code: r.data });
  if (error) return { ...anterior, mensagem: "Código incorreto ou expirado. Tente de novo." };

  await registarEvento(supabase, "fator_adicionado", "Aplicação autenticadora");
  await registarEvento(supabase, "entrada", "Aplicação autenticadora");
  redirect("/");
}

/** Verificação em cada início de sessão (com o autenticador escolhido, se houver vários). */
export async function verificarCodigo(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirLogin();
  const campos = lerCampos(formData, ["codigo", "fator"] as const);
  const r = codigo.safeParse(campos.codigo);
  if (!r.success) return { mensagem: "Introduza o código de 6 dígitos.", valores: { fator: campos.fator } };

  const { data: fatores, error: erroLista } = await supabase.auth.mfa.listFactors();
  if (erroLista || !fatores?.totp.length) redirect("/mfa");
  // Só aceita um fator verificado do próprio utilizador; por omissão, o primeiro.
  const fator = fatores.totp.find((f) => f.id === campos.fator) ?? fatores.totp[0];

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fator.id, code: r.data });
  if (error) {
    if (error.status !== 429) await registarEvento(supabase, "codigo_errado", fator.friendly_name ?? undefined);
    return {
      mensagem:
        error.status === 429 ? "Demasiadas tentativas. Aguarde alguns minutos." : "Código incorreto ou expirado.",
      valores: { fator: fator.id },
    };
  }
  await registarEvento(supabase, "entrada", fator.friendly_name ?? undefined);
  redirect("/");
}
