---
id: zabbix-proxy
titulo: Zabbix Proxy
tipo: termo
categoria: monitoramento
nivel: avancado
resumo: Um coletor do Zabbix instalado dentro da rede do cliente. Ele monitora os equipamentos de lá e envia tudo para o Zabbix central por uma única conexão.
sinonimos: [proxy, Zabbix proxy, coletor, proxy ativo, proxy passivo]
tags: [monitoramento, zabbix, clientes]
relacionados: [zabbix, vpn, snmp, acessar-zabbix-de-cliente, adicionar-host-zabbix]
---

## O que é?

O **Zabbix proxy** coleta dados **em nome do Zabbix server**. Fica instalado numa VM ou máquina pequena **dentro da rede monitorada** (ex.: no cliente) e:

- consulta os hosts locais (agent, [[snmp]], ping)
- guarda os dados num banco local (buffer)
- envia tudo para o Zabbix server

É o modelo padrão para quem monitora **vários clientes**: em vez de abrir portas de cada equipamento do cliente para o seu Zabbix, só o proxy conversa com o server.

## Como funciona?

```texto
 Rede do cliente                                  Sua empresa / nuvem
 ┌───────────────────────────────┐               ┌──────────────────┐
 │ switch (SNMP) ─┐              │               │                  │
 │ servidor (agent)├─► ZABBIX PROXY ── TCP 10051 ─►  ZABBIX SERVER   │
 │ link (ping) ───┘              │   (internet    │  + frontend      │
 └───────────────────────────────┘    ou VPN)     └──────────────────┘
```

Modos:

| Modo | Quem abre a conexão | Quando usar |
|---|---|---|
| **Ativo** (mais comum) | Proxy → server (TCP 10051) | Cliente só precisa liberar saída. Ideal |
| **Passivo** | Server → proxy (TCP 10051 no proxy) | Quando o proxy não pode iniciar conexões |

Se a conexão com o server cair, o proxy **continua coletando** e envia o atrasado quando voltar.

Recursos extras: criptografia por PSK ou certificado, e (no 7.0+) **grupos de proxies** com balanceamento e failover.

## Como age nos equipamentos?

- No Zabbix, cada host do cliente fica com **"Monitored by proxy" = proxy daquele cliente**.
- Os equipamentos do cliente precisam liberar SNMP/agent **para o IP do proxy**, não do server.
- O nome do proxy cadastrado no frontend precisa ser **igual** ao `Hostname=` do arquivo de configuração.

## Na prática

Configuração principal (`/etc/zabbix/zabbix_proxy.conf`):

```ini
ProxyMode=0                          # 0 = ativo
Server=zabbix.suaempresa.com.br      # endereço do Zabbix server
Hostname=proxy-cliente-x             # igual ao cadastrado no frontend
DBName=/var/lib/zabbix/zabbix_proxy.db   # SQLite, suficiente para proxy pequeno
TLSConnect=psk
TLSPSKIdentity=proxy-cliente-x
TLSPSKFile=/etc/zabbix/zabbix_proxy.psk
```

Verificar o proxy:

```bash
sudo systemctl status zabbix-proxy
sudo tail -f /var/log/zabbix/zabbix_proxy.log
```

No frontend: **Administration → Proxies** mostra o **Last seen (age)** de cada proxy. Alguns segundos é normal; minutos indicam problema.

## Problemas comuns

- **Last seen aumentando**: proxy parado, sem internet, firewall bloqueando a 10051 de saída, ou `Hostname` diferente do cadastrado.
- **"Proxy not found" / conexão rejeitada no log do server**: nome ou PSK não batem.
- **Hosts de um cliente inteiro sem dados**: quase sempre é o proxy dele. Veja o proxy antes de investigar host por host.
- **Fila (Administration → Queue) crescendo**: proxy sobrecarregado (muitos itens ou intervalos curtos demais).
- **Horário errado no proxy**: gráficos e triggers ficam estranhos. Configure NTP.
