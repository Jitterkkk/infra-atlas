import { Marked, type Token, type Tokens } from 'marked';
import DOMPurify from 'dompurify';
import { hrefDe, porId } from './content';
import {
  lerAnatomia,
  lerCamadas,
  lerCena,
  lerFluxo,
  lerHardware,
  lerMedidores,
  type Anatomia,
  type Camadas,
  type Cena,
  type Fluxo,
  type Hardware,
  type Medidores,
} from './visuais';

export function slug(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Caixas de destaque: > [!DICA], > [!ATENCAO], > [!PERIGO], > [!INFO], > [!NOTA],
 * > [!ANALOGIA] (comparação com o dia a dia), > [!SITUACAO] (caso real de campo), > [!EXEMPLO]
 */
const ALERTAS: Record<string, string> = {
  DICA: 'Dica',
  ATENCAO: 'Atenção',
  PERIGO: 'Cuidado',
  INFO: 'Info',
  NOTA: 'Nota',
  ANALOGIA: 'Pense assim',
  SITUACAO: 'Situação real',
  EXEMPLO: 'Exemplo',
};

const md = new Marked({ gfm: true });

const inline = (s: string) => md.parseInline(s) as string;

function htmlAnatomia(a: Anatomia): string {
  const cor = new Map(a.grupos.map((g, i) => [g.id, i % 8]));
  const nome = new Map(a.grupos.map((g) => [g.id, g.nome]));
  const linhas = a.linhas
    .map((l) => {
      const partes = l.partes
        .map((p) =>
          p.grupo
            ? `<span class="anat-seg g${cor.get(p.grupo)}"><span class="anat-txt">${esc(p.texto)}</span>` +
              `<span class="anat-nome">${esc(nome.get(p.grupo) ?? '')}</span></span>`
            : `<span class="anat-sep">${esc(p.texto)}</span>`,
        )
        .join('');
      return `<div class="anat-linha">${l.rotulo ? `<span class="anat-rotulo">${esc(l.rotulo)}</span>` : ''}<span class="anat-valor">${partes}</span></div>`;
    })
    .join('');
  const legenda = a.grupos
    .filter((g) => g.nota)
    .map((g) => `<div class="anat-leg g${cor.get(g.id)}"><strong>${esc(g.nome)}</strong><span>${inline(g.nota!)}</span></div>`)
    .join('');
  // linhas compridas (saídas de comando) ganham fonte menor para não quebrar
  const maior = Math.max(...a.linhas.map((l) => l.partes.reduce((n, p) => n + p.texto.length, 0)));
  const tamanho = maior > 58 ? ' anat-pequena' : maior > 40 ? ' anat-media' : '';
  return (
    `<figure class="visual anatomia${tamanho}">${a.titulo ? `<figcaption class="visual-titulo">${inline(a.titulo)}</figcaption>` : ''}` +
    `<div class="anat-linhas">${linhas}</div>${legenda ? `<div class="anat-legenda">${legenda}</div>` : ''}` +
    `${a.rodape ? `<p class="visual-rodape">${inline(a.rodape)}</p>` : ''}</figure>\n`
  );
}

function htmlCamadas(c: Camadas): string {
  const pilha = c.camadas
    .map(
      (k, i) =>
        `<div class="cam g${i % 8}"><div class="cam-nome">${inline(k.nome)}${k.tag ? `<span class="cam-tag">${esc(k.tag)}</span>` : ''}</div>` +
        `<div class="cam-corpo">${k.itens.length ? `<div class="cam-itens">${k.itens.map((x) => `<span class="cam-item">${inline(x)}</span>`).join('')}</div>` : ''}` +
        `${k.nota ? `<div class="cam-nota">${inline(k.nota)}</div>` : ''}</div></div>`,
    )
    .join('');
  return (
    `<figure class="visual camadas">${c.titulo ? `<figcaption class="visual-titulo">${inline(c.titulo)}</figcaption>` : ''}` +
    `<div class="cam-pilha">${pilha}</div>${c.rodape ? `<p class="visual-rodape">${inline(c.rodape)}</p>` : ''}</figure>\n`
  );
}

function htmlCena(c: Cena): string {
  // o texto de cada passo vai dentro de um atributo, então é sanitizado aqui mesmo
  for (const p of c.passos) p.html = DOMPurify.sanitize(inline(p.texto));
  const titulo = c.titulo ? DOMPurify.sanitize(inline(c.titulo)) : undefined;
  return `<div class="cena-raiz" data-cena="${esc(JSON.stringify({ ...c, titulo }))}"></div>\n`;
}

// Blocos interativos: o markdown deixa um <div class="visual-raiz" data-tipo data-visual> e o React
// (components/Conteudo.tsx) monta o componente ali dentro. Os textos vão num atributo, então são
// convertidos e sanitizados aqui mesmo.
const linha = (s?: string) => (s ? DOMPurify.sanitize(inline(s)) : undefined);
const bloco = (s?: string) => (s ? DOMPurify.sanitize(md.parse(s) as string) : undefined);
const raiz = (tipo: string, dados: unknown) =>
  `<div class="visual-raiz ${tipo}-raiz" data-tipo="${tipo}" data-visual="${esc(JSON.stringify(dados))}"></div>\n`;

function htmlFluxo(f: Fluxo): string {
  for (const n of f.nos) {
    n.html = { pergunta: linha(n.pergunta), dica: bloco(n.dica), fim: bloco(n.fim) };
    for (const o of n.opcoes) o.html = linha(o.texto);
  }
  return raiz('fluxo', { ...f, titulo: linha(f.titulo) });
}

function htmlHardware(h: Hardware): string {
  for (const p of h.pecas) p.html = bloco(p.texto);
  return raiz('hardware', { ...h, titulo: linha(h.titulo), rodape: linha(h.rodape) });
}

function htmlMedidores(m: Medidores): string {
  for (const c of m.cenarios) c.html = bloco(c.nota);
  return raiz('medidores', { ...m, titulo: linha(m.titulo) });
}

function htmlVisual(tipo: string, src: string): string | null {
  try {
    if (tipo === 'cena') return htmlCena(lerCena(src));
    if (tipo === 'anatomia') return htmlAnatomia(lerAnatomia(src));
    if (tipo === 'camadas') return htmlCamadas(lerCamadas(src));
    if (tipo === 'fluxo') return htmlFluxo(lerFluxo(src));
    if (tipo === 'hardware') return htmlHardware(lerHardware(src));
    if (tipo === 'medidores') return htmlMedidores(lerMedidores(src));
  } catch (e) {
    return `<div class="visual-erro"><strong>Erro no bloco ${esc(tipo)}:</strong> ${esc((e as Error).message)}</div>\n`;
  }
  return null;
}

md.use({
  extensions: [
    {
      name: 'wikilink',
      level: 'inline',
      start(src: string) {
        const i = src.indexOf('[[');
        return i < 0 ? undefined : i;
      },
      tokenizer(src: string) {
        const m = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(src);
        if (!m) return undefined;
        return { type: 'wikilink', raw: m[0], alvo: m[1].trim(), texto: m[2]?.trim() };
      },
      renderer(token) {
        const alvo = token.alvo as string;
        const e = porId.get(alvo);
        const texto = esc((token.texto as string | undefined) ?? e?.titulo ?? alvo);
        if (!e) {
          return `<span class="wikilink quebrado" title="Ainda não existe uma página para: ${esc(alvo)}">${texto}</span>`;
        }
        return `<a class="wikilink" href="${hrefDe(e)}" data-id="${esc(alvo)}">${texto}</a>`;
      },
    },
  ],
  renderer: {
    heading({ tokens, depth, text }: Tokens.Heading) {
      return `<h${depth} id="${slug(text)}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
    },
    code({ text, lang }: Tokens.Code) {
      const l = (lang ?? '').trim();
      const visual = htmlVisual(l, text);
      if (visual) return visual;
      return (
        `<div class="codeblock"><div class="codeblock-bar"><span>${esc(l || 'texto')}</span>` +
        `<button type="button" class="copiar">Copiar</button></div>` +
        `<pre><code>${esc(text)}</code></pre></div>\n`
      );
    },
    blockquote({ tokens }: Tokens.Blockquote) {
      const inner = this.parser.parse(tokens);
      const m = /^<p>\[!([A-Za-z]+)\]\s*/.exec(inner);
      const tipo = m?.[1].toUpperCase();
      if (m && tipo && ALERTAS[tipo]) {
        const corpo = inner.replace(m[0], '<p>').replace(/<p>\s*<\/p>/, '');
        return `<div class="callout callout-${tipo.toLowerCase()}"><div class="callout-titulo">${ALERTAS[tipo]}</div>${corpo}</div>\n`;
      }
      return `<blockquote>${inner}</blockquote>\n`;
    },
    link({ href, title, tokens }: Tokens.Link) {
      const externo = /^https?:\/\//.test(href);
      return (
        `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ''}` +
        `${externo ? ' target="_blank" rel="noopener noreferrer"' : ''}>${this.parser.parseInline(tokens)}</a>`
      );
    },
    checkbox({ checked }: Tokens.Checkbox) {
      return `<input type="checkbox" class="chk"${checked ? ' checked' : ''}> `;
    },
  },
});

function limpar(html: string): string {
  const seguro = DOMPurify.sanitize(html, { ADD_ATTR: ['target'] });
  return seguro.replace(/<table>/g, '<div class="tabela"><table>').replace(/<\/table>/g, '</table></div>');
}

export interface Secao {
  id: string;
  titulo: string;
  tituloHtml: string;
  html: string;
}

export interface Renderizado {
  intro: string;
  secoes: Secao[];
}

const cache = new Map<string, Renderizado>();

/** Renderiza o corpo e separa em seções pelos títulos "## ". */
export function renderizar(chave: string, corpo: string): Renderizado {
  const emCache = cache.get(chave);
  if (emCache) return emCache;

  const tokens = md.lexer(corpo);
  const grupos: { titulo?: string; tokens: Token[] }[] = [{ tokens: [] }];
  for (const t of tokens) {
    if (t.type === 'heading' && (t as Tokens.Heading).depth === 2) {
      grupos.push({ titulo: (t as Tokens.Heading).text, tokens: [] });
    } else {
      grupos[grupos.length - 1].tokens.push(t);
    }
  }
  const html = (ts: Token[]) => limpar(md.parser(ts));
  const [primeiro, ...resto] = grupos;
  const resultado: Renderizado = {
    intro: html(primeiro.tokens),
    secoes: resto.map((g) => ({
      id: slug(g.titulo!),
      titulo: g.titulo!.replace(/[*_`]/g, ''),
      tituloHtml: limpar(md.parseInline(g.titulo!) as string),
      html: html(g.tokens),
    })),
  };
  cache.set(chave, resultado);
  return resultado;
}

export function renderizarSimples(texto: string): string {
  return limpar(md.parse(texto) as string);
}

/** Uma linha de Markdown (sem parágrafo em volta): alternativas, itens e pares dos desafios. */
export function renderizarLinha(texto: string): string {
  return limpar(md.parseInline(texto) as string);
}
