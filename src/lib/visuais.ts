/*
 * Blocos visuais escritos dentro do Markdown, em YAML:
 *
 *   ```cena       cena animada passo a passo (equipamentos, cabos e pacotes andando)
 *   ```anatomia   um valor "desmontado" em partes coloridas (MAC, IP, máscara, prompt...)
 *   ```camadas    uma pilha de camadas (OSI, virtualização, nuvem...)
 *
 * Este arquivo só lê e valida. Ele é usado pelo app (src/lib/markdown.ts) e também
 * pelo `npm run check` (o Node roda TypeScript direto), então precisa ficar sem
 * imports relativos e só com sintaxe de tipos que dá para apagar.
 */
import { parse } from 'yaml';

export const BLOCOS_VISUAIS = ['cena', 'anatomia', 'camadas'] as const;
export type BlocoVisual = (typeof BLOCOS_VISUAIS)[number];

export const TIPOS_EQUIPAMENTO = [
  'pc',
  'notebook',
  'celular',
  'impressora',
  'camera',
  'telefone',
  'pessoa',
  'switch',
  'roteador',
  'ap',
  'firewall',
  'servidor',
  'vm',
  'monitor',
  'internet',
  'nuvem',
  'nobreak',
  'disco',
  'energia',
  'modem',
  'email',
  'patch',
] as const;
export type TipoEquipamento = (typeof TIPOS_EQUIPAMENTO)[number];

export const TIPOS_PACOTE = ['normal', 'broadcast', 'resposta', 'erro'] as const;
export type TipoPacote = (typeof TIPOS_PACOTE)[number];

export const CORES_AREA = ['azul', 'verde', 'laranja', 'roxo', 'vermelho', 'ciano', 'cinza'] as const;

export interface Equipamento {
  id: string;
  tipo: TipoEquipamento;
  nome: string;
  linhas: string[];
  x: number;
  y: number;
}

export interface Cabo {
  a: string;
  b: string;
  estilo: 'cabo' | 'wifi' | 'tunel';
  rotulo?: string;
}

export interface Area {
  nome: string;
  itens: string[];
  cor: string;
}

export interface TabelaCena {
  id: string;
  titulo: string;
  colunas: string[];
  linhas: string[][];
}

export interface PassoCena {
  texto: string;
  /** HTML já sanitizado do texto (preenchido pelo markdown.ts) */
  html?: string;
  destaque: string[];
  rotas: string[][];
  rotulo?: string;
  tipo: TipoPacote;
  campos: [string, string][];
  muda: string[];
  bloqueado: boolean;
  tabelas: Record<string, string[][]>;
  atualiza: Record<string, string[]>;
}

export interface Cena {
  titulo?: string;
  equipamentos: Equipamento[];
  cabos: Cabo[];
  areas: Area[];
  tabelas: TabelaCena[];
  passos: PassoCena[];
}

export interface ParteAnatomia {
  texto: string;
  grupo?: string;
}

export interface Anatomia {
  titulo?: string;
  linhas: { rotulo?: string; partes: ParteAnatomia[] }[];
  grupos: { id: string; nome: string; nota?: string }[];
  rodape?: string;
}

export interface Camada {
  nome: string;
  nota?: string;
  itens: string[];
  tag?: string;
}

export interface Camadas {
  titulo?: string;
  camadas: Camada[];
  rodape?: string;
}

// ---------------------------------------------------------------- utilidades

type Obj = Record<string, unknown>;

function yaml(src: string): Obj {
  let dados: unknown;
  try {
    dados = parse(src);
  } catch (e) {
    throw new Error(`YAML inválido: ${String((e as Error).message).split('\n')[0]}`);
  }
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    throw new Error('o bloco precisa ser um conjunto de campos (titulo:, passos:, ...)');
  }
  return dados as Obj;
}

const texto = (v: unknown): string => (v === null || v === undefined ? '' : String(v).trim());
const textoOpc = (v: unknown): string | undefined => texto(v) || undefined;

function listaDeTextos(v: unknown, campo: string): string[] {
  if (v === undefined || v === null) return [];
  if (typeof v === 'string' || typeof v === 'number') return [texto(v)];
  if (!Array.isArray(v)) throw new Error(`"${campo}" precisa ser uma lista`);
  return v.map(texto).filter(Boolean);
}

function listaDeObjetos(v: unknown, campo: string): unknown[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new Error(`"${campo}" precisa ser uma lista (itens começando com "- ")`);
  return v;
}

function linhasDeTabela(v: unknown, onde: string): string[][] {
  return listaDeObjetos(v, onde).map((l, i) => {
    if (!Array.isArray(l)) throw new Error(`${onde}: a linha ${i + 1} precisa ser uma lista, ex.: [192.168.1.1, D4:CA:6D:11:22:33]`);
    return l.map(texto);
  });
}

// ---------------------------------------------------------------- cena

const CABO = /^(\S+)\s*(-|~|=)\s*(\S+)(?:\s*\((.+)\))?$/;

/** Lê um bloco ```cena. Lança Error com a explicação se algo estiver errado. */
export function lerCena(src: string): Cena {
  const d = yaml(src);

  const equipamentos: Equipamento[] = listaDeObjetos(d.equipamentos, 'equipamentos').map((bruto, i) => {
    const e = (bruto ?? {}) as Obj;
    const id = texto(e.id);
    if (!id) throw new Error(`equipamento ${i + 1}: falta "id"`);
    const tipo = texto(e.tipo) as TipoEquipamento;
    if (!TIPOS_EQUIPAMENTO.includes(tipo)) {
      throw new Error(`equipamento "${id}": tipo "${tipo}" não existe (use: ${TIPOS_EQUIPAMENTO.join(', ')})`);
    }
    let x = i;
    let y = 0;
    if (e.pos !== undefined) {
      if (!Array.isArray(e.pos) || e.pos.length !== 2 || e.pos.some((n) => typeof n !== 'number')) {
        throw new Error(`equipamento "${id}": "pos" precisa ser [coluna, linha], ex.: [0, 1]`);
      }
      [x, y] = e.pos as number[];
    }
    return { id, tipo, nome: texto(e.nome) || id, linhas: listaDeTextos(e.linhas, `${id}.linhas`), x, y };
  });
  if (!equipamentos.length) throw new Error('a cena precisa de "equipamentos"');

  const ids = new Set<string>();
  for (const e of equipamentos) {
    if (ids.has(e.id)) throw new Error(`equipamento "${e.id}" repetido`);
    ids.add(e.id);
  }
  const existe = (id: string, onde: string) => {
    if (!ids.has(id)) throw new Error(`${onde}: o equipamento "${id}" não existe na cena`);
  };

  const cabos: Cabo[] = listaDeTextos(d.cabos, 'cabos').map((c) => {
    const m = CABO.exec(c);
    if (!m) throw new Error(`cabo "${c}" não entendido. Use "a - b", "a ~ b" (Wi-Fi) ou "a = b" (túnel), com rótulo opcional entre parênteses`);
    existe(m[1], `cabo "${c}"`);
    existe(m[3], `cabo "${c}"`);
    return { a: m[1], b: m[3], estilo: m[2] === '~' ? 'wifi' : m[2] === '=' ? 'tunel' : 'cabo', rotulo: m[4]?.trim() };
  });

  const areas: Area[] = listaDeObjetos(d.areas, 'areas').map((bruto, i) => {
    const a = (bruto ?? {}) as Obj;
    const itens = listaDeTextos(a.itens, `areas[${i + 1}].itens`);
    if (!itens.length) throw new Error(`área ${i + 1}: precisa de "itens" (ids dos equipamentos dentro dela)`);
    itens.forEach((id) => existe(id, `área "${texto(a.nome)}"`));
    const cor = texto(a.cor) || 'cinza';
    if (!(CORES_AREA as readonly string[]).includes(cor)) throw new Error(`área ${i + 1}: cor "${cor}" (use: ${CORES_AREA.join(', ')})`);
    return { nome: texto(a.nome), itens, cor };
  });

  const tabelas: TabelaCena[] = listaDeObjetos(d.tabelas, 'tabelas').map((bruto, i) => {
    const t = (bruto ?? {}) as Obj;
    const id = texto(t.id);
    if (!id) throw new Error(`tabela ${i + 1}: falta "id"`);
    return {
      id,
      titulo: texto(t.titulo) || id,
      colunas: listaDeTextos(t.colunas, `tabela ${id}.colunas`),
      linhas: linhasDeTabela(t.linhas, `tabela "${id}"`),
    };
  });
  const tabelaIds = new Set(tabelas.map((t) => t.id));

  const passos: PassoCena[] = listaDeObjetos(d.passos, 'passos').map((bruto, i) => {
    const onde = `passo ${i + 1}`;
    const p = (typeof bruto === 'string' ? { texto: bruto } : (bruto ?? {})) as Obj;
    const tx = texto(p.texto);
    if (!tx) throw new Error(`${onde}: falta "texto"`);

    const rotas = listaDeTextos(p.envia, `${onde}.envia`).map((r) => {
      const ids = r.split('>').map((s) => s.trim()).filter(Boolean);
      if (ids.length < 2) throw new Error(`${onde}: "envia: ${r}" precisa de origem e destino, ex.: pc > sw > rt`);
      ids.forEach((id) => existe(id, onde));
      return ids;
    });

    const tipo = (texto(p.tipo) || 'normal') as TipoPacote;
    if (!TIPOS_PACOTE.includes(tipo)) throw new Error(`${onde}: tipo "${tipo}" (use: ${TIPOS_PACOTE.join(', ')})`);

    let campos: [string, string][] = [];
    if (p.campos !== undefined && p.campos !== null) {
      if (typeof p.campos !== 'object' || Array.isArray(p.campos)) {
        throw new Error(`${onde}: "campos" precisa ser no formato "Nome do campo: valor"`);
      }
      campos = Object.entries(p.campos as Obj).map(([k, v]) => [k, texto(v)]);
    }
    const muda = listaDeTextos(p.muda, `${onde}.muda`);
    for (const m of muda) {
      if (!campos.some(([k]) => k === m)) throw new Error(`${onde}: "muda" cita o campo "${m}", que não está em "campos"`);
    }

    const destaque = listaDeTextos(p.destaque, `${onde}.destaque`);
    destaque.forEach((id) => existe(id, onde));

    const tabelasPasso: Record<string, string[][]> = {};
    if (p.tabelas) {
      for (const [id, linhas] of Object.entries(p.tabelas as Obj)) {
        if (!tabelaIds.has(id)) throw new Error(`${onde}: a tabela "${id}" não foi declarada em "tabelas"`);
        tabelasPasso[id] = linhasDeTabela(linhas, `${onde}, tabela "${id}"`);
      }
    }

    const atualiza: Record<string, string[]> = {};
    if (p.atualiza) {
      for (const [id, linhas] of Object.entries(p.atualiza as Obj)) {
        existe(id, `${onde}.atualiza`);
        atualiza[id] = listaDeTextos(linhas, `${onde}.atualiza.${id}`);
      }
    }

    return {
      texto: tx,
      destaque,
      rotas,
      rotulo: textoOpc(p.rotulo),
      tipo,
      campos,
      muda,
      bloqueado: p.bloqueado === true,
      tabelas: tabelasPasso,
      atualiza,
    };
  });
  if (!passos.length) throw new Error('a cena precisa de "passos"');

  return { titulo: textoOpc(d.titulo), equipamentos, cabos, areas, tabelas, passos };
}

// ---------------------------------------------------------------- anatomia

const SEGMENTO = /\[([\w-]+):([^\]]*)\]/g;

function partesDe(valor: string): ParteAnatomia[] {
  const partes: ParteAnatomia[] = [];
  let ultimo = 0;
  for (const m of valor.matchAll(SEGMENTO)) {
    if (m.index! > ultimo) partes.push({ texto: valor.slice(ultimo, m.index) });
    partes.push({ texto: m[2], grupo: m[1] });
    ultimo = m.index! + m[0].length;
  }
  if (ultimo < valor.length) partes.push({ texto: valor.slice(ultimo) });
  return partes;
}

/** Lê um bloco ```anatomia. */
export function lerAnatomia(src: string): Anatomia {
  const d = yaml(src);

  const grupos: Anatomia['grupos'] = [];
  if (d.grupos && typeof d.grupos === 'object' && !Array.isArray(d.grupos)) {
    for (const [id, v] of Object.entries(d.grupos as Obj)) {
      if (v && typeof v === 'object') {
        const g = v as Obj;
        grupos.push({ id, nome: texto(g.nome) || id, nota: textoOpc(g.nota) });
      } else {
        const [nome, ...nota] = texto(v).split('|');
        grupos.push({ id, nome: nome.trim() || id, nota: nota.join('|').trim() || undefined });
      }
    }
  } else if (d.grupos !== undefined) {
    throw new Error('"grupos" precisa ser no formato "id: Nome | explicação"');
  }
  const conhecidos = new Set(grupos.map((g) => g.id));

  const linhas = listaDeObjetos(d.linhas, 'linhas').map((l, i) => {
    let rotulo: string | undefined;
    let valor: string;
    if (l && typeof l === 'object' && !Array.isArray(l)) {
      const pares = Object.entries(l as Obj);
      if (pares.length !== 1) throw new Error(`linha ${i + 1}: use "- Rótulo: valor" (um par por linha)`);
      rotulo = pares[0][0];
      valor = texto(pares[0][1]);
    } else {
      valor = texto(l);
    }
    const partes = partesDe(valor);
    for (const p of partes) {
      if (p.grupo && !conhecidos.has(p.grupo)) throw new Error(`linha ${i + 1}: o grupo "${p.grupo}" não está em "grupos"`);
    }
    return { rotulo, partes };
  });
  if (!linhas.length) throw new Error('a anatomia precisa de "linhas"');

  return { titulo: textoOpc(d.titulo), linhas, grupos, rodape: textoOpc(d.rodape) };
}

// ---------------------------------------------------------------- camadas

/** Lê um bloco ```camadas (de cima para baixo). */
export function lerCamadas(src: string): Camadas {
  const d = yaml(src);
  const camadas = listaDeObjetos(d.camadas, 'camadas').map((bruto, i) => {
    if (typeof bruto === 'string') return { nome: bruto, itens: [] };
    const c = (bruto ?? {}) as Obj;
    const nome = texto(c.nome);
    if (!nome) throw new Error(`camada ${i + 1}: falta "nome"`);
    return { nome, nota: textoOpc(c.nota), itens: listaDeTextos(c.itens, `camada ${nome}.itens`), tag: textoOpc(c.tag) };
  });
  if (!camadas.length) throw new Error('o bloco precisa de "camadas"');
  return { titulo: textoOpc(d.titulo), camadas, rodape: textoOpc(d.rodape) };
}

// ---------------------------------------------------------------- busca

const CAMPOS_DE_TEXTO = new Set(['titulo', 'texto', 'nome', 'nota', 'rodape', 'rotulo', 'linhas', 'itens', 'tag', 'grupos']);

/** Só o texto legível de um bloco visual, para a busca não indexar chaves do YAML. */
export function textoDoVisual(src: string): string {
  let dados: unknown;
  try {
    dados = parse(src);
  } catch {
    return '';
  }
  const saida: string[] = [];
  const andar = (v: unknown, valeTexto: boolean) => {
    if (typeof v === 'string' || typeof v === 'number') {
      if (valeTexto) saida.push(String(v).replace(SEGMENTO, '$2'));
    } else if (Array.isArray(v)) {
      v.forEach((x) => andar(x, valeTexto));
    } else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) andar(x, valeTexto || CAMPOS_DE_TEXTO.has(k));
    }
  };
  andar(dados, false);
  return saida.join(' ');
}

/** Troca os blocos visuais de um corpo Markdown pelo texto legível deles. */
export function semYamlDosVisuais(corpo: string): string {
  return corpo.replace(/^```(cena|anatomia|camadas)[^\n]*\n([\s\S]*?)^```/gm, (_, _tipo, src: string) => textoDoVisual(src));
}
