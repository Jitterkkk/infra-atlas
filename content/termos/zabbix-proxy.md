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

> [!ANALOGIA]
> O proxy é um **funcionário de plantão morando dentro do cliente**. Ele anota tudo o que acontece lá dentro e manda o relatório para a central. Se o telefone cair, ele continua anotando no caderno e, quando a linha volta, manda tudo de uma vez.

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

```cena
titulo: O proxy coleta lá dentro e só faz conexão para fora
equipamentos:
  - id: srv
    tipo: servidor
    nome: Servidor do cliente
    linhas: [agente 10050]
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: Switch do cliente
    linhas: [SNMP 161]
    pos: [0, 1]
  - id: px
    tipo: monitor
    nome: Zabbix proxy
    linhas: [192.168.1.250]
    pos: [1, 0.5]
  - id: fw
    tipo: firewall
    nome: Firewall do cliente
    pos: [2, 0.5]
  - id: zbx
    tipo: monitor
    nome: Zabbix server
    linhas: [nossa estrutura]
    pos: [3, 0.5]
cabos: [srv - px, sw - px, px - fw, fw - zbx (internet)]
areas:
  - nome: Rede do cliente
    itens: [srv, sw, px]
    cor: azul
passos:
  - texto: O Zabbix server fica na nossa estrutura. Os equipamentos do cliente estão atrás do firewall dele, com IPs privados. O server sozinho não alcança nada lá dentro.
    destaque: [zbx]
  - texto: O **proxy** fica **dentro** da rede do cliente e faz as coletas localmente, perto dos equipamentos.
    envia: [px > srv, px > sw]
    rotulo: Coleta
    campos:
      Agente: 10050/TCP
      SNMP: 161/UDP
  - texto: "Como **proxy ativo**, ele abre a conexão **de dentro para fora** até o server, na porta **10051**. No firewall do cliente basta liberar essa saída: nenhuma porta aberta para dentro."
    envia: px > fw > zbx
    rotulo: Dados
    campos:
      Porta destino: 10051/TCP
      Direção: de dentro para fora
      Abre porta no cliente?: não
  - texto: O link do cliente cai. O proxy continua coletando e **guarda os dados** no banco local dele.
    envia: px > fw
    rotulo: Dados
    tipo: erro
    bloqueado: true
    atualiza:
      px: [guardando dados…]
  - texto: Quando o link volta, o proxy envia tudo o que ficou guardado. O gráfico não fica com buraco, só chega atrasado.
    envia: px > fw > zbx
    rotulo: Atrasados
    tipo: resposta
    atualiza:
      px: [192.168.1.250]
```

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

> [!SITUACAO]
> **"Os hosts do cliente estão com dados atrasados e o proxy aparece com Last seen de 2 horas atrás."** O proxy está vivo (os dados chegam depois), mas não fala com o server:
>
> 1. No proxy: `systemctl status zabbix-proxy` e `tail -f /var/log/zabbix/zabbix_proxy.log` (procure por "cannot connect to" e pela porta 10051).
> 2. O `Server=` do `zabbix_proxy.conf` aponta para o endereço certo? O nome em `Hostname=` é **idêntico** ao cadastrado no frontend?
> 3. O firewall do cliente libera **saída** TCP 10051 para o nosso server? Teste do proxy: `nc -zv <ip-do-server> 10051`.

## Problemas comuns

- **Last seen aumentando**: proxy parado, sem internet, firewall bloqueando a 10051 de saída, ou `Hostname` diferente do cadastrado.
- **"Proxy not found" / conexão rejeitada no log do server**: nome ou PSK não batem.
- **Hosts de um cliente inteiro sem dados**: quase sempre é o proxy dele. Veja o proxy antes de investigar host por host.
- **Fila (Administration → Queue) crescendo**: proxy sobrecarregado (muitos itens ou intervalos curtos demais).
- **Horário errado no proxy**: gráficos e triggers ficam estranhos. Configure NTP.
