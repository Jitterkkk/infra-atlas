import { parse as parseYaml } from 'yaml';
import categoriasJson from '../../content/categorias.json';
import type { Aresta, Categoria, Entrada, Tipo } from './types';
import { blocosQuestao, introducao, lerQuestao, type Desafio, type Questao } from './desafios';

/*
 * A "base de dados" do Atlas são os arquivos Markdown em /content.
 * O Vite empacota todos eles no build, então não existe servidor nem banco externo:
 * cada atualização é um commit, com histórico completo no Git.
 */
const brutos = import.meta.glob(['/content/**/*.md', '!/content/desafios/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const brutosDesafios = import.meta.glob('/content/desafios/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const WIKILINK = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
const TIPOS: Tipo[] = ['termo', 'procedimento', 'modulo', 'cliente'];

function lista(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v === 'string' && v.trim()) return [v.trim()];
  return [];
}

function lerArquivo(caminho: string, texto: string): Entrada | null {
  const m = FRONTMATTER.exec(texto);
  if (!m) {
    console.warn(`[atlas] ${caminho}: arquivo sem frontmatter (bloco --- no topo), ignorado.`);
    return null;
  }
  let fm: Record<string, unknown>;
  try {
    fm = (parseYaml(m[1]) ?? {}) as Record<string, unknown>;
  } catch (err) {
    console.warn(`[atlas] ${caminho}: frontmatter inválido`, err);
    return null;
  }
  const nomeArquivo = caminho.split('/').pop()!.replace(/\.md$/, '');
  const corpo = m[2].trim();
  const tipo = TIPOS.includes(fm.tipo as Tipo) ? (fm.tipo as Tipo) : 'termo';
  return {
    id: String(fm.id ?? nomeArquivo),
    titulo: String(fm.titulo ?? nomeArquivo),
    tipo,
    categoria: String(fm.categoria ?? (tipo === 'cliente' ? 'clientes' : 'redes')),
    resumo: String(fm.resumo ?? ''),
    nivel: fm.nivel ? String(fm.nivel) : undefined,
    ordem: typeof fm.ordem === 'number' ? fm.ordem : 999,
    tags: lista(fm.tags),
    sinonimos: lista(fm.sinonimos),
    relacionados: lista(fm.relacionados),
    itens: lista(fm.itens),
    corpo,
    caminho: caminho.replace(/^\//, ''),
    local: caminho.includes('/_local/'),
    links: [...new Set([...corpo.matchAll(WIKILINK)].map((x) => x[1].trim()))],
  };
}

export const categorias: Categoria[] = categoriasJson;
const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));

export function categoriaDe(id: string): Categoria {
  return categoriaPorId.get(id) ?? { id, nome: id, cor: '#94a3b8', descricao: '' };
}

export const entradas: Entrada[] = Object.entries(brutos)
  .map(([caminho, texto]) => lerArquivo(caminho, texto))
  .filter((e): e is Entrada => e !== null)
  .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));

export const porId = new Map(entradas.map((e) => [e.id, e]));

export const modulos = entradas
  .filter((e) => e.tipo === 'modulo')
  .sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo, 'pt-BR'));

/** Ids de quem cita cada entrada (com [[link]] ou em "relacionados"). Módulos ficam de fora. */
export const citadoEm = new Map<string, string[]>();
/** Módulos que incluem cada entrada. */
export const modulosDe = new Map<string, string[]>();
/** Ligações (sem direção) entre entradas que não são módulos. */
export const arestas: Aresta[] = [];
/** Vizinhos diretos no grafo de cada entrada. */
export const vizinhos = new Map<string, Set<string>>();

{
  const chaves = new Set<string>();
  const ligar = (a: string, b: string) => {
    if (a === b || !porId.has(a) || !porId.has(b)) return;
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (chaves.has(k)) return;
    chaves.add(k);
    arestas.push({ a, b });
    if (!vizinhos.has(a)) vizinhos.set(a, new Set());
    if (!vizinhos.has(b)) vizinhos.set(b, new Set());
    vizinhos.get(a)!.add(b);
    vizinhos.get(b)!.add(a);
  };

  for (const e of entradas) {
    if (e.tipo === 'modulo') {
      for (const item of e.itens) {
        if (!modulosDe.has(item)) modulosDe.set(item, []);
        modulosDe.get(item)!.push(e.id);
      }
      continue;
    }
    for (const alvo of new Set([...e.relacionados, ...e.links])) {
      const destino = porId.get(alvo);
      if (!destino || destino.tipo === 'modulo') continue;
      if (!citadoEm.has(alvo)) citadoEm.set(alvo, []);
      citadoEm.get(alvo)!.push(e.id);
      ligar(e.id, alvo);
    }
  }
}

export function hrefDe(e: Pick<Entrada, 'id' | 'tipo'>, moduloId?: string | null): string {
  if (e.tipo === 'modulo') return `#/m/${e.id}`;
  return `#/t/${e.id}${moduloId ? `?m=${moduloId}` : ''}`;
}

export const ROTULO_TIPO: Record<Tipo, string> = {
  termo: 'Termo',
  procedimento: 'Procedimento',
  modulo: 'Módulo',
  cliente: 'Cliente',
};

/* ============ Desafios ============ */

function lerDesafio(caminho: string, texto: string): Desafio | null {
  const m = FRONTMATTER.exec(texto);
  if (!m) return null;
  let fm: Record<string, unknown>;
  try {
    fm = (parseYaml(m[1]) ?? {}) as Record<string, unknown>;
  } catch (err) {
    console.warn(`[atlas] ${caminho}: frontmatter inválido`, err);
    return null;
  }
  const questoes: Questao[] = [];
  for (const b of blocosQuestao(m[2])) {
    try {
      questoes.push(lerQuestao(b.src));
    } catch (err) {
      console.warn(`[atlas] ${caminho}: questão inválida perto da linha ${b.linha} do corpo`, err);
    }
  }
  const nomeArquivo = caminho.split('/').pop()!.replace(/\.md$/, '');
  return {
    id: String(fm.id ?? nomeArquivo),
    titulo: String(fm.titulo ?? nomeArquivo),
    nivel: typeof fm.nivel === 'number' ? fm.nivel : 1,
    ordem: typeof fm.ordem === 'number' ? fm.ordem : 999,
    categoria: String(fm.categoria ?? 'redes'),
    resumo: String(fm.resumo ?? ''),
    relacionados: lista(fm.relacionados),
    intro: introducao(m[2]),
    questoes,
    caminho: caminho.replace(/^\//, ''),
  };
}

export const desafios: Desafio[] = Object.entries(brutosDesafios)
  .map(([caminho, texto]) => lerDesafio(caminho, texto))
  .filter((d): d is Desafio => d !== null && d.questoes.length > 0)
  .sort((a, b) => a.nivel - b.nivel || a.ordem - b.ordem || a.titulo.localeCompare(b.titulo, 'pt-BR'));

export const desafioPorId = new Map(desafios.map((d) => [d.id, d]));

/** Desafios que cobram cada página (pelo "relacionados" ou pelo "revisar" das questões). */
export const desafiosDe = new Map<string, Desafio[]>();
for (const d of desafios) {
  const alvos = new Set([...d.relacionados, ...d.questoes.flatMap((q) => q.revisar)]);
  for (const id of alvos) {
    if (!desafiosDe.has(id)) desafiosDe.set(id, []);
    desafiosDe.get(id)!.push(d);
  }
}
