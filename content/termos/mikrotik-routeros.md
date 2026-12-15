---
id: mikrotik-routeros
titulo: MikroTik RouterOS
tipo: termo
categoria: equipamentos
nivel: intermediario
resumo: O sistema dos roteadores MikroTik. Acessado pelo Winbox, WebFig ou terminal, com comandos organizados em menus como /ip address e /ip route.
sinonimos: [MikroTik, RouterOS, Winbox, WebFig, RouterBOARD, RB, CHR, hEX, CCR]
tags: [mikrotik, cli, hardware]
relacionados: [roteador, firewall, nat, vlan, vpn, snmp]
---

## O que é?

**RouterOS** é o sistema operacional dos equipamentos **MikroTik** (RouterBOARD como hEX e RB, CCR, switches CRS, e o **CHR**, versão virtual para rodar em VM ou nuvem). É muito usado por provedores e empresas pequenas e médias por ser barato e completo.

Formas de acesso:

| Ferramenta | Porta | Observação |
|---|---|---|
| **Winbox** | TCP 8291 | Programa gráfico. Também conecta **pelo MAC**, sem IP |
| WebFig | 80/443 | Interface web |
| [[ssh]] | 22 | Terminal |
| Terminal no Winbox | | Mesmo terminal, dentro do Winbox |

Padrões de fábrica: IP `192.168.88.1`, usuário `admin`. Equipamentos mais novos vêm com **senha aleatória impressa na etiqueta**.

Versões: **v6** (antiga, ainda muito comum em campo) e **v7** (atual: WireGuard, roteamento reescrito). Comandos de roteamento dinâmico mudaram bastante entre elas.

## Como funciona?

Tudo é organizado em **menus hierárquicos**, e o terminal e o Winbox mostram a mesma estrutura:

```routeros
/interface              # portas físicas, bridge, vlan, túneis
/ip address             # IPs
/ip route               # rotas
/ip firewall filter     # firewall
/ip firewall nat        # NAT
/ip dhcp-server         # DHCP
/ip dns                 # DNS
/system                 # identidade, relógio, backup, pacotes, usuários
/tool                   # ping, traceroute, torch, bandwidth test
```

Verbos em todo menu: `print`, `add`, `set`, `remove`, `enable`, `disable`, e `find` para selecionar itens:

```routeros
/ip address remove [find address="192.168.10.1/24"]
/interface set ether5 comment="Impressora RH"
```

`Tab` completa comandos e `?` mostra a ajuda de onde você está.

**Safe Mode**: com ele ligado (Ctrl+X no terminal, botão *Safe Mode* no Winbox), se a conexão cair, **tudo o que você fez é desfeito**. Use sempre que mexer em firewall, IP, bridge ou VLAN remotamente.

## Como age nos equipamentos?

Funções comuns de um MikroTik:

- Roteador de borda com [[nat]] e [[firewall]]
- Cliente PPPoE (link de fibra) ou concentrador PPPoE (provedor)
- [[vpn]]: WireGuard (v7), IPsec, L2TP, SSTP, OpenVPN
- Servidor [[dhcp]] e cache [[dns]]
- [[vlan]] e roteamento entre elas
- Controladora de APs (CAPsMAN)
- Monitorado no [[zabbix]] via [[snmp]]

## Na prática

Comandos do dia a dia:

```routeros
/system resource print                      # CPU, memória, uptime, versão
/system identity print
/interface print stats
/ip address print
/ip route print
/ip firewall filter print stats
/ip firewall nat print
/ip dhcp-server lease print
/ip arp print
/log print where topics~"error|critical|warning"
/tool ping 8.8.8.8 count=5
/tool traceroute 8.8.8.8
/tool torch interface=ether1                # tráfego em tempo real por IP/porta
```

Atualizar (fora do horário de pico, com backup feito):

```routeros
/system package update check-for-updates
/system package update install              # reinicia
/system routerboard upgrade                 # firmware da placa, depois reinicie de novo
```

Procedimentos: [[primeiro-acesso-mikrotik]], [[configuracao-basica-roteador]], [[backup-configuracao-roteador]].

## Problemas comuns

- **Perdeu o acesso por IP**: conecte o Winbox pelo **MAC** a partir de uma máquina no mesmo segmento. Último recurso: reset pelo botão ou Netinstall.
- **Winbox não conecta de fora**: regra de firewall na chain `input` bloqueando a porta 8291 (o que é bom; acesse via [[vpn]]).
- **Roteador virou "open resolver"**: `allow-remote-requests=yes` com a porta 53 aberta na WAN. Bloqueie a 53 vindo de fora no [[firewall]].
- **Atualizou o RouterOS e esqueceu do firmware**: rode `/system routerboard upgrade` e reinicie.
