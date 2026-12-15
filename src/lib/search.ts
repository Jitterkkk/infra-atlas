import MiniSearch from 'minisearch';
import { entradas, porId } from './content';
import type { Entrada } from './types';
import { semYamlDosVisuais } from './visuais';

const STOP = new Set([
  'a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'um', 'uma',
  'para', 'por', 'com', 'no', 'na', 'nos', 'nas', 'que', 'se', 'ao', 'como',
]);

export const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

interface Doc {
  id: string;
  titulo: string;
  sinonimos: string;
  tags: string;
  resumo: string;
  texto: string;
}

const indice = new MiniSearch<Doc>({
  idField: 'id',
  fields: ['titulo', 'sinonimos', 'tags', 'resumo', 'texto'],
  storeFields: [],
  processTerm: (t) => {
    const n = normalizar(t);
    return STOP.has(n) ? null : n;
  },
  searchOptions: {
    boost: { titulo: 6, sinonimos: 5, tags: 2, resumo: 1.5 },
    prefix: true,
    fuzzy: (termo) => (termo.length > 4 ? 0.2 : 0),
  },
});

indice.addAll(
  entradas.map((e) => ({
    id: e.id,
    titulo: e.titulo,
    sinonimos: e.sinonimos.join(' '),
    tags: e.tags.join(' '),
    resumo: e.resumo,
    texto: semYamlDosVisuais(e.corpo).replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, '$2 $1').replace(/[#*`>|_[\]-]/g, ' '),
  })),
);

/** Busca com tolerância a acento e erro de digitação. Termos exatos (título/sinônimo) vêm primeiro. */
export function buscar(q: string, limite = 20): Entrada[] {
  const consulta = q.trim();
  if (!consulta) return [];
  let res = indice.search(consulta, { combineWith: 'AND' });
  if (res.length === 0) res = indice.search(consulta, { combineWith: 'OR' });
  const alvo = normalizar(consulta);
  const exato = (e: Entrada) =>
    normalizar(e.titulo) === alvo || e.sinonimos.some((s) => normalizar(s) === alvo) || e.id === alvo;
  return res
    .map((r) => porId.get(r.id as string))
    .filter((e): e is Entrada => !!e)
    .sort((a, b) => Number(exato(b)) - Number(exato(a)))
    .slice(0, limite);
}
