---
id: snmp
titulo: SNMP
tipo: termo
categoria: monitoramento
nivel: intermediario
resumo: O protocolo padrão para monitorar equipamentos de rede (switches, roteadores, nobreaks, impressoras). É assim que o Zabbix lê tráfego, CPU e status das portas.
sinonimos: [Simple Network Management Protocol, community, OID, MIB, trap, snmpwalk, SNMPv2c, SNMPv3]
tags: [monitoramento, protocolo]
relacionados: [zabbix, zabbix-itens-e-triggers, switch, roteador, tcp-udp-portas, nobreak]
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

```anatomia
titulo: Desmontando um OID (o endereço de cada informação)
linhas:
  - OID: "[base:1.3.6.1.2.1].[grupo:2.2.1].[item:10].[idx:3]"
  - Por extenso: "[base:mib-2].[grupo:interfaces.ifTable.ifEntry].[item:ifInOctets].[idx:porta 3]"
grupos:
  base: Base padrão | **mib-2**, o conjunto de informações que todo equipamento de rede costuma ter.
  grupo: Grupo | A "pasta". Aqui, a tabela de interfaces.
  item: 'Informação | **ifInOctets** é o total de bytes recebidos (um contador). Outros vizinhos: ifOperStatus (link up/down) e ifDescr (nome da porta).'
  idx: Índice | Qual linha da tabela, ou seja, qual porta (o ifIndex 3).
rodape: É assim que o Zabbix pede "quantos bytes já passaram pela porta 3 desse switch". Os templates prontos já trazem os OIDs certos para cada fabricante.
```

> [!ANALOGIA]
> O SNMP é como **perguntar o painel de um carro por telefone**. Você liga (GET) e pergunta "qual a temperatura do motor?" usando um código combinado (o **OID**). A **community** é a senha que o carro exige para responder. E o **trap** é o carro te ligando sozinho quando acende uma luz de alerta.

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

```cena
titulo: Pergunta (GET), resposta e aviso (trap)
equipamentos:
  - id: zbx
    tipo: monitor
    nome: Zabbix
    linhas: [192.168.1.250]
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: Switch
    linhas: [192.168.1.2, SNMP v2c]
    pos: [2, 0]
cabos: [zbx - sw]
tabelas:
  - id: hist
    titulo: O que o Zabbix guardou
    colunas: [Item, Valor]
passos:
  - texto: "O Zabbix pergunta ao switch o status da porta 3. A pergunta vai em **UDP 161**, com a community e o OID."
    envia: zbx > sw
    rotulo: GET
    campos:
      Porta destino: 161/UDP
      Community: <COMMUNITY>
      OID: 1.3.6.1.2.1.2.2.1.8.3 (status porta 3)
  - texto: O switch confere a community e responde. 1 significa **up**.
    envia: sw > zbx
    rotulo: "up (1)"
    tipo: resposta
    campos:
      OID: 1.3.6.1.2.1.2.2.1.8.3
      Valor: 1 (up)
    tabelas:
      hist:
        - [Status porta 3, up]
  - texto: "Para tráfego, o Zabbix lê o contador de bytes a cada minuto. O número em si não diz nada: o Zabbix calcula a **diferença por segundo**, e isso vira o gráfico de Mbps."
    envia: zbx > sw
    rotulo: GET
    campos:
      OID: 1.3.6.1.2.1.2.2.1.10.3 (bytes recebidos)
      Valor: 4823112009 → 4830612009
    tabelas:
      hist:
        - [Tráfego porta 3, 1 Mbps]
  - texto: "A porta 3 cai. Sem esperar a próxima pergunta, o switch **avisa sozinho** com um **trap**, em UDP 162."
    envia: sw > zbx
    rotulo: "TRAP linkDown"
    tipo: erro
    campos:
      Porta destino: 162/UDP
      Evento: linkDown, porta 3
    tabelas:
      hist:
        - [Status porta 3, down ✘]
  - texto: "E se a community estiver **errada**? O switch simplesmente **não responde**. No Zabbix aparece *Timeout while connecting*, que parece problema de rede, mas é configuração."
    envia: zbx > sw
    rotulo: GET
    tipo: erro
    bloqueado: true
    campos:
      Community: errada
      Resposta: nenhuma (timeout)
```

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

> [!SITUACAO]
> **"Cadastrei o switch no Zabbix e ele fica sem dados de SNMP."** Teste a partir da máquina que faz a coleta (o server ou o proxy do cliente), não do seu notebook:
>
> ```bash
> snmpget -v2c -c <COMMUNITY> 192.168.1.2 1.3.6.1.2.1.1.5.0     # nome do equipamento
> ```
>
> - Respondeu: o SNMP está ok. Confira no host do Zabbix a **interface SNMP** (IP, porta 161, community na macro `{$SNMP_COMMUNITY}`).
> - **Timeout**: community errada, SNMP desligado, ou uma **ACL** no switch que só aceita outros IPs (adicione o IP do proxy). Firewall no caminho também pode bloquear UDP 161.

## Problemas comuns

- **Timeout no snmpwalk**: community errada, IP de origem não autorizado, SNMP desligado, versão diferente (v2c x v3) ou UDP 161 bloqueado no caminho.
- **Gráfico de tráfego "zerando" em links rápidos**: contadores de 32 bits estourando. Use os OIDs `ifHC*` (64 bits) e SNMP v2c/v3.
- **Interfaces trocando de índice após reboot**: alguns equipamentos renumeram. Os templates com descoberta (LLD) lidam com isso.
- **Community `public` liberada para qualquer IP**: vaza informação da rede. Troque e restrinja.
