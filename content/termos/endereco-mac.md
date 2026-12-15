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

- Os **3 primeiros bytes** (OUI) identificam o **fabricante**.
- Os 3 últimos identificam a placa.

Ele trabalha na camada 2 do [[modelo-osi]] (enlace).

## Como funciona?

Todo quadro Ethernet leva **MAC de origem** e **MAC de destino**. Diferente do IP, o MAC só vale **dentro do mesmo segmento** (mesma [[vlan]]/broadcast):

- Para falar com alguém da mesma rede, o computador descobre o MAC dele com [[arp]].
- Para falar com outra rede, manda para o MAC do [[gateway]]. A cada salto de roteador, os MACs mudam e o IP continua o mesmo.
- `FF:FF:FF:FF:FF:FF` é o **broadcast**: todos do segmento recebem.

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

## Problemas comuns

- **Reserva de DHCP não funciona no celular**: MAC aleatório ligado. Desative "endereço privado" naquela rede.
- **MAC flapping** (o mesmo MAC aparecendo em portas diferentes): sinal de **loop** na rede. Veja STP em [[switch]].
- **Equipamento trocado e ninguém acessa**: o roteador ainda guarda o MAC antigo no cache [[arp]]. Limpe a entrada.
