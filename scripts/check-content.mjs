#!/usr/bin/env node
/**
 * Valida a base antes de cada commit/build:
 *  - frontmatter completo e válido, id igual ao nome do arquivo, ids únicos
 *  - categoria e tipo existentes
 *  - "relacionados" e "itens" apontando para páginas que existem
 *  - links [[...]] para páginas que ainda não existem (aviso)
 *  - possíveis senhas/tokens escritos no texto (erro)
 *  - blocos visuais (```cena, ```anatomia, ```camadas) com YAML ou referências erradas (erro)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
// o mesmo leitor que o app usa (o Node roda o TypeScript direto)
import { lerAnatomia, lerCamadas, lerCena } from '../src/lib/visuais.ts';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const pasta = join(raiz, 'content');
const categorias = new Set(JSON.parse(readFileSync(join(pasta, 'categorias.json'), 'utf8')).map((c) => c.id));
const TIPOS = new Set(['termo', 'procedimento', 'modulo', 'cliente']);
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const WIKILINK = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
const SEGREDO = /\b(senha|password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key)\b\s*([:=])\s*["']?([^\s"'<>`]+)/gi;
const MARCADOR = /^(\*+|x+|\.{3}|[A-Z0-9_]+|\$\{?[A-Za-z_]+\}?)$/;
const VISUAL = /^```(cena|anatomia|camadas)[^\n]*\n([\s\S]*?)^```/gm;
const LEITORES = { cena: lerCena, anatomia: lerAnatomia, camadas: lerCamadas };

const erros = [];
const avisos = [];
const paginas = new Map();
let totalVisuais = 0;

const rel = (f) => relative(raiz, f).replaceAll('\\', '/');

const arquivos = readdirSync(pasta, { recursive: true })
  .map(String)
  .filter((f) => f.endsWith('.md'))
  .map((f) => join(pasta, f));

for (const arquivo of arquivos) {
  const nome = rel(arquivo);
  const texto = readFileSync(arquivo, 'utf8');
  const local = nome.includes('/_local/');
  const m = FRONTMATTER.exec(texto);
  if (!m) {
    erros.push(`${nome}: sem frontmatter (bloco entre --- no topo do arquivo)`);
    continue;
  }
  let fm;
  try {
    fm = parse(m[1]) ?? {};
  } catch (e) {
    erros.push(`${nome}: frontmatter com YAML inválido: ${e.message.split('\n')[0]}`);
    continue;
  }
  const esperado = basename(arquivo, '.md');
  const id = String(fm.id ?? '');
  if (!id) erros.push(`${nome}: falta "id"`);
  else if (id !== esperado) erros.push(`${nome}: id "${id}" diferente do nome do arquivo "${esperado}"`);
  if (!fm.titulo) erros.push(`${nome}: falta "titulo"`);
  if (!TIPOS.has(fm.tipo)) erros.push(`${nome}: tipo "${fm.tipo}" inválido (use: ${[...TIPOS].join(', ')})`);
  if (!categorias.has(fm.categoria)) erros.push(`${nome}: categoria "${fm.categoria}" não existe em content/categorias.json`);
  if (!fm.resumo) avisos.push(`${nome}: sem "resumo" (aparece na busca e nas prévias)`);
  for (const campo of ['relacionados', 'itens', 'tags', 'sinonimos']) {
    if (fm[campo] !== undefined && fm[campo] !== null && !Array.isArray(fm[campo])) {
      erros.push(`${nome}: "${campo}" precisa ser uma lista, ex.: [a, b]`);
    }
  }
  if (fm.tipo === 'modulo' && !(fm.itens ?? []).length) erros.push(`${nome}: módulo sem "itens"`);
  if (paginas.has(id)) erros.push(`${nome}: id "${id}" repetido (também em ${paginas.get(id).nome})`);

  // possíveis segredos escritos no texto
  texto.split(/\r?\n/).forEach((linha, i) => {
    for (const s of linha.matchAll(SEGREDO)) {
      const valor = s[3].replace(/^[*_]+|[*_.,;:)]+$/g, '');
      if (valor.length < 4 || MARCADOR.test(valor)) continue;
      if (s[2] === '=' || /[\d\W_]/.test(valor)) {
        erros.push(`${nome}:${i + 1}: parece uma senha/token ("${s[1]}${s[2]}${valor.slice(0, 3)}…"). Use um marcador como <SENHA> e guarde o valor no cofre.`);
      }
    }
  });

  // blocos visuais
  let visuais = 0;
  for (const b of texto.matchAll(VISUAL)) {
    visuais++;
    try {
      LEITORES[b[1]](b[2]);
    } catch (e) {
      // linha do erro no arquivo: início do bloco + linha apontada pelo YAML (se houver)
      const inicio = texto.slice(0, b.index).split('\n').length;
      const noYaml = /at line (\d+)/.exec(e.message);
      const linha = noYaml ? inicio + Number(noYaml[1]) : inicio;
      erros.push(`${nome}:${linha}: bloco ${b[1]}: ${e.message.split('\n')[0]}`);
    }
  }
  totalVisuais += visuais;

  paginas.set(id, {
    nome,
    local,
    tipo: fm.tipo,
    relacionados: fm.relacionados ?? [],
    itens: fm.itens ?? [],
    links: [...new Set([...m[2].matchAll(WIKILINK)].map((x) => x[1].trim()))],
  });
}

let ligacoes = 0;
for (const [id, p] of paginas) {
  for (const alvo of p.relacionados) {
    if (!paginas.has(alvo)) erros.push(`${p.nome}: "relacionados" aponta para "${alvo}", que não existe`);
    else ligacoes++;
  }
  for (const alvo of p.itens) {
    if (!paginas.has(alvo)) erros.push(`${p.nome}: módulo inclui "${alvo}", que não existe`);
  }
  for (const alvo of p.links) {
    if (!paginas.has(alvo)) avisos.push(`${p.nome}: link [[${alvo}]] para página que ainda não existe`);
    else ligacoes++;
  }
  if (!p.local) {
    for (const alvo of [...p.relacionados, ...p.itens, ...p.links]) {
      if (paginas.get(alvo)?.local) avisos.push(`${p.nome}: aponta para "${alvo}", que é local (não vai para o GitHub)`);
    }
  }
  if (id && p.tipo !== 'modulo' && !p.relacionados.length && !p.links.length) {
    avisos.push(`${p.nome}: página sem nenhuma ligação com outras`);
  }
}

for (const a of avisos) console.warn(`AVISO  ${a}`);
for (const e of erros) console.error(`ERRO   ${e}`);

const locais = [...paginas.values()].filter((p) => p.local).length;
console.log(
  `\n${paginas.size} páginas (${locais} locais), ${ligacoes} ligações, ${totalVisuais} exemplos visuais, ${erros.length} erro(s), ${avisos.length} aviso(s).`,
);
if (erros.length) {
  console.error('Corrija os erros acima antes de fazer commit.');
  process.exit(1);
}
