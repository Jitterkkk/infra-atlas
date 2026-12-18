import { checklists, favoritos, labsFeitos, lidos, resultados, type ResultadoDesafio, type ResultadoLab } from './storage';

/*
 * Cópia do progresso num arquivo .json: resultados dos desafios, laboratórios
 * terminados, páginas lidas, favoritos e checklists marcadas. Serve para guardar a "prova" fora do navegador
 * e para levar o progresso para outro computador.
 *
 * Importar nunca apaga nada: junta o arquivo com o que já está no navegador e,
 * em cada desafio, fica com a melhor nota e a data da primeira aprovação.
 *
 * Versões: 1 = sem laboratórios; 2 = com o campo "labs". Arquivos da versão 1
 * continuam sendo aceitos (só não trazem laboratórios).
 */

export const FORMATO = 'infra-atlas-progresso';
export const VERSAO = 2;
const TAMANHO_MAXIMO = 2 * 1024 * 1024;
const MAX_ITENS = 5000;

type Resultados = Record<string, ResultadoDesafio>;

export interface Backup {
  formato: typeof FORMATO;
  versao: number;
  exportadoEm: string;
  /** Só para quem abrir o arquivo; a importação ignora. */
  resumo?: Record<string, string | number>;
  dados: {
    desafios: Resultados;
    lidos: string[];
    favoritos: string[];
    checklists: Record<string, number[]>;
    labs: Record<string, ResultadoLab>;
  };
}

export interface ResumoImportacao {
  exportadoEm: string;
  aprovados: number;
  novosAprovados: number;
  notasMelhores: number;
  lidos: number;
  favoritos: number;
  /** Laboratórios que o arquivo trouxe e ainda não estavam terminados aqui. */
  novosLabs: number;
  /** false quando tudo o que o arquivo tem já estava no navegador. */
  mudou: boolean;
}

/* ============ Exportar ============ */

export function montarBackup(resumo?: Backup['resumo']): Backup {
  return {
    formato: FORMATO,
    versao: VERSAO,
    exportadoEm: new Date().toISOString(),
    ...(resumo ? { resumo } : {}),
    dados: {
      desafios: resultados.get(),
      lidos: lidos.get(),
      favoritos: favoritos.get(),
      checklists: checklists.get(),
      labs: labsFeitos.get(),
    },
  };
}

export function temProgresso(): boolean {
  return (
    Object.keys(resultados.get()).length > 0 ||
    lidos.get().length > 0 ||
    favoritos.get().length > 0 ||
    Object.keys(checklists.get()).length > 0 ||
    Object.keys(labsFeitos.get()).length > 0
  );
}

/** Data local no formato AAAA-MM-DD, para o nome do arquivo. */
function hoje(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function baixarBackup(resumo?: Backup['resumo']) {
  const texto = JSON.stringify(montarBackup(resumo), null, 2);
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `infra-atlas-progresso-${hoje()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ============ Ler e validar ============ */

const CHAVES_PROIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const chaveValida = (k: string) => k.length > 0 && k.length <= 200 && !CHAVES_PROIBIDAS.has(k);
const ehData = (v: unknown): v is string => typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v));
const ehNota = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;

function listaDeTextos(v: unknown, campo: string): string[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new Error(`O campo "${campo}" do arquivo está estragado.`);
  return [...new Set(v.filter((x): x is string => typeof x === 'string' && chaveValida(x)))].slice(0, MAX_ITENS);
}

function lerResultado(v: unknown): ResultadoDesafio | null {
  if (!ehObjeto(v) || !ehNota(v.melhor) || !ehNota(v.ultima) || !ehData(v.ultimaEm)) return null;
  const tentativas = typeof v.tentativas === 'number' && Number.isInteger(v.tentativas) && v.tentativas >= 0 ? v.tentativas : 1;
  return {
    melhor: Math.round(v.melhor),
    ultima: Math.round(v.ultima),
    tentativas,
    ...(ehData(v.aprovadoEm) ? { aprovadoEm: v.aprovadoEm } : {}),
    ultimaEm: v.ultimaEm,
  };
}

/** Lê o texto de um arquivo exportado. Lança erro com mensagem para a pessoa se não servir. */
export function lerBackup(texto: string): Backup {
  if (texto.length > TAMANHO_MAXIMO) throw new Error('Arquivo grande demais para ser um progresso do Infra Atlas.');
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    throw new Error('Esse arquivo não é um .json válido.');
  }
  if (!ehObjeto(bruto) || bruto.formato !== FORMATO || !ehObjeto(bruto.dados)) {
    throw new Error('Esse arquivo não é um progresso exportado pelo Infra Atlas.');
  }
  if (typeof bruto.versao !== 'number' || bruto.versao > VERSAO) {
    throw new Error('Esse arquivo foi feito por uma versão mais nova do Infra Atlas. Atualize com git pull e tente de novo.');
  }
  const dados = bruto.dados;

  const desafios: [string, ResultadoDesafio][] = [];
  if (dados.desafios !== undefined) {
    if (!ehObjeto(dados.desafios)) throw new Error('O campo "desafios" do arquivo está estragado.');
    for (const [id, v] of Object.entries(dados.desafios).slice(0, MAX_ITENS)) {
      const r = /^[a-z0-9][a-z0-9-]*$/.test(id) && chaveValida(id) ? lerResultado(v) : null;
      if (r) desafios.push([id, r]);
    }
  }

  const listas: [string, number[]][] = [];
  if (dados.checklists !== undefined) {
    if (!ehObjeto(dados.checklists)) throw new Error('O campo "checklists" do arquivo está estragado.');
    for (const [chave, v] of Object.entries(dados.checklists).slice(0, MAX_ITENS)) {
      if (!chaveValida(chave) || !Array.isArray(v)) continue;
      const idx = [...new Set(v.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < 1000))].sort((a, b) => a - b);
      if (idx.length) listas.push([chave, idx]);
    }
  }

  const labs: [string, ResultadoLab][] = [];
  if (dados.labs !== undefined) {
    if (!ehObjeto(dados.labs)) throw new Error('O campo "labs" do arquivo está estragado.');
    for (const [id, v] of Object.entries(dados.labs).slice(0, MAX_ITENS)) {
      if (/^[a-z0-9][a-z0-9-]*$/.test(id) && chaveValida(id) && ehObjeto(v) && ehData(v.concluidoEm)) labs.push([id, { concluidoEm: v.concluidoEm }]);
    }
  }

  return {
    formato: FORMATO,
    versao: bruto.versao,
    exportadoEm: ehData(bruto.exportadoEm) ? bruto.exportadoEm : '',
    dados: {
      desafios: Object.fromEntries(desafios),
      lidos: listaDeTextos(dados.lidos, 'lidos'),
      favoritos: listaDeTextos(dados.favoritos, 'favoritos'),
      checklists: Object.fromEntries(listas),
      labs: Object.fromEntries(labs),
    },
  };
}

/* ============ Juntar ============ */

const maisCedo = (a?: string, b?: string) => (!a ? b : !b ? a : Date.parse(a) <= Date.parse(b) ? a : b);

/** Junta dois resultados do mesmo desafio sem perder nada: melhor nota, primeira aprovação, última tentativa. */
export function juntarResultado(a: ResultadoDesafio | undefined, b: ResultadoDesafio): ResultadoDesafio {
  if (!a) return b;
  const recente = Date.parse(b.ultimaEm) > Date.parse(a.ultimaEm) ? b : a;
  const aprovadoEm = maisCedo(a.aprovadoEm, b.aprovadoEm);
  return {
    melhor: Math.max(a.melhor, b.melhor),
    ultima: recente.ultima,
    // o mesmo histórico pode estar nos dois lados; somar contaria tentativas em dobro
    tentativas: Math.max(a.tentativas, b.tentativas),
    ...(aprovadoEm ? { aprovadoEm } : {}),
    ultimaEm: recente.ultimaEm,
  };
}

const unir = (a: string[], b: string[]) => [...new Set([...a, ...b])];

const fotografia = () => JSON.stringify([resultados.get(), lidos.get(), favoritos.get(), checklists.get(), labsFeitos.get()]);

export function importarBackup(b: Backup): ResumoImportacao {
  const inicio = fotografia();
  const antes = resultados.get();
  const entradas = Object.entries(b.dados.desafios);
  let novosAprovados = 0;
  let notasMelhores = 0;
  for (const [id, r] of entradas) {
    if (r.aprovadoEm && !antes[id]?.aprovadoEm) novosAprovados++;
    if (antes[id] && r.melhor > antes[id].melhor) notasMelhores++;
  }
  resultados.set((atual) => {
    const mapa = new Map(Object.entries(atual));
    for (const [id, r] of entradas) mapa.set(id, juntarResultado(mapa.get(id), r));
    return Object.fromEntries(mapa);
  });

  const lidosAntes = lidos.get().length;
  const favsAntes = favoritos.get().length;
  lidos.set((atual) => unir(atual, b.dados.lidos));
  favoritos.set((atual) => unir(atual, b.dados.favoritos));
  checklists.set((atual) => {
    const mapa = new Map(Object.entries(atual));
    for (const [chave, idx] of Object.entries(b.dados.checklists)) {
      mapa.set(chave, [...new Set([...(mapa.get(chave) ?? []), ...idx])].sort((x, y) => x - y));
    }
    return Object.fromEntries(mapa);
  });

  const labsAntes = labsFeitos.get();
  const novosLabs = Object.keys(b.dados.labs).filter((id) => !labsAntes[id]).length;
  labsFeitos.set((atual) => {
    const mapa = new Map(Object.entries(atual));
    for (const [id, r] of Object.entries(b.dados.labs)) {
      mapa.set(id, { concluidoEm: maisCedo(mapa.get(id)?.concluidoEm, r.concluidoEm) ?? r.concluidoEm });
    }
    return Object.fromEntries(mapa);
  });

  return {
    exportadoEm: b.exportadoEm,
    aprovados: entradas.filter(([, r]) => r.aprovadoEm).length,
    novosAprovados,
    notasMelhores,
    lidos: lidos.get().length - lidosAntes,
    favoritos: favoritos.get().length - favsAntes,
    novosLabs,
    mudou: fotografia() !== inicio,
  };
}
