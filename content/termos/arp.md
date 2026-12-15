---
id: arp
titulo: ARP
tipo: termo
categoria: redes
nivel: basico
resumo: O protocolo que descobre o MAC de um IP dentro da mesma rede. É a ponte entre a camada 3 (IP) e a camada 2 (MAC).
sinonimos: [Address Resolution Protocol, tabela ARP, cache ARP, neighbor]
tags: [camada-2, camada-3]
relacionados: [endereco-ip, endereco-mac, gateway, switch]
---

## O que é?

O **ARP (Address Resolution Protocol)** responde à pergunta: *"qual é o MAC de quem tem este IP?"*. Sem ele, o computador sabe o [[endereco-ip]] do destino mas não consegue montar o quadro Ethernet, que precisa do [[endereco-mac]].

No IPv6, quem faz esse papel é o NDP (Neighbor Discovery).

## Como funciona?

1. O PC `192.168.1.20` quer falar com `192.168.1.1`.
2. Manda um **broadcast**: *"Quem tem 192.168.1.1? Responda para 192.168.1.20"*.
3. Só o dono do IP responde (unicast): *"192.168.1.1 está em AC:1F:6B:2D:4E:90"*.
4. O PC guarda isso no **cache ARP** por alguns minutos e não pergunta de novo.

Existe também o **ARP gratuito** (gratuitous ARP): o equipamento se anuncia sem ninguém perguntar. É usado em failover (VRRP, clusters) para avisar "agora esse IP está comigo".

## Como age nos equipamentos?

- **Computadores e servidores**: mantêm a tabela ARP dos vizinhos com quem falaram.
- **[[roteador]]**: faz ARP em cada interface para entregar ao host final ou ao próximo salto. A tabela ARP do roteador é ótima para inventário: mostra **todo mundo** que está falando naquela rede.
- **[[switch]] camada 2**: não faz ARP, só repassa o broadcast. Switch camada 3 (que roteia) faz.

## Na prática

```powershell
arp -a                    # ver cache
arp -d *                  # limpar cache (prompt como administrador)
```

```bash
ip neigh                  # ver
sudo ip neigh flush all   # limpar
```

```routeros
/ip arp print
/ip arp print where address=192.168.1.50
```

```cisco
show ip arp
clear arp-cache
```

> [!DICA]
> Truque para descobrir quem está num IP: `ping 192.168.1.50`, depois `arp -a`. Pegue o MAC e consulte o fabricante pelo OUI (os 6 primeiros dígitos). "É uma impressora HP" ou "é uma câmera Intelbras" já ajuda muito.

## Problemas comuns

- **Entrada "incompleta"** no roteador: o IP não responde na camada 2. Equipamento desligado, cabo, ou [[vlan]] errada.
- **Conflito de IP**: dois MACs respondendo pelo mesmo IP; a conexão fica "piscando".
- **Equipamento trocado, mesmo IP, ninguém acessa**: cache com o MAC antigo. Limpe a entrada no roteador.
- **ARP spoofing**: ataque em que alguém responde ARP se passando pelo [[gateway]] para interceptar tráfego. Switches gerenciáveis têm proteção (Dynamic ARP Inspection).
