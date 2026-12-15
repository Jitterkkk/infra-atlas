import { parse as parseYaml } from 'yaml';

/*
 * Desafios: provas por nível que testam o que foi estudado no Atlas.
 *
 * Cada desafio é um .md em content/desafios/ com frontmatter (id, titulo, nivel...) e,
 * no corpo, um bloco ```questao por pergunta (YAML). Este arquivo lê, valida e corrige.
 * É usado pelo app e pelo `npm run check` (o Node roda este .ts direto, então nada de
 * imports relativos aqui).
 */

export interface Nivel {
  n: number;
  nome: string;
  descricao: string;
  cor: string;
}

export const NIVEIS: Nivel[] = [
  {
    n: 1,
    nome: 'Fundamentos',
    descricao: 'Os conceitos que sustentam todo o resto: IP, máscara, gateway, DNS, DHCP, portas e equipamentos.',
    cor: '#16a34a',
  },
  {
    n: 2,
    nome: 'Suporte N1',
    descricao: 'Primeiro atendimento: os comandos do dia a dia, ler a saída deles e achar onde está o problema.',
    cor: '#0891b2',
  },
  {
    n: 3,
    nome: 'Suporte N2',
    descricao: 'Sub-redes, VLAN, NAT, firewall e acesso remoto: configurar e corrigir o que o N1 escalou.',
    cor: '#4f46e5',
  },
  {
    n: 4,
    nome: 'Suporte N3',
    descricao: 'Servidores, identidade, backup, energia e monitoramento: o que segura a operação do cliente.',
    cor: '#9333ea',
  },
  {
    n: 5,
    nome: 'Projeto',
    descricao: 'Pensar como analista: diagnosticar um cliente, priorizar riscos e propor a solução do tamanho certo.',
    cor: '#d97706',
  },
];

/** Nota mínima (em %) para passar num desafio. */
export const NOTA_MINIMA = 70;
/** Questões sorteadas no treino rápido. */
export const QUESTOES_TREINO = 10;

export type TipoQuestao = 'escolha' | 'multipla' | 'ordem' | 'digitar' | 'associar';

interface Base {
  tipo: TipoQuestao;
  /** Enunciado em Markdown (aceita [[links]], `código`, listas). */
  pergunta: string;
  /** Saída de comando ou trecho de configuração para analisar (mostrado como bloco de código). */
  saida?: string;
  /** Linguagem do bloco de saída (powershell, bash, routeros, cisco, ini, texto). */
  linguagem?: string;
  /** Aparece depois de responder: por que a certa é a certa. */
  explicacao: string;
  /** Ids das páginas do Atlas para revisar se errar. */
  revisar: string[];
}

export interface QuestaoEscolha extends Base {
  tipo: 'escolha';
  certa: string;
  erradas: string[];
}
export interface QuestaoMultipla extends Base {
  tipo: 'multipla';
  certas: string[];
  erradas: string[];
}
export interface QuestaoOrdem extends Base {
  tipo: 'ordem';
  /** Na ordem certa; o app embaralha. */
  itens: string[];
}
export interface QuestaoDigitar extends Base {
  tipo: 'digitar';
  /** Respostas aceitas (sem diferença de maiúsculas, espaços extras ou crases). */
  respostas: string[];
  dica?: string;
}
export interface QuestaoAssociar extends Base {
  tipo: 'associar';
  /** Pares [esquerda, direita] certos; o app embaralha a direita. */
  pares: [string, string][];
}

export type Questao = QuestaoEscolha | QuestaoMultipla | QuestaoOrdem | QuestaoDigitar | QuestaoAssociar;

export type Resposta = string | string[] | Record<string, string>;

/** Um desafio: um arquivo de content/desafios/. */
export interface Desafio {
  id: string;
  titulo: string;
  nivel: number;
  ordem: number;
  categoria: string;
  resumo: string;
  /** Páginas do Atlas que o desafio cobra (aparece "Teste-se" nelas). */
  relacionados: string[];
  /** Texto do corpo fora dos blocos ```questao (Markdown). */
  intro: string;
  questoes: Questao[];
  caminho: string;
}

export const INSTRUCAO: Record<TipoQuestao, string> = {
  escolha: 'Escolha uma alternativa',
  multipla: 'Marque todas as corretas',
  ordem: 'Coloque na ordem certa',
  digitar: 'Digite a resposta',
  associar: 'Ligue cada item ao par certo',
};

const CAMPOS_BASE = ['tipo', 'pergunta', 'saida', 'linguagem', 'explicacao', 'revisar'];
const CAMPOS: Record<TipoQuestao, string[]> = {
  escolha: ['certa', 'erradas'],
  multipla: ['certas', 'erradas'],
  ordem: ['itens'],
  digitar: ['respostas', 'dica'],
  associar: ['pares'],
};

const texto = (v: unknown): string => (v === null || v === undefined ? '' : String(v).trim());

function listaDeTextos(v: unknown, campo: string): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new Error(`"${campo}" precisa ser uma lista (- item em cada linha)`);
  return v.map((x, i) => {
    if (x !== null && typeof x === 'object') {
      throw new Error(`"${campo}", item ${i + 1}: virou um objeto. Coloque aspas no texto (ele tem ": " no meio?)`);
    }
    const t = texto(x);
    if (!t) throw new Error(`"${campo}", item ${i + 1}: está vazio`);
    return t;
  });
}

function semRepetidos(lista: string[], campo: string) {
  const vistos = new Set<string>();
  for (const x of lista) {
    const k = normalizar(x);
    if (vistos.has(k)) throw new Error(`"${campo}": "${x}" aparece duas vezes`);
    vistos.add(k);
  }
}

/** Lê e valida o YAML de um bloco ```questao. Lança Error com mensagem em português. */
export function lerQuestao(src: string): Questao {
  const bruto = parseYaml(src) as Record<string, unknown> | null;
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) throw new Error('bloco vazio ou sem campos');
  const tipo = bruto.tipo as TipoQuestao;
  if (!CAMPOS[tipo]) throw new Error(`tipo "${texto(bruto.tipo)}" inválido (use: ${Object.keys(CAMPOS).join(', ')})`);

  const permitidos = new Set([...CAMPOS_BASE, ...CAMPOS[tipo]]);
  for (const k of Object.keys(bruto)) {
    if (!permitidos.has(k)) throw new Error(`campo "${k}" não existe em questão do tipo ${tipo} (use: ${[...permitidos].join(', ')})`);
  }

  const base = {
    pergunta: texto(bruto.pergunta),
    saida: bruto.saida === undefined ? undefined : String(bruto.saida).replace(/\s+$/, ''),
    linguagem: bruto.linguagem === undefined ? undefined : texto(bruto.linguagem),
    explicacao: texto(bruto.explicacao),
    revisar: listaDeTextos(bruto.revisar, 'revisar'),
  };
  if (!base.pergunta) throw new Error('falta "pergunta"');
  if (!base.explicacao) throw new Error('falta "explicacao" (ela ensina depois que a pessoa responde)');

  switch (tipo) {
    case 'escolha': {
      const certa = texto(bruto.certa);
      const erradas = listaDeTextos(bruto.erradas, 'erradas');
      if (!certa) throw new Error('falta "certa"');
      if (Array.isArray(bruto.certa)) throw new Error('"certa" é um texto só; para várias corretas use tipo: multipla');
      if (erradas.length < 2) throw new Error('"erradas" precisa de pelo menos 2 alternativas');
      semRepetidos([certa, ...erradas], 'alternativas');
      return { tipo, ...base, certa, erradas };
    }
    case 'multipla': {
      const certas = listaDeTextos(bruto.certas, 'certas');
      const erradas = listaDeTextos(bruto.erradas, 'erradas');
      if (certas.length < 1) throw new Error('"certas" precisa de pelo menos 1 alternativa');
      if (erradas.length < 1) throw new Error('"erradas" precisa de pelo menos 1 alternativa');
      if (certas.length + erradas.length < 3) throw new Error('use pelo menos 3 alternativas no total');
      semRepetidos([...certas, ...erradas], 'alternativas');
      return { tipo, ...base, certas, erradas };
    }
    case 'ordem': {
      const itens = listaDeTextos(bruto.itens, 'itens');
      if (itens.length < 3) throw new Error('"itens" precisa de pelo menos 3 passos');
      semRepetidos(itens, 'itens');
      return { tipo, ...base, itens };
    }
    case 'digitar': {
      const respostas = listaDeTextos(bruto.respostas, 'respostas');
      if (!respostas.length) throw new Error('"respostas" precisa de pelo menos 1 resposta aceita');
      const dica = bruto.dica === undefined ? undefined : texto(bruto.dica);
      return { tipo, ...base, respostas, dica };
    }
    case 'associar': {
      if (!Array.isArray(bruto.pares)) throw new Error('"pares" precisa ser uma lista de - [esquerda, direita]');
      const pares = bruto.pares.map((p, i): [string, string] => {
        if (!Array.isArray(p) || p.length !== 2) {
          throw new Error(`"pares", item ${i + 1}: use - [esquerda, direita] (com vírgula no texto, coloque aspas)`);
        }
        const [a, b] = [texto(p[0]), texto(p[1])];
        if (!a || !b) throw new Error(`"pares", item ${i + 1}: lado vazio`);
        return [a, b];
      });
      if (pares.length < 3) throw new Error('"pares" precisa de pelo menos 3 pares');
      semRepetidos(
        pares.map((p) => p[0]),
        'pares (lado esquerdo)',
      );
      return { tipo, ...base, pares };
    }
  }
}

export interface BlocoQuestao {
  src: string;
  /** Linha (contando de 1) onde o conteúdo do bloco começa dentro do texto. */
  linha: number;
}

const BLOCO = /^```questao[^\n]*\n([\s\S]*?)^```[ \t]*$/gm;

/** Acha os blocos ```questao no corpo, com a linha de cada um. */
export function blocosQuestao(corpo: string): BlocoQuestao[] {
  return [...corpo.matchAll(BLOCO)].map((m) => ({
    src: m[1],
    linha: corpo.slice(0, m.index).split('\n').length + 1,
  }));
}

/** O texto do corpo que não é questão (introdução do desafio). */
export function introducao(corpo: string): string {
  return corpo.replace(BLOCO, '').trim();
}

/* ============ Correção ============ */

/** Compara respostas digitadas sem ligar para maiúsculas, espaços extras, crases, aspas ou ponto final. */
export function normalizar(s: string): string {
  return s
    .normalize('NFC')
    .trim()
    .replace(/^[`'"]+|[`'"]+$/g, '')
    .replace(/[.;]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function corrigir(q: Questao, r: Resposta | undefined): boolean {
  if (r === undefined) return false;
  switch (q.tipo) {
    case 'escolha':
      return r === q.certa;
    case 'multipla': {
      const marcadas = new Set(r as string[]);
      return marcadas.size === q.certas.length && q.certas.every((c) => marcadas.has(c));
    }
    case 'ordem': {
      const lista = r as string[];
      return lista.length === q.itens.length && q.itens.every((x, i) => lista[i] === x);
    }
    case 'digitar': {
      const dada = normalizar(r as string);
      return q.respostas.some((x) => normalizar(x) === dada);
    }
    case 'associar': {
      const mapa = r as Record<string, string>;
      return q.pares.every(([a, b]) => mapa[a] === b);
    }
  }
}

/** Embaralha sem mexer na lista original. */
export function embaralhar<T>(lista: T[]): T[] {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Embaralha garantindo que não saia na ordem original (senão a questão de ordem vem respondida). */
export function embaralharDiferente<T>(lista: T[]): T[] {
  if (lista.length < 2) return [...lista];
  let a = embaralhar(lista);
  while (a.every((x, i) => x === lista[i])) a = embaralhar(lista);
  return a;
}

export function nota(acertos: number, total: number): number {
  return total ? Math.round((acertos / total) * 100) : 0;
}
