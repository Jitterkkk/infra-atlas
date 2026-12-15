# Infra Atlas

Base de conhecimento interativa de **infraestrutura de TI**: termos ligados entre si, procedimentos do dia a dia e módulos de estudo.

Cada termo segue a mesma trilha:

**O que é? → Como funciona? → Como age nos equipamentos? → Na prática → Problemas comuns**

e se conecta a outros termos (`IP → máscara → gateway → roteador → NAT …`).

## O que tem

- **Busca rápida** (`Ctrl+K` ou `/`), tolerante a acento e erro de digitação
- **Termos** com prévia ao passar o mouse nos links e botão "Copiar" nos comandos
- **Procedimentos** com checklist que dá para marcar (fica salvo no navegador)
- **Módulos**: trilhas em ordem, com progresso
- **Mapa** interativo de como os assuntos se ligam
- **Glossário** A–Z com filtros por categoria e tipo
- Favoritos, vistos recentemente, tema claro/escuro

## Rodando

Precisa de [Node.js](https://nodejs.org) 22 ou mais novo.

```bash
npm install
npm run dev
```

Abra http://localhost:5173.

| Comando | O que faz |
|---|---|
| `npm run dev` | Abre o Atlas no navegador, atualizando ao salvar arquivos |
| `npm run check` | Valida o conteúdo (links, frontmatter, senhas no texto) |
| `npm run build` | Valida + gera o site estático em `dist/` |
| `npm run novo -- <tipo> <id> "Título"` | Cria uma página a partir do modelo |

## Onde fica o conteúdo

Tudo é Markdown, versionado no Git. Não há banco de dados externo: **o repositório é o banco**, e cada atualização é um commit com histórico.

```text
content/
  categorias.json     categorias e cores
  termos/             conceitos (endereco-ip.md, vlan.md, zabbix.md…)
  procedimentos/      roteiros passo a passo
  modulos/            trilhas de estudo
  _local/             SÓ NA SUA MÁQUINA (fora do Git): clientes, IPs, URLs internas
templates/            modelos usados pelo "npm run novo"
scripts/              validação e criação de páginas
src/                  a aplicação (React + TypeScript + Vite)
```

## Adicionando conteúdo

```bash
npm run novo -- termo bgp "BGP" --cat=redes
npm run novo -- procedimento resetar-onu "Resetar ONU" --cat=equipamentos
npm run novo -- modulo fibra-optica "Fibra óptica"
npm run novo -- cliente acme "ACME Indústria"
```

Formato de uma página:

```markdown
---
id: vlan                      # igual ao nome do arquivo
titulo: VLAN
tipo: termo                   # termo | procedimento | modulo | cliente
categoria: redes              # ver content/categorias.json
nivel: intermediario          # basico | intermediario | avancado
resumo: Uma frase. Aparece na busca e nas prévias.
sinonimos: [802.1Q, trunk]    # também encontrados pela busca
tags: [camada-2]
relacionados: [switch, roteador]
---

## O que é?
Texto com links para outros termos: [[switch]] ou [[endereco-ip|texto do link]].
```

Recursos do Markdown:

- `[[id]]` ou `[[id|texto]]`: link entre páginas (vira prévia ao passar o mouse e aparece no mapa)
- `> [!DICA]`, `> [!ATENCAO]`, `> [!PERIGO]`, `> [!INFO]`, `> [!NOTA]`: caixas de destaque
- `- [ ] item`: checklist interativo
- Blocos de código com linguagem (` ```powershell `, ` ```bash `, ` ```routeros `, ` ```cisco `) ganham botão Copiar

Fluxo de atualização:

```bash
npm run check
git add content
git commit -m "conteúdo: adiciona termo BGP"
git push
```

O GitHub Actions roda a mesma validação a cada push.

## Clientes e informações sensíveis

- **Nunca** coloque senhas, chaves, tokens ou arquivos de VPN aqui. Eles ficam no cofre de senhas. O `npm run check` barra o que parecer senha.
- Informações específicas de clientes (URLs internas, IPs, contatos) vão em `content/_local/`, que **não vai para o GitHub**. O Atlas mostra essas páginas normalmente quando roda na sua máquina, com o selo "Local".
- O conteúdo versionado é genérico. Assim o repositório pode virar público sem expor nenhum cliente.

## Publicar online (quando o repositório ficar público)

O workflow `.github/workflows/deploy.yml` já está pronto e só roda com o repositório público:

1. GitHub → **Settings → General → Danger Zone → Change visibility → Public**
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**
3. Faça um push (ou rode o workflow manualmente em **Actions**)

O site fica em `https://jitterkkk.github.io/infra-atlas/` e atualiza sozinho a cada commit.
