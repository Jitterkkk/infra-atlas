export type Tipo = 'termo' | 'procedimento' | 'modulo' | 'cliente';

export interface Categoria {
  id: string;
  nome: string;
  cor: string;
  descricao: string;
}

/** Uma entrada da base: termo, procedimento, módulo ou cliente. Vem de um arquivo .md em /content. */
export interface Entrada {
  id: string;
  titulo: string;
  tipo: Tipo;
  categoria: string;
  resumo: string;
  nivel?: string;
  ordem: number;
  tags: string[];
  sinonimos: string[];
  relacionados: string[];
  /** Só para módulos: ids das entradas, na ordem da trilha. */
  itens: string[];
  corpo: string;
  /** Caminho do arquivo dentro do repositório, ex.: content/termos/endereco-ip.md */
  caminho: string;
  /** true quando vem de content/_local (não versionado). */
  local: boolean;
  /** Ids citados no texto com [[id]]. */
  links: string[];
}

export interface Aresta {
  a: string;
  b: string;
}
