---
id: vlan
titulo: VLAN
tipo: termo
categoria: redes
nivel: intermediario
resumo: Divide um switch físico em várias redes virtuais isoladas. É assim que se separa usuários, câmeras, telefonia e visitantes no mesmo cabeamento.
sinonimos: [Virtual LAN, 802.1Q, trunk, porta access, porta tronco, tag, VLAN nativa]
tags: [camada-2, segmentacao]
relacionados: [switch, roteador, dhcp, endereco-mac, mikrotik-routeros, cisco-ios]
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

## Como funciona?

O padrão é o **IEEE 802.1Q**: o switch coloca uma **tag** de 4 bytes no quadro dizendo a qual VLAN ele pertence.

Existem dois tipos de porta:

- **Access (sem tag)**: pertence a **uma** VLAN. É onde liga o PC, a impressora, a câmera. O equipamento nem sabe que VLAN existe.
- **Trunk / tronco (com tag)**: carrega **várias** VLANs, cada quadro com a sua tag. Usada entre switches, do switch para o [[roteador]], para access points e servidores de virtualização.
- **VLAN nativa**: a VLAN que passa **sem tag** num trunk. Precisa ser igual dos dois lados.

VLANs não conversam entre si sozinhas. Para uma VLAN falar com outra, precisa de um [[roteador]] ou switch camada 3 (roteamento inter-VLAN), e é aí que o [[firewall]] controla quem fala com quem.

## Como age nos equipamentos?

- **[[switch]]**: define as VLANs e o modo de cada porta (access/trunk).
- **[[roteador]]**: tem uma subinterface ou interface VLAN para cada rede, com o IP que será o [[gateway]] dela ("router on a stick").
- **Access point**: cada SSID vai para uma VLAN (Wi-Fi corporativo na 10, visitantes na 50). A porta do switch para o AP é trunk.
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

## Problemas comuns

- **Equipamento pega IP de outra faixa ou `169.254`**: a porta está na VLAN errada.
- **VLAN funciona num switch e não no outro**: ela não foi criada no switch intermediário ou não está em `allowed vlan` do trunk.
- **"Native VLAN mismatch"** nos logs Cisco: VLAN nativa diferente nos dois lados do trunk.
- **AP com SSID que não navega**: a porta do AP está como access em vez de trunk.
