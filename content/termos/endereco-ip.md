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

## Problemas comuns

- **IP `169.254.x.x` no Windows**: não pegou IP do DHCP. Verifique cabo/Wi-Fi, a [[vlan]] da porta e se o servidor DHCP está ativo.
- **Conflito de IP** ("outro dispositivo está usando este endereço"): dois equipamentos com o mesmo IP. Use `arp -a` para achar o MAC do intruso.
- **Pinga o IP mas não abre pelo nome**: o problema é [[dns]], não IP.
- **Pinga dentro da rede mas não sai pra internet**: olhe [[gateway]] e [[nat]].
- Roteiro completo: [[diagnostico-sem-internet]].
