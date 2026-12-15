---
id: zabbix
titulo: Zabbix
tipo: termo
categoria: monitoramento
nivel: intermediario
resumo: Plataforma de monitoramento que coleta métricas de servidores, equipamentos de rede e serviços, e gera alertas quando algo sai do normal.
sinonimos: [monitoramento, NOC, Zabbix server, Zabbix agent, zabbix_agent2, frontend, dashboard]
tags: [monitoramento, zabbix]
relacionados: [zabbix-itens-e-triggers, zabbix-proxy, snmp, ping-icmp, acessar-zabbix-de-cliente, tratar-alerta-zabbix]
---

## O que é?

O **Zabbix** é um sistema de monitoramento open source. Ele coleta dados (CPU, disco, tráfego, ping, serviços), guarda histórico, desenha gráficos e **abre problemas e alertas** quando uma condição é atingida.

Componentes:

| Componente | O que faz |
|---|---|
| **Zabbix server** | O cérebro: recebe os dados, avalia as triggers, dispara alertas |
| **Banco de dados** | Guarda configuração e histórico (MySQL/MariaDB ou PostgreSQL) |
| **Frontend (web)** | A interface que você acessa no navegador |
| **Zabbix agent / agent 2** | Programa instalado nos servidores para coletar dados locais |
| **[[zabbix-proxy]]** | Coleta dados numa rede remota (ex.: no cliente) e repassa ao server |

> [!ANALOGIA]
> O Zabbix é o **plantão de uma UTI**. Cada paciente (host) tem sensores medindo sinais vitais de minuto em minuto (os **itens**). Cada sinal tem limites definidos (as **triggers**). Quando algo sai da faixa, toca o alarme e a enfermeira de plantão é chamada (a **ação** de alerta). E o prontuário guarda o histórico de tudo (os **gráficos**).

## Como funciona?

Conceitos principais (detalhes em [[zabbix-itens-e-triggers]]):

- **Host**: o que é monitorado (um servidor, um switch, um link).
- **Host group**: agrupamento de hosts. Em ambiente com vários clientes, normalmente **um grupo por cliente**.
- **Template**: pacote pronto de itens, triggers e gráficos aplicado ao host (ex.: "Linux by Zabbix agent").
- **Item**: uma métrica coletada (ex.: uso de CPU).
- **Trigger**: a regra que vira problema (ex.: CPU > 90% por 5 min).
- **Problem / Event**: a ocorrência gerada pela trigger.
- **Action**: o que fazer quando há um problema (e-mail, Telegram, Teams, abrir chamado).

Formas de coleta:

| Método | Porta | Para quê |
|---|---|---|
| Agent (passivo) | TCP 10050 no host | Server/proxy pergunta ao agente |
| Agent (ativo) | TCP 10051 no server/proxy | Agente envia por conta própria |
| [[snmp]] | UDP 161 no equipamento | Switches, roteadores, nobreaks |
| ICMP ([[ping-icmp]]) | — | Disponibilidade e latência |
| HTTP / web scenario | 80/443 | Sites e APIs |

```cena
titulo: Do dado coletado ao alerta no seu celular
equipamentos:
  - id: srv
    tipo: servidor
    nome: Servidor Windows
    linhas: [Zabbix agent]
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: Switch
    linhas: [SNMP]
    pos: [0, 1]
  - id: zbx
    tipo: monitor
    nome: Zabbix server
    linhas: [porta 10051]
    pos: [1, 0.5]
  - id: db
    tipo: servidor
    nome: Banco de dados
    linhas: [histórico]
    pos: [2, 0]
  - id: tec
    tipo: celular
    nome: Você (plantão)
    pos: [2, 1]
cabos: [srv - zbx, sw - zbx, zbx - db, zbx ~ tec]
passos:
  - texto: O Zabbix server pergunta ao **agente** instalado no servidor (porta 10050) o uso de CPU, disco, memória, serviços...
    envia: zbx > srv
    rotulo: CPU?
    campos:
      Item: system.cpu.util
      Porta: 10050/TCP
  - texto: O agente responde com o valor.
    envia: srv > zbx
    rotulo: 94%
    tipo: resposta
  - texto: Equipamentos de rede não têm agente. Eles são consultados por [[snmp]].
    envia: zbx > sw
    rotulo: SNMP GET
  - texto: Tudo é gravado no **banco de dados**. É esse histórico que vira gráfico e permite comparar com a semana passada.
    envia: zbx > db
    rotulo: Grava
  - texto: "Uma **trigger** compara os valores com a regra (ex.: CPU acima de 90% por 5 minutos). Disparou: vira **problema** no painel, e uma **ação** manda o alerta (e-mail, Telegram, Teams)."
    envia: zbx > tec
    rotulo: PROBLEMA
    tipo: erro
    destaque: [srv]
```

## Como age nos equipamentos?

- **Servidores Windows/Linux**: com agent instalado e liberado no [[firewall]] para o IP do server/proxy.
- **[[switch]]es, [[roteador]]es, firewalls**: via SNMP, sem instalar nada.
- **Links de internet e VPNs**: via ping para o IP do outro lado.
- **Clientes**: normalmente atrás de um [[zabbix-proxy]] ou de uma [[vpn]].

### Onde fica cada coisa no menu (Zabbix 6.4 / 7.x)

| Quero... | Menu |
|---|---|
| Ver o que está com problema agora | **Monitoring → Problems** |
| Ver os valores mais recentes de um host | **Monitoring → Latest data** |
| Ver hosts e disponibilidade (ícones ZBX/SNMP) | **Monitoring → Hosts** |
| Ver mapas | **Monitoring → Maps** |
| Cadastrar/editar host | **Data collection → Hosts** |
| Templates | **Data collection → Templates** |
| Janela de manutenção | **Data collection → Maintenance** |
| Proxies e fila de coleta | **Administration → Proxies / Queue** |

Em versões antigas (5.x/6.0), "Data collection" se chamava **Configuration**.

## Na prática

Testar um agente a partir do server/proxy:

```bash
zabbix_get -s 10.0.0.5 -k agent.ping              # responde 1 se ok
zabbix_get -s 10.0.0.5 -k system.cpu.util
```

Agent 2 no Linux:

```bash
sudo systemctl status zabbix-agent2
sudo tail -f /var/log/zabbix/zabbix_agent2.log
grep -E '^(Server|ServerActive|Hostname)=' /etc/zabbix/zabbix_agent2.conf
```

No Windows:

```powershell
Get-Service "Zabbix Agent 2"
Restart-Service "Zabbix Agent 2"
Test-NetConnection <ip-do-proxy> -Port 10051
```

Procedimentos: [[acessar-zabbix-de-cliente]], [[tratar-alerta-zabbix]], [[adicionar-host-zabbix]].

> [!SITUACAO]
> **"Às 3h da manhã, todos os hosts de um cliente ficaram vermelhos ao mesmo tempo."** Não são 40 problemas, é **um**. Quando tudo de um lugar cai junto, o que caiu foi o caminho até lá:
>
> 1. O [[zabbix-proxy]] desse cliente está respondendo? (*Administration → Proxies*, coluna **Last seen**.)
> 2. O link do cliente caiu? Um ping no IP público dele resolve a dúvida.
> 3. Faltou energia no cliente?
>
> Para os próximos, configure **dependências** de trigger: se o link cair, o Zabbix mostra só o problema do link, não os 40.

## Problemas comuns

- **Ícone ZBX vermelho no host**: o server/proxy não alcança o agente. Verifique serviço, [[firewall]] (10050), o IP do host e o parâmetro `Server=` do agente.
- **Itens ativos sem dados**: `Hostname=` do agente diferente do nome do host no Zabbix, ou o agente não alcança `ServerActive` na 10051.
- **Item "Not supported"**: chave errada, permissão no sistema ou recurso inexistente. A mensagem aparece ao passar o mouse.
- **Avalanche de alertas** quando um link cai: faltam **dependências** entre triggers ([[zabbix-itens-e-triggers]]).
- **Host de cliente sem dados**: o [[zabbix-proxy]] daquele cliente pode estar fora.
