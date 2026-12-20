---
id: servidor-lento
titulo: Servidor lento
tipo: procedimento
categoria: servidores
nivel: intermediario
resumo: 'Achar o gargalo em vez de chutar: entender a reclamação, olhar CPU, memória, disco e rede na hora do problema, achar o processo culpado e corrigir a causa.'
sinonimos: [lentidão, sistema lento, servidor travando, servidor pesado, ERP lento, CPU 100%, memória cheia, disco lento, lento sempre no mesmo horário]
tags: [servidores, troubleshooting, desempenho]
relacionados: [desempenho-de-servidor, servidor, servicos-do-sistema, virtualizacao, zabbix, raid, disco-cheio-servidor]
---

## Quando usar

Quando a reclamação é "o sistema está lento" ou "o servidor está travando" e o servidor **responde** (se não responde, é [[servidor-fora-do-ar]]).

## Antes de começar

- Entenda o que os quatro recursos significam: [[desempenho-de-servidor]].
- Acesso ao servidor (RDP/SSH) e aos gráficos dele no [[zabbix]].

## Passo a passo

**Mapa rápido**: responda e veja aonde chega. Cada etapa está detalhada logo abaixo.

```fluxo
titulo: Achando o gargalo de um servidor lento
nos:
  quem:
    pergunta: Está lento para todo mundo, ou só para uma pessoa (ou um setor)?
    icone: pessoa
    opcoes:
      - Só uma pessoa ou um setor -> pc
      - Para todo mundo -> horario
  pc:
    fim: 'O servidor provavelmente está bem. Olhe o **PC e a rede** de quem reclama: Wi-Fi, cabo, o próprio computador ([[comandos-de-rede]]).'
    tipo: info
    icone: pc
  horario:
    pergunta: Fica lento sempre perto do mesmo horário?
    icone: monitor
    opcoes:
      - Sim, sempre no mesmo horário -> tarefa
      - Não, é o dia todo ou aleatório -> cpu
  tarefa:
    fim: 'Quase certo que é uma **tarefa programada**: backup, verificação do antivírus, atualização ou rotina do sistema. Confirme no gráfico do [[zabbix]] e mude o horário.'
    tipo: ok
    icone: monitor
  cpu:
    pergunta: Como está a CPU? (Gerenciador de Tarefas ou `top`)
    icone: servidor
    opcoes:
      - Acima de 90% por vários minutos -> gcpu
      - Normal -> memoria
  gcpu:
    fim: 'Gargalo de **CPU**. Ordene os processos por CPU: é algo esperado (relatório, backup) ou descontrolado (loop, antivírus, invasor minerando)?'
    tipo: alerta
    icone: servidor
  memoria:
    pergunta: Sobra memória disponível?
    icone: servidor
    dica: 'Memória "em uso" alta sozinha não é problema (o SQL Server pega tudo de propósito). O sinal ruim é **pouca memória disponível e o sistema paginando** no disco.'
    opcoes:
      - Quase nada e paginando -> gmem
      - Sobra memória -> disco
  gmem:
    fim: 'Gargalo de **memória**. Veja qual processo cresce sem parar (vazamento?) antes de pedir mais RAM. Reiniciar o serviço é só paliativo.'
    tipo: alerta
    icone: servidor
  disco:
    pergunta: Qual o tempo de resposta do disco? (`resmon` → Disco, ou `iostat -x 2`)
    icone: disco
    opcoes:
      - Acima de 20 ms (ou wa alto no top) -> gdisco
      - Abaixo de 10 ms -> vm
  gdisco:
    fim: 'Gargalo de **disco**. Veja quem lê e grava (`resmon`, `iotop`): backup, antivírus, rebuild do [[raid]]? Disco quase cheio também piora: [[disco-cheio-servidor]].'
    tipo: alerta
    icone: disco
  vm:
    pergunta: O servidor é uma VM?
    icone: vm
    opcoes:
      - Sim -> host
      - Não, é físico -> rede
  host:
    fim: 'Olhe o **host**: ele pode estar sobrecarregado com outras VMs (no VMware, *CPU Ready* alto). VM lenta com tudo sobrando por dentro é o sinal clássico. Ver [[virtualizacao]].'
    tipo: info
    icone: vm
  rede:
    fim: 'Servidor folgado e usuários reclamando: teste a **rede** do PC até o servidor. Se estiver tudo certo, acione o **fornecedor do sistema** com os números que você mediu.'
    tipo: info
    icone: switch
```


1. **Entenda a reclamação** (5 perguntas que economizam uma hora):
   - **Quem?** Todo mundo ou uma pessoa/um setor? Uma pessoa só → o PC ou a rede dela.
   - **O quê?** Tudo, ou uma tela/um relatório específico? Um relatório só → consulta pesada, assunto do fornecedor do sistema.
   - **Desde quando?** Mudou alguma coisa nesse dia (atualização, sistema novo, mais usuários)?
   - **Sempre ou em certos horários?** Horário fixo → tarefa programada (backup, antivírus, rotina do sistema).
   - **Está lento agora?** Medir durante o problema vale muito mais que depois.
2. **Olhe o histórico no Zabbix**: gráficos de CPU, memória, disco e rede na hora da reclamação e nos dias anteriores. Pico que bate com o horário? Já achou o suspeito.
3. **Meça agora, no servidor**:
   - Windows: Gerenciador de Tarefas → **Desempenho** (os 4 recursos) e **Detalhes** (processos). Para disco, `resmon` → aba **Disco** → **Tempo de resposta (ms)** por arquivo.
   - Linux: `top` (load, `wa`), `free -h` (coluna *available*), `iostat -x 2`, `sudo iotop -o`.
4. **Identifique o recurso com fila** (o gargalo):

| O que você viu | Gargalo | Próximo passo |
|---|---|---|
| CPU acima de 90% por minutos | CPU | Qual processo? É esperado (relatório, backup) ou descontrolado? |
| Memória disponível baixa e paginando | Memória | Qual processo cresce? Vazamento? Falta de RAM de fato? |
| CPU baixa, mas disco acima de 20 ms ou `wa` alto | Disco | Qual processo lê/grava? Backup, antivírus, rebuild de RAID? |
| Tudo baixo no servidor, lento para os usuários | Rede ou o próprio sistema | Teste de rede do PC até o servidor; fornecedor do sistema |

5. **Ache o processo culpado** e o que ele está fazendo:
   ```powershell
   Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU, @{n='RAM (MB)';e={[math]::Round($_.WorkingSet64/1MB)}}
   Get-CimInstance Win32_Process -Filter "ProcessId=<pid>" | Select-Object Name, CommandLine
   ```
   ```bash
   ps aux --sort=-%cpu | head
   ps aux --sort=-%mem | head
   ```
6. **Se for VM**, olhe também o **host**: ele pode estar sobrecarregado com outras VMs ([[virtualizacao]]). VM lenta com recursos sobrando por dentro é sinal disso.
7. **Corrija a causa, não o sintoma**:
   - Tarefa em horário errado (backup, verificação do antivírus, atualização, relatório) → mude o horário no **Agendador de Tarefas** (`taskschd.msc`, abas Disparadores e Configurações) ou com `Set-ScheduledTask`. Muitas cópias do mesmo programa = tarefa repetindo com cópias em paralelo: corrija a tarefa **antes** de finalizar as cópias.
   - Antivírus escaneando banco de dados ou backup → exclusões recomendadas pelo fornecedor.
   - Rebuild de RAID → esperar; confirmar na [[idrac-ilo]].
   - Disco quase cheio → [[disco-cheio-servidor]].
   - Processo com vazamento → reiniciar o serviço como paliativo ([[servicos-do-sistema]]) e abrir chamado com o fornecedor.
   - Falta de recurso de verdade (medida, não chutada) → proposta de mais memória, SSD ou mais vCPU, com os gráficos como prova.
8. **Confirme com o usuário** que melhorou e **registre**: causa, números (antes e depois) e o que foi feito.

> [!DICA]
> Reiniciar o servidor "para ver se melhora" apaga as pistas: o processo culpado some, os contadores zeram e o problema volta amanhã no mesmo horário. Meça antes.

## Checklist

- [ ] Entendi quem, o quê, desde quando e em que horário
- [ ] Olhei os gráficos do Zabbix na hora da reclamação
- [ ] Medi os 4 recursos durante o problema
- [ ] Identifiquei o gargalo e o processo
- [ ] Se VM, olhei o host
- [ ] Corrigi a causa (ou escalei com os números)
- [ ] Usuário confirmou a melhora
- [ ] Registrado com números de antes e depois

## Se der errado

- **Não consigo pegar o problema acontecendo**: deixe um registro rodando (Monitor de Desempenho com coletor de dados, ou `sar` no Linux) e peça ao usuário para avisar a hora exata da próxima vez.
- **Tudo normal no servidor e mesmo assim lento**: teste do PC até o servidor ([[ping-icmp]] com perda e tempo, cópia de um arquivo grande). Pode ser rede, Wi-Fi ou o próprio sistema (consulta pesada), que é com o fornecedor.
- **CPU 100% por um processo do sistema operacional** (TiWorker, `apt`, `unattended-upgrade`): é atualização rodando. Espere terminar e mova a atualização para a janela ([[atualizacoes-de-servidor]]).
- **Piorou depois de uma mudança sua**: desfaça e investigue com calma.
