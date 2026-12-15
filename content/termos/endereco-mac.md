---
id: endereco-mac
titulo: Endereço MAC
tipo: termo
categoria: redes
nivel: basico
resumo: Identificador físico de uma placa de rede. Vale só dentro do mesmo segmento e é o que o switch usa para entregar os quadros.
sinonimos: [MAC, MAC address, endereço físico, hardware address, BSSID]
tags: [camada-2, ethernet]
relacionados: [arp, switch, endereco-ip, dhcp, vlan]
---

## O que é?

O **MAC (Media Access Control)** é um endereço de 48 bits gravado na placa de rede, escrito em hexadecimal:

`AC:1F:6B:2D:4E:90` (ou `AC-1F-6B-2D-4E-90`, ou `ac1f.6b2d.4e90` no Cisco)

```anatomia
titulo: Desmontando um endereço MAC
linhas:
  - Endereço: "[oui:00:50:56]:[placa:9A:10:10]"
  - No Windows: "[oui:00-50-56]-[placa:9A-10-10]"
  - No Cisco: "[oui:0050.56][placa:9a.1010]"
grupos:
  oui: Fabricante (OUI) | Os 3 primeiros bytes. Cada fabricante tem os seus. `00:50:56` e `00:0C:29` são **VMware**, `00:15:5D` é **Hyper-V**, `08:00:27` é **VirtualBox**. Ver um desses já diz que é uma máquina virtual.
  placa: Número da placa | Os 3 últimos bytes. O fabricante não repete, então cada placa sai de fábrica com um MAC único.
rodape: São 12 dígitos hexadecimais (0 a 9 e A a F). O formato muda de sistema para sistema, mas o endereço é o mesmo.
```

Ele trabalha na camada 2 do [[modelo-osi]] (enlace).

> [!ANALOGIA]
> Pense numa encomenda dos Correios. O **IP** é o endereço escrito na etiqueta: fica igual do começo ao fim da viagem. O **MAC** é o caminhão: cada caminhão só leva a caixa **de um centro de distribuição até o próximo**. A cada parada, troca o caminhão (MAC), mas a etiqueta (IP) continua a mesma.

## Como funciona?

Todo quadro Ethernet leva **MAC de origem** e **MAC de destino**. Diferente do IP, o MAC só vale **dentro do mesmo segmento** (mesma [[vlan]]/broadcast):

- Para falar com alguém da mesma rede, o computador descobre o MAC dele com [[arp]].
- Para falar com outra rede, manda para o MAC do [[gateway]]. A cada salto de roteador, os MACs mudam e o IP continua o mesmo.
- `FF:FF:FF:FF:FF:FF` é o **broadcast**: todos do segmento recebem.

Veja isso acontecendo, passo a passo:

```cena
titulo: O MAC muda a cada salto, o IP não
equipamentos:
  - id: pc
    tipo: pc
    nome: PC do financeiro
    linhas: [IP 192.168.1.20, "MAC 3C:52:82:1A:2B:3C"]
    pos: [0, 0]
  - id: sw1
    tipo: switch
    nome: Switch
    pos: [1, 0]
  - id: rt
    tipo: roteador
    nome: Roteador
    linhas: ["ether2 …:22:33", "ether3 …:22:34"]
    pos: [2, 0]
  - id: srv
    tipo: servidor
    nome: Servidor de arquivos
    linhas: [IP 192.168.20.10, "MAC 00:50:56:9A:10:10"]
    pos: [3, 0]
cabos: [pc - sw1, sw1 - rt (ether2), rt - srv (ether3)]
areas:
  - nome: Usuários · 192.168.1.0/24
    itens: [pc, sw1]
    cor: azul
  - nome: Rede 192.168.20.0/24
    itens: [srv]
    cor: roxo
passos:
  - texto: O PC quer abrir uma pasta no servidor. Os dois estão em **redes diferentes**, então o caminho obrigatoriamente passa pelo roteador.
    destaque: [pc, srv]
  - texto: "**1º trecho.** O IP de destino é o do servidor, mas o **MAC de destino é o do roteador** (o [[gateway]]): dentro da rede local, o PC só consegue entregar para quem está do lado dele. O switch lê o MAC de destino e manda o quadro só para a porta do roteador."
    envia: pc > sw1 > rt
    rotulo: Quadro
    campos:
      MAC destino: "D4:CA:6D:11:22:33 (roteador)"
      MAC origem: "3C:52:82:1A:2B:3C (PC)"
      IP destino: 192.168.20.10
      IP origem: 192.168.1.20
  - texto: "**2º trecho.** O roteador olha o **IP** de destino, vê que a rede 192.168.20.0/24 está na ether3 e **reescreve os dois MACs**: agora a origem é ele e o destino é o servidor. Repare que os **IPs não mudaram**."
    envia: rt > srv
    rotulo: Quadro
    destaque: [rt]
    campos:
      MAC destino: "00:50:56:9A:10:10 (servidor)"
      MAC origem: "D4:CA:6D:11:22:34 (roteador)"
      IP destino: 192.168.20.10
      IP origem: 192.168.1.20
    muda: [MAC destino, MAC origem]
  - texto: Na volta acontece a mesma coisa ao contrário. O servidor entrega para o MAC do roteador, e o roteador troca os MACs de novo para entregar ao PC.
    envia: srv > rt > sw1 > pc
    rotulo: Resposta
    tipo: resposta
  - texto: "**Resumo:** o **IP** diz *para quem* é, do começo ao fim. O **MAC** diz *quem é o próximo*, só dentro de cada trecho. Por isso o MAC de um equipamento de outra rede nunca aparece no seu `arp -a`: você só enxerga o MAC do gateway."
    destaque: [rt]
```

## Como age nos equipamentos?

- **[[switch]]**: aprende qual MAC está em qual porta (tabela MAC/CAM) e manda cada quadro só para a porta certa. Se não conhece o MAC, envia para todas as portas da VLAN.
- **[[roteador]]**: troca os MACs a cada salto e guarda IP→MAC na tabela [[arp]].
- **[[dhcp]]**: reservas de IP fixo são feitas pelo MAC.
- **MikroTik**: o Winbox consegue se conectar **pelo MAC**, mesmo sem IP configurado (ótimo para recuperar acesso).
- **Celulares e notebooks modernos**: usam **MAC aleatório** no Wi-Fi por privacidade.

## Na prática

```powershell
getmac /v
ipconfig /all       # "Endereço Físico"
arp -a              # MACs que a máquina já conhece
```

```anatomia
titulo: Lendo a saída do arp -a no Windows
linhas:
  - "Interface: [eu:192.168.1.20] --- 0x7"
  - "  [ip:192.168.1.1]       [mac:d4-ca-6d-11-22-33]   [tipo:dinâmico]"
  - "  [ip:192.168.1.50]      [mac:00-1b-a9-4c-7d-21]   [tipo:dinâmico]"
  - "  [ip:192.168.1.255]     [mac:ff-ff-ff-ff-ff-ff]   [tipo:estático]"
grupos:
  eu: Sua placa | O IP da sua máquina nessa interface. Cada placa de rede tem a própria lista.
  ip: Vizinho | IP de alguém da **mesma rede** com quem sua máquina já conversou (o .1 costuma ser o gateway).
  mac: MAC dele | O endereço físico que responde por aquele IP. Se o equipamento for trocado, esse valor muda.
  tipo: Como entrou | **Dinâmico** foi aprendido via [[arp]] e expira sozinho. **Estático** foi fixado (o broadcast `ff-ff-...` sempre aparece assim).
```

```bash
ip link
ip neigh
```

```cisco
show mac address-table
show mac address-table address ac1f.6b2d.4e90
show mac address-table interface GigabitEthernet1/0/5
```

```routeros
/interface bridge host print
/ip arp print
```

### Achar em qual porta do switch está um equipamento

1. Descubra o MAC dele: `arp -a` numa máquina da mesma rede, ou `/ip arp print` no roteador.
2. No switch: `show mac address-table address <mac>`.
3. Se a porta for um **uplink** para outro switch, repita no próximo switch.

> [!SITUACAO]
> **"A impressora sumiu da rede."** Ninguém sabe o IP dela, mas o MAC está na etiqueta de trás: `00:1B:A9:4C:7D:21`.
>
> 1. No roteador MikroTik: `/ip arp print where mac-address=00:1B:A9:4C:7D:21` → aparece `192.168.1.87`. Ela pegou outro IP do [[dhcp]].
> 2. No switch Cisco: `show mac address-table address 001b.a94c.7d21` → porta `Gi1/0/14`. Agora você sabe onde ela está plugada.
> 3. Solução definitiva: crie uma **reserva de DHCP** para esse MAC, assim ela sempre recebe o mesmo IP.

## Problemas comuns

- **Reserva de DHCP não funciona no celular**: MAC aleatório ligado. Desative "endereço privado" naquela rede.
- **MAC flapping** (o mesmo MAC aparecendo em portas diferentes): sinal de **loop** na rede. Veja STP em [[switch]].
- **Equipamento trocado e ninguém acessa**: o roteador ainda guarda o MAC antigo no cache [[arp]]. Limpe a entrada.
