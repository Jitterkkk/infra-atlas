---
id: arp
titulo: ARP
tipo: termo
categoria: redes
nivel: basico
resumo: O protocolo que descobre o MAC de um IP dentro da mesma rede. É a ponte entre a camada 3 (IP) e a camada 2 (MAC).
sinonimos: [Address Resolution Protocol, tabela ARP, cache ARP, neighbor]
tags: [camada-2, camada-3]
relacionados: [endereco-ip, endereco-mac, gateway, switch]
---

## O que é?

O **ARP (Address Resolution Protocol)** responde à pergunta: *"qual é o MAC de quem tem este IP?"*. Sem ele, o computador sabe o [[endereco-ip]] do destino mas não consegue montar o quadro Ethernet, que precisa do [[endereco-mac]].

No IPv6, quem faz esse papel é o NDP (Neighbor Discovery).

> [!ANALOGIA]
> Você chega numa sala de reunião e precisa entregar um documento para o **Carlos**, mas não sabe quem ele é. Você pergunta em voz alta: *"Quem aqui é o Carlos?"*. Todo mundo escuta, mas só o Carlos levanta a mão: *"Sou eu, estou nesta cadeira"*. Você anota onde ele senta para não ter que gritar de novo. O nome é o **IP**, a cadeira é o **MAC** e o seu caderninho é a **tabela ARP**.

## Como funciona?

1. O PC `192.168.1.20` quer falar com `192.168.1.1`.
2. Manda um **broadcast**: *"Quem tem 192.168.1.1? Responda para 192.168.1.20"*.
3. Só o dono do IP responde (unicast): *"192.168.1.1 está em AC:1F:6B:2D:4E:90"*.
4. O PC guarda isso no **cache ARP** por alguns minutos e não pergunta de novo.

Existe também o **ARP gratuito** (gratuitous ARP): o equipamento se anuncia sem ninguém perguntar. É usado em failover (VRRP, clusters) para avisar "agora esse IP está comigo".

```cena
titulo: O PC descobre o MAC da impressora
equipamentos:
  - id: pc
    tipo: pc
    nome: PC
    linhas: [192.168.1.20, "MAC 3C:52:82:1A:2B:3C"]
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0]
  - id: imp
    tipo: impressora
    nome: Impressora
    linhas: [192.168.1.50, "MAC 00:1B:A9:4C:7D:21"]
    pos: [2, 0]
  - id: nb
    tipo: notebook
    nome: Notebook
    linhas: [192.168.1.33]
    pos: [1, 1]
  - id: cam
    tipo: camera
    nome: Câmera
    linhas: [192.168.1.60]
    pos: [2, 1]
cabos: [pc - sw, sw - imp, sw - nb, sw - cam]
tabelas:
  - id: arp
    titulo: Tabela ARP do PC (arp -a)
    colunas: [IP, MAC, Tipo]
passos:
  - texto: O PC quer imprimir em **192.168.1.50**. Ele sabe o IP, mas para montar o quadro precisa do **MAC**. A tabela ARP dele ainda não tem esse IP.
    destaque: [pc]
  - texto: "Ele pergunta para a rede inteira (**broadcast**): *quem tem 192.168.1.50?* O switch repassa para **todas as portas**. Todo mundo recebe, mas só quem tem esse IP vai responder."
    envia: [pc > sw > imp, pc > sw > nb, pc > sw > cam]
    rotulo: Quem tem .50?
    tipo: broadcast
    campos:
      MAC destino: FF:FF:FF:FF:FF:FF (todos)
      MAC origem: 3C:52:82:1A:2B:3C
      Pergunta: Quem tem 192.168.1.50?
  - texto: A impressora responde **só para o PC** (unicast), dizendo o MAC dela. O PC anota na tabela ARP.
    envia: imp > sw > pc
    rotulo: Sou eu!
    tipo: resposta
    campos:
      MAC destino: 3C:52:82:1A:2B:3C (só o PC)
      Resposta: 192.168.1.50 está em 00:1B:A9:4C:7D:21
    tabelas:
      arp:
        - [192.168.1.50, 00-1b-a9-4c-7d-21, dinâmico]
  - texto: Agora sim o trabalho de impressão vai direto para o MAC da impressora. Nas próximas vezes o PC nem pergunta, usa a tabela (até a entrada expirar, alguns minutos depois).
    envia: pc > sw > imp
    rotulo: Impressão
    campos:
      MAC destino: 00:1B:A9:4C:7D:21
      IP destino: 192.168.1.50
      Porta destino: 9100 (impressão RAW)
  - texto: "E se o destino fosse de **outra rede**? O PC faria o ARP do [[gateway]], não do destino final. Por isso no `arp -a` só aparecem vizinhos da mesma rede, nunca o MAC de um site."
    destaque: [pc]
```

## Como age nos equipamentos?

- **Computadores e servidores**: mantêm a tabela ARP dos vizinhos com quem falaram.
- **[[roteador]]**: faz ARP em cada interface para entregar ao host final ou ao próximo salto. A tabela ARP do roteador é ótima para inventário: mostra **todo mundo** que está falando naquela rede.
- **[[switch]] camada 2**: não faz ARP, só repassa o broadcast. Switch camada 3 (que roteia) faz.

## Na prática

```powershell
arp -a                    # ver cache
arp -d *                  # limpar cache (prompt como administrador)
```

```bash
ip neigh                  # ver
sudo ip neigh flush all   # limpar
```

```routeros
/ip arp print
/ip arp print where address=192.168.1.50
```

```cisco
show ip arp
clear arp-cache
```

> [!DICA]
> Truque para descobrir quem está num IP: `ping 192.168.1.50`, depois `arp -a`. Pegue o MAC e consulte o fabricante pelo OUI (os 6 primeiros dígitos). "É uma impressora HP" ou "é uma câmera Intelbras" já ajuda muito.

> [!SITUACAO]
> **"Às vezes funciona, às vezes cai, sem padrão nenhum."** Dois equipamentos ficaram com o **mesmo IP** (um IP fixo esquecido dentro da faixa do DHCP).
>
> Rode `arp -a` algumas vezes seguidas: o MAC daquele IP **fica trocando**. Cada um responde ao ARP e "rouba" o IP por um tempo. No MikroTik, `/ip arp print where address=192.168.1.50` mostra o MAC da vez. Ache os dois MACs na tabela do switch, descubra quem é quem e tire o IP fixo da faixa do DHCP.

## Problemas comuns

- **Entrada "incompleta"** no roteador: o IP não responde na camada 2. Equipamento desligado, cabo, ou [[vlan]] errada.
- **Conflito de IP**: dois MACs respondendo pelo mesmo IP; a conexão fica "piscando".
- **Equipamento trocado, mesmo IP, ninguém acessa**: cache com o MAC antigo. Limpe a entrada no roteador.
- **ARP spoofing**: ataque em que alguém responde ARP se passando pelo [[gateway]] para interceptar tráfego. Switches gerenciáveis têm proteção (Dynamic ARP Inspection).
