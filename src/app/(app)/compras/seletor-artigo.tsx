"use client";

import { useMemo, useState } from "react";

export type OpcaoArtigo = {
  id: string;
  codigo: string;
  descricao: string;
  unidade: string;
  precoVenda: number | null;
  precoCompra: number | null;
  refs: { fornecedor_id: string; referencia: string }[];
};

/** Texto mostrado na lista: código, descrição e (se existir) a referência do fornecedor. */
export function rotuloArtigo(a: OpcaoArtigo, fornecedorId: string) {
  const ref = a.refs.find((r) => r.fornecedor_id === fornecedorId)?.referencia;
  return `${a.codigo} · ${a.descricao}${ref ? ` [ref. ${ref}]` : ""}`;
}

/** Procura o artigo pelo rótulo completo, pelo código interno ou pela referência do fornecedor. */
export function encontrarArtigo(artigos: OpcaoArtigo[], texto: string, fornecedorId: string) {
  const t = texto.trim().toUpperCase();
  if (!t) return undefined;
  const codigo = t.split(" · ")[0];
  return (
    artigos.find((a) => a.codigo.toUpperCase() === codigo) ??
    artigos.find((a) => a.refs.some((r) => r.fornecedor_id === fornecedorId && r.referencia.toUpperCase() === t))
  );
}

/** Uma única <datalist> por página, partilhada por todos os campos de artigo. */
export function ListaArtigos({ id, artigos, fornecedorId }: { id: string; artigos: OpcaoArtigo[]; fornecedorId: string }) {
  const opcoes = useMemo(() => artigos.map((a) => ({ id: a.id, rotulo: rotuloArtigo(a, fornecedorId) })), [artigos, fornecedorId]);
  return (
    <datalist id={id}>
      {opcoes.map((o) => (
        <option key={o.id} value={o.rotulo} />
      ))}
    </datalist>
  );
}

/**
 * Campo de texto com sugestões. Aceita escrever o código interno, a
 * referência do fornecedor ou escolher da lista.
 */
export function SeletorArtigo({
  lista,
  artigos,
  fornecedorId,
  artigoId,
  onEscolher,
  rotulo,
  erro,
  idCampo,
}: {
  lista: string;
  artigos: OpcaoArtigo[];
  fornecedorId: string;
  artigoId: string;
  onEscolher: (artigo: OpcaoArtigo | undefined) => void;
  rotulo: string;
  erro?: string[];
  idCampo?: string;
}) {
  const atual = artigos.find((a) => a.id === artigoId);
  const [texto, setTexto] = useState(atual ? rotuloArtigo(atual, fornecedorId) : "");
  const invalido = (texto.trim() !== "" && !atual) || Boolean(erro?.length);

  return (
    <div>
      <input
        id={idCampo}
        list={lista}
        value={texto}
        aria-label={rotulo}
        aria-invalid={invalido || undefined}
        placeholder="Código, referência ou descrição"
        autoComplete="off"
        onChange={(e) => {
          setTexto(e.target.value);
          onEscolher(encontrarArtigo(artigos, e.target.value, fornecedorId));
        }}
        onBlur={() => {
          if (atual) setTexto(rotuloArtigo(atual, fornecedorId));
        }}
        className="block w-full min-w-64 rounded-md border-0 bg-white px-2 py-1.5 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-700 aria-[invalid=true]:ring-red-500"
      />
      {texto.trim() !== "" && !atual && <p className="mt-0.5 text-xs text-red-700">Artigo não encontrado.</p>}
      {erro?.map((m) => (
        <p key={m} className="mt-0.5 text-xs text-red-700">
          {m}
        </p>
      ))}
    </div>
  );
}
