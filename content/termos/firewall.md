---
id: firewall
titulo: Firewall
tipo: termo
categoria: seguranca
nivel: intermediario
resumo: Filtra o tráfego com regras de origem, destino, porta e estado da conexão. Decide o que entra, o que sai e o que atravessa a rede.
sinonimos: [regras de firewall, ACL, filtro de pacotes, stateful, iptables, nftables, ufw, Windows Firewall, NGFW, UTM]
tags: [seguranca, camada-3, camada-4]
relacionados: [nat, tcp-udp-portas, security-group, vpn, roteador, mikrotik-routeros, rede-de-visitantes, ransomware, failover-de-internet]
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

> [!ANALOGIA]
> O firewall é um **porteiro com uma lista de regras**, lida **de cima para baixo**: a primeira que combina com quem chegou decide. "Moradores entram", "entregador só até a portaria", "o resto não entra". E ele tem boa memória: quem saiu para buscar algo pode voltar sem ser barrado (é a conexão **estabelecida**).

## Como funciona?

- As regras são lidas **de cima para baixo** e a **primeira que combinar decide**. A ordem importa.
- Firewalls modernos são **stateful**: lembram as conexões. Se você liberou a saída, a resposta volta sozinha, sem precisar de regra de entrada.
- Boa prática: **negar tudo por padrão** e liberar só o necessário.

No MikroTik e no Linux, as regras se dividem em *chains*:

- **input**: tráfego **para o próprio equipamento** (Winbox, SSH, DNS do roteador)
- **forward**: tráfego que **atravessa** o equipamento (LAN ↔ internet, VLAN ↔ VLAN)
- **output**: tráfego que **sai do próprio equipamento**

```cena
titulo: As regras são lidas de cima para baixo
equipamentos:
  - id: pc
    tipo: pc
    nome: PC interno
    linhas: [192.168.1.20]
    pos: [0, 0]
  - id: fw
    tipo: firewall
    nome: Firewall
    pos: [1, 0]
  - id: site
    tipo: servidor
    nome: Site
    linhas: [198.51.100.80]
    pos: [2, 0]
  - id: bot
    tipo: pessoa
    nome: Desconhecido
    linhas: [na internet]
    pos: [2, 1]
cabos: [pc - fw, fw - site, fw - bot]
tabelas:
  - id: regras
    titulo: Regras, na ordem
    colunas: ["#", Combina com, Ação]
    linhas:
      - [1, conexão já estabelecida, aceitar]
      - [2, rede interna → internet, aceitar]
      - [3, VPN → servidores, aceitar]
      - [4, todo o resto, descartar]
  - id: conexoes
    titulo: Conexões que o firewall lembra
    colunas: [Conexão, Estado]
passos:
  - texto: O firewall testa cada pacote contra as regras **na ordem**. A primeira que combina decide e as outras nem são lidas. A última regra pega tudo o que sobrou e descarta.
    destaque: [fw]
  - texto: O PC acessa um site. O pacote não é de conexão existente (regra 1 não combina), mas vem da rede interna para a internet, então a **regra 2** aceita. O firewall anota a conexão.
    envia: pc > fw > site
    rotulo: Pedido
    campos:
      Origem: 192.168.1.20
      Destino: 198.51.100.80:443
      Regra que decidiu: 2 (aceitar)
    tabelas:
      conexoes:
        - ["192.168.1.20 → 198.51.100.80:443", estabelecida]
  - texto: "A resposta volta. Ela combina com a **regra 1** (conexão estabelecida) e passa. Não é preciso criar uma regra para cada resposta: o firewall lembra quem pediu. Isso é um firewall **stateful**."
    envia: site > fw > pc
    rotulo: Resposta
    tipo: resposta
    campos:
      Origem: 198.51.100.80:443
      Destino: 192.168.1.20
      Regra que decidiu: 1 (aceitar)
  - texto: Alguém da internet tenta acessar o RDP (3389) de um servidor interno. Não é resposta a nada, não vem da rede interna nem da VPN. Cai na **regra 4** e é descartado em silêncio.
    envia: bot > fw
    rotulo: "TCP 3389"
    tipo: erro
    bloqueado: true
    campos:
      Destino: 203.0.113.10:3389
      Regra que decidiu: 4 (descartar)
  - texto: "Por isso a **ordem importa**: uma regra \"aceitar tudo\" colocada no topo anularia todas as outras. E uma regra de liberar colocada **abaixo** do descarte nunca é lida."
    destaque: [fw]
```

## Como age nos equipamentos?

- **Na borda**: protege a rede da internet e o próprio roteador (chain input).
- **Entre [[vlan]]s**: impede que visitantes ou câmeras acessem servidores (exemplo completo em [[rede-de-visitantes]]).
- **No servidor**: segunda camada de proteção; precisa liberar portas como 10050 do [[zabbix]] agent.
- **Na nuvem**: cada VM tem seu [[security-group]].
- Com [[nat]]: o port forward abre a porta e o firewall decide **quem** pode usá-la.
- **IPS (prevenção de intrusão)**: além de olhar IP e porta, inspeciona o conteúdo e bloqueia ataques conhecidos, IPs maliciosos e categorias de malware e phishing. Gateways de pequeno porte (UniFi, Fortinet, pfSense com Suricata) já trazem; confira se a velocidade com o IPS ligado comporta os links.
- **Regra de ouro em cliente pequeno**: **nenhuma porta aberta para dentro**. Acesso remoto por [[vpn]] com usuário individual e MFA, e nada de RDP ou AnyDesk publicados na internet ([[ransomware]]).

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

```anatomia
titulo: Desmontando uma regra de firewall (MikroTik)
linhas:
  - "/ip firewall filter add [cadeia:chain=forward] [cond:src-address=192.168.1.0/24 protocol=tcp dst-port=443] [acao:action=accept]"
grupos:
  cadeia: Cadeia | Qual tráfego a regra olha. **input** é o que vai para o próprio roteador, **forward** é o que passa por ele, **output** é o que sai dele.
  cond: Condições | Origem, destino, protocolo, porta, interface... Todas precisam combinar para a regra valer.
  acao: Ação | **accept** deixa passar, **drop** descarta calado, **reject** recusa avisando quem mandou.
```

> [!SITUACAO]
> **"Liberei a porta no firewall e continua sem acesso."** Três suspeitos, nessa ordem:
>
> 1. **Ordem das regras**: a sua regra está **abaixo** de um drop? No MikroTik, veja os contadores com `/ip firewall filter print stats`. Se os pacotes da sua regra ficam em zero, ela não está sendo alcançada.
> 2. **Faltou o NAT**: para acesso vindo da internet, além do filtro é preciso o redirecionamento de porta (ver [[nat]]).
> 3. **Firewall do próprio servidor**: o Windows Firewall também bloqueia. Teste de dentro da rede com `Test-NetConnection <ip> -Port <porta>`.

## Problemas comuns

- **Regra certa, mas não funciona**: há uma regra de bloqueio **acima** dela. Confira a ordem e os contadores.
- **Contador zerado**: o tráfego não está chegando nessa regra (interface errada, chain errada, outro firewall antes).
- **Liberou no firewall de borda e continua bloqueado**: o firewall do servidor (Windows/Linux) ou o [[security-group]] também filtra.
- **Trancou a si mesmo**: aplicou um drop na chain input sem liberar a sua origem antes.
