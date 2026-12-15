#!/usr/bin/env node
/**
 * Cria uma página nova a partir de um modelo.
 *
 *   npm run novo -- termo bgp "BGP"
 *   npm run novo -- procedimento resetar-onu "Resetar ONU" --cat=equipamentos
 *   npm run novo -- modulo fibra-optica "Fibra óptica"
 *   npm run novo -- cliente acme "ACME Indústria"      (vai para content/_local, fora do Git)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const PASTAS = {
  termo: 'content/termos',
  procedimento: 'content/procedimentos',
  modulo: 'content/modulos',
  cliente: 'content/_local/clientes',
};

const args = process.argv.slice(2);
const cat = args.find((a) => a.startsWith('--cat='))?.slice(6);
const [tipo, id, ...resto] = args.filter((a) => !a.startsWith('--'));
const titulo = resto.join(' ').trim() || id;

function sair(msg) {
  console.error(msg);
  console.error('\nUso: npm run novo -- <termo|procedimento|modulo|cliente> <id-com-hifens> "Título" [--cat=categoria]');
  process.exit(1);
}

if (!PASTAS[tipo]) sair(`Tipo inválido: "${tipo ?? ''}".`);
if (!id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) sair(`Id inválido: "${id ?? ''}". Use minúsculas, números e hífens (ex.: endereco-ip).`);

const categorias = JSON.parse(readFileSync(join(raiz, 'content/categorias.json'), 'utf8')).map((c) => c.id);
const categoria = tipo === 'cliente' ? 'clientes' : (cat ?? 'redes');
if (!categorias.includes(categoria)) sair(`Categoria inválida: "${categoria}". Opções: ${categorias.join(', ')}`);

const existentes = readdirSync(join(raiz, 'content'), { recursive: true }).filter((f) => String(f).endsWith(`${id}.md`));
if (existentes.length) sair(`Já existe uma página com esse id: content/${existentes[0]}`);

const destino = join(raiz, PASTAS[tipo], `${id}.md`);
const modelo = readFileSync(join(raiz, 'templates', `${tipo}.md`), 'utf8');
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(
  destino,
  modelo.replaceAll('{{id}}', id).replaceAll('{{titulo}}', titulo).replaceAll('{{categoria}}', categoria),
);

console.log(`Criado: ${relative(raiz, destino).replaceAll('\\', '/')}`);
if (tipo === 'cliente') console.log('Páginas de cliente ficam fora do Git (content/_local). Nunca coloque senhas nelas.');
if (!cat && tipo !== 'cliente') console.log(`Categoria definida como "${categoria}". Ajuste no arquivo se precisar.`);
console.log('Depois de escrever, rode: npm run check');
