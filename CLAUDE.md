# Infra Atlas: instruções para o Claude

Base de conhecimento pessoal de um Analista de Infraestrutura de TI. App React + TypeScript + Vite; o conteúdo é Markdown em `content/`, versionado no Git. Escreva tudo em **português do Brasil**.

## Antes de commitar

- `npm run build` precisa passar (ele roda `npm run check`, typecheck e build).
- Mensagens de commit em português, no formato `conteúdo: ...`, `app: ...`, `docs: ...`.

## Conteúdo

- Crie páginas com `npm run novo -- <tipo> <id> "Título" --cat=<categoria>`. O `id` é igual ao nome do arquivo, minúsculo, com hífens, sem acento.
- Seções fixas por tipo (títulos `##` exatamente assim, a interface usa como trilha):
  - **termo**: `O que é?`, `Como funciona?`, `Como age nos equipamentos?`, `Na prática`, `Problemas comuns`
  - **procedimento**: `Quando usar`, `Antes de começar`, `Passo a passo`, `Checklist` (com `- [ ]`), `Se der errado`
  - **modulo**: `itens:` no frontmatter na ordem de estudo; corpo curto (`Objetivo`, `Ao terminar você consegue`)
- Ligue as páginas: use `[[id]]` no texto e `relacionados:` no frontmatter. Ao criar um termo novo, volte nas páginas existentes que deveriam citá-lo e adicione o link; inclua-o no módulo que fizer sentido.
- Estilo: direto, prático, exemplos reais de comandos (Windows, Linux, MikroTik, Cisco), tabelas quando comparar coisas. Explique como para quem está começando, sem perder a precisão técnica.
- Valores no YAML com `: ` no meio precisam de aspas simples.
- Blocos de código com linguagem: `powershell`, `bash`, `routeros`, `cisco`, `ini`, `texto`.

## Segurança (regra dura)

- Nada de senha, token, chave, community real ou arquivo de VPN no conteúdo. Use marcadores: `<SENHA_FORTE>`, `<COMMUNITY>`, `<ip-do-proxy>`.
- Dados de cliente (nomes, IPs, URLs internas, contatos) só em `content/_local/` (está no `.gitignore`). O conteúdo versionado é genérico, porque o repositório pode virar público.
- Não cite no conteúdo versionado o nome da empresa onde o dono do repositório trabalha.

## Código

- `src/lib/content.ts` carrega os .md (import.meta.glob) e monta ligações, backlinks e o grafo.
- `src/lib/markdown.ts` renderiza (marked + DOMPurify), `[[wikilinks]]`, callouts `> [!DICA]` e divide por seções `##`.
- `src/lib/search.ts` usa MiniSearch (sem acento, fuzzy). `src/lib/storage.ts` guarda favoritos/progresso/checklists no localStorage.
- Rotas por hash (`#/t/<id>`, `#/m/<id>`, `#/glossario`, `#/grafo`) para funcionar em hospedagem estática.
