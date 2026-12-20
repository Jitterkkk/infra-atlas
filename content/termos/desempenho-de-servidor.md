---
id: desempenho-de-servidor
titulo: 'Desempenho do servidor: CPU, memória, disco e rede'
tipo: termo
categoria: servidores
nivel: intermediario
resumo: Os quatro recursos que deixam um servidor lento quando acabam. Saber ler cada um mostra onde está o gargalo, em vez de chutar "precisa de mais memória".
sinonimos: [lentidão, servidor lento, gargalo, CPU alta, processador 100%, memória cheia, RAM, swap, paginação, latência de disco, fila de disco, iowait, load average, top, htop, free, iostat, vmstat, Gerenciador de Tarefas, Monitor de Recursos, resmon, perfmon, Get-Counter, overcommit, max server memory]
tags: [servidores, troubleshooting, monitoramento]
relacionados: [servidor, servidor-lento, raid, virtualizacao, zabbix, servicos-do-sistema, disco-cheio-servidor]
---

## O que é?

Todo [[servidor]] trabalha com **quatro recursos**. Quando um deles chega no limite, tudo fica lento, mesmo que os outros três estejam sobrando. Esse recurso que trava os outros é o **gargalo**.

| Recurso | Quando acaba, o sintoma é | Onde ver no Windows | Onde ver no Linux |
|---|---|---|---|
| **CPU** (processador) | Tudo lento ao mesmo tempo, ventoinha alta | Gerenciador de Tarefas, `resmon` | `top`, `htop` |
| **Memória** (RAM) | Lento e piorando; o sistema passa a usar o disco como memória (paginação/swap) | Gerenciador de Tarefas → Memória | `free -h`, `vmstat` |
| **Disco** | Abrir arquivo e consultar o sistema demora; CPU baixa e mesmo assim lento | `resmon` → Disco → **Tempo de resposta** | `iostat -x`, `iotop`, `wa` no `top` |
| **Rede** | Lento só para quem está longe, ou na hora de copiar arquivos | Gerenciador de Tarefas → Ethernet | `iftop`, `ip -s link` |

**Quando se preocupar**

| Recurso | Normal | Atenção |
|---|---|---|
| CPU | Até ~70% na média | Acima de 85–90% por muitos minutos seguidos |
| Memória | Sobra memória **disponível** | Disponível abaixo de ~10% **e** paginando no disco |
| Disco (tempo de resposta) | Abaixo de 10 ms (SSD: 1–2 ms) | Acima de 20–25 ms constante |
| Rede | Abaixo de ~70% do link | Perto de 100% ou com erros na interface |

> [!ANALOGIA]
> Um servidor é um **supermercado**. A **CPU** são os caixas: poucos caixas, fila enorme. A **memória** é a bancada onde se apoiam as compras: bancada pequena, o caixa tem que ficar indo buscar coisas no depósito. O **disco** é o **depósito**: se o repositor demora, o caixa fica parado esperando, mesmo sem fila. A **rede** é a porta de entrada: estreita demais, ninguém nem chega no caixa. Contratar mais caixas não resolve se o problema é o depósito. **Primeiro ache onde está a fila.**

```anatomia
titulo: Lendo o cabeçalho do top num servidor Linux lento
linhas:
  - "top - 18:41:03 up 32 days,  3 users,  [load:load average: 7.85, 6.10, 3.02]"
  - "%Cpu(s): [us:12.0 us],  3.1 sy,  0.0 ni, [id:22.4 id], [wa:62.0 wa],  0.0 hi,  0.5 si"
  - "MiB Mem :  15890.2 total,  [livre:412.3 free],  9820.4 used,  [cache:5657.5 buff/cache]"
  - "MiB Swap:   4096.0 total,   4090.1 free,   5.9 used.  [disp:5520.7 avail Mem]"
grupos:
  load: 'Carga | Média de tarefas esperando a vez em 1, 5 e 15 minutos. Compare com o número de núcleos (`nproc`). Aqui o servidor tem 4: carga 7,85 é **o dobro** do que ele dá conta, e subindo.'
  us: CPU dos programas | Só 12%. Não é falta de processador.
  id: CPU ociosa | 22% parada. Outra pista de que a CPU não é o problema.
  wa: 'Esperando o disco | **62% do tempo a CPU fica parada esperando o disco responder.** Achou o gargalo: é o disco.'
  livre: Livre | Parece assustador (412 MB), mas o Linux usa a memória sobrando como cache de disco. Não olhe para este número.
  cache: Cache | Memória emprestada para acelerar o disco; é devolvida na hora se um programa precisar.
  disp: 'Disponível | **Este é o número que importa**: 5,5 GB disponíveis. Memória não é o problema, e o swap quase não é usado.'
rodape: "Conclusão: carga alta com CPU ociosa e `wa` alto = disco lento. O próximo passo é `iostat -x 2` e `iotop` para ver qual disco e qual programa."
```

## Como funciona?

Um pedido de usuário passa pelos quatro recursos. A lentidão aparece no recurso que está com **fila**. Muitas vezes a fila é causada por uma tarefa programada que ninguém lembra que existe.

```cena
titulo: Todo dia às 18h o ERP fica lento
equipamentos:
  - id: pc
    tipo: pc
    nome: PCs do escritório
    linhas: [usando o ERP]
    pos: [0, 0.5]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0.5]
  - id: srv
    tipo: servidor
    nome: SRV-ERP01
    linhas: [CPU 25% · disco 4 ms]
    pos: [2, 0.5]
  - id: bkp
    tipo: disco
    nome: NAS de backup
    linhas: [192.168.1.30]
    pos: [3, 0.5]
cabos: [pc - sw, sw - srv, srv - bkp]
tabelas:
  - id: mon
    titulo: O que o Zabbix registrou
    colunas: [Hora, CPU, Disco, Memória]
passos:
  - texto: "17h, dia normal. Consultas rápidas: o disco responde em 4 ms."
    envia: pc > sw > srv
    rotulo: Consulta
    tabelas:
      mon:
        - ["17:00", 25%, 4 ms, 60%]
  - texto: "18h: começa o **backup** do servidor. Ele lê o disco inteiro e manda tudo para o NAS."
    envia: srv > bkp
    rotulo: Backup
    atualiza:
      srv: [CPU 30% · disco 180 ms]
    tabelas:
      mon:
        - ["18:05", 30%, 180 ms, 62%]
  - texto: "As consultas do ERP agora entram na **fila do disco**, atrás do backup. Cada tela que levava 1 segundo leva 20. O usuário liga: \"o sistema está travando\"."
    envia: pc > sw > srv
    rotulo: Consulta lenta
    tipo: erro
  - texto: "Olhando os números: CPU tranquila (30%), memória tranquila (62%), **disco com 180 ms**. Mais memória ou mais CPU não resolveriam nada. No `resmon`, aba Disco, o processo que mais lê é o agente de backup."
    destaque: [srv]
  - texto: "Correção: o backup passa para as **22h**, fora do expediente. No dia seguinte, às 18h, o disco volta a 4 ms."
    envia: pc > sw > srv
    rotulo: Consulta
    tipo: resposta
    atualiza:
      srv: [CPU 25% · disco 4 ms]
    tabelas:
      mon:
        - ["18:05", 25%, 4 ms, 60%]
```


Troque de cenário e veja qual ponteiro entra no vermelho. **O gargalo é o recurso com fila**, não necessariamente o que tem o número mais alto:

```medidores
titulo: Ache o gargalo em cada cenário
medidores:
  - {nome: CPU, unidade: '%', max: 100, atencao: 70, critico: 90}
  - {nome: Memória em uso, unidade: '%', max: 100, atencao: 85, critico: 95}
  - {nome: Disco (resposta), unidade: ms, max: 100, atencao: 20, critico: 50}
  - {nome: Rede, unidade: '%', max: 100, atencao: 70, critico: 90}
cenarios:
  - nome: Normal
    valores: {CPU: 25, Memória em uso: 62, Disco (resposta): 4, Rede: 12}
    nota: 'Folga nos quatro. Guarde esses números: eles são a **linha de base** para comparar quando alguém reclamar.'
  - nome: Backup no horário errado
    valores: {CPU: 30, Memória em uso: 70, Disco (resposta): 180, Rede: 45}
    nota: 'CPU baixa e mesmo assim tudo lento: o **disco** leva 180 ms para responder (o normal é abaixo de 10). No Linux, o `wa` do `top` estaria alto. Mude o backup de horário.'
  - nome: SQL com memória cheia
    valores: {CPU: 35, Memória em uso: 95, Disco (resposta): 6, Rede: 15}
    nota: 'A memória ficou vermelha, mas **não há fila**: disco rápido, CPU folgada, usuários satisfeitos. O SQL Server pega a memória de propósito. Só ajuste a memória máxima dele (veja a situação abaixo).'
  - nome: CPU no talo
    valores: {CPU: 100, Memória em uso: 72, Disco (resposta): 8, Rede: 5}
    nota: 'Aqui a **CPU** é o gargalo: tudo fica lento ao mesmo tempo. Ordene os processos por CPU. Esperado (relatório pesado) ou descontrolado (loop, antivírus, invasor)?'
  - nome: Rede saturada
    valores: {CPU: 18, Memória em uso: 60, Disco (resposta): 12, Rede: 97}
    nota: 'O servidor está folgado por dentro, mas a **porta de rede** está cheia. Veja quem está copiando (Gerenciador de Tarefas → Desempenho → Ethernet, ou `iftop`).'
```

## Como age nos equipamentos?

- **No [[zabbix]]**: os modelos de Windows e Linux já coletam CPU, memória, disco e rede, com gráficos de semanas. Compare a hora da reclamação com os gráficos: a resposta costuma estar ali.
- **Em [[virtualizacao]]**: a VM pode estar lenta porque o **host** está sobrecarregado (mais vCPU e memória prometidas do que existem). No VMware, "CPU Ready" alto indica isso. Olhe o host, não só a VM.
- **No [[raid]]**: durante uma reconstrução, o disco fica bem mais lento. Bateria da controladora com defeito também derruba o desempenho de escrita.
- **Antivírus**: escanear o banco de dados, os arquivos de backup ou as VMs a cada acesso deixa tudo lento. Use as exclusões recomendadas pelo fabricante do sistema.

## Na prática

```powershell
# Windows: os 10 processos que mais usam CPU e memória
# (atenção: a coluna CPU é o tempo de CPU SOMADO desde que o processo abriu,
#  não o uso de agora; para o uso de agora, Gerenciador de Tarefas ou Get-Counter)
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU, @{n='RAM (MB)';e={[math]::Round($_.WorkingSet64/1MB)}}

# Várias cópias do mesmo programa? Conte e veja quem abriu (coluna "Nome de usuário" na aba Detalhes)
Get-Process relatorio | Measure-Object
Get-Counter '\Processador(_Total)\% tempo de processador' -SampleInterval 2 -MaxSamples 3

# Uso de CPU agora e memória livre
Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average
Get-CimInstance Win32_OperatingSystem | Select-Object @{n='Livre (GB)';e={[math]::Round($_.FreePhysicalMemory/1MB,1)}}, @{n='Total (GB)';e={[math]::Round($_.TotalVisibleMemorySize/1MB,1)}}

# Contadores de desempenho (em Windows em português os nomes são traduzidos:
# use Get-Counter -ListSet *Disco* para achar o nome certo)
Get-Counter '\PhysicalDisk(_Total)\Avg. Disk sec/Read','\PhysicalDisk(_Total)\Avg. Disk sec/Write' -SampleInterval 2 -MaxSamples 5

# O jeito mais rápido de ver disco por processo e por arquivo: Monitor de Recursos
resmon
```

```bash
# Linux
nproc                  # quantos núcleos (para comparar com o load average)
top                    # aperte 1 para ver cada núcleo, M para ordenar por memória
free -h                # olhe a coluna "available"
iostat -x 2            # %util e await (ms) de cada disco; pacote sysstat
sudo iotop -o          # quais processos estão lendo/gravando agora
vmstat 2               # colunas si/so acima de 0 = usando swap
```

> [!SITUACAO]
> **"O servidor do sistema está com a memória em 95% o tempo todo. Precisamos comprar mais memória?"**
>
> 1. **Quem está usando?** Gerenciador de Tarefas → Detalhes, ordenar por memória. Aparece `sqlservr.exe` com quase toda a RAM.
> 2. **Isso é normal**: o SQL Server **pega toda a memória que encontrar** de propósito, para guardar dados em cache. Memória alta, sozinha, não é problema.
> 3. **O problema real** é se o Windows ficou sem folga: confira se está paginando e se os outros serviços sofrem.
> 4. **Ajuste**: no SQL Server Management Studio, Propriedades do servidor → Memória → **Memória máxima do servidor**, deixando uma folga para o Windows (de 4 GB a 10% da RAM, o que for maior).
> 5. **Lentidão de verdade?** Então olhe disco e consultas pesadas antes de comprar memória.
>
> "Memória cheia" só é problema quando vem junto de paginação e lentidão. Sempre olhe o recurso que tem **fila**, não o que tem o número mais alto.

## Problemas comuns

- **Backup, antivírus ou atualização em horário de expediente**: a causa nº 1 de "fica lento sempre no mesmo horário".
- **Tarefa agendada empilhando cópias**: a tarefa repete de poucos em poucos minutos com a regra *Executar uma nova instância em paralelo*, e cada cópia nova divide a CPU com as anteriores. No Gerenciador de Tarefas aparecem várias linhas iguais. Corrija o disparador no **Agendador de Tarefas** (`taskschd.msc`) e use a regra **Não iniciar uma nova instância**; só depois finalize as cópias, senão elas voltam no próximo disparo.
- **Banco de dados em disco mecânico (HD)**: com muitos usuários, o tempo de resposta passa de 20 ms facilmente. SSD resolve.
- **VM pequena demais ou host lotado**: confira os recursos da VM e do host.
- **Processo com vazamento de memória**: a memória sobe dia após dia até o serviço travar. Reiniciar alivia; a correção vem do fabricante do sistema.
- **Disco quase cheio**: além de parar serviços, deixa tudo mais lento. Veja [[disco-cheio-servidor]].
