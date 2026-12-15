---
id: snmp
titulo: SNMP
tipo: termo
categoria: monitoramento
nivel: intermediario
resumo: O protocolo padrão para monitorar equipamentos de rede (switches, roteadores, nobreaks, impressoras). É assim que o Zabbix lê tráfego, CPU e status das portas.
sinonimos: [Simple Network Management Protocol, community, OID, MIB, trap, snmpwalk, SNMPv2c, SNMPv3]
tags: [monitoramento, protocolo]
relacionados: [zabbix, zabbix-itens-e-triggers, switch, roteador, tcp-udp-portas]
---

## O que é?

O **SNMP (Simple Network Management Protocol)** permite que um sistema de monitoramento (o **gerente**, ex.: [[zabbix]]) consulte informações de um equipamento (o **agente**): tráfego de cada porta, CPU, memória, temperatura, status de link, nível de toner, bateria do nobreak.

Portas ([[tcp-udp-portas]]):

- **UDP 161**: o gerente pergunta, o equipamento responde (*polling*)
- **UDP 162**: o equipamento avisa por conta própria (*trap*)

Versões:

| Versão | Autenticação | Criptografia | Observação |
|---|---|---|---|
| v1 | community (texto puro) | não | Obsoleta |
| v2c | community (texto puro) | não | A mais usada; contadores de 64 bits |
| v3 | usuário + senha | sim | **Recomendada** |

A **community** funciona como uma senha de leitura. O padrão de fábrica `public` é um risco.

## Como funciona?

Cada informação tem um endereço numérico, o **OID**, organizado em árvore. As **MIBs** são os "dicionários" que dão nome aos OIDs.

OIDs que valem decorar:

| OID | Nome | O que é |
|---|---|---|
| `1.3.6.1.2.1.1.1.0` | sysDescr | Descrição/modelo/versão |
| `1.3.6.1.2.1.1.3.0` | sysUpTime | Tempo ligado |
| `1.3.6.1.2.1.1.5.0` | sysName | Nome do equipamento |
| `1.3.6.1.2.1.2.2.1.2` | ifDescr | Nome de cada interface |
| `1.3.6.1.2.1.2.2.1.8` | ifOperStatus | Interface up (1) / down (2) |
| `1.3.6.1.2.1.31.1.1.1.6` | ifHCInOctets | Bytes recebidos (64 bits) |
| `1.3.6.1.2.1.31.1.1.1.10` | ifHCOutOctets | Bytes enviados (64 bits) |

O tráfego é calculado pela **diferença** dos contadores entre duas leituras.

## Como age nos equipamentos?

- **[[switch]], [[roteador]], firewall, nobreak, impressora, storage**: habilita-se o agente SNMP e define-se **quem** pode consultar (só o IP do Zabbix server ou do [[zabbix-proxy]]).
- **[[zabbix]]**: usa templates prontos por fabricante (ex.: "Cisco IOS by SNMP", modelos MikroTik "by SNMP", "Network Generic Device by SNMP") e descobre as interfaces automaticamente (LLD).

## Na prática

Testar de um servidor Linux (pacote `snmp`), antes de cadastrar no Zabbix:

```bash
snmpwalk -v2c -c <COMMUNITY> 192.168.1.1 1.3.6.1.2.1.1          # bloco "system"
snmpget  -v2c -c <COMMUNITY> 192.168.1.1 1.3.6.1.2.1.1.5.0      # só o nome

# SNMPv3
snmpwalk -v3 -l authPriv -u zabbix -a SHA -A '<SENHA_AUTH>' -x AES -X '<SENHA_PRIV>' 192.168.1.1 system
```

Habilitar no MikroTik (liberando só o Zabbix/proxy):

```routeros
/snmp community add name=<COMMUNITY> addresses=10.0.99.10/32 read-access=yes
/snmp set enabled=yes contact="NOC" location="Rack principal"
```

No Cisco:

```cisco
access-list 10 permit 10.0.99.10
snmp-server community <COMMUNITY> RO 10
snmp-server location Rack principal
```

## Problemas comuns

- **Timeout no snmpwalk**: community errada, IP de origem não autorizado, SNMP desligado, versão diferente (v2c x v3) ou UDP 161 bloqueado no caminho.
- **Gráfico de tráfego "zerando" em links rápidos**: contadores de 32 bits estourando. Use os OIDs `ifHC*` (64 bits) e SNMP v2c/v3.
- **Interfaces trocando de índice após reboot**: alguns equipamentos renumeram. Os templates com descoberta (LLD) lidam com isso.
- **Community `public` liberada para qualquer IP**: vaza informação da rede. Troque e restrinja.
