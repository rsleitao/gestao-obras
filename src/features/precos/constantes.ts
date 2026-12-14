export const MESES_REVISAO_OPCOES = [1, 2, 3, 6, 9, 12, 18, 24] as const;

export const MOTIVOS_REVISAO = {
  abaixo_custo: { texto: "Abaixo do custo", cor: "vermelho" },
  custo_subiu: { texto: "Custo subiu", cor: "amarelo" },
  sem_preco: { texto: "Sem preço", cor: "cinza" },
  antigo: { texto: "Revisão antiga", cor: "azul" },
} as const;
