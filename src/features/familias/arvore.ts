export type FamiliaBase = { id: string; nome: string; familia_pai_id: string | null; arquivado?: boolean };

export type FamiliaOrdenada<T extends FamiliaBase> = T & { nivel: number; caminho: string };

/** Ordena famílias em árvore (pai antes dos filhos) e calcula o caminho "A › B". */
export function ordenarArvore<T extends FamiliaBase>(familias: T[]): FamiliaOrdenada<T>[] {
  const filhos = new Map<string | null, T[]>();
  for (const f of familias) {
    const chave = familias.some((p) => p.id === f.familia_pai_id) ? f.familia_pai_id : null;
    (filhos.get(chave) ?? filhos.set(chave, []).get(chave)!).push(f);
  }
  for (const lista of filhos.values()) lista.sort((a, b) => a.nome.localeCompare(b.nome, "pt"));

  const resultado: FamiliaOrdenada<T>[] = [];
  const visitar = (pai: string | null, nivel: number, prefixo: string) => {
    for (const f of filhos.get(pai) ?? []) {
      const caminho = prefixo ? `${prefixo} › ${f.nome}` : f.nome;
      resultado.push({ ...f, nivel, caminho });
      if (nivel < 50) visitar(f.id, nivel + 1, caminho);
    }
  };
  visitar(null, 0, "");
  return resultado;
}

/** Ids da família e de todos os descendentes (não podem ser escolhidos como pai). */
export function descendentes(familias: FamiliaBase[], id: string): Set<string> {
  const ids = new Set([id]);
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (const f of familias) {
      if (f.familia_pai_id && ids.has(f.familia_pai_id) && !ids.has(f.id)) {
        ids.add(f.id);
        mudou = true;
      }
    }
  }
  return ids;
}
