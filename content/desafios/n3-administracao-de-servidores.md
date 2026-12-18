---
id: n3-administracao-de-servidores
titulo: Administração de servidores
tipo: desafio
nivel: 3
ordem: 4
categoria: servidores
resumo: RAID, iDRAC, gargalos, permissões, janela de atualização e disco que não libera espaço.
relacionados: [raid, idrac-ilo, desempenho-de-servidor, servidor-de-arquivos, atualizar-e-reiniciar-servidor, disco-cheio-servidor]
---

Agora é o servidor por dentro e por baixo: discos, hardware, desempenho e manutenção sem derrubar ninguém.

```questao
tipo: digitar
pergunta: Um servidor tem 4 discos de 4 TB em RAID 5. Quantos TB ficam disponíveis para os dados?
respostas: ["12", 12 TB, 12TB, 12 tb]
dica: só o número
explicacao: No RAID 5, a capacidade de **um disco** vai para a paridade. São 4 × 4 TB = 16 TB, menos 4 TB = **12 TB**. O RAID aguenta perder 1 disco. Em RAID 10, os mesmos discos dariam só 8 TB. Ver [[raid]].
revisar: [raid]
```

```questao
tipo: associar
pergunta: Ligue cada nível de RAID ao que ele faz.
pares:
  - [RAID 0, Divide os dados e não aguenta nenhuma falha]
  - [RAID 1, Espelho com o mesmo dado em dois discos]
  - [RAID 5, Aguenta 1 disco com falha e perde a capacidade de 1]
  - [RAID 6, Aguenta 2 discos com falha ao mesmo tempo]
  - [RAID 10, Espelhos divididos e perde metade da capacidade]
explicacao: RAID 0 nunca deve ir para servidor. RAID 1 é o padrão para o disco do sistema; RAID 10 para banco de dados e VMs; RAID 5 e 6 para arquivos e backup. E nenhum deles substitui o [[backup]]. Ver [[raid]].
revisar: [raid]
```

```questao
tipo: escolha
pergunta: O Windows de um servidor físico travou. Não responde a ping, RDP nem compartilhamento. Você está em casa, conectado na VPN. Como ver a tela dele e reiniciar?
certa: Pela iDRAC/iLO, com o console virtual e o Power Cycle
erradas:
  - Por SSH, que funciona mesmo com o Windows travado
  - Por RDP, entrando com outro usuário
  - Não tem jeito; alguém precisa ir até o servidor
explicacao: 'A iDRAC/iLO é um computadorzinho separado, com rede e IP próprios, que funciona com o sistema travado ou desligado: mostra a tela (inclusive a tela azul) e liga, desliga e reinicia. Reinicie com autorização do cliente e depois procure a causa. Ver [[idrac-ilo]] e [[servidor-fora-do-ar]].'
revisar: [idrac-ilo, servidor-fora-do-ar]
```

```questao
tipo: escolha
pergunta: Um servidor Linux está lento às 18h. Pelo cabeçalho do top, qual é o gargalo?
linguagem: bash
saida: |
  top - 18:05:12 up 41 days,  3:12,  1 user,  load average: 6.12, 5.80, 4.95
  Tasks: 214 total,   1 running, 213 sleeping,   0 stopped,   0 zombie
  %Cpu(s):  4.1 us,  2.3 sy,  0.0 ni, 31.2 id, 62.0 wa,  0.0 hi,  0.4 si,  0.0 st
  MiB Mem :  15890.4 total,    812.6 free,   6020.3 used,   9057.5 buff/cache
  MiB Swap:   2048.0 total,   2048.0 free,      0.0 used.   9480.1 avail Mem
certa: O disco, porque a CPU passa 62% do tempo esperando leitura e gravação
erradas:
  - A CPU, porque o load average está acima de 6
  - A memória, porque só sobram 812 MB livres
  - A rede, porque são 18h
explicacao: '**62.0 wa** (iowait) é a CPU parada esperando o disco. A CPU mesmo está ociosa (`us` 4.1). A memória está tranquila: o que vale é o **avail Mem** (9,4 GB), não o `free`, porque o Linux usa a sobra como cache. Próximo passo: `iostat -x 2` e `iotop`. Ver [[desempenho-de-servidor]].'
revisar: [desempenho-de-servidor, servidor-lento]
```

```questao
tipo: escolha
pergunta: 'Na pasta Financeiro, a permissão do compartilhamento é "Todos: Controle total" e a NTFS é "GG-Financeiro: Leitura". Um usuário do grupo abre a pasta pela rede. O que ele consegue fazer?'
certa: Só ler, porque vale a mais restritiva das duas permissões
erradas:
  - Tudo, porque o compartilhamento dá controle total
  - Nada, porque o Windows bloqueia o grupo Todos
  - Ler e gravar
explicacao: 'Pela rede, o acesso passa pelas **duas portas**: compartilhamento e NTFS. Vale a mais restritiva. Por isso a boa prática é deixar o compartilhamento amplo (usuários autenticados) e controlar de verdade pela NTFS, por grupo. Ver [[servidor-de-arquivos]] e [[criar-pasta-compartilhada]].'
revisar: [servidor-de-arquivos, criar-pasta-compartilhada]
```

```questao
tipo: ordem
pergunta: Coloque na ordem a janela de atualização de um servidor.
itens:
  - Avisar os usuários e o contato do cliente
  - Tirar um snapshot (ou conferir o backup)
  - Instalar as atualizações
  - Reiniciar e acompanhar o boot pelo console
  - Testar com um usuário e tirar da manutenção no Zabbix
explicacao: 'Avisar antes evita susto. O snapshot ou o backup é o caminho de volta se a atualização quebrar algo. Depois do reinício, só encerre quando um usuário confirmar que está tudo funcionando. Ver [[atualizar-e-reiniciar-servidor]].'
revisar: [atualizar-e-reiniciar-servidor]
```

```questao
tipo: escolha
pergunta: O SQL Server usa 95% da memória do servidor o dia inteiro. Os usuários não reclamam, o disco responde em 5 ms e a CPU fica em 30%. O que fazer?
certa: Nada urgente. É o comportamento normal do SQL; no máximo, ajustar a memória máxima dele para deixar folga ao Windows
erradas:
  - Comprar mais memória o quanto antes
  - Reiniciar o serviço do SQL todo dia de manhã
  - Desativar o arquivo de paginação
explicacao: 'O SQL Server pega toda a memória que encontra para usar como cache, de propósito. Memória alta sozinha não é problema: o gargalo é o recurso **com fila**, e aqui não há fila. Ajuste em Propriedades do servidor → Memória → Memória máxima do servidor. Ver [[desempenho-de-servidor]].'
revisar: [desempenho-de-servidor]
```

```questao
tipo: escolha
pergunta: Num servidor Linux, você apagou um log de 20 GB, mas o df continua mostrando o disco 100% cheio. Por quê?
linguagem: bash
saida: |
  $ sudo rm /var/log/app/app.log
  $ df -h /
  Filesystem      Size  Used Avail Use% Mounted on
  /dev/sda2        50G   50G     0 100% /
certa: Um processo ainda está com o arquivo aberto; o espaço só volta quando ele fechar (lsof +L1 mostra qual)
erradas:
  - O Linux leva 24 horas para liberar o espaço
  - O arquivo foi para a lixeira do sistema
  - O df está com defeito; reinicie o servidor
explicacao: 'O arquivo some da pasta, mas o programa que gravava nele ainda o mantém aberto. `sudo lsof +L1` mostra o processo; reiniciar esse serviço libera o espaço. Para esvaziar um log em uso sem esse problema, use `sudo truncate -s 0 <arquivo>`. Ver [[disco-cheio-servidor]].'
revisar: [disco-cheio-servidor]
```
