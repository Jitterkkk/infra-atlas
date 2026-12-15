import { Marked, type Token, type Tokens } from 'marked';
import DOMPurify from 'dompurify';
import { hrefDe, porId } from './content';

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

/** Caixas de destaque: > [!DICA], > [!ATENCAO], > [!PERIGO], > [!INFO], > [!NOTA] */
const ALERTAS: Record<string, string> = {
  DICA: 'Dica',
  ATENCAO: 'Atenção',
  PERIGO: 'Cuidado',
  INFO: 'Info',
  NOTA: 'Nota',
};

const md = new Marked({ gfm: true });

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
