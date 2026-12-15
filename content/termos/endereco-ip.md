---
id: endereco-ip
titulo: Endereço IP
tipo: termo
categoria: redes
nivel: basico
resumo: O "endereço" de um dispositivo na rede. É com ele que os pacotes sabem de onde vêm e para onde vão.
sinonimos: [IP, IPv4, IPv6, Internet Protocol]
tags: [camada-3, enderecamento, ipv4, ipv6]
relacionados: [mascara-de-rede, gateway, dhcp, dns, endereco-mac, arp, nat]
---

## O que é?

O **IP (Internet Protocol)** é o protocolo da camada 3 do [[modelo-osi]], responsável por **endereçar** e **encaminhar** pacotes entre redes. O *endereço IP* é o número que identifica uma interface (placa de rede, porta de roteador, VM) dentro de uma rede.

Uma forma fácil de pensar: o [[endereco-mac]] é o "CPF" da placa (vem de fábrica), e o IP é o "endereço da casa" (muda conforme a rede em que ela está).

Exemplo de IPv4: `192.168.10.25`. São quatro números de 0 a 255 (os *octetos*), 32 bits no total.

| | IPv4 | IPv6 |
|---|---|---|
| Tamanho | 32 bits | 128 bits |
| Exemplo | `192.168.1.10` | `2804:14c:65a1::10` |
| Quantidade | ~4,3 bilhões | praticamente infinita |
| Escrita | decimal com pontos | hexadecimal com `:` |

```anatomia
titulo: Desmontando um endereço IP
linhas:
  - Endereço: "[rede:192.168.1].[host:20]"
  - Com prefixo: "[rede:192.168.1].[host:20][pref:/24]"
  - Em binário: "[rede:11000000.10101000.00000001].[host:00010100]"
grupos:
  rede: Parte de rede | Igual para todo mundo da mesma rede. É a "rua".
  host: Parte do host | O "número da casa". Cada equipamento da rede tem um diferente (numa /24, de .1 a .254).
  pref: Prefixo | Quantos bits são de rede. /24 = os 3 primeiros números. Quem define isso é a [[mascara-de-rede]].
rodape: São 4 números de 0 a 255 (4 bytes = 32 bits). Por baixo, o computador só enxerga os bits.
```

> [!ANALOGIA]
> O IP é o **endereço de uma casa**: uma parte é a rua (rede) e a outra é o número (host). Quem mora na mesma rua se fala direto. Para mandar algo para outra rua, você entrega na **portaria** do condomínio, que é o [[gateway]].
>
> E o IP privado é como um **ramal**: o ramal 2031 existe em milhares de empresas e só vale lá dentro. Para falar com o mundo, a empresa usa o número externo, o IP público (o [[nat]] faz essa troca).

## Como funciona?

Todo IP tem duas partes, separadas pela [[mascara-de-rede]]:

- **Rede**: a "rua" (ex.: `192.168.10.`)
- **Host**: a "casa" naquela rua (ex.: `.25`)

Em `192.168.10.25/24`, a rede é `192.168.10.0` e o host é o `25`.

Quando um computador quer falar com outro IP:

1. Compara o IP de destino com a própria rede (usando a máscara).
2. **Mesma rede?** Descobre o MAC do destino com [[arp]] e entrega direto.
3. **Outra rede?** Manda o pacote para o [[gateway]], que encaminha usando a [[tabela-de-roteamento]].

### Faixas que você vai ver todo dia

| Faixa | Para que serve |
|---|---|
| `10.0.0.0/8` | Privada (redes corporativas grandes) |
| `172.16.0.0/12` | Privada (de 172.16.x.x até 172.31.x.x) |
| `192.168.0.0/16` | Privada (redes pequenas e domésticas) |
| `100.64.0.0/10` | CGNAT: o provedor faz NAT antes de chegar em você |
| `127.0.0.0/8` | Loopback, a própria máquina (`127.0.0.1`) |
| `169.254.0.0/16` | APIPA: a máquina **não conseguiu** IP do [[dhcp]] |

IP privado não sai "cru" para a internet: o roteador faz [[nat]] e troca pelo IP público.

Toda vez que vai mandar um pacote, o computador faz uma pergunta simples: **o destino está na minha rede?**

```cena
titulo: Mesma rede ou outra rede? O IP e a máscara decidem
equipamentos:
  - id: pc
    tipo: pc
    nome: PC do financeiro
    linhas: [192.168.1.20/24]
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0]
  - id: imp
    tipo: impressora
    nome: Impressora
    linhas: [192.168.1.50]
    pos: [2, 0]
  - id: rt
    tipo: roteador
    nome: Roteador (gateway)
    linhas: [192.168.1.1]
    pos: [1, 1]
  - id: net
    tipo: internet
    nome: Internet
    linhas: [DNS 8.8.8.8]
    pos: [2, 1]
cabos: [pc - sw, sw - imp, sw - rt, rt - net]
areas:
  - nome: Rede local 192.168.1.0/24
    itens: [pc, sw, imp]
    cor: azul
passos:
  - texto: O PC tem o IP **192.168.1.20/24**. Pela máscara, ele sabe que a rede dele é tudo que começa com **192.168.1**.
    destaque: [pc]
  - texto: "Hora de imprimir em **192.168.1.50**. Começa com 192.168.1? **Sim**: mesma rede, então o PC entrega **direto**, sem passar pelo roteador."
    envia: pc > sw > imp
    rotulo: Impressão
    campos:
      IP origem: 192.168.1.20
      IP destino: 192.168.1.50
      Decisão: mesma rede, entrega direto
  - texto: "Agora o PC quer falar com **8.8.8.8**. Começa com 192.168.1? **Não**: é outra rede. Então ele entrega para o [[gateway]], o único que sabe sair daqui."
    envia: pc > sw > rt
    rotulo: Consulta
    campos:
      IP origem: 192.168.1.20
      IP destino: 8.8.8.8
      Decisão: outra rede, manda pro gateway
  - texto: O roteador consulta a [[tabela-de-roteamento]] e manda para a internet. Na saída ele troca o IP de origem pelo IP **público** da empresa, que é o [[nat]].
    envia: rt > net
    rotulo: Consulta
    destaque: [rt]
    campos:
      IP origem: 203.0.113.10 (público)
      IP destino: 8.8.8.8
    muda: [IP origem]
  - texto: "**Resumo:** com IP + máscara o PC decide sozinho. **Mesma rede**: entrega direto. **Outra rede**: entrega pro gateway. Quase todo problema de \"pinga um, não pinga outro\" começa aqui."
    destaque: [pc]
```

## Como age nos equipamentos?

- **Computador/servidor**: tem IP na placa de rede, vindo do [[dhcp]] ou configurado fixo. Servidores e equipamentos de rede quase sempre usam IP fixo.
- **[[switch]]** (camada 2): não usa IP para encaminhar tráfego, só MAC. Mas o switch gerenciável tem um **IP de gerência** (geralmente numa [[vlan]] de gerência) para você acessar por [[ssh]] ou web, e para o [[zabbix]] monitorar via [[snmp]].
- **[[roteador]]**: tem **um IP em cada interface**, um para cada rede que ele conecta. Ex.: `ether1` com o IP público do link e `bridge-lan` com `192.168.88.1/24`. É ele o gateway da rede interna.
- **[[firewall]]**: decide o que passa olhando IP de origem/destino e portas.
- **Nuvem**: cada VM recebe IP privado da sub-rede da [[vpc]]. IP público é opcional e associado à parte.

## Na prática

Ver o IP da máquina:

```powershell
ipconfig            # resumo
ipconfig /all       # inclui MAC, servidor DHCP e DNS
```

```bash
ip -br a            # Linux: resumo por interface
ip a show eth0
```

No roteador:

```routeros
# MikroTik
/ip address print
/ip address add address=192.168.10.1/24 interface=bridge-lan comment="Gateway LAN"
```

```cisco
! Cisco
show ip interface brief
interface GigabitEthernet0/1
 ip address 192.168.10.1 255.255.255.0
 no shutdown
```

Descobrir o IP público por onde você sai para a internet:

```bash
curl ifconfig.me
```

> [!DICA]
> Reserve uma parte da faixa para IPs fixos (ex.: `.1` a `.49`) e deixe o resto para o DHCP. Assim nunca dá conflito.

> [!SITUACAO]
> **"Os dois PCs estão no mesmo switch e não se enxergam."**
>
> - PC A: `192.168.1.20 / 255.255.255.0`
> - PC B: `192.168.10.20 / 255.255.255.0`, alguém digitou o IP errado.
>
> Para o PC A, o B está **em outra rede** (192.168.**10** ≠ 192.168.**1**), então ele manda para o gateway, que não tem rota para 192.168.10.0. Estar no mesmo switch não importa, o que vale é o IP. Confira com `ipconfig` nos dois e corrija o IP do B (ou deixe em DHCP).

## Problemas comuns

- **IP `169.254.x.x` no Windows**: não pegou IP do DHCP. Verifique cabo/Wi-Fi, a [[vlan]] da porta e se o servidor DHCP está ativo.
- **Conflito de IP** ("outro dispositivo está usando este endereço"): dois equipamentos com o mesmo IP. Use `arp -a` para achar o MAC do intruso.
- **Pinga o IP mas não abre pelo nome**: o problema é [[dns]], não IP.
- **Pinga dentro da rede mas não sai pra internet**: olhe [[gateway]] e [[nat]].
- Roteiro completo: [[diagnostico-sem-internet]].
