/*
 * Blocos visuais escritos dentro do Markdown, em YAML:
 *
 *   ```cena       cena animada passo a passo (equipamentos, cabos e pacotes andando)
 *   ```anatomia   um valor "desmontado" em partes coloridas (MAC, IP, máscara, prompt...)
 *   ```camadas    uma pilha de camadas (OSI, virtualização, nuvem...)
 *   ```fluxo      árvore de decisão: perguntas com respostas clicáveis até a solução
 *   ```hardware   desenho de um equipamento (frente e traseira) com peças clicáveis e LEDs
 *   ```medidores  mostradores (CPU, memória, disco, rede) comparando cenários
 *
 * Este arquivo só lê e valida. Ele é usado pelo app (src/lib/markdown.ts) e também
 * pelo `npm run check` (o Node roda TypeScript direto), então precisa ficar sem
 * imports relativos e só com sintaxe de tipos que dá para apagar.
 */
import { parse } from 'yaml';

export const BLOCOS_VISUAIS = ['cena', 'anatomia', 'camadas', 'fluxo', 'hardware', 'medidores'] as const;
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

export const TIPOS_FIM = ['ok', 'alerta', 'erro', 'info'] as const;
export type TipoFim = (typeof TIPOS_FIM)[number];

export interface OpcaoFluxo {
  texto: string;
  /** HTML já sanitizado (preenchido pelo markdown.ts) */
  html?: string;
  vai: string;
}

export interface NoFluxo {
  id: string;
  /** Nó de pergunta: tem pergunta e opções. Nó final: tem "fim". */
  pergunta?: string;
  dica?: string;
  fim?: string;
  tipo: TipoFim;
  icone?: TipoEquipamento;
  opcoes: OpcaoFluxo[];
  html?: { pergunta?: string; dica?: string; fim?: string };
}

export interface Fluxo {
  titulo?: string;
  inicio: string;
  nos: NoFluxo[];
}

export const VISTAS_HARDWARE = ['frente', 'traseira', 'ambas'] as const;
export type VistaHardware = (typeof VISTAS_HARDWARE)[number];

export interface PecaHardware {
  id: string;
  nome: string;
  vista: 'frente' | 'traseira';
  texto: string;
  /** HTML já sanitizado do texto (preenchido pelo markdown.ts) */
  html?: string;
}

export interface Hardware {
  titulo?: string;
  modelo: 'servidor';
  vista: VistaHardware;
  destaque: string[];
  falha: string[];
  tour: string[];
  pecas: PecaHardware[];
  rodape?: string;
}

export interface Medidor {
  nome: string;
  unidade: string;
  max: number;
  atencao?: number;
  critico?: number;
}

export interface CenarioMedidores {
  nome: string;
  valores: number[];
  nota?: string;
  html?: string;
}

export interface Medidores {
  titulo?: string;
  medidores: Medidor[];
  cenarios: CenarioMedidores[];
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

function semCamposExtras(o: Obj, permitidos: string[], onde: string) {
  for (const k of Object.keys(o)) {
    if (!permitidos.includes(k)) throw new Error(`${onde}: campo "${k}" não existe (use: ${permitidos.join(', ')})`);
  }
}

function numero(v: unknown, onde: string): number {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.'));
  if (!Number.isFinite(n)) throw new Error(`${onde}: "${texto(v)}" não é um número`);
  return n;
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

// ---------------------------------------------------------------- fluxo

const ID_NO = /^[a-z][\w-]*$/;

/** Lê um bloco ```fluxo (árvore de decisão). */
export function lerFluxo(src: string): Fluxo {
  const d = yaml(src);
  semCamposExtras(d, ['titulo', 'inicio', 'nos'], 'fluxo');
  if (!d.nos || typeof d.nos !== 'object' || Array.isArray(d.nos)) {
    throw new Error('"nos" precisa ser um conjunto de nós, cada um com um id: "id:" e embaixo "pergunta:" ou "fim:"');
  }
  const brutos = Object.entries(d.nos as Obj);
  if (!brutos.length) throw new Error('o fluxo precisa de pelo menos um nó em "nos"');
  const ids = new Set(brutos.map(([id]) => id));

  const nos: NoFluxo[] = brutos.map(([id, bruto]) => {
    const onde = `nó "${id}"`;
    if (!ID_NO.test(id)) throw new Error(`${onde}: o id só pode ter letras minúsculas, números, _ e -`);
    if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) throw new Error(`${onde}: precisa de "pergunta:" ou "fim:"`);
    const n = bruto as Obj;
    semCamposExtras(n, ['pergunta', 'dica', 'opcoes', 'fim', 'tipo', 'icone'], onde);
    const pergunta = textoOpc(n.pergunta);
    const fim = textoOpc(n.fim);
    if (pergunta && fim) throw new Error(`${onde}: use "pergunta" ou "fim", não os dois`);
    if (!pergunta && !fim) throw new Error(`${onde}: falta "pergunta" (com opções) ou "fim" (a conclusão)`);

    const icone = textoOpc(n.icone);
    if (icone && !(TIPOS_EQUIPAMENTO as readonly string[]).includes(icone)) {
      throw new Error(`${onde}: ícone "${icone}" não existe (use: ${TIPOS_EQUIPAMENTO.join(', ')})`);
    }
    const tipo = (textoOpc(n.tipo) ?? 'info') as TipoFim;
    if (!TIPOS_FIM.includes(tipo)) throw new Error(`${onde}: tipo "${tipo}" (use: ${TIPOS_FIM.join(', ')})`);

    const opcoes: OpcaoFluxo[] = listaDeTextos(n.opcoes, `${onde}.opcoes`).map((o, k) => {
      const i = o.lastIndexOf('->');
      if (i < 0) throw new Error(`${onde}, opção ${k + 1}: escreva "texto da resposta -> id do próximo nó"`);
      const textoOpcao = o.slice(0, i).trim();
      const vai = o.slice(i + 2).trim();
      if (!textoOpcao) throw new Error(`${onde}, opção ${k + 1}: falta o texto antes de "->"`);
      if (!ids.has(vai)) throw new Error(`${onde}, opção ${k + 1}: o nó "${vai}" não existe`);
      if (vai === id) throw new Error(`${onde}, opção ${k + 1}: a opção aponta para o próprio nó`);
      return { texto: textoOpcao, vai };
    });
    if (pergunta && !opcoes.length) throw new Error(`${onde}: pergunta sem "opcoes"`);
    if (fim && opcoes.length) throw new Error(`${onde}: um nó de "fim" não tem opções`);
    return { id, pergunta, dica: textoOpc(n.dica), fim, tipo, icone: icone as TipoEquipamento | undefined, opcoes };
  });

  const inicio = textoOpc(d.inicio) ?? nos[0].id;
  if (!ids.has(inicio)) throw new Error(`"inicio" aponta para "${inicio}", que não existe`);

  // todo nó precisa ser alcançável a partir do início
  const porId = new Map(nos.map((n) => [n.id, n]));
  const vistos = new Set<string>();
  const fila = [inicio];
  while (fila.length) {
    const atual = fila.shift()!;
    if (vistos.has(atual)) continue;
    vistos.add(atual);
    for (const o of porId.get(atual)!.opcoes) fila.push(o.vai);
  }
  const soltos = nos.filter((n) => !vistos.has(n.id)).map((n) => n.id);
  if (soltos.length) throw new Error(`nenhuma opção leva aos nós: ${soltos.join(', ')}`);
  if (!nos.some((n) => n.fim)) throw new Error('o fluxo precisa de pelo menos um nó de "fim"');

  return { titulo: textoOpc(d.titulo), inicio, nos };
}

// ---------------------------------------------------------------- hardware

/** Peças do desenho de servidor de rack, com a explicação padrão (Markdown). */
export const PECAS_SERVIDOR: PecaHardware[] = [
  {
    id: 'painel',
    nome: 'Painel de status',
    vista: 'frente',
    texto: 'LEDs e um visor que mostra o nome do servidor, o IP da iDRAC e mensagens de erro. LED ou visor **âmbar** quer dizer que algo pede atenção: veja o log de hardware na [[idrac-ilo|iDRAC/iLO]].',
  },
  {
    id: 'botao',
    nome: 'Botão liga/desliga',
    vista: 'frente',
    texto: 'Um toque pede ao sistema para **desligar com segurança**. Segurar por 4 segundos desliga **à força**, como tirar da tomada: só em último caso, porque pode corromper dados.',
  },
  {
    id: 'discos',
    nome: 'Discos hot-swap',
    vista: 'frente',
    texto: 'Cada gaveta tem um disco que pode ser trocado **com o servidor ligado**. Juntos, eles formam o [[raid|RAID]]. Cada gaveta tem dois LEDs: **atividade** (pisca verde quando lê ou grava) e **estado** (verde fixo = ok; **âmbar piscando = disco com falha**).',
  },
  {
    id: 'etiqueta',
    nome: 'Etiqueta de serviço',
    vista: 'frente',
    texto: 'Uma plaquinha que puxa para fora, com o número de série (*service tag*) e, nos modelos novos, a senha inicial da iDRAC. É o número que se informa ao fabricante para acionar a **garantia**.',
  },
  {
    id: 'usb-frente',
    nome: 'USB e vídeo da frente',
    vista: 'frente',
    texto: 'Para ligar teclado e monitor quando alguém vai até o servidor. É o acesso **presencial**, o último recurso quando nem a iDRAC responde.',
  },
  {
    id: 'slots',
    nome: 'Slots de expansão (PCIe)',
    vista: 'traseira',
    texto: 'Lugar para placas extras: rede de 10 Gb, fibra, controladora de discos. As placas instaladas aparecem no inventário da iDRAC.',
  },
  {
    id: 'video',
    nome: 'Vídeo (VGA)',
    vista: 'traseira',
    texto: 'Para um monitor ligado direto no servidor. À distância, quem faz esse papel é o **console virtual** da [[idrac-ilo|iDRAC/iLO]].',
  },
  {
    id: 'usb',
    nome: 'USB traseiro',
    vista: 'traseira',
    texto: 'Teclado, pendrive de instalação e o cabo do [[nobreak]]: é por ele que o nobreak avisa o servidor que está na bateria e manda desligar com segurança.',
  },
  {
    id: 'idrac',
    nome: 'Porta de gerência (iDRAC/iLO)',
    vista: 'traseira',
    texto: 'Porta de rede **separada**, do computadorzinho de gerência. Vai na VLAN de gerência e funciona **mesmo com o servidor desligado ou travado**: dá para ver a tela, ligar e desligar à distância. Ver [[idrac-ilo]].',
  },
  {
    id: 'rede',
    nome: 'Placas de rede',
    vista: 'traseira',
    texto: 'Normalmente de 2 a 4 portas. Duas portas ligadas em **switches diferentes** (*teaming*) fazem um cabo ou um switch com defeito não derrubar o servidor. LED verde aceso = link; piscando = tráfego.',
  },
  {
    id: 'fontes',
    nome: 'Fontes redundantes',
    vista: 'traseira',
    texto: 'Duas fontes, e **cada uma sozinha dá conta do servidor**. Ligue cada uma num [[nobreak]] ou circuito diferente: assim a queda de um não desliga o servidor. Trocam com ele ligado. LED âmbar = fonte com defeito ou sem energia.',
  },
];

const FALHA_HARDWARE = /^(disco-[0-7]|fonte-[12])$/;

/** Lê um bloco ```hardware (por enquanto, um servidor de rack 2U). */
export function lerHardware(src: string): Hardware {
  const d = yaml(src);
  semCamposExtras(d, ['titulo', 'modelo', 'vista', 'destaque', 'falha', 'tour', 'notas', 'rodape'], 'hardware');
  const modelo = textoOpc(d.modelo) ?? 'servidor';
  if (modelo !== 'servidor') throw new Error(`modelo "${modelo}" não existe (use: servidor)`);
  const vista = (textoOpc(d.vista) ?? 'ambas') as VistaHardware;
  if (!VISTAS_HARDWARE.includes(vista)) throw new Error(`vista "${vista}" (use: ${VISTAS_HARDWARE.join(', ')})`);

  const visiveis = PECAS_SERVIDOR.filter((p) => vista === 'ambas' || p.vista === vista);
  const idsVisiveis = new Set(visiveis.map((p) => p.id));
  const conferir = (lista: string[], campo: string) => {
    for (const id of lista) {
      if (!PECAS_SERVIDOR.some((p) => p.id === id)) {
        throw new Error(`${campo}: a peça "${id}" não existe (use: ${PECAS_SERVIDOR.map((p) => p.id).join(', ')})`);
      }
      if (!idsVisiveis.has(id)) throw new Error(`${campo}: a peça "${id}" não aparece na vista "${vista}"`);
    }
  };

  const destaque = listaDeTextos(d.destaque, 'destaque');
  conferir(destaque, 'destaque');
  const tour = listaDeTextos(d.tour, 'tour');
  conferir(tour, 'tour');

  const falha = listaDeTextos(d.falha, 'falha');
  for (const f of falha) {
    if (!FALHA_HARDWARE.test(f)) throw new Error(`falha: "${f}" (use disco-0 a disco-7, fonte-1 ou fonte-2)`);
    const lado = f.startsWith('disco') ? 'frente' : 'traseira';
    if (vista !== 'ambas' && vista !== lado) throw new Error(`falha: "${f}" fica na ${lado}, que não aparece na vista "${vista}"`);
  }

  const notas = new Map<string, string>();
  if (d.notas !== undefined && d.notas !== null) {
    if (typeof d.notas !== 'object' || Array.isArray(d.notas)) throw new Error('"notas" precisa ser no formato "peça: texto"');
    for (const [id, v] of Object.entries(d.notas as Obj)) {
      conferir([id], 'notas');
      notas.set(id, texto(v));
    }
  }

  const pecas = visiveis.map((p) => (notas.has(p.id) ? { ...p, texto: `${notas.get(p.id)}\n\n${p.texto}` } : { ...p }));
  return { titulo: textoOpc(d.titulo), modelo: 'servidor', vista, destaque, falha, tour: tour.length ? tour : pecas.map((p) => p.id), pecas, rodape: textoOpc(d.rodape) };
}

// ---------------------------------------------------------------- medidores

/** Os quatro recursos de um servidor, usados quando o bloco não define "medidores". */
export const MEDIDORES_PADRAO: Medidor[] = [
  { nome: 'CPU', unidade: '%', max: 100, atencao: 70, critico: 90 },
  { nome: 'Memória', unidade: '%', max: 100, atencao: 85, critico: 95 },
  { nome: 'Disco', unidade: 'ms', max: 100, atencao: 20, critico: 50 },
  { nome: 'Rede', unidade: '%', max: 100, atencao: 70, critico: 90 },
];

/** Lê um bloco ```medidores (mostradores comparando cenários). */
export function lerMedidores(src: string): Medidores {
  const d = yaml(src);
  semCamposExtras(d, ['titulo', 'medidores', 'cenarios'], 'medidores');

  const medidores: Medidor[] =
    d.medidores === undefined || d.medidores === null
      ? MEDIDORES_PADRAO
      : listaDeObjetos(d.medidores, 'medidores').map((bruto, i) => {
          const onde = `medidor ${i + 1}`;
          const m = (bruto ?? {}) as Obj;
          if (typeof bruto !== 'object' || Array.isArray(bruto)) throw new Error(`${onde}: use "nome:", "unidade:", "max:"`);
          semCamposExtras(m, ['nome', 'unidade', 'max', 'atencao', 'critico'], onde);
          const nome = texto(m.nome);
          if (!nome) throw new Error(`${onde}: falta "nome"`);
          const max = m.max === undefined ? 100 : numero(m.max, `${nome}.max`);
          if (max <= 0) throw new Error(`${nome}: "max" precisa ser maior que zero`);
          const atencao = m.atencao === undefined ? undefined : numero(m.atencao, `${nome}.atencao`);
          const critico = m.critico === undefined ? undefined : numero(m.critico, `${nome}.critico`);
          if (atencao !== undefined && critico !== undefined && atencao >= critico) {
            throw new Error(`${nome}: "atencao" (${atencao}) precisa ser menor que "critico" (${critico})`);
          }
          return { nome, unidade: texto(m.unidade), max, atencao, critico };
        });
  if (!medidores.length) throw new Error('"medidores" está vazio');
  if (medidores.length > 6) throw new Error('use no máximo 6 medidores');
  const nomes = medidores.map((m) => m.nome);
  if (new Set(nomes).size !== nomes.length) throw new Error('há medidores com o mesmo nome');

  const cenarios: CenarioMedidores[] = listaDeObjetos(d.cenarios, 'cenarios').map((bruto, i) => {
    const onde = `cenário ${i + 1}`;
    if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) throw new Error(`${onde}: use "nome:", "valores:" e "nota:"`);
    const c = bruto as Obj;
    semCamposExtras(c, ['nome', 'valores', 'nota'], onde);
    const nome = texto(c.nome);
    if (!nome) throw new Error(`${onde}: falta "nome"`);
    if (!c.valores || typeof c.valores !== 'object' || Array.isArray(c.valores)) {
      throw new Error(`${onde}: "valores" precisa ser no formato {${nomes.map((n) => `${n}: 0`).join(', ')}}`);
    }
    const v = c.valores as Obj;
    for (const k of Object.keys(v)) {
      if (!nomes.includes(k)) throw new Error(`${onde}: "${k}" não é um medidor (use: ${nomes.join(', ')})`);
    }
    const valores = nomes.map((n) => {
      if (v[n] === undefined) throw new Error(`${onde}: falta o valor de "${n}"`);
      const x = numero(v[n], `${onde}.${n}`);
      if (x < 0) throw new Error(`${onde}: "${n}" não pode ser negativo`);
      return x;
    });
    return { nome, valores, nota: textoOpc(c.nota) };
  });
  if (!cenarios.length) throw new Error('o bloco precisa de "cenarios"');
  if (cenarios.length > 5) throw new Error('use no máximo 5 cenários');

  return { titulo: textoOpc(d.titulo), medidores, cenarios };
}

// ---------------------------------------------------------------- busca

const CAMPOS_DE_TEXTO = new Set(['titulo', 'texto', 'nome', 'nota', 'rodape', 'rotulo', 'linhas', 'itens', 'tag', 'grupos', 'pergunta', 'dica', 'fim', 'opcoes', 'notas']);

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
      if (valeTexto) saida.push(String(v).replace(SEGMENTO, '$2').replace(/\s*->\s*[\w-]+\s*$/, ''));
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
  return corpo.replace(/^```(cena|anatomia|camadas|fluxo|hardware|medidores)[^\n]*\n([\s\S]*?)^```/gm, (_, _tipo, src: string) => textoDoVisual(src));
}
