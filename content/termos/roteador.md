---
id: roteador
titulo: Roteador
tipo: termo
categoria: equipamentos
nivel: basico
resumo: Equipamento que liga redes diferentes e decide o caminho dos pacotes pelo IP. Na borda da empresa, também faz NAT, firewall, DHCP e VPN.
sinonimos: [router, roteador de borda, RB, routerboard, CPE, CE]
tags: [camada-3, borda, hardware]
relacionados: [tabela-de-roteamento, gateway, nat, firewall, mikrotik-routeros, cisco-ios, switch]
---

## O que é?

O **roteador** conecta redes diferentes (sua LAN com a internet, a matriz com a filial, uma [[vlan]] com outra) e encaminha os pacotes olhando o [[endereco-ip]] de destino. Trabalha na camada 3 do [[modelo-osi]].

O roteador "de borda" de uma empresa costuma acumular várias funções:

- roteamento ([[tabela-de-roteamento]])
- [[nat]] para a LAN sair para a internet
- [[firewall]]
- servidor [[dhcp]] e cache [[dns]]
- terminação de [[vpn]]

Marcas comuns: MikroTik ([[mikrotik-routeros]]), Cisco ([[cisco-ios]]), Ubiquiti, Huawei, Juniper. Firewalls como Fortinet e pfSense também roteiam.

## Como funciona?

Para cada pacote que chega:

1. Lê o IP de destino.
2. Procura a rota mais específica na [[tabela-de-roteamento]].
3. Diminui o **TTL** em 1 (se chegar a 0, descarta: é isso que evita loop infinito e é o que o [[traceroute]] usa).
4. Descobre o MAC do próximo salto via [[arp]] e reenvia o pacote pela interface de saída, com novos MACs.

Desenho típico de borda:

```texto
Internet
   │
[ether1 - WAN: 200.200.200.2/30, gateway 200.200.200.1]
 ROTEADOR (NAT, firewall, DHCP, VPN)
[bridge-lan: 192.168.10.1/24]  ← gateway dos PCs
   │
 Switch ── PCs, impressoras, APs
```

## Como age nos equipamentos?

- **Interfaces**: cada porta é uma rede diferente (WAN, LAN, VLANs, túneis de VPN). Diferente do [[switch]], em que todas as portas são a mesma rede.
- **Na LAN**: o IP do roteador é o [[gateway]] de todos.
- **No provedor**: o roteador do cliente aponta a rota padrão para o IP do provedor.
- **Em redundância**: dois links, duas rotas padrão com prioridades (failover) ou balanceamento.
- **Monitoramento**: o [[zabbix]] coleta tráfego por interface, CPU e status via [[snmp]].

## Na prática

O que olhar ao chegar num roteador que você não conhece:

| O que ver | MikroTik | Cisco |
|---|---|---|
| Modelo, versão, uptime | `/system resource print` | `show version` |
| Interfaces e status | `/interface print` | `show ip interface brief` |
| IPs | `/ip address print` | `show running-config \| section interface` |
| Rotas | `/ip route print` | `show ip route` |
| NAT | `/ip firewall nat print` | `show ip nat translations` |
| Firewall | `/ip firewall filter print stats` | `show access-lists` |
| Vizinhos (ARP) | `/ip arp print` | `show ip arp` |
| Logs | `/log print` | `show logging` |

Antes de qualquer mudança: [[backup-configuracao-roteador]]. Para montar do zero: [[configuracao-basica-roteador]].

## Problemas comuns

- **Perdeu o acesso depois de uma mudança**: no MikroTik, use sempre Safe Mode; no Cisco, `reload in 10` antes de mexer (se perder acesso, ele volta sozinho para a config salva).
- **Configuração sumiu depois de reiniciar** (Cisco): esqueceram do `write memory`.
- **CPU alta**: excesso de regras de firewall, ataque, ou tráfego acima da capacidade do modelo.
- **Firmware desatualizado**: roteadores de borda expostos com versão antiga são alvo de ataques conhecidos.
