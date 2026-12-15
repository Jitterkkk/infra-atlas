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

```anatomia
titulo: Desmontando um comando do RouterOS
linhas:
  - "[menu:/ip address] [acao:add] [param:address=192.168.1.1/24 interface=ether2 comment=LAN]"
  - "[menu:/ip firewall filter] [acao:print] [param:where chain=input]"
  - "[menu:/interface] [acao:disable] [param:ether5]"
grupos:
  menu: Menu | O caminho de "pastas", igual ao Winbox (IP → Addresses). Você também pode entrar no menu (`/ip address`) e digitar só o resto.
  acao: 'Ação | O que fazer: print (listar), add (criar), set (alterar), remove, enable, disable, export.'
  param: Parâmetros | Sempre no formato nome=valor. Aperte **Tab** para completar e **?** para ver as opções.
rodape: O `/export` mostra a configuração inteira em forma de comandos. É o melhor jeito de comparar dois roteadores ou guardar um backup legível.
```

> [!ANALOGIA]
> O RouterOS é organizado como as **pastas do Windows Explorer**. `/ip/address` é uma pasta, e dentro dela você lista (`print`), cria (`add`), muda (`set`) e apaga (`remove`) itens. O Winbox é o mesmo Explorer, só que com janelas: cada menu do terminal é um botão no Winbox.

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

Antes de mexer num MikroTik remoto, conheça o **Safe Mode**. Ele salva o dia quando uma mudança corta o seu próprio acesso:

```cena
titulo: Safe Mode, o cinto de segurança do acesso remoto
equipamentos:
  - id: nb
    tipo: notebook
    nome: Você (Winbox)
    pos: [0, 0]
  - id: net
    tipo: internet
    nome: Internet / VPN
    pos: [1, 0]
  - id: rt
    tipo: roteador
    nome: MikroTik do cliente
    linhas: [Safe Mode desligado]
    pos: [2, 0]
  - id: lan
    tipo: switch
    nome: Rede do cliente
    pos: [3, 0]
cabos: [nb - net, net - rt, rt - lan]
passos:
  - texto: Você está acessando o roteador do cliente de longe. Qualquer regra errada de firewall ou mudança de IP pode **cortar a sua própria conexão**, e aí só indo até lá.
    destaque: [rt]
  - texto: "Antes de mexer, ative o **Safe Mode**: botão *Safe Mode* no Winbox ou **Ctrl+X** no terminal."
    envia: nb > net > rt
    rotulo: Ctrl+X
    atualiza:
      rt: [Safe Mode LIGADO]
  - texto: Você aplica uma regra de firewall que, sem querer, bloqueia o próprio acesso de gerência. A conexão cai na hora.
    envia: nb > net > rt
    rotulo: Winbox
    tipo: erro
    bloqueado: true
  - texto: "Como você estava em Safe Mode, o roteador percebe que a sessão caiu e **desfaz sozinho** tudo o que foi feito nela. Alguns instantes depois, o acesso volta."
    destaque: [rt]
    atualiza:
      rt: [mudanças desfeitas ✔]
  - texto: Você reconecta e encontra o roteador como estava antes. Quando terminar e testar, desative o Safe Mode para **confirmar** as mudanças.
    envia: nb > net > rt
    rotulo: Winbox
    tipo: resposta
    atualiza:
      rt: [Safe Mode desligado]
```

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

> [!SITUACAO]
> **"Mudei o IP da LAN e perdi o acesso ao MikroTik."** Você está no cliente, com o notebook no cabo:
>
> 1. Abra o Winbox e vá na aba **Neighbors**. O roteador aparece pelo **MAC**, mesmo com IP diferente do seu.
> 2. Clique no MAC (não no IP) e conecte. O acesso por MAC funciona na camada 2, sem depender de IP.
> 3. Corrija o IP em **IP → Addresses** ou coloque um IP da nova faixa no seu notebook.
>
> Se nem o Neighbors mostra o roteador, confira se o cabo está numa porta da bridge LAN, e não na ether1 (WAN).

## Problemas comuns

- **Perdeu o acesso por IP**: conecte o Winbox pelo **MAC** a partir de uma máquina no mesmo segmento. Último recurso: reset pelo botão ou Netinstall.
- **Winbox não conecta de fora**: regra de firewall na chain `input` bloqueando a porta 8291 (o que é bom; acesse via [[vpn]]).
- **Roteador virou "open resolver"**: `allow-remote-requests=yes` com a porta 53 aberta na WAN. Bloqueie a 53 vindo de fora no [[firewall]].
- **Atualizou o RouterOS e esqueceu do firmware**: rode `/system routerboard upgrade` e reinicie.
