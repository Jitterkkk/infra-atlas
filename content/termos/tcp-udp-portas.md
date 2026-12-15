---
id: tcp-udp-portas
titulo: TCP, UDP e portas
tipo: termo
categoria: redes
nivel: basico
resumo: Os protocolos da camada 4. O IP leva até a máquina; a porta diz qual serviço dentro dela vai atender.
sinonimos: [TCP, UDP, porta, portas conhecidas, socket, three-way handshake, camada 4]
tags: [camada-4, transporte, portas]
relacionados: [firewall, nat, modelo-osi, comandos-de-rede]
---

## O que é?

Na camada 4 do [[modelo-osi]] existem dois protocolos principais:

| | TCP | UDP |
|---|---|---|
| Conexão | Abre conexão antes (handshake) | Manda direto, sem conexão |
| Entrega | Garantida, em ordem, com reenvio | Sem garantia |
| Velocidade | Mais "pesado" | Mais leve e rápido |
| Usado em | Web, SSH, RDP, e-mail, banco de dados | DNS, VoIP, vídeo, SNMP, DHCP, VPN |

A **porta** (0 a 65535) identifica o serviço. O [[endereco-ip]] leva até o servidor; a porta diz se é o site (443), o SSH (22) ou o banco (5432).

## Como funciona?

Toda conexão é identificada por: **IP origem + porta origem + IP destino + porta destino + protocolo**.

O cliente usa uma porta de origem aleatória e alta (efêmera, ex.: 51544) e o servidor escuta numa porta conhecida.

O TCP abre a conexão com o **three-way handshake**:

1. Cliente → `SYN` ("quero conectar")
2. Servidor → `SYN-ACK` ("pode vir")
3. Cliente → `ACK` ("conectado")

### Portas que você precisa saber

| Porta | Protocolo | Serviço |
|---|---|---|
| 20, 21 | TCP | FTP |
| 22 | TCP | [[ssh]], SFTP |
| 23 | TCP | Telnet (inseguro, evite) |
| 25, 587 | TCP | SMTP (e-mail) |
| 53 | UDP/TCP | [[dns]] |
| 67, 68 | UDP | [[dhcp]] |
| 80, 443 | TCP | HTTP, HTTPS |
| 123 | UDP | NTP (hora) |
| 161, 162 | UDP | [[snmp]] (consulta, traps) |
| 445 | TCP | SMB (compartilhamento Windows) |
| 500, 4500 | UDP | IPsec ([[vpn]]) |
| 1194 | UDP | OpenVPN |
| 3389 | TCP | [[rdp]] |
| 8291 | TCP | Winbox ([[mikrotik-routeros]]) |
| 10050 | TCP | Zabbix agent ([[zabbix]]) |
| 10051 | TCP | Zabbix server/proxy (trapper, ativo) |
| 51820 | UDP | WireGuard ([[vpn]]) |
| 1433 / 3306 / 5432 | TCP | SQL Server / MySQL / PostgreSQL |

## Como age nos equipamentos?

- **[[firewall]]**: as regras quase sempre falam de porta (ex.: liberar TCP 443 de qualquer lugar, TCP 22 só da rede de gerência).
- **[[nat]]**: o redirecionamento de portas (port forward) manda uma porta do IP público para um IP:porta interno.
- **Servidores**: cada serviço "escuta" numa porta. Se nada escuta, a conexão é recusada.
- **Nuvem**: [[security-group]] é basicamente uma lista de portas liberadas.

## Na prática

Testar se uma porta responde:

```powershell
Test-NetConnection 10.0.0.5 -Port 3389
netstat -ano | findstr :443             # quem está usando a 443 (último número = PID)
Get-NetTCPConnection -State Listen      # portas escutando
```

```bash
nc -zv 10.0.0.5 22
ss -tulpn                                # portas escutando e o processo
```

> [!ATENCAO]
> Varredura de portas (`nmap`) em rede de cliente só com autorização. Pode disparar alarmes de segurança e é considerado ataque se não combinado.

## Problemas comuns

- **"Connection refused" / recusada**: o host respondeu, mas nada está escutando naquela porta. Serviço parado ou porta errada.
- **Timeout**: nada respondeu. Normalmente [[firewall]] descartando, rota faltando ou host desligado.
- **Teste de UDP enganoso**: como não há handshake, "sem resposta" no UDP não prova que está fechado.
- **Serviço escutando só em `127.0.0.1`**: funciona localmente e ninguém de fora acessa. Veja com `ss -tulpn` ou `netstat -ano`.
