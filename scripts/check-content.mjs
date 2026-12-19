#!/usr/bin/env node
/**
 * Valida a base antes de cada commit/build:
 *  - frontmatter completo e válido, id igual ao nome do arquivo, ids únicos
 *  - categoria e tipo existentes
 *  - "relacionados" e "itens" apontando para páginas que existem
 *  - links [[...]] para páginas que ainda não existem (aviso)
 *  - possíveis senhas/tokens escritos no texto (erro)
 *  - blocos visuais (```cena, ```anatomia, ```camadas) com YAML ou referências erradas (erro)
 *  - desafios (content/desafios): nível, questões (```questao) e páginas citadas (erro)
 *  - laboratórios (src/lab/labs): id igual ao arquivo, "relacionados" e [[links]] para páginas que existem (erro)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
// o mesmo leitor que o app usa (o Node roda o TypeScript direto)
import { lerAnatomia, lerCamadas, lerCena, lerFluxo, lerHardware, lerMedidores } from '../src/lib/visuais.ts';
import { blocosQuestao, lerQuestao, NIVEIS } from '../src/lib/desafios.ts';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const pasta = join(raiz, 'content');
const categorias = new Set(JSON.parse(readFileSync(join(pasta, 'categorias.json'), 'utf8')).map((c) => c.id));
const TIPOS = new Set(['termo', 'procedimento', 'modulo', 'cliente']);
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const WIKILINK = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
const SEGREDO = /\b(senha|password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key)\b\s*([:=])\s*["']?([^\s"'<>`]+)/gi;
const MARCADOR = /^(\*+|x+|\.{3}|[A-Z0-9_]+|\$\{?[A-Za-z_]+\}?)$/;
const VISUAL = /^```(cena|anatomia|camadas|fluxo|hardware|medidores)[^\n]*\n([\s\S]*?)^```/gm;
const LEITORES = { cena: lerCena, anatomia: lerAnatomia, camadas: lerCamadas, fluxo: lerFluxo, hardware: lerHardware, medidores: lerMedidores };

const erros = [];
const avisos = [];
const paginas = new Map();
let totalVisuais = 0;

const rel = (f) => relative(raiz, f).replaceAll('\\', '/');

function procurarSegredos(nome, texto) {
  texto.split(/\r?\n/).forEach((linha, i) => {
    for (const s of linha.matchAll(SEGREDO)) {
      const valor = s[3].replace(/^[*_]+|[*_.,;:)]+$/g, '');
      if (valor.length < 4 || MARCADOR.test(valor)) continue;
      if (s[2] === '=' || /[\d\W_]/.test(valor)) {
        erros.push(`${nome}:${i + 1}: parece uma senha/token ("${s[1]}${s[2]}${valor.slice(0, 3)}…"). Use um marcador como <SENHA> e guarde o valor no cofre.`);
      }
    }
  });
}

const arquivosDesafios = [];

const arquivos = readdirSync(pasta, { recursive: true })
  .map(String)
  .filter((f) => f.endsWith('.md'))
  .map((f) => join(pasta, f));

for (const arquivo of arquivos) {
  const nome = rel(arquivo);
  if (nome.startsWith('content/desafios/')) {
    arquivosDesafios.push(arquivo);
    continue;
  }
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
  procurarSegredos(nome, texto);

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

// ============ Desafios ============
const NIVEIS_OK = new Set(NIVEIS.map((n) => n.n));
const MIN_QUESTOES = 4;
const idsDesafios = new Map();
let totalQuestoes = 0;

for (const arquivo of arquivosDesafios) {
  const nome = rel(arquivo);
  const texto = readFileSync(arquivo, 'utf8');
  procurarSegredos(nome, texto);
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
  if (id === 'treino') erros.push(`${nome}: o id "treino" é reservado para o treino rápido`);
  if (paginas.has(id)) erros.push(`${nome}: id "${id}" já é usado pela página ${paginas.get(id).nome}`);
  if (idsDesafios.has(id)) erros.push(`${nome}: id "${id}" repetido (também em ${idsDesafios.get(id)})`);
  idsDesafios.set(id, nome);
  if (fm.tipo !== 'desafio') erros.push(`${nome}: use tipo: desafio`);
  if (!fm.titulo) erros.push(`${nome}: falta "titulo"`);
  if (!NIVEIS_OK.has(fm.nivel)) erros.push(`${nome}: nivel "${fm.nivel}" inválido (use um número de 1 a ${NIVEIS.length})`);
  if (!categorias.has(fm.categoria)) erros.push(`${nome}: categoria "${fm.categoria}" não existe em content/categorias.json`);
  if (!fm.resumo) avisos.push(`${nome}: sem "resumo" (aparece no cartão do desafio)`);
  if (fm.relacionados !== undefined && !Array.isArray(fm.relacionados)) erros.push(`${nome}: "relacionados" precisa ser uma lista`);

  const citar = (alvo, onde, obrigatorio) => {
    const p = paginas.get(alvo);
    if (!p) (obrigatorio ? erros : avisos).push(`${onde}: "${alvo}" não existe`);
    else if (p.local) avisos.push(`${onde}: "${alvo}" é local (não vai para o GitHub)`);
  };
  for (const alvo of Array.isArray(fm.relacionados) ? fm.relacionados : []) citar(String(alvo), `${nome}: "relacionados"`, true);

  const linhaCorpo = texto.slice(0, texto.length - m[2].length).split('\n').length - 1;
  const blocos = blocosQuestao(m[2]);
  if (blocos.length < MIN_QUESTOES) erros.push(`${nome}: tem ${blocos.length} questão(ões); um desafio precisa de pelo menos ${MIN_QUESTOES}`);
  for (const b of blocos) {
    const inicio = linhaCorpo + b.linha;
    let q;
    try {
      q = lerQuestao(b.src);
    } catch (e) {
      const noYaml = /at line (\d+)/.exec(e.message);
      const linha = noYaml ? inicio + Number(noYaml[1]) - 1 : inicio - 1;
      erros.push(`${nome}:${linha}: questão: ${e.message.split('\n')[0]}`);
      continue;
    }
    totalQuestoes++;
    if (!q.revisar.length) avisos.push(`${nome}:${inicio - 1}: questão sem "revisar" (quem errar não sabe o que estudar)`);
    for (const alvo of q.revisar) citar(alvo, `${nome}:${inicio - 1}: "revisar"`, true);
    const textos = [q.pergunta, q.explicacao, q.certa, ...(q.erradas ?? []), ...(q.certas ?? []), ...(q.itens ?? []), ...(q.pares ?? []).flat()];
    for (const t of textos.filter(Boolean)) {
      for (const w of String(t).matchAll(WIKILINK)) citar(w[1].trim(), `${nome}:${inicio - 1}: link [[${w[1].trim()}]]`, false);
    }
  }
}

// ============ Laboratórios ============
// Os labs são TypeScript com imports relativos (o Node não roda direto), então a checagem lê o texto.
const pastaLabs = join(raiz, 'src', 'lab', 'labs');
const idsLabs = new Map();
for (const f of readdirSync(pastaLabs).filter((x) => x.endsWith('.ts'))) {
  const arquivo = join(pastaLabs, f);
  const nome = rel(arquivo);
  const texto = readFileSync(arquivo, 'utf8');
  procurarSegredos(nome, texto);
  const linhaDe = (i) => texto.slice(0, i).split('\n').length;
  const citarLab = (alvo, onde) => {
    const p = paginas.get(alvo);
    if (!p) erros.push(`${onde}: "${alvo}" não existe`);
    else if (p.local) erros.push(`${onde}: "${alvo}" é local (não vai para o GitHub)`);
  };
  // o id do próprio laboratório (o arquivo pode ter outros objetos com id antes, como equipamentos)
  const id = /:\s*Laboratorio\s*=\s*\{\s*id:\s*'([^']+)'/.exec(texto)?.[1] ?? /^  id: '([^']+)'/m.exec(texto)?.[1];
  const esperado = basename(f, '.ts');
  if (!id) erros.push(`${nome}: não achei o "id" do laboratório`);
  else if (id !== esperado) erros.push(`${nome}: id "${id}" diferente do nome do arquivo "${esperado}"`);
  if (id && idsLabs.has(id)) erros.push(`${nome}: id "${id}" repetido (também em ${idsLabs.get(id)})`);
  if (id) idsLabs.set(id, nome);
  for (const m of texto.matchAll(/relacionados:\s*\[([^\]]*)\]/g)) {
    for (const s of m[1].matchAll(/'([^']+)'/g)) citarLab(s[1], `${nome}:${linhaDe(m.index)}: "relacionados"`);
  }
  for (const w of texto.matchAll(WIKILINK)) citarLab(w[1].trim(), `${nome}:${linhaDe(w.index)}: link [[${w[1].trim()}]]`);
}

for (const a of avisos) console.warn(`AVISO  ${a}`);
for (const e of erros) console.error(`ERRO   ${e}`);

const locais = [...paginas.values()].filter((p) => p.local).length;
console.log(
  `\n${paginas.size} páginas (${locais} locais), ${ligacoes} ligações, ${totalVisuais} exemplos visuais, ` +
    `${idsDesafios.size} desafios (${totalQuestoes} questões), ${idsLabs.size} laboratórios, ${erros.length} erro(s), ${avisos.length} aviso(s).`,
);
if (erros.length) {
  console.error('Corrija os erros acima antes de fazer commit.');
  process.exit(1);
}
