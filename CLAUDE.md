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

### Exemplos visuais e situacionais (obrigatório em todo termo)

O dono do repositório pediu exemplos que alguém iniciante consiga **olhar e entender**. Todo termo novo leva:

- em `O que é?`: um `> [!ANALOGIA]` (comparação com o dia a dia) e, quando fizer sentido, um bloco ` ```anatomia ` (valor desmontado em partes: MAC, IP, OID, prompt, comando, saída de comando) ou ` ```camadas ` (pilha: OSI, virtualização, responsabilidade na nuvem);
- em `Como funciona?`: uma ` ```cena ` animada passo a passo mostrando o pacote/fluxo, com `campos` (o que vai dentro do pacote) e `tabelas` (o que os equipamentos aprendem) quando ajudar;
- em `Na prática`: um `> [!SITUACAO]` com um caso real de campo ("o usuário diz X → causa → comandos para confirmar → solução").

A sintaxe completa está no README (seção "Exemplos visuais") e o leitor/validador em `src/lib/visuais.ts`. Regras de autoria:

- Cena com **no máximo 4 colunas** (`pos: [coluna, linha]`, aceita 0.5); use 2 linhas se precisar de mais equipamentos. Nomes curtos (até ~18 caracteres) e `linhas` com até ~22.
- Rede de exemplo padrão: LAN `192.168.1.0/24`, gateway `192.168.1.1`, PC `192.168.1.20`, impressora `.50`, servidor `.10`. IPs públicos só das faixas de documentação (`203.0.113.0/24`, `198.51.100.0/24`).
- YAML: aspas em textos com `: ` ou que começam com `**`, `[`, crase ou `*`. Linhas de tabela uma por linha (`- [a, b]`), nunca `[[a, b]]` (vira wikilink).
- Rode `npm run check` depois de escrever: ele aponta o bloco e o passo com erro.

## Segurança (regra dura)

- Nada de senha, token, chave, community real ou arquivo de VPN no conteúdo. Use marcadores: `<SENHA_FORTE>`, `<COMMUNITY>`, `<ip-do-proxy>`.
- Dados de cliente (nomes, IPs, URLs internas, contatos) só em `content/_local/` (está no `.gitignore`). O conteúdo versionado é genérico, porque o repositório pode virar público.
- Não cite no conteúdo versionado o nome da empresa onde o dono do repositório trabalha.

## Código

- `src/lib/content.ts` carrega os .md (import.meta.glob) e monta ligações, backlinks e o grafo.
- `src/lib/markdown.ts` renderiza (marked + DOMPurify), `[[wikilinks]]`, callouts `> [!DICA]`, os blocos visuais (`cena`, `anatomia`, `camadas`) e divide por seções `##`.
- `src/lib/visuais.ts` lê e valida os blocos visuais (usado pelo app e pelo `npm run check`; sem imports relativos, o Node roda o .ts direto). `src/components/Cena.tsx` desenha e anima a cena.
- `src/lib/search.ts` usa MiniSearch (sem acento, fuzzy). `src/lib/storage.ts` guarda favoritos/progresso/checklists no localStorage.
- Rotas por hash (`#/t/<id>`, `#/m/<id>`, `#/glossario`, `#/grafo`) para funcionar em hospedagem estática.
