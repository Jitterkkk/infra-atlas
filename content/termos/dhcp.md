---
id: dhcp
titulo: DHCP
tipo: termo
categoria: redes
nivel: basico
resumo: Serviço que entrega IP, máscara, gateway e DNS automaticamente para quem conecta na rede.
sinonimos: [Dynamic Host Configuration Protocol, servidor DHCP, lease, concessão, DHCP relay, ip helper]
tags: [servicos-de-rede, enderecamento]
relacionados: [endereco-ip, gateway, dns, endereco-mac, vlan]
---

## O que é?

O **DHCP (Dynamic Host Configuration Protocol)** distribui configurações de rede automaticamente. Quando você liga um notebook na rede e ele "simplesmente funciona", foi o DHCP que entregou:

- [[endereco-ip]] e [[mascara-de-rede]]
- [[gateway]] padrão
- servidores [[dns]]
- por quanto tempo esse IP vale (o *lease*)

## Como funciona?

A troca tem 4 mensagens, conhecidas como **DORA**:

1. **Discover**: o cliente grita em broadcast "tem algum servidor DHCP aí?"
2. **Offer**: o servidor oferece um IP livre do *pool*
3. **Request**: o cliente aceita "quero esse"
4. **Ack**: o servidor confirma e registra o empréstimo

Usa UDP 67 (servidor) e 68 (cliente). Na metade do tempo de lease, o cliente tenta renovar.

Além do básico, o DHCP entrega **opções**:

| Opção | O que entrega | Quem usa |
|---|---|---|
| 3 | Gateway (router) | Todo mundo |
| 6 | Servidores DNS | Todo mundo |
| 15 | Domínio (ex.: `empresa.local`) | Redes com AD |
| 43 | Info do fabricante (ex.: IP da controladora) | Access points |
| 66 / 67 | Servidor TFTP / arquivo de boot | Telefones IP, boot PXE |

## Como age nos equipamentos?

- **Servidor DHCP** pode estar no [[roteador]] (comum em MikroTik), num Windows Server, no [[firewall]] ou num switch camada 3.
- **Broadcast não atravessa roteador.** Se o servidor está em outra [[vlan]], o roteador/switch L3 daquela VLAN precisa de **DHCP relay** (no Cisco: `ip helper-address`) para repassar o pedido.
- **Reserva (IP fixo via DHCP)**: amarra um IP a um [[endereco-mac]]. Ideal para impressoras e câmeras: o IP nunca muda e a configuração continua centralizada.

## Na prática

No cliente:

```powershell
ipconfig /release
ipconfig /renew
ipconfig /all        # mostra "Servidor DHCP" e validade da concessão
```

```bash
sudo dhclient -r && sudo dhclient     # ou: nmcli connection up <nome>
```

No MikroTik:

```routeros
/ip dhcp-server setup                         # assistente: interface, pool, gateway, DNS
/ip dhcp-server lease print                   # quem pegou qual IP
/ip dhcp-server lease make-static [find address=192.168.88.50]   # vira reserva
```

No Cisco:

```cisco
! Relay: na interface da VLAN, aponta para o servidor DHCP
interface Vlan20
 ip helper-address 10.0.0.10
! Servidor DHCP no próprio equipamento
ip dhcp excluded-address 192.168.20.1 192.168.20.49
ip dhcp pool VLAN20
 network 192.168.20.0 255.255.255.0
 default-router 192.168.20.1
 dns-server 1.1.1.1 8.8.8.8
```

## Problemas comuns

- **Cliente com IP `169.254.x.x`**: não recebeu resposta. Servidor parado, [[vlan]] errada, falta de relay ou pool esgotado.
- **Pool esgotado**: rede de visitantes com lease longo. Diminua o lease (ex.: 1h) ou aumente a rede.
- **DHCP "pirata"**: alguém liga um roteador doméstico na rede e os PCs começam a pegar `192.168.0.x`. Ache o MAC do servidor falso (`ipconfig /all` mostra o IP do servidor DHCP) e localize a porta no [[switch]]. Prevenção: *DHCP snooping*.
- **IP fixo dentro do range do DHCP**: conflito mais cedo ou mais tarde.
