---
id: vlan
titulo: VLAN
tipo: termo
categoria: redes
nivel: intermediario
resumo: Divide um switch físico em várias redes virtuais isoladas. É assim que se separa usuários, câmeras, telefonia e visitantes no mesmo cabeamento.
sinonimos: [Virtual LAN, 802.1Q, trunk, porta access, porta tronco, tag, VLAN nativa]
tags: [camada-2, segmentacao]
relacionados: [switch, roteador, dhcp, endereco-mac, mikrotik-routeros, cisco-ios, rede-de-visitantes, wi-fi]
---

## O que é?

Uma **VLAN** é uma rede lógica separada dentro do mesmo [[switch]] (ou de vários switches). Cada VLAN:

- tem um número (**VLAN ID**, de 1 a 4094)
- é um **domínio de broadcast separado**: o [[dhcp]] de uma não aparece na outra
- normalmente corresponde a **uma sub-rede IP**

Plano comum numa empresa:

| VLAN | Nome | Rede |
|---|---|---|
| 10 | Usuários | 192.168.10.0/24 |
| 20 | Telefonia (VoIP) | 192.168.20.0/24 |
| 30 | Câmeras (CFTV) | 192.168.30.0/24 |
| 50 | Visitantes | 192.168.50.0/23 |
| 99 | Gerência dos equipamentos | 10.0.99.0/24 |

> [!ANALOGIA]
> Pense num **prédio comercial** com várias empresas. O prédio (o switch) é um só, o elevador (a porta **trunk**) leva todo mundo, mas cada pessoa só desce no andar da própria empresa (a **VLAN**). Um funcionário do 2º andar não entra no 3º sem passar pela **recepção** (o roteador ou firewall), que decide se deixa.

## Como funciona?

O padrão é o **IEEE 802.1Q**: o switch coloca uma **tag** de 4 bytes no quadro dizendo a qual VLAN ele pertence.

Existem dois tipos de porta:

- **Access (sem tag)**: pertence a **uma** VLAN. É onde liga o PC, a impressora, a câmera. O equipamento nem sabe que VLAN existe.
- **Trunk / tronco (com tag)**: carrega **várias** VLANs, cada quadro com a sua tag. Usada entre switches, do switch para o [[roteador]], para access points e servidores de virtualização.
- **VLAN nativa**: a VLAN que passa **sem tag** num trunk. Precisa ser igual dos dois lados.

VLANs não conversam entre si sozinhas. Para uma VLAN falar com outra, precisa de um [[roteador]] ou switch camada 3 (roteamento inter-VLAN), e é aí que o [[firewall]] controla quem fala com quem.

```cena
titulo: Um switch, três redes que não se misturam
equipamentos:
  - id: pc1
    tipo: pc
    nome: PC Financeiro
    linhas: [VLAN 10]
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0]
  - id: cam
    tipo: camera
    nome: Câmera
    linhas: [VLAN 30]
    pos: [2, 0]
  - id: pc2
    tipo: pc
    nome: PC RH
    linhas: [VLAN 10]
    pos: [0, 1]
  - id: rt
    tipo: roteador
    nome: Roteador / Firewall
    pos: [1, 1]
  - id: tel
    tipo: telefone
    nome: Telefone IP
    linhas: [VLAN 20]
    pos: [2, 1]
cabos: [pc1 - sw (acesso 10), pc2 - sw (acesso 10), sw - cam (acesso 30), sw - tel (acesso 20), sw - rt (trunk)]
areas:
  - nome: VLAN 10 · usuários
    itens: [pc1, pc2]
    cor: azul
  - nome: VLAN 30 · câmeras
    itens: [cam]
    cor: vermelho
  - nome: VLAN 20 · voz
    itens: [tel]
    cor: verde
passos:
  - texto: Um switch só, três redes separadas. Cada **porta de acesso** pertence a uma VLAN. A porta que vai para o roteador é **trunk**, ela carrega todas.
    destaque: [sw]
  - texto: "O PC do financeiro manda um broadcast (um [[arp]], por exemplo). O switch entrega **só nas portas da VLAN 10**. A câmera e o telefone nem ficam sabendo: é como se estivessem em outro switch."
    envia: pc1 > sw > pc2
    rotulo: Broadcast
    tipo: broadcast
    campos:
      MAC destino: FF:FF:FF:FF:FF:FF
      Chega em: só VLAN 10
  - texto: "E se o PC precisar ver a câmera? São **redes diferentes** (192.168.10.0/24 e 192.168.30.0/24). O pacote sobe pelo trunk até o roteador, marcado com a **etiqueta (tag) da VLAN 10**."
    envia: pc1 > sw > rt
    rotulo: → câmera
    campos:
      Tag 802.1Q: VLAN 10
      IP origem: 192.168.10.25
      IP destino: 192.168.30.15
  - texto: O roteador roteia entre as VLANs e devolve pelo mesmo trunk, agora com a **tag da VLAN 30**. O switch tira a etiqueta e entrega na porta da câmera.
    envia: rt > sw > cam
    rotulo: → câmera
    destaque: [rt]
    campos:
      Tag 802.1Q: VLAN 30
      IP origem: 192.168.10.25
      IP destino: 192.168.30.15
    muda: [Tag 802.1Q]
  - texto: "É no roteador que mora o controle: com uma regra de [[firewall]] bloqueando VLAN 10 → VLAN 30, o acesso para ali. É assim que se isola câmeras, convidados e telefonia do resto da rede."
    envia: pc1 > sw > rt
    rotulo: → câmera
    tipo: erro
    bloqueado: true
```

```anatomia
titulo: Onde a VLAN viaja dentro do quadro (só na porta trunk)
linhas:
  - Quadro: "[mac:MAC destino + MAC origem] [tag:802.1Q · VLAN 30] [resto:Tipo + Dados (IP, TCP...)] [mac:FCS]"
grupos:
  mac: Ethernet | O quadro normal, com os endereços físicos e o verificador de erros (FCS).
  tag: Tag da VLAN | 4 bytes que o switch insere ao mandar pelo trunk. O número da VLAN (1 a 4094) vai aqui.
  resto: Conteúdo | O pacote IP, intacto.
rodape: Na porta de **acesso** a tag não existe. O PC nem sabe que está numa VLAN, quem decide é a configuração da porta.
```

## Como age nos equipamentos?

- **[[switch]]**: define as VLANs e o modo de cada porta (access/trunk).
- **[[roteador]]**: tem uma subinterface ou interface VLAN para cada rede, com o IP que será o [[gateway]] dela ("router on a stick").
- **Access point**: cada SSID vai para uma VLAN (Wi-Fi corporativo na 10, visitantes na 50). A porta do switch para o AP é trunk. Exemplo completo, com as regras de firewall, em [[rede-de-visitantes]].
- **Telefone IP**: muitas vezes a porta é access na VLAN de dados com uma *voice VLAN* adicional.
- **Hipervisor** ([[virtualizacao]]): a porta do servidor é trunk e cada VM recebe a VLAN no port group.

## Na prática

Cisco:

```cisco
vlan 10
 name USUARIOS
vlan 20
 name VOIP
!
interface GigabitEthernet1/0/5
 description PC-Recepcao
 switchport mode access
 switchport access vlan 10
!
interface GigabitEthernet1/0/24
 description Uplink-Roteador
 switchport mode trunk
 switchport trunk allowed vlan 10,20,30,50,99
!
show vlan brief
show interfaces trunk
```

MikroTik (roteador com uma interface por VLAN):

```routeros
/interface vlan add name=vlan10-usuarios vlan-id=10 interface=ether2
/interface vlan add name=vlan20-voip vlan-id=20 interface=ether2
/ip address add address=192.168.10.1/24 interface=vlan10-usuarios
/ip address add address=192.168.20.1/24 interface=vlan20-voip
```

> [!ATENCAO]
> No MikroTik, ativar *bridge vlan-filtering* com a configuração incompleta derruba o seu próprio acesso. Use **Safe Mode** (Ctrl+X no terminal ou botão no Winbox) antes de mexer.

> [!SITUACAO]
> **"Instalaram uma câmera nova e ela não aparece no gravador (NVR)."** O cabo está ok, o link acende, mas a câmera pegou IP da rede de usuários, ou nenhum.
>
> A porta do switch ficou na **VLAN 1 (padrão)** em vez da VLAN das câmeras:
>
> ```cisco
> show interfaces status          ! coluna Vlan mostra 1 na porta nova
> configure terminal
> interface gi1/0/18
>  switchport mode access
>  switchport access vlan 30
> ```
>
> No MikroTik com bridge VLAN, o equivalente é ajustar o `pvid` da porta em `/interface bridge port`.

## Problemas comuns

- **Equipamento pega IP de outra faixa ou `169.254`**: a porta está na VLAN errada.
- **VLAN funciona num switch e não no outro**: ela não foi criada no switch intermediário ou não está em `allowed vlan` do trunk.
- **Liberou uma VLAN no trunk e as outras caíram**: no Cisco, `switchport trunk allowed vlan 30` **substitui** a lista inteira (o trunk passa a levar só a 30). Para acrescentar, use `switchport trunk allowed vlan add 30`. Confira antes e depois com `show interfaces trunk`.
- **"Native VLAN mismatch"** nos logs Cisco: VLAN nativa diferente nos dois lados do trunk.
- **AP com SSID que não navega**: a porta do AP está como access em vez de trunk.
