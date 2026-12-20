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
  - **desafio** (`content/desafios/`, `npm run novo -- desafio <id> "Título" --nivel=N`): `tipo: desafio`, `nivel` 1 a 5, `ordem`, `relacionados`; no corpo, um bloco ` ```questao ` (YAML) por pergunta, no mínimo 4
- Ligue as páginas: use `[[id]]` no texto e `relacionados:` no frontmatter. Ao criar um termo novo, volte nas páginas existentes que deveriam citá-lo e adicione o link; inclua-o no módulo que fizer sentido.
- Estilo: direto, prático, exemplos reais de comandos (Windows, Linux, MikroTik, Cisco), tabelas quando comparar coisas. Explique como para quem está começando, sem perder a precisão técnica.
- Valores no YAML com `: ` no meio precisam de aspas simples.
- Blocos de código com linguagem: `powershell`, `bash`, `routeros`, `cisco`, `ini`, `texto`.

### Exemplos visuais e situacionais (obrigatório em todo termo)

O dono do repositório pediu exemplos que alguém iniciante consiga **olhar e entender**. Todo termo novo leva:

- em `O que é?`: um `> [!ANALOGIA]` (comparação com o dia a dia) e, quando fizer sentido, um bloco ` ```anatomia ` (valor desmontado em partes: MAC, IP, OID, prompt, comando, saída de comando) ou ` ```camadas ` (pilha: OSI, virtualização, responsabilidade na nuvem);
- em `Como funciona?`: uma ` ```cena ` animada passo a passo mostrando o pacote/fluxo, com `campos` (o que vai dentro do pacote) e `tabelas` (o que os equipamentos aprendem) quando ajudar;
- em `Na prática`: um `> [!SITUACAO]` com um caso real de campo ("o usuário diz X → causa → comandos para confirmar → solução").

Há também três blocos interativos para usar onde ajudarem (procedimentos de diagnóstico e termos de servidor, principalmente):

- ` ```fluxo `: árvore de decisão (pergunta → respostas em botões → conclusão `ok`/`alerta`/`erro`/`info`). Use no `Passo a passo` de procedimentos de diagnóstico como "Mapa rápido", e em termos para resumir a `SITUACAO`.
- ` ```hardware `: servidor de rack desenhado, com peças clicáveis, `falha` (disco ou fonte em âmbar), `destaque`, `tour` e `notas` por peça.
- ` ```medidores `: mostradores (CPU, memória, disco, rede ou próprios) comparando cenários em abas.

A sintaxe completa está no README (seção "Exemplos visuais") e o leitor/validador em `src/lib/visuais.ts`. Regras de autoria:

- Cena com **no máximo 4 colunas** (`pos: [coluna, linha]`, aceita 0.5); use 2 linhas se precisar de mais equipamentos. Nomes curtos (até ~18 caracteres) e `linhas` com até ~22.
- Rede de exemplo padrão: LAN `192.168.1.0/24`, gateway `192.168.1.1`, PC `192.168.1.20`, impressora `.50`, servidor `.10`. IPs públicos só das faixas de documentação (`203.0.113.0/24`, `198.51.100.0/24`).
- YAML: aspas em textos com `: ` ou que começam com `**`, `[`, crase ou `*`. Linhas de tabela uma por linha (`- [a, b]`), nunca `[[a, b]]` (vira wikilink).
- Rode `npm run check` depois de escrever: ele aponta o bloco e o passo com erro.

### Desafios

Provas por nível que testam o conteúdo do Atlas. Níveis: 1 Fundamentos, 2 Suporte N1, 3 Suporte N2, 4 Suporte N3, 5 Projeto. Ids no formato `n<nivel>-<assunto>`.

- Tipos de questão: `escolha` (`certa` + `erradas`), `multipla` (`certas` + `erradas`), `ordem` (`itens` na ordem certa), `digitar` (`respostas` aceitas, `dica`), `associar` (`pares` com `- [a, b]` em cada linha). O app embaralha.
- Toda questão tem `pergunta`, `explicacao` (ensina, com `[[links]]`) e `revisar` (ids das páginas onde está a resposta). Prefira cenário real e leitura de saída de comando (`saida: |` + `linguagem:`) a decoreba.
- A resposta certa tem que estar explicada nas páginas de `revisar`. Se não estiver, melhore a página primeiro.
- `ordem` só quando a sequência é única. Se dois passos podem trocar de lugar, use outro tipo.
- YAML: aspas em texto com `: `, ou que começa com crase, `"`, `[` ou `*`; número com ponto ou vírgula vai entre aspas (`"70.000"`); texto com barra invertida vai em aspas simples.
- Ao criar um termo novo, veja se cabe uma questão nele no desafio do nível certo.

## Segurança (regra dura)

- Nada de senha, token, chave, community real ou arquivo de VPN no conteúdo. Use marcadores: `<SENHA_FORTE>`, `<COMMUNITY>`, `<ip-do-proxy>`.
- Dados de cliente (nomes, IPs, URLs internas, contatos) só em `content/_local/` (está no `.gitignore`). O conteúdo versionado é genérico, porque o repositório pode virar público.
- Não cite no conteúdo versionado o nome da empresa onde o dono do repositório trabalha.

## Código

- `src/lib/content.ts` carrega os .md (import.meta.glob) e monta ligações, backlinks e o grafo.
- `src/lib/markdown.ts` renderiza (marked + DOMPurify), `[[wikilinks]]`, callouts `> [!DICA]`, os blocos visuais (`cena`, `anatomia`, `camadas`, `fluxo`, `hardware`, `medidores`) e divide por seções `##`.
- `src/lib/visuais.ts` lê e valida os blocos visuais (usado pelo app e pelo `npm run check`; sem imports relativos, o Node roda o .ts direto). `src/components/Cena.tsx` desenha e anima a cena; `Fluxo.tsx`, `Hardware.tsx` e `Medidores.tsx` fazem os outros blocos interativos. O `markdown.ts` deixa um `<div>` com os dados em JSON e o `Conteudo.tsx` monta o componente ali.
- `src/lib/desafios.ts` lê, valida e corrige as questões (usado pelo app e pelo `npm run check`, sem imports relativos). `src/pages/Desafios.tsx` tem a lista, as regras de nível e o "Teste-se"; `src/pages/Desafio.tsx` aplica a prova. Resultados ficam em `localStorage` (`atlas:desafios`).
- `src/lib/backup.ts` exporta e importa o progresso (desafios, laboratórios, lidos, favoritos, checklists) num `.json` com `formato: infra-atlas-progresso` e `versao`. A importação valida tudo e junta sem apagar (melhor nota, primeira aprovação). Se mudar o formato dos dados guardados, suba `VERSAO` e mantenha a leitura dos arquivos antigos (hoje `VERSAO = 2`, que trouxe os laboratórios; arquivos da versão 1 continuam entrando).
- **Laboratório** (`src/lab/`, sem React): simulador de rede em dados puros. `tipos.ts` (Rede, Dispositivo, Laboratorio, Missao), `ip.ts` (contas de IP), `rede.ts` (camada 2 com VLAN: porta access, trunk com nativa e permitidas, subinterface VLAN no roteador; DHCP com DORA e APIPA, roteamento com NAT, DNS, portas, permissões SMB = menor entre compartilhamento e NTFS), `acoes.ts` (cliques: cabo, energia, IP, mapear, impressora, compartilhar, NTFS, grupo do AD, logon), `windows.ts` e `routeros.ts` (comandos com saída igual à real, em pt-BR no Windows), `painel.ts` (roteador Wi-Fi doméstico: portas da traseira, PPPoE, Wi-Fi, convidados, reservas, redirecionamento, celular e o navegador simulado), `nuvem.ts` (console de nuvem com MFA, VM, chave e grupo de segurança, e o shell da VM Linux), `zabbix.ts` (Zabbix: hosts, problemas que abrem e fecham conforme a rede, agente com `arquivo`/`emUso`, Update/Acknowledge e o terminal do proxy), `hardware.ts` (servidor físico: gavetas, estado dos volumes RAID calculado pelos discos, rebuild que anda com o relógio, fontes, configuração estrangeira e a controladora de gerência), `switch.ts` (switch gerenciável: portas access/trunk, VLANs, tabela MAC, salvar, e a CLI estilo IOS com modos no `contexto`, abreviação e erro com `^`), `cftv.ts` (câmera chega ao gravador?), `campo.ts` (visita técnica: tomadas e carga do nobreak, teste de queda de energia, o scanner de rede e olhar as peças do rack), `desempenho.ts` (processos do Windows, uso de CPU/memória, tarefas agendadas que disparam com o relógio de 60 s por ação, e os comandos `Get-Process`, `Stop-Process`, `taskkill`, `Get-Counter`, `*-ScheduledTask` e `schtasks`), `montar.ts` (ajudantes para escrever labs), `motor.ts` (aplica o resultado e confere as missões), `narrar.ts` (a frase embaixo do desenho), `labs/*.ts` (um arquivo por laboratório) e `index.ts` (a lista). Toda ação devolve `{ rede, saida, eventos, animacao }` com uma cópia nova da rede; nunca mude a rede recebida.
- Telas do laboratório em `src/components/lab/` (`Topologia.tsx` desenha e anima, `Terminal.tsx`, `TelasWindows.tsx`, `TelasServidor.tsx`, `TelasRede.tsx`, `RoteadorWeb.tsx` com o painel web e a traseira do roteador e a ONU (frente com LEDs, traseira com o conector da fibra), `Navegador.tsx` com o navegador (guias) e o celular, `ConsoleNuvem.tsx` com o console de nuvem, `ZabbixWeb.tsx` com o frontend do Zabbix, o Bloco de Notas do agente e a tela do server, `ServidorFisico.tsx` com a frente e a traseira do servidor, `GerenciaWeb.tsx` com a página da controladora Atlas RMC, `SwitchFrente.tsx` com a frente do switch pintada por VLAN, `SwitchWeb.tsx` com o painel web do switch, `Cftv.tsx` com o gravador, a câmera IP e o telefone IP, `GerenciadorTarefas.tsx` com o Gerenciador de Tarefas e a página do ERP, `AgendadorTarefas.tsx` com o Agendador de Tarefas, `Rack.tsx` com o rack desenhado (patch panel, switch com LEDs, bandeja, servidor, nobreak e as tomadas) e o Atlas IP Scanner); páginas em `src/pages/Labs.tsx` (lista e o quadro "Pratique no laboratório") e `src/pages/Lab.tsx` (a bancada). Concluídos ficam em `localStorage` (`atlas:labs`).
- Roteador doméstico: marca fictícia ("Atlas"), nunca o visual de uma marca real. A ponte `LAN` (LAN1–4 + Wi-Fi) funciona como switch; a rede de convidados fica fora dela e isolada. A ONU (`onu()` em `montar.ts`, Atlas G-110) tem `onu.conector`: `solto` = sem luz (LED LOS), e aí ela não repassa nada (`semLuz` em `rede.ts`), então o PPPoE fica sem resposta. O cordão até o provedor é `fibra()` (amarelo no desenho, aceso quando tem luz). Loop: um cabo com `a === b` (as duas pontas no mesmo switch) ou dois caminhos entre switches comuns (sem `gerenciavel`) entram em `switchesEmLoop`; aí `rastrear` morre no switch (`tempestade`), o DHCP não responde e o desenho pulsa em vermelho. Energia: `tomada` (`nobreak`/`parede`), `watts` e `pico` no dispositivo e `rede.nobreak`. Cada lab tem `trilha` (`computadores`, `roteadores`, `servidores`, `nuvem`, `monitoramento`). Console de nuvem (Atlas Cloud), servidor físico (Atlas S250), controladora de gerência (Atlas RMC), switch gerenciável (Atlas SG-2210P, CLI no estilo do Cisco IOS), gravador (Atlas NVR-8P), câmera (Atlas IPC-B4), switch comum (Atlas SW-1016), nobreak (Atlas NB-1200) e o Atlas IP Scanner também são de marca fictícia; o Zabbix segue o frontend real da 7.0 (é software livre).
- Nos arquivos de `src/lab/labs/` nunca escreva `senha:` ou `senha =` seguido de valor (o `npm run check` acusa como segredo): senhas de Wi-Fi de fábrica vêm de `senhaDeFabrica()` e o resto usa `temSenha`.
- Ao escrever um laboratório: chamado real como `historia`, missões que se resolvem tanto por clique quanto por comando quando fizer sentido, `porque` ensinando o conceito, e `relacionados` com as páginas do Atlas. Os comandos e saídas precisam ser fiéis aos de verdade. Teste o lab inteiro no navegador antes de commitar.
- `src/lib/search.ts` usa MiniSearch (sem acento, fuzzy). `src/lib/storage.ts` guarda favoritos/progresso/checklists no localStorage.
- Rotas por hash (`#/t/<id>`, `#/m/<id>`, `#/glossario`, `#/grafo`, `#/lab`, `#/lab/<id>`, `#/d`, `#/d/<id>`, `#/d/treino`) para funcionar em hospedagem estática.
