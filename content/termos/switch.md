---
id: switch
titulo: Switch
tipo: termo
categoria: equipamentos
nivel: basico
resumo: Equipamento que conecta os dispositivos de uma mesma rede e entrega cada quadro só na porta certa, pelo MAC.
sinonimos: [comutador, switch gerenciável, switch L2, switch L3, switch PoE, STP, spanning tree, LACP]
tags: [camada-2, hardware, lan]
relacionados: [endereco-mac, vlan, arp, roteador, cisco-ios, snmp, rack-e-cabeamento, wi-fi]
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

> [!ANALOGIA]
> O switch é o **porteiro de um condomínio novo** que ainda não conhece os moradores. Na primeira encomenda para alguém desconhecido, ele interfona para **todos** os apartamentos. Quando o morador atende, ele anota "fulano, apartamento 2". Da próxima vez, entrega direto, sem incomodar ninguém.

## Como funciona?

1. **Aprende**: anota em qual porta viu cada MAC de origem (tabela MAC).
2. **Encaminha**: manda o quadro só para a porta do MAC de destino.
3. **Inunda**: se não conhece o destino (ou é broadcast), manda para todas as portas da mesma VLAN.

Recursos importantes:

- **STP (Spanning Tree)**: detecta caminhos redundantes e bloqueia um deles para não formar **loop**. Um loop sem STP derruba a rede inteira (tempestade de broadcast).
- **LACP / port-channel**: junta várias portas numa só, para mais banda e redundância.
- **Port security / BPDU guard**: protegem contra equipamentos não autorizados e loops em portas de usuário.

```cena
titulo: O switch aprendendo onde está cada MAC
equipamentos:
  - id: pca
    tipo: pc
    nome: PC A
    linhas: [MAC …:2B:3C]
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0.5]
  - id: pcb
    tipo: pc
    nome: PC B
    linhas: [MAC …:5E:6F]
    pos: [2, 0]
  - id: nb
    tipo: notebook
    nome: Notebook
    linhas: [MAC …:20:30]
    pos: [0, 1]
  - id: imp
    tipo: impressora
    nome: Impressora
    linhas: [MAC …:7D:21]
    pos: [2, 1]
cabos: [pca - sw (porta 1), sw - pcb (porta 2), nb - sw (porta 3), sw - imp (porta 4)]
tabelas:
  - id: mac
    titulo: Tabela MAC do switch
    colunas: [MAC, Porta]
passos:
  - texto: O switch acabou de ligar. A **tabela MAC** está vazia, ele não sabe quem está em cada porta.
    destaque: [sw]
  - texto: "O PC A manda um quadro para o PC B. O switch olha o **MAC de origem** e aprende: o A está na porta 1. Como ainda não sabe onde está o B, ele **inunda**: copia o quadro para todas as outras portas."
    envia: [pca > sw > pcb, pca > sw > nb, pca > sw > imp]
    rotulo: Para o B
    tipo: broadcast
    campos:
      MAC origem: 3C:52:82:1A:2B:3C (A)
      MAC destino: 3C:52:82:4D:5E:6F (B)
      O switch faz: aprende o A, inunda
    tabelas:
      mac:
        - ["…:2B:3C (PC A)", 1]
  - texto: O PC B responde. O switch aprende que o B está na porta 2 e, como já sabe onde está o A, entrega **só na porta 1**.
    envia: pcb > sw > pca
    rotulo: Resposta
    tipo: resposta
    campos:
      MAC origem: 3C:52:82:4D:5E:6F (B)
      MAC destino: 3C:52:82:1A:2B:3C (A)
      O switch faz: aprende o B, entrega direto
    tabelas:
      mac:
        - ["…:5E:6F (PC B)", 2]
  - texto: A partir de agora, A e B conversam só entre as portas 1 e 2. O notebook e a impressora não recebem nada dessa conversa. É isso que deixa o switch muito mais eficiente que um hub (que repetia tudo para todos).
    envia: pca > sw > pcb
    rotulo: Dados
  - texto: "Se um MAC aparece **pulando** entre portas o tempo todo (o switch reaprende sem parar), é sinal de **loop**: o mesmo quadro está dando voltas na rede. No Cisco isso aparece no log como *MAC flapping*."
    destaque: [sw]
```

## Como age nos equipamentos?

- **Topologia**: núcleo (core) → distribuição → acesso (os switches de andar/rack).
- **Uplinks** entre switches e para o [[roteador]] são **trunk** (várias VLANs).
- **Portas de usuário** são **access** numa VLAN.
- **IP de gerência**: numa VLAN de gerência, com [[gateway]] configurado, para acesso via [[ssh]] e monitoramento no [[zabbix]].
- **PoE**: o switch tem um orçamento total de watts. Muitos APs e câmeras podem estourar. Sem switch PoE, um injetor PoE alimenta um aparelho por vez ([[wi-fi]]).
- **No rack**: patch panel em cima, switch logo abaixo e patch cords curtos e identificados ([[rack-e-cabeamento]]).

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

> [!SITUACAO]
> **"A rede inteira parou de uma vez e as luzes do switch piscam sem parar."** Clássico de **loop**: alguém ligou as duas pontas de um mesmo cabo no switch, ou ligou dois cabos entre os mesmos dois switches, e o STP não estava ativo.
>
> 1. Olhe o que mudou: tomada nova, mesa trocada, um switch de mesa recém-colocado.
> 2. Desconecte cabos suspeitos um por um até as luzes acalmarem.
> 3. No Cisco, `show logging` mostra `%SW_MATM-4-MACFLAP_NOTIF` com as portas envolvidas.
> 4. Prevenção: STP ligado em todos os switches e **BPDU Guard** nas portas de usuário.

## Problemas comuns

- **Rede inteira lenta, LEDs piscando sem parar**: loop. Alguém ligou um cabo entre duas tomadas ou um switch doméstico em dois pontos. Procure portas com tráfego absurdo e desligue.
- **Porta não sobe (err-disabled)**: port security ou BPDU guard agiu. Descubra o motivo em `show logging` antes de reativar.
- **Lento e com erros de CRC**: cabo ruim ou **duplex mismatch** (um lado em full, outro em half).
- **AP/câmera reiniciando**: orçamento PoE estourado.
