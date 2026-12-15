---
id: nat
titulo: NAT
tipo: termo
categoria: redes
nivel: intermediario
resumo: Tradução de endereços. É o que permite uma rede inteira de IPs privados sair para a internet com um IP público, e o que faz o redirecionamento de portas.
sinonimos: [Network Address Translation, masquerade, PAT, SNAT, DNAT, port forward, redirecionamento de portas, CGNAT]
tags: [camada-3, borda, internet]
relacionados: [endereco-ip, roteador, firewall, tcp-udp-portas, gateway]
---

## O que é?

**NAT (Network Address Translation)** troca o [[endereco-ip]] (e às vezes a porta) dos pacotes ao passar pelo [[roteador]] ou [[firewall]]. Existem três usos principais:

| Tipo | Direção | Para que serve |
|---|---|---|
| **SNAT / masquerade / PAT** | Saída | Vários IPs privados saem com o IP público do roteador |
| **DNAT / port forward** | Entrada | Uma porta do IP público vai para um servidor interno |
| **NAT 1:1** | Ambos | Um IP público inteiro mapeado para um IP privado |

## Como funciona?

Exemplo de saída (masquerade):

1. O PC `192.168.10.25:51544` acessa `142.250.0.10:443`.
2. O roteador troca a origem para o IP público `200.200.200.2:40001` e anota isso na **tabela de conexões** (conntrack).
3. A resposta volta para `200.200.200.2:40001`.
4. O roteador consulta a tabela, "destroca" e entrega para `192.168.10.25:51544`.

Como cada conexão usa uma porta diferente no IP público, milhares de máquinas compartilham um único IP. Isso é o **PAT** (NAT com sobrecarga de portas).

No **port forward** é o contrário: quem vem da internet em `200.200.200.2:8443` é mandado para `192.168.10.20:443`.

## Como age nos equipamentos?

- **Roteador/firewall de borda**: faz o NAT de saída da LAN e os redirecionamentos.
- **Provedor com CGNAT**: o próprio provedor faz NAT antes de você. O IP na WAN do seu roteador é `100.64.x.x` ou outro privado, e **port forward de fora não funciona**, porque o IP público não é seu.
- **Nuvem**: VMs em sub-rede privada saem para a internet por um **NAT Gateway** ([[vpc]]).
- **NAT e [[firewall]]**: NAT não é firewall. Abrir um port forward expõe o serviço; proteja com regra de firewall (origem permitida).

## Na prática

MikroTik:

```routeros
# Saída para a internet
/ip firewall nat add chain=srcnat out-interface=ether1 action=masquerade comment="Saida internet"

# Port forward: 8443 público -> servidor interno 443
/ip firewall nat add chain=dstnat in-interface=ether1 protocol=tcp dst-port=8443 \
    action=dst-nat to-addresses=192.168.10.20 to-ports=443 comment="Sistema X"

/ip firewall nat print stats
```

Cisco:

```cisco
interface GigabitEthernet0/0
 ip nat outside
interface GigabitEthernet0/1
 ip nat inside
!
access-list 1 permit 192.168.10.0 0.0.0.255
ip nat inside source list 1 interface GigabitEthernet0/0 overload
ip nat inside source static tcp 192.168.10.20 443 interface GigabitEthernet0/0 8443
!
show ip nat translations
```

> [!PERIGO]
> Nunca faça port forward de [[rdp]] (3389), Winbox (8291) ou [[ssh]] aberto para a internet inteira. São os serviços mais atacados. Use [[vpn]] ou limite a origem no firewall.

## Problemas comuns

- **Port forward não funciona**: confira se o IP da WAN do roteador é o mesmo que aparece em `curl ifconfig.me`. Se não for, há CGNAT ou outro NAT antes.
- **Sem internet, mas pinga o gateway do provedor a partir do roteador**: falta a regra de masquerade.
- **Acessar o IP público de dentro da LAN não funciona**: precisa de *hairpin NAT* (ou use o IP/nome interno).
- **Conexões caindo em grande volume**: tabela de conexões cheia em roteador pequeno.
