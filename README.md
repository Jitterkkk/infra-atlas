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
- **Laboratório**: uma rede de mentira que se comporta como uma de verdade. Você liga cabos, digita comandos reais (Windows, MikroTik e o console do switch), configura roteador Wi-Fi e switch gerenciável pelo painel web, impressora, pasta compartilhada e servidor, e vê os pacotes andando pelo desenho
- **Desafios** em 5 níveis (Fundamentos, Suporte N1, N2, N3 e Projeto): provas com correção na hora, que destravam o próximo nível e guardam a data em que você passou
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
  desafios/           provas por nível, com os 5 níveis de dificuldade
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
npm run novo -- desafio n2-dns "DNS na prática" --nivel=2 --cat=redes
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
- `> [!ANALOGIA]` (aparece como "Pense assim") e `> [!SITUACAO]` ("Situação real"): comparação com o dia a dia e caso real de campo
- `- [ ] item`: checklist interativo
- Blocos de código com linguagem (` ```powershell `, ` ```bash `, ` ```routeros `, ` ```cisco `) ganham botão Copiar

### Exemplos visuais

Seis blocos especiais, escritos em YAML dentro do Markdown, viram desenhos interativos. O `npm run check` valida cada um (equipamento que não existe, campo errado, YAML quebrado).

**Cena animada** (` ```cena `): equipamentos, cabos e um pacote andando passo a passo, com o conteúdo do pacote e as tabelas que os equipamentos aprendem.

````markdown
```cena
titulo: O PC descobre o MAC da impressora
equipamentos:
  - id: pc
    tipo: pc            # pc, notebook, celular, impressora, camera, telefone, pessoa, switch,
    nome: PC            # roteador, ap, firewall, servidor, vm, monitor, internet, nuvem,
                        # nobreak, disco, energia, modem, email, patch
    linhas: [192.168.1.20]
    pos: [0, 0]         # [coluna, linha]; use no máximo 4 colunas
  - id: imp
    tipo: impressora
    nome: Impressora
    pos: [2, 0]
cabos: [pc - imp]       # "a - b" cabo, "a ~ b" Wi-Fi, "a = b (rótulo)" túnel
tabelas:
  - id: arp
    titulo: Tabela ARP do PC
    colunas: [IP, MAC]
passos:
  - texto: O PC quer imprimir, mas não sabe o MAC.
    destaque: [pc]
  - texto: "Ele pergunta para todos: **quem tem .50?**"
    envia: pc > imp       # ou uma lista: [pc > sw > a, pc > sw > b]
    rotulo: Quem tem .50?
    tipo: broadcast       # normal, broadcast, resposta, erro
    campos:               # aparece em "Dentro do pacote"
      MAC destino: FF:FF:FF:FF:FF:FF
    muda: [MAC destino]   # destaca o que mudou
    bloqueado: false      # true = o pacote para com um X no fim
    tabelas:
      arp:
        - [192.168.1.50, 00-1b-a9-4c-7d-21]
    atualiza:             # troca as linhas embaixo de um equipamento
      pc: [192.168.1.20, já sabe o MAC]
```
````

**Anatomia** (` ```anatomia `): um valor desmontado em partes coloridas, com legenda.

````markdown
```anatomia
titulo: Desmontando um MAC
linhas:
  - Endereço: "[oui:00:50:56]:[placa:9A:10:10]"
grupos:
  oui: Fabricante | Os 3 primeiros bytes. 00:50:56 é VMware.
  placa: Número da placa | Único para cada placa.
```
````

**Camadas** (` ```camadas `): uma pilha, de cima para baixo.

````markdown
```camadas
titulo: Virtualização
camadas:
  - nome: Máquinas virtuais
    itens: [AD, Zabbix]
    nota: Cada VM acha que tem um computador só para ela.
  - nome: Hypervisor
  - nome: Servidor físico
```
````

**Árvore de decisão** (` ```fluxo `): uma pergunta por vez, com as respostas em botões, até uma conclusão colorida. Bom para roteiros de chamado ("servidor fora do ar", "acesso negado").

````markdown
```fluxo
titulo: O serviço parou. E agora?
inicio: porta              # opcional; sem ele, começa no primeiro nó
nos:
  porta:
    pergunta: O ping responde, mas a porta do serviço está fechada?
    icone: servidor        # opcional; os mesmos tipos de equipamento da cena
    dica: '`Test-NetConnection 192.168.1.13 -Port 1433`'
    opcoes:
      - Sim -> log         # "texto da resposta -> id do próximo nó"
      - Nem o ping -> fora
  log:
    fim: 'Leia o log **antes** de iniciar o serviço.'
    tipo: ok               # ok (verde), alerta (amarelo), erro (vermelho), info (azul)
  fora:
    fim: 'O servidor inteiro caiu: siga [[servidor-fora-do-ar]].'
    tipo: alerta
```
````

O `npm run check` confere se toda opção aponta para um nó que existe, se todo nó é alcançável e se há pelo menos um fim.

**Hardware** (` ```hardware `): um servidor de rack 2U desenhado (frente e traseira), com LEDs piscando, ventoinhas girando e peças clicáveis. Cada peça já tem uma explicação padrão; `notas` acrescenta um texto da página antes dela.

````markdown
```hardware
titulo: 'O alerta diz "disco 2 com falha": qual gaveta puxar?'
vista: frente              # frente, traseira ou ambas (padrão)
falha: [disco-2]           # disco-0 a disco-7, fonte-1, fonte-2: acendem em âmbar
destaque: [discos]         # peças que piscam chamando o clique; a primeira já abre selecionada
tour: [discos, painel]     # ordem do "Próxima peça" e do tour guiado (padrão: todas)
notas:
  discos: 'Olhe a gaveta **2**: o LED de baixo está âmbar.'
rodape: Texto curto embaixo do desenho.
```
````

Peças da frente: `painel`, `botao`, `discos`, `etiqueta`, `usb-frente`. Da traseira: `slots`, `video`, `usb`, `idrac`, `rede`, `fontes`.

**Medidores** (` ```medidores `): mostradores com ponteiro e faixa verde, amarela e vermelha, comparando cenários em abas. Sem `medidores:`, usa CPU (%), Memória (%), Disco (ms) e Rede (%).

````markdown
```medidores
titulo: Ache o gargalo
medidores:                 # opcional, até 6
  - {nome: CPU, unidade: '%', max: 100, atencao: 70, critico: 90}
  - {nome: Disco, unidade: ms, max: 100, atencao: 20, critico: 50}
cenarios:                  # até 5; acima do max o ponteiro para no fim e mostra ▲
  - nome: Normal
    valores: {CPU: 25, Disco: 4}
    nota: Tudo no verde.
  - nome: Backup às 18h
    valores: {CPU: 30, Disco: 180}
    nota: 'O **disco** é o gargalo.'
```
````

Cuidados com o YAML: ponha aspas em textos que têm `: ` no meio ou que começam com `**`, `[` ou crase. Linhas de tabela vão uma por linha (`- [a, b]`), nunca como `[[a, b]]` (isso vira link entre páginas).

Fluxo de atualização:

```bash
npm run check
git add content
git commit -m "conteúdo: adiciona termo BGP"
git push
```

O GitHub Actions roda a mesma validação a cada push.

## Laboratório

A aba **Laboratório** (`#/lab`) é para pôr a mão na massa. Cada laboratório é um chamado de escritório com missões em sequência, e a lista é dividida em trilhas (computadores e impressoras, roteadores e switches, servidores, nuvem, monitoramento). A rede aparece desenhada: clique num equipamento para abrir a tela dele, clique no plugue do meio do cabo para ligar ou desligar. Cada ação anima os pacotes no desenho (DHCP, ping, DNS, SMB, logon, PPPoE, NAT) e uma frase embaixo explica o que aconteceu.

| Trilha | Laboratório | Nível | O que você faz |
|---|---|---|---|
| Computadores | Ligar um PC novo na rede | Básico | Cabo, `ipconfig`, gateway, internet por IP, DNS: o roteiro de "sem internet" |
| Computadores | Instalar uma impressora de rede | Básico | Liga a impressora, fixa o IP pelo painel, testa a porta 9100 e instala no Windows |
| Roteadores | Instalar um roteador Wi-Fi | Básico | Cabos na traseira (WAN e LAN), painel web pelo navegador, senha de admin, PPPoE, Wi-Fi WPA2/WPA3, celular no Wi-Fi e WPS desligado |
| Roteadores | A internet caiu | Básico | O erro no navegador, `ping` no gateway, `tracert -d 8.8.8.8` parando no roteador, PPPoE sem resposta no painel, LEDs da ONU (LOS vermelho) e o conector da fibra na traseira |
| Roteadores | Ajustes no roteador do escritório | Intermediário | Reserva de DHCP para a impressora, redirecionamento de porta para o DVR, teste pelo 4G e rede de convidados isolada |
| Roteadores | Configurar um MikroTik do zero | Intermediário | Identidade, WAN, rota padrão, DNS, LAN, DHCP e NAT pelo terminal do RouterOS |
| Roteadores e switches | Câmera nova fora da VLAN | Intermediário | Console do switch (`enable`, `show mac address-table`), porta access na VLAN 30, `allowed vlan add` no trunk, câmeras no gravador e `copy running-config startup-config` |
| Roteadores e switches | Visita técnica: cliente novo | Intermediário | O rack desenhado (patch panel, switch com os LEDs piscando juntos, bandeja, servidor e nobreak), o cabo em loop nas portas 7 e 8, o Atlas IP Scanner no notebook, as tomadas do nobreak (roteador e ONU na parede, impressora laser no nobreak) e o teste de queda de energia |
| Servidores | Criar e mapear uma pasta compartilhada | Intermediário | Compartilhamento, NTFS, grupo no AD, logon de novo e unidade mapeada |
| Servidores | O sistema parou (servidor) | Intermediário | Serviço parado, log de eventos, disco cheio, liberar espaço e subir o SQL |
| Servidores | O sistema está lento | Intermediário | O ERP como o usuário vê, `ping`, Gerenciador de Tarefas (Desempenho, Processos, Detalhes), `Get-Counter`, Agendador de Tarefas com a tarefa que empilha cópias, `Set-ScheduledTask` e `Stop-Process` |
| Servidores | Disco com falha no RAID | Intermediário | Controladora de gerência (Atlas RMC) pela rede de gerência, Blink na gaveta certa, `Get-WBSummary`, troca a quente, rebuild e a fonte sem energia |
| Nuvem | Subir um servidor Linux na nuvem | Intermediário | Console com MFA, VM com chave SSH, grupo de segurança só com o seu IP, `ssh`, `apt install nginx` e o site no ar |
| Monitoramento | Alerta vermelho no Zabbix | Intermediário | Problems e Acknowledge, `ping` e `zabbix_get` do proxy, impressora que voltou em DHCP, agente parado, cadastro de host com proxy e `Server=` do agente |

Os roteadores Wi-Fi são de uma marca fictícia ("Atlas AC1200"), com o painel no padrão do mercado: assistente de configuração rápida, mapa da rede, Internet (IP dinâmico, estático ou PPPoE), Wi-Fi 2,4/5 GHz, rede de convidados, LAN e DHCP com reservas, redirecionamento de portas e sistema. O painel abre num navegador simulado (com guias, e as páginas de erro do Chrome em português) no notebook ou no celular, e a traseira do roteador mostra as portas e os LEDs.

Na visita técnica, a aba **Rack** desenha o armário de frente: patch panel sem etiquetas, o switch comum (Atlas SW-1016) com os LEDs de cada porta, a bandeja com roteador e ONU, o servidor e o nobreak (Atlas NB-1200, 1200 VA / 600 W) com o visor de carga e o aviso de pico. Um cabo com as duas pontas no mesmo switch (ou dois caminhos entre switches comuns) fecha um **loop**: os LEDs piscam juntos, o desenho pulsa em vermelho e nada passa pelo switch (ping, DHCP e a varredura do scanner morrem ali) até você tirar o cabo. Ao lado ficam as tomadas: clique num equipamento para passar do nobreak para a régua da parede e vice-versa, e **Testar queda de energia** mostra o que cai (a impressora laser no nobreak dispara a sobrecarga e derruba tudo). O notebook do técnico tem o **Atlas IP Scanner**, que lista IP, nome, MAC e portas abertas de quem responde.

O servidor físico também é da marca fictícia (Atlas S250): a aba **Hardware** mostra a frente com as 8 gavetas (clique para puxar e colocar discos) e a traseira com as duas fontes e os cabos, e a controladora de gerência (Atlas RMC, no papel de iDRAC/iLO) abre no navegador com Dashboard, Storage (Virtual Disks, Physical Disks, Blink, Import da configuração estrangeira), Power, Logs e Virtual Console. Puxar o disco errado de um RAID 5 degradado derruba o volume, como na vida real.

O switch gerenciável também é de marca fictícia (Atlas SG-2210P), com a CLI no estilo do Cisco IOS pelo cabo de console e um painel web com a frente desenhada (cada porta pintada com a cor da VLAN; o trunk fica listrado), as abas Portas, VLANs (matriz U/T) e Tabela MAC e o botão de salvar que pisca enquanto há mudança não gravada. O L2 da rede simulada entende VLAN de verdade: porta access, trunk com nativa e lista de permitidas, e subinterfaces VLAN no roteador. Trocar a lista do trunk sem o `add` derruba as outras VLANs, como na vida real. O gravador de câmeras (Atlas NVR-8P) mostra as imagens ao vivo e "SEM VÍDEO" com o motivo quando a câmera não tem IP.

A ONU de fibra (Atlas G-110, marca fictícia) tem a frente com os LEDs POWER, PON, LOS e LAN, que explicam o que significam ao clicar, e a traseira com o conector verde SC/APC, a porta LAN, a fonte e o reset. Puxar ou encaixar o conector corta ou devolve a luz: o LOS acende, o PPPoE do roteador para de responder e o cordão de fibra apaga no desenho. Reiniciar a ONU não resolve LOS, como na vida real.

No servidor lento, o Gerenciador de Tarefas segue o do Windows Server (Processos com o mapa de calor, Desempenho com os gráficos andando a cada segundo, Detalhes com PID e usuário, Serviços) e o Agendador de Tarefas tem a árvore de pastas, as abas Geral, Disparadores, Ações, Configurações e Histórico, a janela Editar Disparador e o Executar/Finalizar/Desabilitar. O relógio do servidor anda um minuto a cada ação: se você finalizar as cópias antes de corrigir a tarefa, ela abre outra no próximo disparo.

O console de nuvem também é de um provedor fictício (Atlas Cloud), com login e MFA, VMs, chaves SSH, grupos de segurança e o diagrama da VPC. O Zabbix segue o frontend da versão 7.0 (Dashboard, Problems com Update/Acknowledge, Hosts com o ícone ZBX que mostra o erro, Latest data, Maps e o formulário de host), e o `zabbix_agent2.conf` do servidor abre num Bloco de Notas.

Errar faz parte: a rede responde como a de verdade (`Esgotado o tempo limite`, `Erro de sistema 5`, `bad command name`, porta fechada), e cada missão tem dicas e a resposta, com um botão que digita o comando no terminal certo. Laboratórios concluídos entram no arquivo de progresso.

**Comandos que funcionam.** No Windows: `ipconfig` (`/all`, `/renew`, `/release`, `/flushdns`), `ping`, `tracert`, `nslookup`, `Test-NetConnection` (`-Port`), `arp -a`, `net use`, `whoami /groups`, `logoff`, `gpupdate`, `hostname`. Nos servidores, também: `Get-Service`, `Start-Service`, `Restart-Service`, `Get-WinEvent`, `Get-Volume`, `Get-ChildItem`, `Move-Item`, `New-SmbShare`, `Get-SmbShare`, `icacls`, `Stop-Service`, `Get-Content` (conf e log do agente do Zabbix), `Get-PhysicalDisk`, `Get-WBSummary`, `wbadmin get versions`, `Get-Process` (com `Sort-Object`, `Select-Object`, `Measure-Object` e `Stop-Process` depois do `|`), `Stop-Process`, `tasklist`, `taskkill`, `Get-Counter` (com os nomes em português), `Get-ScheduledTask`, `Get-ScheduledTaskInfo`, `(Get-ScheduledTask ...).Triggers.Repetition`, `Set-ScheduledTask`, `Stop-/Start-/Disable-/Enable-ScheduledTask`, `schtasks` (`/query`, `/end`, `/run`, `/change`) e, no controlador de domínio, `Get-ADUser`, `Get-ADGroupMember`, `Add-ADGroupMember` e `Remove-ADGroupMember`. No switch (console): `enable`, `configure terminal`, `interface`, `switchport mode`/`access vlan`/`trunk allowed vlan` (com `add`, `remove`, `except`), `trunk native vlan`, `vlan`/`name`, `description`, `shutdown`, `show vlan brief`, `show interfaces status`/`trunk`/`switchport`, `show mac address-table`, `show running-config`, `show logging`, `ping`, `do`, `?` e `copy running-config startup-config`/`write memory`, com abreviação (`sh int tr`, `conf t`). No MikroTik: `/system identity`, `/interface` (e `vlan`), `/ip address`, `/ip route`, `/ip dns`, `/ip pool`, `/ip dhcp-server` (e `network`, `lease`), `/ip dhcp-client`, `/ip firewall nat` e `filter`, `/ip arp`, `/ping`, `/tool traceroute` e `/export`, com `add`, `set`, `remove`, `print`, `enable` e `disable`. Na VM Linux da nuvem: `ssh`, `sudo apt`, `systemctl`, `ss -tlnp`, `curl` e o `auth.log`. No Zabbix proxy: `ping -c`, `zabbix_get`, `nc -zv`, `snmpget`, `systemctl status zabbix-proxy` e o log do proxy. Digite `ajuda` em qualquer terminal.

**Criar um laboratório.** Faça um arquivo em `src/lab/labs/<id>.ts` que exporta um `Laboratorio` (veja `src/lab/tipos.ts`) e coloque-o na lista de `src/lab/index.ts`:

- `rede()` monta os equipamentos e cabos com os ajudantes de `src/lab/montar.ts` (`pc`, `sw`, `roteador`, `roteadorPronto`, `internet`, `cabo`; para o roteador doméstico, `roteadorCasa`, `roteadorWeb`, `comPppoe`, `onu`, `internetFibra`, `notebook`, `celular`, `celular4g`, `dvr` e `semFio`). Use a rede de exemplo padrão (`192.168.1.0/24`); o roteador doméstico usa `192.168.0.0/24`, como os de fábrica.
- `telas` diz quais abas cada equipamento mostra: `terminal`, `rede`, `arquivos`, `impressoras`, `sessao`, `pastas`, `usuarios`, `winbox`, `painel`, `portas`, `provedor`, `navegador`, `traseira`, `celular`, `vpc`, `vm` (nuvem), `agente` e `monitor` (Zabbix), `hardware` (servidor físico), `tarefas` (Gerenciador de Tarefas) e `agendador` (Agendador de Tarefas). No switch gerenciável, `portas` mostra a frente e `terminal` vira o console.
- `trilha` põe o laboratório num grupo da lista: `computadores`, `roteadores`, `servidores`, `nuvem` ou `monitoramento`.
- As ações do painel web (PPPoE, Wi-Fi, convidados, reservas, redirecionamento) e do navegador ficam em `src/lab/painel.ts`; as do console de nuvem e da VM Linux em `src/lab/nuvem.ts`; as do Zabbix (frontend, agente e terminal do proxy) em `src/lab/zabbix.ts`; as do servidor físico (gavetas, RAID, fontes e a controladora de gerência) em `src/lab/hardware.ts`; as do switch gerenciável (painel web e console) em `src/lab/switch.ts`; e `src/lab/cftv.ts` diz se cada câmera chega ao gravador; a energia do rack (tomadas, carga e teste de queda do nobreak) e o scanner de rede ficam em `src/lab/campo.ts`, e o loop de camada 2 (`switchesEmLoop`, `naTempestade`) em `src/lab/rede.ts`; processos, tarefas agendadas e o relógio do servidor ficam em `src/lab/desempenho.ts` (o servidor com `desempenho` também publica a página do ERP, se tiver `erp`).
- Zabbix: o dispositivo com `zabbix` é o server (fica na internet, o frontend abre pelo `url` no navegador), o com `proxyZabbix` é o proxy (terminal Linux) e os servidores com `agente` têm o `zabbix_agent2.conf` (`arquivo` é o que está gravado, `emUso` o que o serviço leu ao subir). A disponibilidade (ZBX verde ou vermelho) e os problemas saem da rede simulada: o proxy precisa alcançar a porta e o `Server=` do agente precisa aceitar o IP dele.
- Cada missão tem `texto` e `porque` (Markdown curto, com `[[links]]`), `dicas` (texto puro), `comando` opcional (uma linha por comando) e `feito(ctx)`, que olha a rede (`ctx.rede`) ou os eventos desde que a missão começou (`ctx.recentes`, com `houve` e `comando` de `montar.ts`).
- `relacionados` liga o laboratório às páginas: elas ganham o quadro "Pratique no laboratório" na lateral.

O `npm run check` confere se o `id` é igual ao nome do arquivo e se `relacionados` e `[[links]]` apontam para páginas que existem.

## Desafios

A aba **Desafios** (`#/d`) tem provas curtas divididas em 5 níveis. Para passar num desafio é preciso tirar **70%** ou mais. Quando você passa em todos os desafios de um nível, o próximo destrava. O resultado fica salvo no navegador, com a melhor nota e a data da aprovação. O **treino rápido** sorteia 10 questões dos níveis já destravados e não conta para destravar nada.

**Guardar o progresso.** No fim da aba Desafios, o painel **Seu progresso** tem:

- **Exportar progresso**: baixa `infra-atlas-progresso-AAAA-MM-DD.json` com os resultados dos desafios (nota, tentativas, data da aprovação), os laboratórios concluídos, as páginas lidas, os favoritos e as checklists marcadas.
- **Importar arquivo**: lê esse arquivo em outro navegador ou computador. Não apaga nada: junta com o que já está lá, fica com a melhor nota de cada desafio e com a data da primeira aprovação.

Guarde o arquivo fora do navegador (OneDrive, Google Drive, pendrive). Ele não vai para o Git: é progresso pessoal, não conteúdo.

| Nível | Nome | O que cobra |
|---|---|---|
| 1 | Fundamentos | IP, máscara, gateway, DNS, DHCP, portas, equipamentos |
| 2 | Suporte N1 | Comandos do dia a dia, ler saídas, roteiro de "sem internet", chamados de servidor |
| 3 | Suporte N2 | Sub-redes, VLAN, NAT, firewall, acesso remoto, administração de servidores |
| 4 | Suporte N3 | AD e Microsoft 365, backup e ransomware, monitoramento e failover |
| 5 | Projeto | Diagnóstico de cliente, matriz de riscos, custo em 5 anos, proposta |

Cada desafio é um arquivo em `content/desafios/`. O frontmatter tem `tipo: desafio`, `nivel` (1 a 5), `ordem` dentro do nível e `relacionados`, que são as páginas cobradas pelo desafio. Essas páginas ganham um quadro "Teste-se" na lateral. No corpo, cada questão é um bloco ` ```questao ` com YAML:

| `tipo` | Campos | Como a pessoa responde |
|---|---|---|
| `escolha` | `certa` e `erradas` (2 ou mais) | Escolhe uma alternativa |
| `multipla` | `certas` e `erradas` | Marca todas as corretas |
| `ordem` | `itens`, já na ordem certa | Reordena os itens |
| `digitar` | `respostas` aceitas e `dica` (opcional) | Digita a resposta |
| `associar` | `pares`, uma linha `- [esquerda, direita]` por par | Liga cada item ao par certo |

Toda questão tem `pergunta` (Markdown), `explicacao` (aparece depois de responder) e `revisar` (ids das páginas para estudar se errar). Para analisar uma saída de comando, use `saida: |` e, se quiser, `linguagem: powershell`. O app embaralha as alternativas a cada tentativa, então escreva a certa onde quiser. Na resposta digitada, maiúsculas, espaços extras, crases e ponto final não contam.

```yaml
tipo: escolha
pergunta: O PC recebeu o IP `169.254.10.5`. O que isso indica?
certa: Ele não conseguiu falar com o servidor DHCP
erradas:
  - O IP está em conflito com outro aparelho
  - O DNS está fora do ar
explicacao: A faixa `169.254.0.0/16` (APIPA) é o IP que o Windows dá a si mesmo quando nenhum [[dhcp]] responde.
revisar: [dhcp]
```

O `npm run check` valida cada questão e aponta a linha do erro. Ele também confere se as páginas em `revisar` e `relacionados` existem e exige pelo menos 4 questões por desafio.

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
