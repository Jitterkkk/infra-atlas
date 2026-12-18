---
id: dhcp
titulo: DHCP
tipo: termo
categoria: redes
nivel: basico
resumo: Serviço que entrega IP, máscara, gateway e DNS automaticamente para quem conecta na rede.
sinonimos: [Dynamic Host Configuration Protocol, servidor DHCP, lease, concessão, DHCP relay, ip helper]
tags: [servicos-de-rede, enderecamento]
relacionados: [endereco-ip, gateway, dns, endereco-mac, vlan, active-directory, rede-de-visitantes]
---

## O que é?

O **DHCP (Dynamic Host Configuration Protocol)** distribui configurações de rede automaticamente. Quando você liga um notebook na rede e ele "simplesmente funciona", foi o DHCP que entregou:

- [[endereco-ip]] e [[mascara-de-rede]]
- [[gateway]] padrão
- servidores [[dns]]
- por quanto tempo esse IP vale (o *lease*)

> [!ANALOGIA]
> O DHCP é a **recepção de um hotel**. Você chega sem quarto, pede um, recebe a chave (o IP) **por um tempo** (a concessão) e ainda leva as informações da casa: onde fica a saída (gateway) e o telefone da recepção (DNS). Quando o tempo acaba, você renova ou devolve a chave.

## Como funciona?

A troca tem 4 mensagens, conhecidas como **DORA**:

1. **Discover**: o cliente grita em broadcast "tem algum servidor DHCP aí?"
2. **Offer**: o servidor oferece um IP livre do *pool*
3. **Request**: o cliente aceita "quero esse"
4. **Ack**: o servidor confirma e registra o empréstimo

Usa UDP 67 (servidor) e 68 (cliente). Na metade do tempo de lease, o cliente tenta renovar.

Além do básico, o DHCP entrega **opções**:

| Opção | O que entrega | Quem usa |
|---|---|---|
| 3 | Gateway (router) | Todo mundo |
| 6 | Servidores DNS | Todo mundo |
| 15 | Domínio (ex.: `empresa.local`) | Redes com AD |
| 43 | Info do fabricante (ex.: IP da controladora) | Access points |
| 66 / 67 | Servidor TFTP / arquivo de boot | Telefones IP, boot PXE |

```cena
titulo: DORA, o PC pegando IP passo a passo
equipamentos:
  - id: pc
    tipo: pc
    nome: PC novo
    linhas: [IP (nenhum ainda), "MAC 3C:52:82:1A:2B:3C"]
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0]
  - id: rt
    tipo: roteador
    nome: Roteador (DHCP)
    linhas: [192.168.1.1, pool .100 a .200]
    pos: [2, 0]
  - id: nb
    tipo: notebook
    nome: Notebook
    linhas: [192.168.1.33]
    pos: [1, 1]
cabos: [pc - sw, sw - rt, sw - nb]
tabelas:
  - id: leases
    titulo: Concessões no roteador (leases)
    colunas: [MAC, IP, Validade]
    linhas:
      - [E8:6A:64:10:20:30, 192.168.1.33, 23 h]
passos:
  - texto: Um PC novo é ligado na rede. Ele **não tem IP** e nem sabe quem é o servidor DHCP.
    destaque: [pc]
  - texto: "**D**iscover: ele grita para a rede toda (broadcast) pedindo um IP. Como ainda não tem IP, sai com origem **0.0.0.0**."
    envia: [pc > sw > rt, pc > sw > nb]
    rotulo: DISCOVER
    tipo: broadcast
    campos:
      IP origem: 0.0.0.0 (ainda não tenho)
      IP destino: 255.255.255.255 (todos)
      MAC origem: 3C:52:82:1A:2B:3C
      Pedido: Tem algum servidor DHCP aí?
  - texto: "**O**ffer: o roteador separa um IP livre do pool e oferece, junto com o resto da configuração."
    envia: rt > sw > pc
    rotulo: OFFER
    tipo: resposta
    campos:
      IP oferecido: 192.168.1.105
      Máscara: 255.255.255.0
      Gateway: 192.168.1.1
      DNS: 192.168.1.1
      Validade: 1 dia
  - texto: "**R**equest: o PC aceita, ainda em broadcast, para que outros servidores DHCP (se houver) saibam que a oferta deles não foi escolhida."
    envia: [pc > sw > rt, pc > sw > nb]
    rotulo: REQUEST
    tipo: broadcast
    campos:
      Pedido: Quero o 192.168.1.105
      Servidor escolhido: 192.168.1.1
  - texto: "**A**ck: o servidor confirma e anota a concessão. Pronto: o PC tem IP, máscara, gateway e DNS. As 4 etapas formam o **DORA**."
    envia: rt > sw > pc
    rotulo: ACK
    tipo: resposta
    atualiza:
      pc: [IP 192.168.1.105, "MAC 3C:52:82:1A:2B:3C"]
    tabelas:
      leases:
        - [3C:52:82:1A:2B:3C, 192.168.1.105, 1 dia]
  - texto: "Na metade da validade o PC renova direto com o servidor, sem broadcast. Se nenhum servidor responder ao Discover, o Windows se dá um IP **169.254.x.x** (APIPA): sinal claro de que **o DHCP não chegou** até ele."
    destaque: [pc]
```

## Como age nos equipamentos?

- **Servidor DHCP** pode estar no [[roteador]] (comum em MikroTik), num [[windows-server]], no [[firewall]] ou num switch camada 3.
- **Broadcast não atravessa roteador.** Se o servidor está em outra [[vlan]], o roteador/switch L3 daquela VLAN precisa de **DHCP relay** (no Cisco: `ip helper-address`) para repassar o pedido.
- **Reserva (IP fixo via DHCP)**: amarra um IP a um [[endereco-mac]]. Ideal para impressoras e câmeras: o IP nunca muda e a configuração continua centralizada.
- **DHCP fora do servidor**: em escritório pequeno com um servidor só (que também é o controlador de domínio do [[active-directory]]), levar o DHCP para o gateway faz a rede continuar entregando IP mesmo com o servidor desligado. Enquanto o AD existir, o gateway entrega o DC como DNS.

## Na prática

No cliente:

```powershell
ipconfig /release
ipconfig /renew
ipconfig /all        # mostra "Servidor DHCP" e validade da concessão
```

```bash
sudo dhclient -r && sudo dhclient     # ou: nmcli connection up <nome>
```

No MikroTik:

```routeros
/ip dhcp-server setup                         # assistente: interface, pool, gateway, DNS
/ip dhcp-server lease print                   # quem pegou qual IP
/ip dhcp-server lease make-static [find address=192.168.88.50]   # vira reserva
```

No Cisco:

```cisco
! Relay: na interface da VLAN, aponta para o servidor DHCP
interface Vlan20
 ip helper-address 10.0.0.10
! Servidor DHCP no próprio equipamento
ip dhcp excluded-address 192.168.20.1 192.168.20.49
ip dhcp pool VLAN20
 network 192.168.20.0 255.255.255.0
 default-router 192.168.20.1
 dns-server 1.1.1.1 8.8.8.8
```

```anatomia
titulo: O que olhar no ipconfig /all
linhas:
  - "DHCP Habilitado . . . . : [dhcp:Sim]"
  - "Endereço IPv4 . . . . . : [ip:192.168.1.105](Preferencial)"
  - "Concessão Obtida. . . . : [lease:segunda-feira, 15 de dezembro de 2026 09:02:11]"
  - "Gateway Padrão. . . . . : [gw:192.168.1.1]"
  - "Servidor DHCP . . . . . : [srv:192.168.1.1]"
  - "Servidores DNS. . . . . : [dns:192.168.1.1]"
grupos:
  dhcp: DHCP ligado | **Sim** = o IP veio do DHCP. **Não** = alguém configurou à mão.
  ip: IP recebido | Se começar com **169.254**, o DHCP não respondeu.
  lease: Concessão | Quando o IP foi entregue. A linha de baixo mostra quando expira.
  gw: Gateway | Também veio do DHCP. Vazio = não sai da rede.
  srv: Quem entregou | Essencial quando há **dois DHCPs** na rede.
  dns: DNS | Entregue pelo DHCP. Se apontar para algo estranho, a internet "cai".
```

> [!SITUACAO]
> **"Metade da sala ficou sem internet depois do almoço."** As máquinas afetadas pegaram IP `192.168.0.x`, mas a rede é `192.168.1.0/24`.
>
> No `ipconfig /all`, o **Servidor DHCP** aparece como `192.168.0.1`, que não é o roteador da empresa. Alguém ligou um **roteador doméstico** numa tomada de rede (um DHCP "intruso"). Ache o MAC desse 192.168.0.1 na tabela do [[switch]], desligue o aparelho e rode `ipconfig /release` e `ipconfig /renew` nas máquinas. Para evitar: **DHCP snooping** no switch.

## Problemas comuns

- **Cliente com IP `169.254.x.x`**: não recebeu resposta. Servidor parado, [[vlan]] errada, falta de relay ou pool esgotado.
- **Pool esgotado**: rede de visitantes com lease longo. Diminua o lease (ex.: 1h) ou aumente a rede.
- **DHCP "pirata"**: alguém liga um roteador doméstico na rede e os PCs começam a pegar `192.168.0.x`. Ache o MAC do servidor falso (`ipconfig /all` mostra o IP do servidor DHCP) e localize a porta no [[switch]]. Prevenção: *DHCP snooping*.
- **IP fixo dentro do range do DHCP**: conflito mais cedo ou mais tarde.
- **Impressora que "some"**: o IP dela mudou pelo DHCP, ou ela foi instalada por descoberta automática (WSD). Reserve o IP e instale pela porta TCP/IP padrão (ver [[primeiros-socorros-cliente-novo]]).
