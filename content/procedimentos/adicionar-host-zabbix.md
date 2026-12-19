---
id: adicionar-host-zabbix
titulo: Adicionar um host no Zabbix
tipo: procedimento
categoria: monitoramento
nivel: intermediario
resumo: Cadastrar um servidor (com agente) ou um equipamento de rede (via SNMP) no Zabbix, no grupo e proxy do cliente certos.
sinonimos: [cadastrar host, monitorar servidor, monitorar switch, instalar zabbix agent, novo host]
tags: [zabbix, configuracao]
relacionados: [zabbix, zabbix-proxy, snmp, zabbix-itens-e-triggers, firewall, servicos-do-sistema]
---

## Quando usar

- Servidor ou equipamento novo no cliente.
- Equipamento existente que ainda não está monitorado.

## Antes de começar

- IP do host e se ele é alcançável pelo [[zabbix-proxy]] do cliente (ou pelo server).
- **Servidor**: permissão para instalar o agente.
- **Equipamento de rede**: [[snmp]] habilitado (community ou usuário v3, liberado para o IP do proxy).
- Padrão de nome da empresa (ex.: `CLIENTE-TIPO-LOCAL-NN`).

## Passo a passo

### 1. Preparar o servidor (agente)

Linux (Ubuntu/Debian): instale o pacote `zabbix-agent2` do **repositório oficial** do Zabbix, na mesma versão principal do server. Depois:

```bash
sudo nano /etc/zabbix/zabbix_agent2.conf
# Server=<ip-do-proxy>          (quem pode consultar o agente)
# ServerActive=<ip-do-proxy>    (para onde enviar dados ativos)
# Hostname=<nome-exato-do-host-no-zabbix>
sudo systemctl enable --now zabbix-agent2
sudo ufw allow from <ip-do-proxy> to any port 10050 proto tcp
```

Windows: instale o **Zabbix Agent 2** (MSI do site oficial), informando *Zabbix server* e *Server active* com o IP do proxy e o *Hostname*. Libere a porta:

```powershell
New-NetFirewallRule -DisplayName "Zabbix Agent" -Direction Inbound -Protocol TCP -LocalPort 10050 -RemoteAddress <ip-do-proxy> -Action Allow
```

Teste a partir do proxy:

```bash
zabbix_get -s <ip-do-host> -k agent.ping       # deve responder 1
```

### 2. Preparar o equipamento de rede (SNMP)

Veja [[snmp]] → Na prática. Teste a partir do proxy:

```bash
snmpget -v2c -c <COMMUNITY> <ip-do-equipamento> 1.3.6.1.2.1.1.5.0
```

### 3. Cadastrar no Zabbix

1. **Data collection → Hosts → Create host**.
2. **Host name**: no padrão da empresa (no agente ativo, igual ao `Hostname=`).
3. **Templates**:
   - Linux: *Linux by Zabbix agent*
   - Windows: *Windows by Zabbix agent*
   - Rede: o template do fabricante *by SNMP* (ou *Network Generic Device by SNMP*)
   - Link/equipamento só por ping: *ICMP Ping*
4. **Host groups**: o grupo do cliente (ex.: `Clientes/<Nome>`).
5. **Interfaces**: *Agent* com o IP e porta 10050, ou *SNMP* com o IP, versão e a macro/community.
6. **Monitored by**: **Proxy** → o proxy do cliente.
7. Aba **Macros**: ajuste limites específicos, se necessário (ex.: `{$SNMP_COMMUNITY}`).
8. **Add**.

### 4. Validar

- Em 1 a 5 minutos, o ícone **ZBX** (ou **SNMP**) fica **verde** em Monitoring → Hosts.
- **Latest data** mostra valores chegando.
- Descobertas (discos, interfaces) aparecem depois do intervalo de LLD (normalmente até 1 hora).

## Checklist

- [ ] Nome no padrão da empresa
- [ ] Host group do cliente
- [ ] Monitorado pelo proxy certo
- [ ] Template correto
- [ ] Disponibilidade verde (ZBX/SNMP)
- [ ] Dados aparecendo em Latest data
- [ ] Triggers relevantes revisadas (limites fazem sentido para esse host?)
- [ ] Documentei o host na página do cliente

## Se der errado

- **ZBX vermelho**: clique no ícone e leia a mensagem. Ela diz qual das três é:

| Mensagem no ZBX vermelho | Quer dizer | Onde mexer |
| --- | --- | --- |
| `cannot connect to [[ip]:10050]: [111] Connection refused` | O host está na rede, mas ninguém atende na 10050 | Serviço do agente parado: `Start-Service "Zabbix Agent 2"` |
| `cannot connect to [[ip]:10050]: [4] Interrupted system call` (timeout) | Nada respondeu: host desligado, IP errado ou [[firewall]] | IP da interface, firewall do Windows, cabo |
| `Received empty response from Zabbix Agent at [ip]. Assuming that agent dropped connection because of access permissions.` | O agente atendeu e recusou quem perguntou | `Server=` do agente sem o IP do proxy; corrija e **reinicie o serviço** |

Para confirmar do proxy, antes de mexer no servidor:

```bash
zabbix_get -s 192.168.1.10 -k agent.ping
# 1                                      → agente respondeu
# ... [111] Connection refused           → serviço parado
# Check access restrictions in Zabbix agent configuration → Server= sem o IP do proxy
```

No servidor, o log do agente mostra a recusa com o IP de quem tentou:

```powershell
Get-Content "C:\Program Files\Zabbix Agent 2\zabbix_agent2.log" -Tail 5
# failed to accept an incoming connection: connection from "192.168.1.5" rejected, allowed hosts: "127.0.0.1"
```

- **SNMP vermelho**: community/usuário errado, versão errada, ou ACL do equipamento sem o IP do proxy.
- **Itens ativos sem dados**: `Hostname=` diferente do nome do host, ou o agente não alcança o proxy na 10051.
- **Template não traz interfaces**: modelo de equipamento sem suporte naquele template; tente o genérico.
