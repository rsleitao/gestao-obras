// GERADO AUTOMATICAMENTE por scripts/gen-types.mjs — não editar à mão.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      artigo_referencias: {
        Row: {
          id: string;
          artigo_id: string;
          fornecedor_id: string;
          referencia: string;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          artigo_id: string;
          fornecedor_id: string;
          referencia: string;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          artigo_id?: string;
          fornecedor_id?: string;
          referencia?: string;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      artigos: {
        Row: {
          id: string;
          codigo: string;
          descricao: string;
          familia_id: string | null;
          unidade: string;
          iva_taxa: number;
          preco_venda_habitual: number | null;
          notas: string | null;
          arquivado: boolean;
          criado_em: string;
          atualizado_em: string;
          preco_venda_revisto_em: string | null;
          fornecedor_id: string | null;
          referencia_fornecedor: string | null;
          preco_compra: number | null;
        };
        Insert: {
          id?: string;
          codigo?: string;
          descricao: string;
          familia_id?: string | null;
          unidade?: string;
          iva_taxa?: number;
          preco_venda_habitual?: number | null;
          notas?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
          preco_venda_revisto_em?: string | null;
          fornecedor_id?: string | null;
          referencia_fornecedor?: string | null;
          preco_compra?: number | null;
        };
        Update: {
          id?: string;
          codigo?: string;
          descricao?: string;
          familia_id?: string | null;
          unidade?: string;
          iva_taxa?: number;
          preco_venda_habitual?: number | null;
          notas?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
          preco_venda_revisto_em?: string | null;
          fornecedor_id?: string | null;
          referencia_fornecedor?: string | null;
          preco_compra?: number | null;
        };
        Relationships: [];
      };
      auditoria: {
        Row: {
          id: number;
          tabela: string;
          registo_id: string | null;
          operacao: string;
          dados_antigos: Json | null;
          dados_novos: Json | null;
          utilizador_id: string | null;
          em: string;
          registo_chave: string | null;
        };
        Insert: {
          tabela: string;
          registo_id?: string | null;
          operacao: string;
          dados_antigos?: Json | null;
          dados_novos?: Json | null;
          utilizador_id?: string | null;
          em?: string;
          registo_chave?: string | null;
        };
        Update: {
          tabela?: string;
          registo_id?: string | null;
          operacao?: string;
          dados_antigos?: Json | null;
          dados_novos?: Json | null;
          utilizador_id?: string | null;
          em?: string;
          registo_chave?: string | null;
        };
        Relationships: [];
      };
      clientes: {
        Row: {
          id: string;
          nome: string;
          nif: string | null;
          email: string | null;
          telefone: string | null;
          morada: string | null;
          codigo_postal: string | null;
          localidade: string | null;
          notas: string | null;
          arquivado: boolean;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          nome: string;
          nif?: string | null;
          email?: string | null;
          telefone?: string | null;
          morada?: string | null;
          codigo_postal?: string | null;
          localidade?: string | null;
          notas?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          nif?: string | null;
          email?: string | null;
          telefone?: string | null;
          morada?: string | null;
          codigo_postal?: string | null;
          localidade?: string | null;
          notas?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      compras: {
        Row: {
          id: string;
          fornecedor_id: string;
          data: string;
          documento: string | null;
          notas: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          fornecedor_id: string;
          data?: string;
          documento?: string | null;
          notas?: string | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          fornecedor_id?: string;
          data?: string;
          documento?: string | null;
          notas?: string | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      concelhos: {
        Row: {
          dico: string;
          nome: string;
          distrito: string;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          dico: string;
          nome: string;
          distrito: string;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          dico?: string;
          nome?: string;
          distrito?: string;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      definicoes: {
        Row: {
          id: string;
          unica: boolean;
          meses_rever_precos: number;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          unica?: boolean;
          meses_rever_precos?: number;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          unica?: boolean;
          meses_rever_precos?: number;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      eventos_seguranca: {
        Row: {
          id: number;
          user_id: string;
          tipo: string;
          session_id: string | null;
          ip: string | null;
          navegador: string | null;
          detalhe: string | null;
          criado_em: string;
        };
        Insert: {
          user_id?: string;
          tipo: string;
          session_id?: string | null;
          ip?: string | null;
          navegador?: string | null;
          detalhe?: string | null;
          criado_em?: string;
        };
        Update: {
          user_id?: string;
          tipo?: string;
          session_id?: string | null;
          ip?: string | null;
          navegador?: string | null;
          detalhe?: string | null;
          criado_em?: string;
        };
        Relationships: [];
      };
      familias: {
        Row: {
          id: string;
          nome: string;
          prefixo: string | null;
          familia_pai_id: string | null;
          arquivado: boolean;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          nome: string;
          prefixo?: string | null;
          familia_pai_id?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          prefixo?: string | null;
          familia_pai_id?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      fornecedores: {
        Row: {
          id: string;
          nome: string;
          nif: string | null;
          email: string | null;
          telefone: string | null;
          morada: string | null;
          codigo_postal: string | null;
          localidade: string | null;
          notas: string | null;
          arquivado: boolean;
          criado_em: string;
          atualizado_em: string;
          codigo: number;
        };
        Insert: {
          id?: string;
          nome: string;
          nif?: string | null;
          email?: string | null;
          telefone?: string | null;
          morada?: string | null;
          codigo_postal?: string | null;
          localidade?: string | null;
          notas?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
          codigo?: number;
        };
        Update: {
          id?: string;
          nome?: string;
          nif?: string | null;
          email?: string | null;
          telefone?: string | null;
          morada?: string | null;
          codigo_postal?: string | null;
          localidade?: string | null;
          notas?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
          codigo?: number;
        };
        Relationships: [];
      };
      funcionarios: {
        Row: {
          id: string;
          nome: string;
          funcao: string | null;
          telefone: string | null;
          custo_hora: number | null;
          preco_hora: number | null;
          notas: string | null;
          arquivado: boolean;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          nome: string;
          funcao?: string | null;
          telefone?: string | null;
          custo_hora?: number | null;
          preco_hora?: number | null;
          notas?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          funcao?: string | null;
          telefone?: string | null;
          custo_hora?: number | null;
          preco_hora?: number | null;
          notas?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      materiais: {
        Row: {
          id: string;
          obra_id: string | null;
          artigo_id: string;
          compra_id: string | null;
          origem_material_id: string | null;
          raiz_material_id: string | null;
          quantidade: number;
          custo_unitario: number;
          desconto_pct: number;
          preco_venda_unitario: number | null;
          notas: string | null;
          criado_em: string;
          atualizado_em: string;
          parte_id: string | null;
        };
        Insert: {
          id?: string;
          obra_id?: string | null;
          artigo_id: string;
          compra_id?: string | null;
          origem_material_id?: string | null;
          raiz_material_id?: string | null;
          quantidade: number;
          custo_unitario: number;
          desconto_pct?: number;
          preco_venda_unitario?: number | null;
          notas?: string | null;
          criado_em?: string;
          atualizado_em?: string;
          parte_id?: string | null;
        };
        Update: {
          id?: string;
          obra_id?: string | null;
          artigo_id?: string;
          compra_id?: string | null;
          origem_material_id?: string | null;
          raiz_material_id?: string | null;
          quantidade?: number;
          custo_unitario?: number;
          desconto_pct?: number;
          preco_venda_unitario?: number | null;
          notas?: string | null;
          criado_em?: string;
          atualizado_em?: string;
          parte_id?: string | null;
        };
        Relationships: [];
      };
      obra_custos: {
        Row: {
          id: string;
          obra_id: string;
          tipo: Database["public"]["Enums"]["custo_tipo"];
          descricao: string;
          data: string;
          quantidade: number;
          unidade: string;
          custo_unitario: number;
          preco_venda_unitario: number | null;
          fornecedor_id: string | null;
          notas: string | null;
          criado_em: string;
          atualizado_em: string;
          funcionario_id: string | null;
          parte_id: string;
        };
        Insert: {
          id?: string;
          obra_id: string;
          tipo: Database["public"]["Enums"]["custo_tipo"];
          descricao: string;
          data?: string;
          quantidade?: number;
          unidade?: string;
          custo_unitario: number;
          preco_venda_unitario?: number | null;
          fornecedor_id?: string | null;
          notas?: string | null;
          criado_em?: string;
          atualizado_em?: string;
          funcionario_id?: string | null;
          parte_id: string;
        };
        Update: {
          id?: string;
          obra_id?: string;
          tipo?: Database["public"]["Enums"]["custo_tipo"];
          descricao?: string;
          data?: string;
          quantidade?: number;
          unidade?: string;
          custo_unitario?: number;
          preco_venda_unitario?: number | null;
          fornecedor_id?: string | null;
          notas?: string | null;
          criado_em?: string;
          atualizado_em?: string;
          funcionario_id?: string | null;
          parte_id?: string;
        };
        Relationships: [];
      };
      obra_partes: {
        Row: {
          id: string;
          obra_id: string;
          numero: number;
          nome: string;
          cobrar: boolean;
          valor_orcamentado: number | null;
          horas_previstas: number | null;
          notas: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          obra_id: string;
          numero?: number;
          nome: string;
          cobrar?: boolean;
          valor_orcamentado?: number | null;
          horas_previstas?: number | null;
          notas?: string | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          obra_id?: string;
          numero?: number;
          nome?: string;
          cobrar?: boolean;
          valor_orcamentado?: number | null;
          horas_previstas?: number | null;
          notas?: string | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      obras: {
        Row: {
          id: string;
          codigo: string;
          nome: string;
          cliente_id: string;
          morada: string | null;
          localidade: string | null;
          estado: Database["public"]["Enums"]["obra_estado"];
          data_inicio: string | null;
          data_fim: string | null;
          notas: string | null;
          arquivado: boolean;
          criado_em: string;
          atualizado_em: string;
          concelho_dico: string | null;
        };
        Insert: {
          id?: string;
          codigo?: string;
          nome: string;
          cliente_id: string;
          morada?: string | null;
          localidade?: string | null;
          estado?: Database["public"]["Enums"]["obra_estado"];
          data_inicio?: string | null;
          data_fim?: string | null;
          notas?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
          concelho_dico?: string | null;
        };
        Update: {
          id?: string;
          codigo?: string;
          nome?: string;
          cliente_id?: string;
          morada?: string | null;
          localidade?: string | null;
          estado?: Database["public"]["Enums"]["obra_estado"];
          data_inicio?: string | null;
          data_fim?: string | null;
          notas?: string | null;
          arquivado?: boolean;
          criado_em?: string;
          atualizado_em?: string;
          concelho_dico?: string | null;
        };
        Relationships: [];
      };
      sobras: {
        Row: {
          id: string;
          material_origem_id: string;
          quantidade: number;
          data: string;
          destino_obra_id: string | null;
          material_destino_id: string | null;
          valor_recuperado_unitario: number | null;
          motivo: string | null;
          criado_em: string;
          atualizado_em: string;
          para_armazem: boolean;
          devolucao: boolean;
          documento: string | null;
        };
        Insert: {
          id?: string;
          material_origem_id: string;
          quantidade: number;
          data?: string;
          destino_obra_id?: string | null;
          material_destino_id?: string | null;
          valor_recuperado_unitario?: number | null;
          motivo?: string | null;
          criado_em?: string;
          atualizado_em?: string;
          para_armazem?: boolean;
          devolucao?: boolean;
          documento?: string | null;
        };
        Update: {
          id?: string;
          material_origem_id?: string;
          quantidade?: number;
          data?: string;
          destino_obra_id?: string | null;
          material_destino_id?: string | null;
          valor_recuperado_unitario?: number | null;
          motivo?: string | null;
          criado_em?: string;
          atualizado_em?: string;
          para_armazem?: boolean;
          devolucao?: boolean;
          documento?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      v_artigos_precos: {
        Row: {
          id: string | null;
          codigo: string | null;
          descricao: string | null;
          unidade: string | null;
          familia_id: string | null;
          arquivado: boolean | null;
          preco_venda_habitual: number | null;
          preco_venda_revisto_em: string | null;
          ultimo_custo: number | null;
          ultimo_custo_data: string | null;
          ultimo_fornecedor_nome: string | null;
          custo_na_revisao: number | null;
          margem_pct_atual: number | null;
        };
        Relationships: [];
      };
      v_compras: {
        Row: {
          id: string | null;
          fornecedor_id: string | null;
          fornecedor_nome: string | null;
          data: string | null;
          documento: string | null;
          notas: string | null;
          linhas: number | null;
          total: number | null;
          criado_em: string | null;
        };
        Relationships: [];
      };
      v_materiais: {
        Row: {
          id: string | null;
          obra_id: string | null;
          artigo_id: string | null;
          artigo_codigo: string | null;
          artigo_descricao: string | null;
          artigo_unidade: string | null;
          compra_id: string | null;
          compra_raiz_id: string | null;
          compra_data: string | null;
          compra_documento: string | null;
          fornecedor_id: string | null;
          fornecedor_nome: string | null;
          origem_material_id: string | null;
          origem_obra_id: string | null;
          origem_obra_codigo: string | null;
          quantidade: number | null;
          custo_unitario: number | null;
          desconto_pct: number | null;
          custo_efetivo_unitario: number | null;
          preco_venda_unitario: number | null;
          quantidade_sobras: number | null;
          quantidade_usada: number | null;
          custo_total: number | null;
          venda_total: number | null;
          notas: string | null;
          criado_em: string | null;
          atualizado_em: string | null;
          em_armazem: boolean | null;
          origem_armazem: boolean | null;
          parte_id: string | null;
          parte_numero: number | null;
          parte_nome: string | null;
          parte_cobrada: boolean | null;
        };
        Relationships: [];
      };
      v_obra_custos: {
        Row: {
          id: string | null;
          obra_id: string | null;
          obra_codigo: string | null;
          obra_nome: string | null;
          parte_id: string | null;
          parte_numero: number | null;
          parte_nome: string | null;
          parte_cobrada: boolean | null;
          tipo: Database["public"]["Enums"]["custo_tipo"] | null;
          descricao: string | null;
          data: string | null;
          quantidade: number | null;
          unidade: string | null;
          custo_unitario: number | null;
          preco_venda_unitario: number | null;
          custo_total: number | null;
          venda_total: number | null;
          horas: number | null;
          fornecedor_id: string | null;
          funcionario_id: string | null;
          funcionario_nome: string | null;
          notas: string | null;
          criado_em: string | null;
          atualizado_em: string | null;
        };
        Relationships: [];
      };
      v_obra_partes: {
        Row: {
          id: string | null;
          obra_id: string | null;
          numero: number | null;
          nome: string | null;
          extra: boolean | null;
          cobrar: boolean | null;
          valor_orcamentado: number | null;
          horas_previstas: number | null;
          notas: string | null;
          custo_materiais: number | null;
          custo_outros: number | null;
          custo_total: number | null;
          venda_total: number | null;
          lucro: number | null;
          venda_sem_oferta: number | null;
          horas: number | null;
          custo_mao_obra: number | null;
        };
        Relationships: [];
      };
      v_obras_resumo: {
        Row: {
          id: string | null;
          codigo: string | null;
          nome: string | null;
          cliente_id: string | null;
          cliente_nome: string | null;
          estado: Database["public"]["Enums"]["obra_estado"] | null;
          data_inicio: string | null;
          data_fim: string | null;
          arquivado: boolean | null;
          custo_materiais: number | null;
          venda_materiais: number | null;
          custo_outros: number | null;
          venda_outros: number | null;
          custo_total: number | null;
          venda_total: number | null;
          lucro: number | null;
          margem_pct: number | null;
          custo_outras_saidas: number | null;
          valor_recuperado_outras_saidas: number | null;
          linhas_sem_preco: number | null;
          concelho_dico: string | null;
          concelho_nome: string | null;
          custo_devolucoes: number | null;
          valor_creditado_devolucoes: number | null;
          extras: number | null;
          custo_extras_nao_cobrados: number | null;
        };
        Relationships: [];
      };
      v_sobras: {
        Row: {
          id: string | null;
          material_origem_id: string | null;
          origem_obra_id: string | null;
          origem_obra_codigo: string | null;
          origem_obra_nome: string | null;
          artigo_id: string | null;
          artigo_codigo: string | null;
          artigo_descricao: string | null;
          artigo_unidade: string | null;
          quantidade: number | null;
          custo_efetivo_unitario: number | null;
          custo_total: number | null;
          data: string | null;
          destino_obra_id: string | null;
          destino_obra_codigo: string | null;
          destino_obra_nome: string | null;
          material_destino_id: string | null;
          valor_recuperado_unitario: number | null;
          valor_recuperado_total: number | null;
          motivo: string | null;
          criado_em: string | null;
          para_armazem: boolean | null;
          origem_armazem: boolean | null;
          devolucao: boolean | null;
          documento: string | null;
          compra_id: string | null;
          compra_documento: string | null;
          compra_data: string | null;
          fornecedor_id: string | null;
          fornecedor_nome: string | null;
          fornecedor_codigo: number | null;
        };
        Relationships: [];
      };
      v_stock: {
        Row: {
          artigo_id: string | null;
          artigo_codigo: string | null;
          artigo_descricao: string | null;
          artigo_unidade: string | null;
          familia_id: string | null;
          arquivado: boolean | null;
          preco_venda_habitual: number | null;
          preco_compra: number | null;
          quantidade: number | null;
          valor: number | null;
          custo_medio: number | null;
          lotes: number | null;
          entrada_mais_antiga: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      atualizar_linhas_obra: {
        Args: { p_obra_id: string | null; p_linhas: Json | null };
        Returns: number;
      };
      atualizar_precos_venda: {
        Args: { p_obra_id: string | null; p_precos: Json | null };
        Returns: number;
      };
      cancelar_convite: {
        Args: { p_id: string | null };
        Returns: boolean;
      };
      convites_em_aberto: {
        Args: Record<string, never>;
        Returns: { id: string | null; email: string | null; nome: string | null; criado_em: string | null; expira_em: string | null; expirado: boolean | null }[];
      };
      criar_convite: {
        Args: { p_email: string | null; p_nome: string | null };
        Returns: string;
      };
      devolucao_stock: {
        Args: { p_artigo_id: string | null; p_fornecedor_id: string | null; p_quantidade: number | null; p_data: string | null; p_documento: string | null; p_valor_unitario: number | null; p_motivo: string | null };
        Returns: number;
      };
      importar_artigos: {
        Args: { p_linhas: Json | null };
        Returns: Json;
      };
      importar_entidades: {
        Args: { p_tabela: string | null; p_linhas: Json | null };
        Returns: Json;
      };
      nivel_sessao: {
        Args: Record<string, never>;
        Returns: string;
      };
      registar_compra: {
        Args: { p_fornecedor_id: string | null; p_data: string | null; p_documento: string | null; p_notas: string | null; p_linhas: Json | null };
        Returns: string;
      };
      repor_acesso: {
        Args: { p_user: string | null };
        Returns: boolean;
      };
      retirar_acesso: {
        Args: { p_user: string | null };
        Returns: boolean;
      };
      saida_stock: {
        Args: { p_artigo_id: string | null; p_destino_obra_id: string | null; p_quantidade: number | null; p_data: string | null; p_preco_venda: number | null; p_motivo: string | null; p_parte_id: string | null };
        Returns: number;
      };
      sessoes_ativas: {
        Args: Record<string, never>;
        Returns: { id: string | null; criada_em: string | null; ultima_atividade: string | null; nivel: string | null; atual: boolean | null; navegador: string | null; ip: string | null }[];
      };
      terminar_sessao: {
        Args: { p_sessao: string | null };
        Returns: boolean;
      };
      utilizadores: {
        Args: Record<string, never>;
        Returns: { user_id: string | null; nome: string | null; email: string | null; com_acesso: boolean | null; criado_em: string | null; ultimo_acesso: string | null; eu: boolean | null }[];
      };
      ver_convite: {
        Args: { p_token: string | null };
        Returns: { email: string | null; nome: string | null; expira_em: string | null }[];
      };
    };
    Enums: {
      custo_tipo: "mao_obra" | "deslocacao" | "subempreitada" | "outro";
      obra_estado: "orcamento" | "em_curso" | "concluida" | "cancelada";
    };
    CompositeTypes: Record<never, never>;
  };
};

type PublicSchema = Database["public"];
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];
export type Views<T extends keyof PublicSchema["Views"]> = PublicSchema["Views"][T]["Row"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];
