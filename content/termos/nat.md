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

> [!ANALOGIA]
> O NAT é a **recepcionista de uma empresa com um único telefone externo**. Todo mundo liga para fora pelo mesmo número. Ela anota quem pediu cada ligação e, quando o retorno chega, transfere para o ramal certo. Quem liga de fora sem dizer para quem é **não passa da recepção**, a não ser que exista uma regra combinada ("ligações sobre câmeras vão para o ramal 30"): isso é o **redirecionamento de porta**.

## Como funciona?

Exemplo de saída (masquerade):

1. O PC `192.168.10.25:51544` acessa `142.250.0.10:443`.
2. O roteador troca a origem para o IP público `200.200.200.2:40001` e anota isso na **tabela de conexões** (conntrack).
3. A resposta volta para `200.200.200.2:40001`.
4. O roteador consulta a tabela, "destroca" e entrega para `192.168.10.25:51544`.

Como cada conexão usa uma porta diferente no IP público, milhares de máquinas compartilham um único IP. Isso é o **PAT** (NAT com sobrecarga de portas).

No **port forward** é o contrário: quem vem da internet em `200.200.200.2:8443` é mandado para `192.168.10.20:443`.

```cena
titulo: Vários PCs, um IP público
equipamentos:
  - id: pca
    tipo: pc
    nome: PC A
    linhas: [192.168.1.20]
    pos: [0, 0]
  - id: pcb
    tipo: notebook
    nome: Notebook B
    linhas: [192.168.1.21]
    pos: [0, 1]
  - id: rt
    tipo: roteador
    nome: Roteador (NAT)
    linhas: [LAN 192.168.1.1, WAN 203.0.113.10]
    pos: [1, 0.5]
  - id: net
    tipo: internet
    nome: Internet
    pos: [2, 0.5]
  - id: site
    tipo: servidor
    nome: Site
    linhas: [198.51.100.80]
    pos: [3, 0.5]
cabos: [pca - rt, pcb - rt, rt - net, net - site]
areas:
  - nome: Rede interna (IPs privados)
    itens: [pca, pcb]
    cor: azul
tabelas:
  - id: nat
    titulo: Tabela NAT do roteador
    colunas: [Interno, Saiu como]
passos:
  - texto: Dois equipamentos da rede interna, com IPs **privados**, acessam o mesmo site. A internet não sabe chegar em 192.168.x.x, porque esses IPs se repetem em milhões de redes.
    destaque: [pca, pcb]
  - texto: O PC A manda o pedido com o IP privado dele como origem.
    envia: pca > rt
    rotulo: Pedido
    campos:
      IP origem: 192.168.1.20
      Porta origem: 51544
      IP destino: 198.51.100.80
      Porta destino: 443
  - texto: Na saída, o roteador **troca a origem** pelo IP **público** dele e anota a troca na tabela NAT.
    envia: rt > net > site
    rotulo: Pedido
    destaque: [rt]
    campos:
      IP origem: 203.0.113.10
      Porta origem: 40001
      IP destino: 198.51.100.80
      Porta destino: 443
    muda: [IP origem, Porta origem]
    tabelas:
      nat:
        - ["192.168.1.20:51544", "203.0.113.10:40001"]
  - texto: O notebook B acessa ao mesmo tempo e sai com o **mesmo IP público**. O que diferencia as duas conexões é a **porta** que o roteador escolheu.
    envia: pcb > rt > net > site
    rotulo: Pedido
    campos:
      IP origem (depois do NAT): 203.0.113.10
      Porta origem: 40002
    tabelas:
      nat:
        - ["192.168.1.21:51544", "203.0.113.10:40002"]
  - texto: A resposta do site chega para **203.0.113.10:40001**. O roteador consulta a tabela, vê que é do PC A e desfaz a troca.
    envia: site > net > rt > pca
    rotulo: Resposta
    tipo: resposta
    campos:
      Chegou para: "203.0.113.10:40001"
      Entregue a: "192.168.1.20:51544"
  - texto: "Alguém na internet tenta **iniciar** uma conexão para dentro. Não há linha na tabela NAT, então o roteador não sabe para quem é, e descarta. Para publicar um serviço interno é preciso um **redirecionamento de porta** (dst-nat / port forward)."
    envia: net > rt
    rotulo: Nova conexão
    tipo: erro
    bloqueado: true
```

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

> [!SITUACAO]
> **"O cliente quer acessar o gravador das câmeras de fora."** O gravador está em `192.168.1.30`, porta `80`. A ideia seria um redirecionamento:
>
> ```routeros
> /ip firewall nat add chain=dstnat in-interface=ether1 protocol=tcp dst-port=8080 action=dst-nat to-addresses=192.168.1.30 to-ports=80
> ```
>
> Antes, confira o IP da WAN em `/ip address print`. Se for `100.64.x.x` a `100.127.x.x`, o provedor usa **CGNAT**: o seu roteador não tem IP público, e nenhum redirecionamento vai funcionar. Saídas: pedir IP público ao provedor ou usar [[vpn]]. E nunca publique RDP ou a interface do roteador assim.

## Problemas comuns

- **Port forward não funciona**: confira se o IP da WAN do roteador é o mesmo que aparece em `curl ifconfig.me`. Se não for, há CGNAT ou outro NAT antes.
- **Sem internet, mas pinga o gateway do provedor a partir do roteador**: falta a regra de masquerade.
- **Acessar o IP público de dentro da LAN não funciona**: precisa de *hairpin NAT* (ou use o IP/nome interno).
- **Conexões caindo em grande volume**: tabela de conexões cheia em roteador pequeno.
