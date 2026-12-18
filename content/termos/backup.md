---
id: backup
titulo: Backup e regra 3-2-1
tipo: termo
categoria: seguranca
nivel: basico
resumo: Cópia dos dados guardada de um jeito que sobreviva ao que pode dar errado (disco queimado, arquivo apagado, ransomware, incêndio). A regra 3-2-1 é o mínimo.
sinonimos: [cópia de segurança, 3-2-1, 3-2-1-1-0, restauração, restore, RPO, RTO, backup offline, backup imutável, rodízio de HD, wbadmin, shadow copy]
tags: [continuidade, servidores, cliente-novo]
relacionados: [ransomware, nobreak, microsoft-365, virtualizacao, backup-configuracao-roteador, raid, servidor]
---

## O que é?

Backup é uma **cópia separada** dos dados que permite voltar no tempo quando algo dá errado. A palavra que importa é *separada*: se a cópia pode ser destruída junto com o original, ela não protege de verdade.

Dois números guiam qualquer rotina de backup:

| Sigla | Pergunta | Exemplo |
|---|---|---|
| **RPO** | Quanto trabalho posso perder? | Backup 1 vez por semana = até 7 dias de trabalho perdidos |
| **RTO** | Em quanto tempo preciso voltar a funcionar? | Restaurar 500 GB de um HD USB leva horas |

> [!ANALOGIA]
> Pense nas **fotos do seu celular**. Se a única cópia está no próprio celular, perdeu o celular, perdeu as fotos. Se a cópia fica num pen drive **espetado no celular o tempo todo**, um vírus ou uma queda na água leva os dois juntos. Backup de verdade é a cópia que fica **em outro lugar**, e que você já testou abrir.

```camadas
titulo: Regra 3-2-1 (e a versão moderna, 3-2-1-1-0)
camadas:
  - nome: 3 cópias
    itens: [Original, Cópia 1, Cópia 2]
    nota: Os dados em uso contam como uma. Uma falha não leva todas.
  - nome: 2 mídias diferentes
    itens: [Disco do servidor, HD externo ou NAS, Nuvem]
    nota: Um defeito no mesmo tipo de mídia não atinge tudo.
  - nome: 1 fora do local
    itens: [Nuvem, HD levado para fora]
    nota: Incêndio, enchente ou furto no escritório não leva essa.
  - nome: 1 offline ou imutável
    tag: moderno
    itens: [HD desconectado, Nuvem com imutabilidade]
    nota: O ransomware não alcança o que não está conectado ou não pode ser apagado.
  - nome: 0 erros no teste
    tag: moderno
    itens: [Teste de restauração]
    nota: Backup que nunca foi restaurado é só uma esperança.
rodape: 'Um HD externo **sempre ligado** no servidor não cumpre nem o "fora do local" nem o "offline". É um dos achados mais comuns em cliente novo.'
```

## Como funciona?

| Tipo | O que copia | Para restaurar |
|---|---|---|
| **Completo** | Tudo, sempre | Só ele. Mais simples, mas ocupa mais espaço e demora mais |
| **Incremental** | Só o que mudou desde o **último backup** (de qualquer tipo) | O completo + todos os incrementais depois dele |
| **Diferencial** | Só o que mudou desde o **último completo** | O completo + o último diferencial |

O que **parece** backup, mas não é:

- **[[raid|RAID]]**: protege contra um disco queimar. Arquivo apagado ou criptografado some de todos os discos ao mesmo tempo.
- **Sincronização** (OneDrive, Google Drive, Dropbox): se o arquivo é apagado ou criptografado, a mudança sincroniza. Ajuda, porque tem lixeira e versões, mas não substitui.
- **Snapshot de VM no mesmo storage**: se o storage morrer, original e snapshot vão juntos.

```cena
titulo: O ransomware chegou. Qual cópia sobrevive?
equipamentos:
  - id: pc
    tipo: pc
    nome: PC infectado
    pos: [0, 0]
  - id: srv
    tipo: servidor
    nome: Servidor
    linhas: [arquivos 500 GB]
    pos: [1, 0]
  - id: hd1
    tipo: disco
    nome: HD sempre ligado
    linhas: [backup semanal]
    pos: [2, 0]
  - id: hd2
    tipo: disco
    nome: HD do rodízio
    linhas: [fora do escritório]
    pos: [2, 1]
  - id: nuv
    tipo: nuvem
    nome: Backup em nuvem
    linhas: [imutável por 30 dias]
    pos: [3, 0.5]
cabos: [pc - srv, srv - hd1, srv = nuv (internet)]
tabelas:
  - id: copias
    titulo: Situação de cada cópia
    colunas: [Cópia, Estado]
    linhas:
      - [Servidor, ok]
      - [HD sempre ligado, ok]
      - [HD do rodízio, ok]
      - [Nuvem, ok]
passos:
  - texto: O escritório tem o original no servidor e três cópias. Só que uma delas, o **HD sempre ligado**, está conectada direto no servidor.
    destaque: [hd1]
  - texto: Alguém abre um anexo de phishing. O ransomware roda no PC com o usuário daquela pessoa, que tem acesso às pastas do servidor.
    envia: pc > srv
    rotulo: Criptografa
    tipo: erro
    tabelas:
      copias:
        - [Servidor, criptografado ✘]
  - texto: Para o servidor, o HD externo é só mais uma unidade (a letra E). Para o ransomware, é só mais um disco para criptografar.
    envia: srv > hd1
    rotulo: Criptografa
    tipo: erro
    tabelas:
      copias:
        - [HD sempre ligado, criptografado ✘]
  - texto: "O backup em nuvem tem **imutabilidade**: por 30 dias, nenhuma cópia pode ser apagada ou alterada, nem com a senha do administrador. A tentativa falha."
    envia: srv > nuv
    rotulo: Apagar
    tipo: erro
    bloqueado: true
    tabelas:
      copias:
        - [Nuvem, intacta ✔]
  - texto: O HD do rodízio estava **desconectado e fora do escritório**. Não existe caminho até ele.
    destaque: [hd2]
    tabelas:
      copias:
        - [HD do rodízio, intacto ✔]
  - texto: A restauração vem da nuvem ou do HD do rodízio. Quanto se perde depende de quando foi a última cópia boa (o **RPO**). Por isso a frequência importa tanto quanto o lugar.
    envia: nuv > srv
    rotulo: Restaura
    tipo: resposta
```

## Como age nos equipamentos?

- **Servidor Windows**: o *Windows Server Backup* (nativo) resolve o básico. O *Veeam Agent* tem versão gratuita para poucas máquinas. As **cópias de sombra** ("Versões anteriores") ajudam a recuperar arquivo apagado, mas ficam no mesmo disco, e o ransomware costuma apagá-las primeiro.
- **NAS** (Synology, QNAP): destino comum de backup local. Ative snapshots imutáveis e use um **usuário exclusivo** para o backup, diferente do usuário do dia a dia.
- **Microsoft 365**: tem lixeira e versões, mas exclusão e criptografia também sincronizam. Use um backup separado (o próprio Microsoft 365 Backup ou um de terceiros). Ver [[microsoft-365]].
- **VMs**: o backup pelo hypervisor ([[virtualizacao]]) copia a VM inteira e permite restaurar em minutos.
- **Roteadores e switches**: também precisam de backup, da configuração: [[backup-configuracao-roteador]].

## Na prática

Windows Server Backup:

```powershell
wbadmin get versions                                          # lista os backups e quando foram feitos
wbadmin start backup -backupTarget:E: -include:D: -quiet      # backup da unidade D: para o HD E:
wbadmin get items -version:12/15/2026-05:00                   # o que tem dentro de uma versão
vssadmin list shadows                                         # cópias de sombra (se sumiram de repente, desconfie)
```

```anatomia
titulo: Lendo uma versão no wbadmin get versions
linhas:
  - "Hora do backup: [hora:15/12/2026 02:00]"
  - "Destino do backup: [dest:Disco Rígido Externo, rótulo Backup-A(E:)]"
  - "Identificador de versão: [id:12/15/2026-05:00]"
  - "Pode recuperar: [rec:Volume(s), Arquivo(s), Recuperação bare metal, Estado do sistema]"
grupos:
  hora: Quando rodou | Se a última versão é de semanas atrás, a rotina parou e ninguém viu.
  dest: Onde está | Qual disco recebeu. Com rodízio, confira se o rótulo alterna (Backup-A, Backup-B).
  id: Identificador | O que vai no `-version:` para restaurar. Vem em UTC, por isso aparece 3 horas à frente do horário de Brasília.
  rec: O que dá para restaurar | **Recuperação bare metal** é refazer o servidor inteiro num disco vazio.
```

Cópia manual com robocopy:

```powershell
robocopy D:\Dados E:\Backup\Dados /E /Z /R:1 /W:1 /LOG:C:\Logs\backup.txt
# Cuidado com /MIR: ele espelha, então o que for apagado na origem também é apagado no destino.
```

No Linux:

```bash
rsync -a --info=progress2 /srv/dados/ /mnt/backup/dados/    # sem --delete, nada é apagado no destino
```

> [!SITUACAO]
> **"O servidor morreu. Tranquilo, tem backup... certo?"** Ao conectar o HD, a última versão é de **quatro meses atrás**: o disco encheu e a tarefa passou a falhar todo dia, sem avisar ninguém.
>
> Para não acontecer:
>
> ```powershell
> wbadmin get versions                    # a data da última versão é de ontem?
> Get-WinEvent -LogName 'Microsoft-Windows-Backup' -MaxEvents 20 |
>   Format-Table TimeCreated, Id, LevelDisplayName, Message -Wrap   # erros recentes do backup
> ```
>
> - Configure um **alerta de falha** (e-mail da ferramenta ou um item no [[zabbix]]) e olhe o resultado toda semana.
> - **Teste a restauração**: um arquivo por mês e um servidor inteiro (numa VM de teste) por trimestre.
> - Faça **rodízio** de 2 HDs: um conectado, o outro fora do escritório, trocando toda semana. Ou backup em nuvem com imutabilidade.

## Problemas comuns

- **HD sempre conectado**: o ransomware leva junto. Faça rodízio ou use nuvem com imutabilidade.
- **Backup falhando em silêncio**: disco cheio, senha do usuário de backup trocada, HD montado com outra letra. Sem alerta, ninguém vê.
- **Nunca testado**: o dia de descobrir que não restaura não pode ser o dia em que você precisa.
- **Backup só 1 vez por semana**: o RPO é de 7 dias. Para arquivos de trabalho, o mínimo razoável é diário.
- **Usuário do backup é administrador do domínio**: se essa conta for roubada, o invasor apaga os backups. Use uma conta exclusiva, com permissão só onde precisa.
- **Confiar no RAID ou no OneDrive como backup**: os dois replicam o erro na hora.
