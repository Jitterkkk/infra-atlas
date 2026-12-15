---
id: comandos-de-rede
titulo: Comandos de rede (cola rápida)
tipo: termo
categoria: diagnostico
nivel: basico
resumo: Os comandos mais usados lado a lado em Windows, Linux, MikroTik e Cisco. Para consultar no meio do atendimento.
sinonimos: [cheat sheet, cola, ipconfig, ifconfig, netstat, nslookup, Test-NetConnection, comandos]
tags: [diagnostico, cli, referencia]
relacionados: [ping-icmp, traceroute, dns, tcp-udp-portas, mikrotik-routeros, cisco-ios]
---

## O que é?

Uma **cola** com os comandos de diagnóstico mais usados, comparando as plataformas. Cada linha leva ao termo que explica o conceito por trás.

## Como funciona?

Encontre a tarefa na primeira coluna e use o comando da plataforma onde você está.

### Endereço, rotas e vizinhos

| Tarefa | Windows | Linux | MikroTik | Cisco |
|---|---|---|---|---|
| Ver IPs ([[endereco-ip]]) | `ipconfig /all` | `ip -br a` | `/ip address print` | `show ip interface brief` |
| Ver rotas ([[tabela-de-roteamento]]) | `route print` | `ip route` | `/ip route print` | `show ip route` |
| Ver ARP ([[arp]]) | `arp -a` | `ip neigh` | `/ip arp print` | `show ip arp` |
| Ver MAC das placas | `getmac /v` | `ip link` | `/interface print` | `show interfaces` |
| Renovar [[dhcp]] | `ipconfig /renew` | `sudo dhclient` | `/ip dhcp-client renew 0` | `renew dhcp Gi0/0` |

### Conectividade

| Tarefa | Windows | Linux | MikroTik | Cisco |
|---|---|---|---|---|
| [[ping-icmp]] | `ping 8.8.8.8` | `ping -c 5 8.8.8.8` | `/tool ping 8.8.8.8` | `ping 8.8.8.8` |
| [[traceroute]] | `tracert -d 8.8.8.8` | `traceroute -n 8.8.8.8` | `/tool traceroute 8.8.8.8` | `traceroute 8.8.8.8` |
| Testar porta ([[tcp-udp-portas]]) | `Test-NetConnection h -Port 443` | `nc -zv h 443` | `/tool fetch url=https://h` | `telnet h 443` |
| Portas escutando | `netstat -ano` | `ss -tulpn` | `/ip service print` | `show control-plane host open-ports` |

### DNS

| Tarefa | Windows | Linux | MikroTik |
|---|---|---|---|
| Resolver nome ([[dns]]) | `nslookup site.com` | `dig site.com +short` | `:put [:resolve site.com]` |
| Perguntar a um servidor específico | `nslookup site.com 1.1.1.1` | `dig @1.1.1.1 site.com` | |
| Limpar cache | `ipconfig /flushdns` | `resolvectl flush-caches` | `/ip dns cache flush` |

## Como age nos equipamentos?

- No **Windows**, rode o PowerShell **como administrador** para comandos que alteram configuração (`arp -d`, `route add`).
- No **Linux**, os comandos antigos (`ifconfig`, `netstat`, `route`) foram substituídos por `ip` e `ss`, mas ainda aparecem em servidores antigos.
- No **MikroTik**, tudo pode ser feito pelo terminal do Winbox. Veja [[mikrotik-routeros]].
- No **Cisco**, os `show` precisam do modo privilegiado (`enable`). Veja [[cisco-ios]].

## Na prática

Descobrir rapidamente tudo sobre a rede de uma máquina Windows:

```powershell
Get-NetIPConfiguration -Detailed
Get-NetAdapter | Select Name, Status, LinkSpeed, MacAddress
Get-DnsClientServerAddress -AddressFamily IPv4
```

Descobrir quem está usando uma porta:

```powershell
netstat -ano | findstr :3389
Get-Process -Id <PID>
```

```bash
sudo ss -tulpn | grep :443
```

Medir velocidade entre dois pontos da rede (se tiver iperf3 nos dois lados):

```bash
iperf3 -s                 # num lado
iperf3 -c 10.0.0.5        # no outro
```

## Problemas comuns

- **"Acesso negado" / "requer elevação"**: abra o terminal como administrador.
- **`ip` ou `dig` não encontrado no Linux**: instale `iproute2` ou `dnsutils`/`bind-utils`.
- **Comando Cisco recusado**: está no modo errado. Veja [[cisco-ios]].
