---
id: roteador
titulo: Roteador
tipo: termo
categoria: equipamentos
nivel: basico
resumo: Equipamento que liga redes diferentes e decide o caminho dos pacotes pelo IP. Na borda da empresa, também faz NAT, firewall, DHCP e VPN.
sinonimos: [router, roteador de borda, RB, routerboard, CPE, CE]
tags: [camada-3, borda, hardware]
relacionados: [tabela-de-roteamento, gateway, nat, firewall, mikrotik-routeros, cisco-ios, switch, failover-de-internet, onu-fibra-optica]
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

> [!ANALOGIA]
> O roteador é a **agência dos Correios entre cidades**. Ele não se importa com o nome do destinatário (MAC). Olha só o **CEP** (a rede do IP de destino) e decide por qual estrada despachar. Na saída para a internet, ele ainda troca o remetente pelo endereço da agência (o [[nat]]) e confere se a encomenda pode passar (o [[firewall]]).

```camadas
titulo: Os chapéus de um roteador de borda (como um MikroTik de cliente)
camadas:
  - nome: DHCP e DNS
    nota: Entrega IP para a rede interna e responde consultas de nome (com cache).
  - nome: VPN
    nota: Termina túneis de filiais e de quem trabalha de casa.
  - nome: Firewall
    nota: Decide o que entra e o que sai.
  - nome: NAT
    nota: Troca os IPs privados pelo IP público na saída.
  - nome: Roteamento
    nota: A função principal. Decide por qual interface cada pacote sai, olhando a tabela de rotas.
  - nome: Interfaces
    itens: [ether1 · internet, ether2 · rede interna, wlan1 · Wi-Fi]
    nota: Cada interface fica numa rede diferente. É isso que faz dele um roteador.
rodape: Em empresas maiores esses papéis se espalham em equipamentos separados (firewall dedicado, servidor DHCP/DNS no AD). Em cliente pequeno, é tudo no mesmo aparelho.
```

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

```cena
titulo: Um roteador, três redes
equipamentos:
  - id: pc
    tipo: pc
    nome: PC
    linhas: [192.168.1.20]
    pos: [0, 0]
  - id: srv
    tipo: servidor
    nome: Servidor
    linhas: [192.168.20.10]
    pos: [0, 1]
  - id: rt
    tipo: roteador
    nome: Roteador
    linhas: [ether2 192.168.1.1, ether3 192.168.20.1]
    pos: [1, 0.5]
  - id: net
    tipo: internet
    nome: Internet
    linhas: [ether1 203.0.113.10]
    pos: [2, 0.5]
cabos: [pc - rt (ether2), srv - rt (ether3), rt - net (ether1)]
areas:
  - nome: Usuários
    itens: [pc]
    cor: azul
  - nome: Servidores
    itens: [srv]
    cor: roxo
passos:
  - texto: Cada porta do roteador está numa **rede diferente**, com um IP dela. É o que permite a ele ligar redes. Um switch, ao contrário, fica todo numa rede só.
    destaque: [rt]
  - texto: "O PC abre uma pasta no servidor. Destino 192.168.20.10 → a rede 192.168.20.0/24 está ligada na ether3. O roteador encaminha (e pode passar pelo [[firewall]] entre as duas redes)."
    envia: pc > rt > srv
    rotulo: Pasta
    campos:
      IP destino: 192.168.20.10
      Sai pela: ether3 (rede conectada)
  - texto: O PC acessa um site. Nenhuma rede ligada combina, então vale a **rota padrão**, que aponta para o provedor. Na saída, o NAT troca o IP de origem pelo público.
    envia: pc > rt > net
    rotulo: Site
    campos:
      IP destino: 8.8.8.8
      Sai pela: ether1 (rota padrão)
      IP origem na saída: 203.0.113.10
  - texto: "A resposta volta para o IP público. O roteador desfaz o NAT e devolve ao PC. Tudo isso acontece milhares de vezes por segundo."
    envia: net > rt > pc
    rotulo: Resposta
    tipo: resposta
```

## Como age nos equipamentos?

- **Interfaces**: cada porta é uma rede diferente (WAN, LAN, VLANs, túneis de VPN). Diferente do [[switch]], em que todas as portas são a mesma rede.
- **Na LAN**: o IP do roteador é o [[gateway]] de todos.
- **No provedor**: o roteador do cliente aponta a rota padrão para o IP do provedor.
- **Em redundância**: dois links, duas rotas padrão com prioridades (failover) ou balanceamento. Ver [[failover-de-internet]].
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

> [!SITUACAO]
> **"Caiu a internet do cliente inteiro."** Vá de fora para dentro, no próprio roteador:
>
> ```routeros
> /interface print                 # a ether1 (WAN) está "R" (running)? Link físico ok?
> /interface pppoe-client print    # se for PPPoE: está conectado?
> /ip address print                # a WAN tem IP?
> /ping <gateway-do-provedor>      # chega no provedor?
> /ping 8.8.8.8                    # sai para a internet?
> /ping google.com                 # o DNS resolve?
> ```
>
> A primeira linha que falha mostra o culpado: cabo/modem, autenticação PPPoE, provedor ou DNS. Com isso em mãos, o chamado com o provedor fica muito mais rápido.
>
> PPPoE sem resposta (nem chega a recusar a senha)? Antes de ligar para o provedor, olhe as luzes da ONU: **LOS vermelho** é fibra sem sinal. Ver [[onu-fibra-optica]].

## Problemas comuns

- **Perdeu o acesso depois de uma mudança**: no MikroTik, use sempre Safe Mode; no Cisco, `reload in 10` antes de mexer (se perder acesso, ele volta sozinho para a config salva).
- **Configuração sumiu depois de reiniciar** (Cisco): esqueceram do `write memory`.
- **CPU alta**: excesso de regras de firewall, ataque, ou tráfego acima da capacidade do modelo.
- **Firmware desatualizado**: roteadores de borda expostos com versão antiga são alvo de ataques conhecidos.
