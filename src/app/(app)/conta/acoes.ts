"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { errosValidacao, type EstadoFormulario } from "@/lib/formulario";
import { lerCampos } from "@/lib/validacao";
import { confirmarPalavraPasse, registarEvento, vezesExposta } from "@/features/conta/seguranca";

/** Máximo de 72 bytes: o limite do algoritmo (bcrypt) usado pelo Supabase. */
const novaPalavraPasse = z
  .string()
  .min(12, "Use pelo menos 12 caracteres.")
  .refine((v) => Buffer.byteLength(v, "utf8") <= 72, "Máximo de 72 caracteres.")
  .refine((v) => new Set(v).size >= 5, "Use mais variedade de caracteres.");

const MENSAGEM_LIMITE = "Demasiadas tentativas. Aguarde alguns minutos e tente de novo.";

/** Confirma a palavra-passe atual; devolve a mensagem de erro ou null se estiver certa. */
async function erroPalavraPasseAtual(email: string, atual: string): Promise<string | null> {
  if (!atual) return "Indique a palavra-passe atual.";
  const r = await confirmarPalavraPasse(email, atual);
  if (r === "limite") return MENSAGEM_LIMITE;
  return r === "errada" ? "A palavra-passe atual está incorreta." : null;
}

// -----------------------------------------------------------------------------
// Palavra-passe
// -----------------------------------------------------------------------------
export async function alterarPalavraPasse(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase, utilizador } = await exigirSessao();
  const campos = lerCampos(formData, ["atual", "nova", "confirmacao"] as const);

  const esquema = z
    .object({ atual: z.string().min(1, "Indique a palavra-passe atual."), nova: novaPalavraPasse, confirmacao: z.string() })
    .refine((d) => d.nova === d.confirmacao, { path: ["confirmacao"], message: "Não coincide com a nova palavra-passe." })
    .refine((d) => d.nova !== d.atual, { path: ["nova"], message: "Tem de ser diferente da atual." })
    .refine((d) => !d.nova.toLowerCase().includes(utilizador.email.split("@")[0].toLowerCase()), {
      path: ["nova"],
      message: "Não use o seu email na palavra-passe.",
    });
  const r = esquema.safeParse(campos);
  // Nunca devolver palavras-passe ao formulário.
  if (!r.success) return { ...errosValidacao(r.error, {}), valores: {} };

  const erroAtual = await erroPalavraPasseAtual(utilizador.email, r.data.atual);
  if (erroAtual) return { mensagem: erroAtual, erros: { atual: [erroAtual] } };

  const exposta = await vezesExposta(r.data.nova);
  if (exposta && exposta > 0) {
    const m = "Esta palavra-passe aparece em fugas de dados conhecidas. Escolha outra.";
    return { mensagem: m, erros: { nova: [m] } };
  }

  const { error } = await supabase.auth.updateUser({ password: r.data.nova });
  if (error) {
    const mensagem =
      error.code === "weak_password"
        ? "A palavra-passe não cumpre as regras do Supabase. Escolha outra mais longa."
        : error.code === "same_password"
          ? "Tem de ser diferente da atual."
          : error.status === 429
            ? MENSAGEM_LIMITE
            : "Não foi possível alterar a palavra-passe. Tente de novo.";
    if (!["weak_password", "same_password"].includes(error.code ?? "")) {
      console.error("[alterarPalavraPasse]", error.code, error.message);
    }
    return { mensagem };
  }

  // Quem souber a palavra-passe antiga deixa de ter acesso em qualquer outro lado.
  await supabase.auth.signOut({ scope: "others" });
  await registarEvento(supabase, "palavra_passe_alterada");
  redirect("/conta?ok=palavra_passe");
}

// -----------------------------------------------------------------------------
// Autenticadores (2FA)
// -----------------------------------------------------------------------------
export type EstadoAutenticador = EstadoFormulario & {
  factorId?: string;
  qrCode?: string;
  segredo?: string;
  nome?: string;
};

const nomeAutenticador = z
  .string()
  .trim()
  .min(1, "Dê um nome ao autenticador (ex.: Telemóvel de reserva).")
  .max(50, "Máximo de 50 caracteres.");

const codigo = z.string().trim().regex(/^[0-9]{6}$/, "O código tem 6 dígitos.");

/** 1.º passo: confirma a palavra-passe e gera o QR do novo autenticador. */
export async function iniciarAutenticador(_anterior: EstadoAutenticador, formData: FormData): Promise<EstadoAutenticador> {
  const { supabase, utilizador } = await exigirSessao();
  const campos = lerCampos(formData, ["nome", "palavra_passe"] as const);
  const nome = nomeAutenticador.safeParse(campos.nome);
  if (!nome.success) return { ...errosValidacao(nome.error, {}), erros: { nome: nome.error.issues.map((i) => i.message) }, valores: { nome: campos.nome } };

  const erroAtual = await erroPalavraPasseAtual(utilizador.email, campos.palavra_passe);
  if (erroAtual) return { mensagem: erroAtual, erros: { palavra_passe: [erroAtual] }, valores: { nome: campos.nome } };

  const { data: fatores, error: erroLista } = await supabase.auth.mfa.listFactors();
  if (erroLista) return { mensagem: "Não foi possível iniciar. Tente de novo.", valores: { nome: campos.nome } };
  if (fatores.totp.some((f) => (f.friendly_name ?? "").toLowerCase() === nome.data.toLowerCase())) {
    const m = "Já existe um autenticador com esse nome.";
    return { mensagem: m, erros: { nome: [m] }, valores: { nome: campos.nome } };
  }
  // Remove tentativas anteriores não concluídas.
  for (const f of fatores.all.filter((f) => f.status === "unverified")) {
    await supabase.auth.mfa.unenroll({ factorId: f.id });
  }

  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: nome.data });
  if (error) {
    console.error("[iniciarAutenticador]", error.code, error.message);
    const m = error.code === "too_many_enrolled_mfa_factors" ? "Atingiu o número máximo de autenticadores." : "Não foi possível iniciar. Tente de novo.";
    return { mensagem: m, valores: { nome: campos.nome } };
  }
  return { factorId: data.id, qrCode: data.totp.qr_code, segredo: data.totp.secret, nome: nome.data };
}

/** 2.º passo: confirma com o primeiro código gerado pelo novo autenticador. */
export async function confirmarAutenticador(anterior: EstadoAutenticador, formData: FormData): Promise<EstadoAutenticador> {
  const { supabase } = await exigirSessao();
  const r = codigo.safeParse(lerCampos(formData, ["codigo"] as const).codigo);
  if (!r.success || !anterior.factorId) return { ...anterior, mensagem: "Introduza o código de 6 dígitos." };

  // O fator tem de ser do próprio utilizador e estar por confirmar.
  const { data: fatores } = await supabase.auth.mfa.listFactors();
  const fator = fatores?.all.find((f) => f.id === anterior.factorId && f.status === "unverified");
  if (!fator) return { mensagem: "Configuração expirada. Recomece." };

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fator.id, code: r.data });
  if (error) {
    return { ...anterior, mensagem: error.status === 429 ? MENSAGEM_LIMITE : "Código incorreto ou expirado. Tente de novo." };
  }
  await registarEvento(supabase, "fator_adicionado", fator.friendly_name ?? undefined);
  redirect("/conta?ok=autenticador");
}

/** Cancela um registo de autenticador a meio (remove o fator por confirmar). */
export async function cancelarAutenticador(anterior: EstadoAutenticador): Promise<EstadoAutenticador> {
  const { supabase } = await exigirSessao();
  if (anterior.factorId) {
    const { data: fatores } = await supabase.auth.mfa.listFactors();
    if (fatores?.all.some((f) => f.id === anterior.factorId && f.status === "unverified")) {
      await supabase.auth.mfa.unenroll({ factorId: anterior.factorId });
    }
  }
  return {};
}

/** Remove um autenticador (nunca o último), com a palavra-passe atual. */
export async function removerAutenticador(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase, utilizador } = await exigirSessao();
  const campos = lerCampos(formData, ["fator", "palavra_passe"] as const);

  const { data: fatores, error: erroLista } = await supabase.auth.mfa.listFactors();
  if (erroLista) return { mensagem: "Não foi possível remover. Tente de novo." };
  const fator = fatores.totp.find((f) => f.id === campos.fator);
  if (!fator) return { mensagem: "Autenticador não encontrado." };
  if (fatores.totp.length < 2) return { mensagem: "Não pode remover o único autenticador: o acesso exige sempre 2FA." };

  const erroAtual = await erroPalavraPasseAtual(utilizador.email, campos.palavra_passe);
  if (erroAtual) return { mensagem: erroAtual };

  const { error } = await supabase.auth.mfa.unenroll({ factorId: fator.id });
  if (error) {
    console.error("[removerAutenticador]", error.code, error.message);
    return { mensagem: "Não foi possível remover. Tente de novo." };
  }
  await registarEvento(supabase, "fator_removido", fator.friendly_name ?? undefined);
  // Se esta sessão tinha sido confirmada com o autenticador removido, o
  // Supabase baixa-a para aal1: renovar o token e pedir o código de novo.
  const { data: nivel } = await supabase.rpc("nivel_sessao");
  if (nivel !== "aal2") {
    await supabase.auth.refreshSession();
    redirect("/mfa?motivo=reverificar");
  }
  redirect("/conta?ok=autenticador_removido");
}

// -----------------------------------------------------------------------------
// Sessões
// -----------------------------------------------------------------------------
export async function terminarSessao(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  const id = z.uuid().safeParse(lerCampos(formData, ["sessao"] as const).sessao);
  if (!id.success) return { mensagem: "Sessão inválida." };

  const { data, error } = await supabase.rpc("terminar_sessao", { p_sessao: id.data });
  if (error) {
    if (error.code !== "P0001") console.error("[terminarSessao]", error.code, error.message);
    return { mensagem: error.code === "P0001" ? error.message : "Não foi possível terminar a sessão." };
  }
  if (data) await registarEvento(supabase, "sessao_terminada");
  redirect("/conta?ok=sessao_terminada");
}

export async function terminarOutrasSessoes(): Promise<EstadoFormulario> {
  const { supabase } = await exigirSessao();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) {
    console.error("[terminarOutrasSessoes]", error.code, error.message);
    return { mensagem: "Não foi possível terminar as outras sessões." };
  }
  await registarEvento(supabase, "outras_sessoes_terminadas");
  redirect("/conta?ok=sessoes_terminadas");
}
