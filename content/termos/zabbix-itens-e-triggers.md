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

> [!ANALOGIA]
> O **item** é o **termômetro**: ele só mede. A **trigger** é a regra do médico: "febre acima de 38 °C por mais de 1 hora, chame o plantão". O termômetro não sabe o que é febre, quem decide é a regra. Uma regra mal feita ("qualquer 37,5 °C chama o médico") acorda todo mundo à toa.

```anatomia
titulo: Desmontando uma expressão de trigger
linhas:
  - "[fn:avg]([host:/SRV-WEB01]/[key:system.cpu.util],[per:5m]) [cmp:>] [lim:90]"
grupos:
  fn: Função | Como olhar os valores. **last** = o último, **avg** = a média, **min** = o menor, **nodata** = parou de chegar dado.
  host: Host | De qual equipamento.
  key: Chave do item | Qual item (o nome técnico da coleta).
  per: Período | A janela de tempo analisada. 5m = últimos 5 minutos.
  cmp: Comparação | >, <, =, <> (diferente).
  lim: Limite | O valor que transforma a medida em problema.
rodape: 'Lendo em português: **"a média de CPU do SRV-WEB01 nos últimos 5 minutos passou de 90%"**.'
```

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

```cena
titulo: Por que usar média e não o último valor
equipamentos:
  - id: srv
    tipo: servidor
    nome: SRV-WEB01
    linhas: [agente]
    pos: [0, 0]
  - id: zbx
    tipo: monitor
    nome: Zabbix
    linhas: [Trigger OK]
    pos: [1, 0]
  - id: tec
    tipo: celular
    nome: Plantão
    pos: [2, 0]
cabos: [srv - zbx, zbx ~ tec]
tabelas:
  - id: val
    titulo: Valores de system.cpu.util
    colunas: [Hora, CPU, Média 5 min]
passos:
  - texto: "O item `system.cpu.util` é coletado a cada minuto. A trigger é: **média dos últimos 5 minutos > 90**."
    destaque: [zbx]
    tabelas:
      val:
        - ["10:00", 40%, 40%]
  - texto: "Às 10:01 a CPU dá um **pico** de 95% (alguém abriu um relatório pesado). Com `last() > 90`, isso já seria alerta. Com a média, ainda está longe: **nada dispara**. É assim que se evita alarme falso."
    envia: srv > zbx
    rotulo: 95%
    tabelas:
      val:
        - ["10:01", 95%, 68%]
  - texto: Mas a CPU continua alta minuto após minuto. A média vai subindo...
    envia: srv > zbx
    rotulo: 97%
    tabelas:
      val:
        - ["10:02", 96%, 77%]
        - ["10:03", 97%, 82%]
        - ["10:04", 98%, 85%]
  - texto: "Às 10:05 a média dos últimos 5 minutos chega a **97%**. Agora é um problema de verdade: a trigger dispara e o plantão é avisado."
    envia: zbx > tec
    rotulo: PROBLEMA
    tipo: erro
    atualiza:
      zbx: [Trigger PROBLEMA ✘]
    tabelas:
      val:
        - ["10:05", 99%, 97%]
  - texto: O processo travado é finalizado e a CPU volta ao normal. Quando a média cai abaixo de 90, o problema é **resolvido** sozinho e o plantão recebe o aviso de recuperação.
    envia: zbx > tec
    rotulo: RESOLVIDO
    tipo: resposta
    atualiza:
      zbx: [Trigger OK]
    tabelas:
      val:
        - ["10:12", 20%, 22%]
```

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

> [!SITUACAO]
> **"Essa trigger fica piscando: dispara e resolve dez vezes por hora."** O valor está oscilando em cima do limite. Três jeitos de acalmar:
>
> 1. **Janela maior**: troque `last()` por `avg(...,5m)` ou `min(...,5m)` ("ficou acima do limite o tempo **todo** nos últimos 5 minutos").
> 2. **Histerese**: use uma *recovery expression* diferente. Dispara acima de 90, só resolve abaixo de 80.
> 3. **Rever o limite**: se o servidor vive em 92% e ninguém reclama, o problema é o limite, não o servidor. Ajuste a **macro** do template naquele host (ex.: `{$CPU.UTIL.CRIT}`) em vez de mexer no template de todos.

## Problemas comuns

- **Trigger "pisca" (abre e fecha toda hora)**: troque `last()` por `avg()`/`min()` num período e use histerese.
- **Item "Not supported"**: chave errada para aquele sistema, permissão, ou o recurso não existe (ex.: disco D: inexistente).
- **Alerta de disco em servidor que precisa ficar cheio** (ex.: arquivo de backup): ajuste a **macro** só naquele host.
- **50 alertas quando cai um link**: configure dependência das triggers dos hosts para a trigger do link/switch.
