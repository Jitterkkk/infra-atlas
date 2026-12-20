---
id: tcp-udp-portas
titulo: TCP, UDP e portas
tipo: termo
categoria: redes
nivel: basico
resumo: Os protocolos da camada 4. O IP leva até a máquina; a porta diz qual serviço dentro dela vai atender.
sinonimos: [TCP, UDP, porta, portas conhecidas, socket, three-way handshake, camada 4]
tags: [camada-4, transporte, portas]
relacionados: [firewall, nat, modelo-osi, comandos-de-rede, servicos-do-sistema, servidor-de-arquivos]
---

## O que é?

Na camada 4 do [[modelo-osi]] existem dois protocolos principais:

| | TCP | UDP |
|---|---|---|
| Conexão | Abre conexão antes (handshake) | Manda direto, sem conexão |
| Entrega | Garantida, em ordem, com reenvio | Sem garantia |
| Velocidade | Mais "pesado" | Mais leve e rápido |
| Usado em | Web, SSH, RDP, e-mail, banco de dados | DNS, VoIP, vídeo, SNMP, DHCP, VPN |

A **porta** (0 a 65535) identifica o serviço. O [[endereco-ip]] leva até o servidor; a porta diz se é o site (443), o SSH (22) ou o banco (5432).

```anatomia
titulo: Uma conexão é identificada por IP e porta dos dois lados
linhas:
  - Conexão: "[ipo:192.168.1.20]:[po:51544]  →  [ipd:198.51.100.80]:[pd:443]"
grupos:
  ipo: IP de origem | A sua máquina.
  po: Porta de origem | Sorteada pelo sistema (porta "efêmera", geralmente acima de 49152). Cada aba do navegador usa uma diferente.
  ipd: IP de destino | O servidor.
  pd: Porta de destino | Fixa, é ela que define o serviço. 443 = HTTPS, 22 = SSH, 3389 = RDP, 53 = DNS.
rodape: É essa combinação (protocolo + 2 IPs + 2 portas) que aparece no `netstat -an` e que o firewall e o NAT usam para controlar cada conexão.
```

> [!ANALOGIA]
> O **IP é o endereço do prédio** e a **porta é o número da sala**. Chegar no prédio certo não basta: a sala 443 é a do site, a 3389 é a do acesso remoto. Se ninguém trabalha naquela sala, a porta está "fechada".
>
> E a diferença entre os dois: **TCP** é uma **ligação telefônica** (alô? oi! pode falar, e cada frase é confirmada). **UDP** é mandar um **recado por mensagem**: rápido, sem confirmação de que chegou.

## Como funciona?

Toda conexão é identificada por: **IP origem + porta origem + IP destino + porta destino + protocolo**.

O cliente usa uma porta de origem aleatória e alta (efêmera, ex.: 51544) e o servidor escuta numa porta conhecida.

O TCP abre a conexão com o **three-way handshake**:

1. Cliente → `SYN` ("quero conectar")
2. Servidor → `SYN-ACK` ("pode vir")
3. Cliente → `ACK` ("conectado")

### Portas que você precisa saber

| Porta | Protocolo | Serviço |
|---|---|---|
| 20, 21 | TCP | FTP |
| 22 | TCP | [[ssh]], SFTP |
| 23 | TCP | Telnet (inseguro, evite) |
| 25, 587 | TCP | SMTP (e-mail) |
| 53 | UDP/TCP | [[dns]] |
| 67, 68 | UDP | [[dhcp]] |
| 80, 443 | TCP | HTTP, HTTPS |
| 123 | UDP | NTP (hora) |
| 161, 162 | UDP | [[snmp]] (consulta, traps) |
| 445 | TCP | SMB (compartilhamento Windows, [[servidor-de-arquivos]]) |
| 500, 4500 | UDP | IPsec ([[vpn]]) |
| 1194 | UDP | OpenVPN |
| 3389 | TCP | [[rdp]] |
| 8291 | TCP | Winbox ([[mikrotik-routeros]]) |
| 9100 | TCP | Impressão direta na impressora de rede (RAW, também chamada JetDirect) |
| 10050 | TCP | Zabbix agent ([[zabbix]]) |
| 10051 | TCP | Zabbix server/proxy (trapper, ativo) |
| 51820 | UDP | WireGuard ([[vpn]]) |
| 1433 / 3306 / 5432 | TCP | SQL Server / MySQL / PostgreSQL |

```cena
titulo: O aperto de mão do TCP, e as duas formas de falhar
equipamentos:
  - id: pc
    tipo: pc
    nome: PC
    linhas: [192.168.1.20]
    pos: [0, 0]
  - id: net
    tipo: internet
    nome: Internet
    pos: [1, 0]
  - id: fw
    tipo: firewall
    nome: Firewall
    pos: [2, 0]
  - id: srv
    tipo: servidor
    nome: Servidor
    linhas: [198.51.100.80, "escuta: 443"]
    pos: [3, 0]
cabos: [pc - net, net - fw, fw - srv]
passos:
  - texto: O navegador vai abrir uma página HTTPS, ou seja, **TCP na porta 443**. Antes de mandar qualquer dado, o TCP faz o **aperto de mão em 3 vias**.
    destaque: [pc, srv]
  - texto: "1) **SYN**: \"quero conversar na porta 443\"."
    envia: pc > net > fw > srv
    rotulo: SYN
    campos:
      Porta origem: 51544
      Porta destino: 443
      Flags: SYN
  - texto: "2) **SYN-ACK**: o servidor tem um programa escutando na 443 e responde \"pode vir\"."
    envia: srv > fw > net > pc
    rotulo: SYN-ACK
    tipo: resposta
    campos:
      Porta origem: 443
      Porta destino: 51544
      Flags: SYN + ACK
  - texto: "3) **ACK**: \"combinado\". A conexão fica **ESTABLISHED** (é assim que aparece no `netstat`). Agora os dados vão, cada pedaço é confirmado e o que se perde é reenviado."
    envia: pc > net > fw > srv
    rotulo: ACK
    campos:
      Flags: ACK
      Estado: ESTABLISHED
  - texto: "**Falha tipo 1, conexão recusada:** o pacote chegou, mas nenhum programa escuta naquela porta (ex.: o serviço parou). O servidor responde **RST** na hora."
    envia: srv > fw > net > pc
    rotulo: RST
    tipo: erro
    campos:
      Porta origem: 8080
      Flags: RST (ninguém aqui)
  - texto: "**Falha tipo 2, timeout:** um firewall no caminho **descarta** o SYN e não avisa ninguém. O cliente espera, tenta de novo e desiste depois de vários segundos. Recusado = chegou e não tem serviço. Timeout = algo no caminho bloqueou."
    envia: pc > net > fw
    rotulo: "SYN :3389"
    tipo: erro
    bloqueado: true
  - texto: "E o **UDP**? Não tem nada disso: manda e pronto (DNS, VoIP, vídeo, SNMP). Mais leve e mais rápido, sem garantia de entrega. Por isso testar porta UDP é mais difícil: o silêncio tanto pode ser sucesso quanto bloqueio."
    destaque: [pc]
```

## Como age nos equipamentos?

- **[[firewall]]**: as regras quase sempre falam de porta (ex.: liberar TCP 443 de qualquer lugar, TCP 22 só da rede de gerência).
- **[[nat]]**: o redirecionamento de portas (port forward) manda uma porta do IP público para um IP:porta interno.
- **Servidores**: cada serviço "escuta" numa porta. Se nada escuta, a conexão é recusada.
- **Nuvem**: [[security-group]] é basicamente uma lista de portas liberadas.

## Na prática

Numa rede que você não conhece, as portas abertas dizem **o que é** cada IP. Um scanner de rede (Advanced IP Scanner, Angry IP Scanner, `nmap`) pinga a faixa e testa as portas de quem respondeu: **9100** aberta é impressora, **3389** e **445** é Windows (servidor, quase sempre; PC costuma ter o firewall fechando), **80/443** sozinhas é algo com painel web (roteador, câmera, nobreak com placa de rede).

```bash
nmap -sn 192.168.1.0/24                              # quem responde na faixa
nmap -p 22,80,443,445,3389,9100 192.168.1.0/24       # e com que portas abertas
```

Testar se uma porta responde:

```powershell
Test-NetConnection 10.0.0.5 -Port 3389
netstat -ano | findstr :443             # quem está usando a 443 (último número = PID)
Get-NetTCPConnection -State Listen      # portas escutando
```

```bash
nc -zv 10.0.0.5 22
ss -tulpn                                # portas escutando e o processo
```

> [!ATENCAO]
> Varredura de portas (`nmap`) em rede de cliente só com autorização. Pode disparar alarmes de segurança e é considerado ataque se não combinado.

> [!SITUACAO]
> **"O usuário não consegue acessar o servidor por RDP, mas o ping responde."** O ping prova que a máquina está viva (camada 3). Falta testar a porta (camada 4):
>
> ```powershell
> Test-NetConnection 192.168.1.10 -Port 3389
> ```
>
> - `TcpTestSucceeded : True`: a porta está aberta. O problema é login, permissão ou licença.
> - `False` **na hora**: conexão recusada. O serviço de Área de Trabalho Remota está parado ou desabilitado.
> - `False` **depois de uns 20 segundos**: timeout. O firewall do Windows ou da rede está bloqueando.

## Problemas comuns

- **"Connection refused" / recusada**: o host respondeu, mas nada está escutando naquela porta. Serviço parado ([[servicos-do-sistema]]) ou porta errada.
- **Timeout**: nada respondeu. Normalmente [[firewall]] descartando, rota faltando ou host desligado.
- **Teste de UDP enganoso**: como não há handshake, "sem resposta" no UDP não prova que está fechado.
- **Serviço escutando só em `127.0.0.1`**: funciona localmente e ninguém de fora acessa. Veja com `ss -tulpn` ou `netstat -ano`.
