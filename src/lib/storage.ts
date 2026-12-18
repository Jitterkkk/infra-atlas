import { useSyncExternalStore } from 'react';

/*
 * Preferências pessoais (favoritos, vistos, progresso, checklists, tema) ficam no
 * navegador. Não é conteúdo: se o navegador limpar, nada da base se perde.
 */
const PREFIXO = 'atlas:';

function ler<T>(chave: string, padrao: T): T {
  try {
    const v = localStorage.getItem(PREFIXO + chave);
    return v ? (JSON.parse(v) as T) : padrao;
  } catch {
    return padrao;
  }
}

function gravar(chave: string, valor: unknown) {
  try {
    localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
  } catch {
    /* modo privado ou armazenamento bloqueado: segue sem salvar */
  }
}

export interface Store<T> {
  get: () => T;
  set: (v: T | ((atual: T) => T)) => void;
  subscribe: (f: () => void) => () => void;
}

function criarStore<T>(chave: string, padrao: T): Store<T> {
  let valor = ler(chave, padrao);
  const ouvintes = new Set<() => void>();
  return {
    get: () => valor,
    set(v) {
      valor = typeof v === 'function' ? (v as (a: T) => T)(valor) : v;
      gravar(chave, valor);
      ouvintes.forEach((f) => f());
    },
    subscribe(f) {
      ouvintes.add(f);
      return () => {
        ouvintes.delete(f);
      };
    },
  };
}

export function useStore<T>(s: Store<T>): T {
  return useSyncExternalStore(s.subscribe, s.get);
}

export const favoritos = criarStore<string[]>('favoritos', []);
export const recentes = criarStore<string[]>('recentes', []);
export const lidos = criarStore<string[]>('lidos', []);
export const checklists = criarStore<Record<string, number[]>>('checklists', {});
export const tema = criarStore<'light' | 'dark' | null>('tema', null);

/** Resultado de cada desafio: a "prova" do que já foi aprendido. */
export interface ResultadoDesafio {
  /** Melhor nota, em %. */
  melhor: number;
  /** Nota da última tentativa, em %. */
  ultima: number;
  tentativas: number;
  /** Data (ISO) da primeira vez que passou da nota mínima. */
  aprovadoEm?: string;
  ultimaEm: string;
}
export const resultados = criarStore<Record<string, ResultadoDesafio>>('desafios', {});

/** Laboratórios terminados (todas as missões cumpridas). A rede simulada não é guardada. */
export interface ResultadoLab {
  /** Data (ISO) da primeira vez que terminou. */
  concluidoEm: string;
}
export const labsFeitos = criarStore<Record<string, ResultadoLab>>('labs', {});

export function alternar(store: Store<string[]>, id: string) {
  store.set((lista) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]));
}

export function registrarVisita(id: string) {
  recentes.set((r) => [id, ...r.filter((x) => x !== id)].slice(0, 10));
}
