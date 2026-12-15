---
id: zabbix-itens-e-triggers
titulo: Zabbix – itens, triggers e severidades
tipo: termo
categoria: monitoramento
nivel: intermediario
resumo: Item é o que o Zabbix coleta; trigger é a regra que transforma um valor em problema. Entender os dois é entender por que um alerta disparou.
sinonimos: [item, chave, key, trigger, gatilho, severidade, expressão, macro, dependência, LLD, descoberta]
tags: [monitoramento, zabbix]
relacionados: [zabbix, snmp, tratar-alerta-zabbix, adicionar-host-zabbix]
---

## O que é?

- **Item**: uma métrica coletada periodicamente. Tem uma **chave** (key), um intervalo e um tipo (agent, SNMP, ICMP...).
- **Trigger**: uma expressão lógica sobre um ou mais itens. Quando fica verdadeira, abre um **problema** com uma **severidade**.

## Como funciona?

### Chaves de item comuns

| Chave | O que coleta |
|---|---|
| `agent.ping` | O agente está respondendo (1) |
| `system.cpu.util` | Uso de CPU (%) |
| `vm.memory.size[pavailable]` | Memória disponível (%) |
| `vfs.fs.size[/,pused]` | Uso do disco `/` (%) |
| `vfs.fs.size[C:,pused]` | Uso do disco C: (%) |
| `net.if.in["eth0"]` | Tráfego de entrada na interface |
| `proc.num[nginx]` | Quantos processos nginx rodando |
| `service.info["Spooler",state]` | Estado de um serviço Windows (0 = rodando) |
| `icmpping` | Responde ping (1) ou não (0) |
| `icmppingloss` | Perda de pacotes (%) |
| `icmppingsec` | Latência do ping (segundos) |

### Expressões de trigger (sintaxe do Zabbix 5.4+)

```texto
last(/SRV-WEB01/system.cpu.util)>90              último valor acima de 90
avg(/SRV-WEB01/system.cpu.util,5m)>90            média dos últimos 5 min acima de 90
max(/LINK-CLIENTE/icmpping,#3)=0                 últimas 3 coletas sem ping
nodata(/SRV-WEB01/agent.ping,5m)=1               nenhum dado há 5 min
last(/SRV-FS01/vfs.fs.size[C:,pused])>{$VFS.FS.PUSED.MAX.CRIT}   usando macro
```

### Severidades

| Severidade | Cor | Uso típico |
|---|---|---|
| Not classified | Cinza | Sem classificação |
| Information | Azul | Só informativo (reinício, mudança de versão) |
| Warning | Amarelo | Atenção (disco 80%) |
| Average | Laranja | Problema que precisa de ação (disco 90%) |
| High | Vermelho claro | Serviço importante afetado |
| Disaster | Vermelho | Parada geral (link do cliente caiu, servidor fora) |

### Recursos que evitam alarme falso

- **Macros** (`{$CPU.UTIL.CRIT}`): limites ajustáveis por host sem mexer no template.
- **Histerese / recovery expression**: abre em 90% mas só fecha abaixo de 80%, evitando "pisca-pisca".
- **Dependências**: se o switch caiu, não alerte cada servidor atrás dele, só o switch.
- **Manutenção**: janela programada em que os problemas não notificam.

## Como age nos equipamentos?

- **Templates** trazem dezenas de itens e triggers prontos por tipo de equipamento.
- **Descoberta (LLD)** cria itens automaticamente para cada disco, interface ou serviço encontrado.
- Itens de [[snmp]] usam OIDs; itens de agent usam chaves como as da tabela acima.

## Na prática

- **Ver valores de um item**: Monitoring → Latest data → filtre o host → clique em *History* ou *Graph*.
- **Testar um item na configuração**: abra o item em Data collection → Hosts → Items e use o botão **Test**.
- **Testar a chave direto** (do server/proxy):

```bash
zabbix_get -s 10.0.0.5 -k 'vfs.fs.size[/,pused]'
```

- **Entender por que uma trigger disparou**: no problema, clique no nome da trigger → veja a expressão e o valor do item no momento.

## Problemas comuns

- **Trigger "pisca" (abre e fecha toda hora)**: troque `last()` por `avg()`/`min()` num período e use histerese.
- **Item "Not supported"**: chave errada para aquele sistema, permissão, ou o recurso não existe (ex.: disco D: inexistente).
- **Alerta de disco em servidor que precisa ficar cheio** (ex.: arquivo de backup): ajuste a **macro** só naquele host.
- **50 alertas quando cai um link**: configure dependência das triggers dos hosts para a trigger do link/switch.
