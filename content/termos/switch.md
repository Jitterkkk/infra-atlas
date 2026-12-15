---
id: switch
titulo: Switch
tipo: termo
categoria: equipamentos
nivel: basico
resumo: Equipamento que conecta os dispositivos de uma mesma rede e entrega cada quadro só na porta certa, pelo MAC.
sinonimos: [comutador, switch gerenciável, switch L2, switch L3, switch PoE, STP, spanning tree, LACP]
tags: [camada-2, hardware, lan]
relacionados: [endereco-mac, vlan, arp, roteador, cisco-ios, snmp]
---

## O que é?

O **switch** é o equipamento onde ligam PCs, impressoras, access points, câmeras e servidores. Ele trabalha na camada 2 do [[modelo-osi]], encaminhando quadros pelo [[endereco-mac]].

Tipos que você vai encontrar:

| Tipo | O que tem |
|---|---|
| Não gerenciável | Liga e funciona. Sem VLAN, sem acesso, sem monitoramento |
| Gerenciável (L2) | [[vlan]], IP de gerência, [[snmp]], STP, espelhamento de porta |
| Camada 3 (L3) | Tudo do L2 + roteamento entre VLANs |
| PoE | Alimenta APs, câmeras e telefones pelo cabo de rede |

## Como funciona?

1. **Aprende**: anota em qual porta viu cada MAC de origem (tabela MAC).
2. **Encaminha**: manda o quadro só para a porta do MAC de destino.
3. **Inunda**: se não conhece o destino (ou é broadcast), manda para todas as portas da mesma VLAN.

Recursos importantes:

- **STP (Spanning Tree)**: detecta caminhos redundantes e bloqueia um deles para não formar **loop**. Um loop sem STP derruba a rede inteira (tempestade de broadcast).
- **LACP / port-channel**: junta várias portas numa só, para mais banda e redundância.
- **Port security / BPDU guard**: protegem contra equipamentos não autorizados e loops em portas de usuário.

## Como age nos equipamentos?

- **Topologia**: núcleo (core) → distribuição → acesso (os switches de andar/rack).
- **Uplinks** entre switches e para o [[roteador]] são **trunk** (várias VLANs).
- **Portas de usuário** são **access** numa VLAN.
- **IP de gerência**: numa VLAN de gerência, com [[gateway]] configurado, para acesso via [[ssh]] e monitoramento no [[zabbix]].
- **PoE**: o switch tem um orçamento total de watts. Muitos APs e câmeras podem estourar.

## Na prática

Cisco (comandos que você mais vai usar):

```cisco
show interfaces status                 ! portas: conectada, VLAN, velocidade
show mac address-table                 ! quem está em qual porta
show vlan brief
show interfaces trunk
show spanning-tree
show power inline                      ! consumo PoE
show cdp neighbors                     ! ou: show lldp neighbors
show interfaces GigabitEthernet1/0/5   ! erros, CRC, duplex
```

Reativar porta em `err-disabled`:

```cisco
configure terminal
interface GigabitEthernet1/0/5
 shutdown
 no shutdown
end
```

> [!DICA]
> `show cdp neighbors` / `show lldp neighbors` mostra o que está ligado em cada porta (outro switch, AP, telefone) com nome e porta do outro lado. É o jeito mais rápido de desenhar a topologia.

## Problemas comuns

- **Rede inteira lenta, LEDs piscando sem parar**: loop. Alguém ligou um cabo entre duas tomadas ou um switch doméstico em dois pontos. Procure portas com tráfego absurdo e desligue.
- **Porta não sobe (err-disabled)**: port security ou BPDU guard agiu. Descubra o motivo em `show logging` antes de reativar.
- **Lento e com erros de CRC**: cabo ruim ou **duplex mismatch** (um lado em full, outro em half).
- **AP/câmera reiniciando**: orçamento PoE estourado.
