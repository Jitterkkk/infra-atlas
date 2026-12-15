---
id: firewall
titulo: Firewall
tipo: termo
categoria: seguranca
nivel: intermediario
resumo: Filtra o tráfego com regras de origem, destino, porta e estado da conexão. Decide o que entra, o que sai e o que atravessa a rede.
sinonimos: [regras de firewall, ACL, filtro de pacotes, stateful, iptables, nftables, ufw, Windows Firewall, NGFW, UTM]
tags: [seguranca, camada-3, camada-4]
relacionados: [nat, tcp-udp-portas, security-group, vpn, roteador, mikrotik-routeros]
---

## O que é?

Um **firewall** é um conjunto de regras que permite ou bloqueia tráfego com base em:

- IP de origem e destino ([[endereco-ip]])
- protocolo e porta ([[tcp-udp-portas]])
- interface de entrada/saída
- **estado da conexão** (nova, estabelecida, relacionada, inválida)

Onde ele aparece:

| Tipo | Exemplos |
|---|---|
| Firewall dedicado / NGFW | Fortinet (FortiGate), pfSense, OPNsense, Palo Alto, Sophos |
| Firewall do roteador | [[mikrotik-routeros]], ACLs no [[cisco-ios]] |
| Firewall do servidor | Windows Defender Firewall, iptables/nftables, ufw |
| Firewall de nuvem | [[security-group]] (AWS), NSG (Azure) |

## Como funciona?

- As regras são lidas **de cima para baixo** e a **primeira que combinar decide**. A ordem importa.
- Firewalls modernos são **stateful**: lembram as conexões. Se você liberou a saída, a resposta volta sozinha, sem precisar de regra de entrada.
- Boa prática: **negar tudo por padrão** e liberar só o necessário.

No MikroTik e no Linux, as regras se dividem em *chains*:

- **input**: tráfego **para o próprio equipamento** (Winbox, SSH, DNS do roteador)
- **forward**: tráfego que **atravessa** o equipamento (LAN ↔ internet, VLAN ↔ VLAN)
- **output**: tráfego que **sai do próprio equipamento**

## Como age nos equipamentos?

- **Na borda**: protege a rede da internet e o próprio roteador (chain input).
- **Entre [[vlan]]s**: impede que visitantes ou câmeras acessem servidores.
- **No servidor**: segunda camada de proteção; precisa liberar portas como 10050 do [[zabbix]] agent.
- **Na nuvem**: cada VM tem seu [[security-group]].
- Com [[nat]]: o port forward abre a porta e o firewall decide **quem** pode usá-la.

## Na prática

MikroTik, proteção básica do próprio roteador:

```routeros
/ip firewall address-list add list=gerencia address=10.0.99.0/24 comment="Rede de gerencia"

/ip firewall filter
add chain=input connection-state=established,related action=accept comment="Respostas"
add chain=input connection-state=invalid action=drop comment="Invalidos"
add chain=input protocol=icmp action=accept comment="Ping"
add chain=input src-address-list=gerencia action=accept comment="Winbox/SSH so da gerencia"
add chain=input in-interface=ether1 action=drop comment="Resto vindo da WAN"

/ip firewall filter print stats      # contadores: a regra está sendo usada?
```

Windows:

```powershell
Get-NetFirewallProfile | Select Name, Enabled
New-NetFirewallRule -DisplayName "Zabbix Agent" -Direction Inbound -Protocol TCP -LocalPort 10050 -RemoteAddress 10.0.99.10 -Action Allow
```

Linux (ufw):

```bash
sudo ufw allow from 10.0.99.0/24 to any port 22 proto tcp
sudo ufw status numbered
```

> [!ATENCAO]
> Mexendo no firewall de um equipamento remoto, sempre tenha um caminho de volta: Safe Mode no MikroTik, `reload in 10` no Cisco, ou acesso por console.

## Problemas comuns

- **Regra certa, mas não funciona**: há uma regra de bloqueio **acima** dela. Confira a ordem e os contadores.
- **Contador zerado**: o tráfego não está chegando nessa regra (interface errada, chain errada, outro firewall antes).
- **Liberou no firewall de borda e continua bloqueado**: o firewall do servidor (Windows/Linux) ou o [[security-group]] também filtra.
- **Trancou a si mesmo**: aplicou um drop na chain input sem liberar a sua origem antes.
