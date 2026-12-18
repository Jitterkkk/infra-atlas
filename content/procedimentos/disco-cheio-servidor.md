---
id: disco-cheio-servidor
titulo: Disco cheio no servidor
tipo: procedimento
categoria: servidores
nivel: basico
resumo: 'Liberar espaço com segurança quando o disco do servidor enche: o que pode apagar, o que nunca apagar, como achar o que cresceu e como impedir que aconteça de novo.'
sinonimos: [disco cheio, sem espaço, espaço em disco, Free disk space is less than, No space left on device, C: cheio, liberar espaço, limpar disco, WinSxS, SoftwareDistribution, du, df, ncdu, lsof, aumentar disco, estender partição, lvextend]
tags: [servidores, troubleshooting, windows, linux]
relacionados: [servidor, desempenho-de-servidor, servicos-do-sistema, logs-do-sistema, tratar-alerta-zabbix, backup, virtualizacao]
---

## Quando usar

- Alerta do [[zabbix]]: "Free disk space is less than 10%" (ou 20%).
- Um serviço parou ou o sistema dá erro ao gravar ("No space left on device", "disco cheio").
- Atualização do Windows falhando por falta de espaço.

## Antes de começar

- Saiba o que o servidor faz e onde ficam os dados dele: apagar a coisa errada num servidor de banco de dados é muito pior que disco cheio.
- Confira que o [[backup]] está em dia.

> [!PERIGO]
> **Nunca apague na mão:** a pasta `C:\Windows\WinSxS`, `System Volume Information`, `pagefile.sys`, arquivos de banco de dados (`.mdf`, `.ldf`, `.ndf`), a pasta de dados do banco no Linux (`/var/lib/mysql`, `/var/lib/postgresql`) e backups que você não sabe se são os únicos. Na dúvida, **mova** para outro disco em vez de apagar.

## Passo a passo

**Mapa rápido**: responda e veja aonde chega. Cada etapa está detalhada logo abaixo.

```fluxo
titulo: Disco cheio, o que fazer primeiro?
nos:
  parou:
    pergunta: Algum serviço já parou ou está dando erro ao gravar?
    icone: disco
    opcoes:
      - Sim, tem coisa parada -> folga
      - Não, por enquanto é só o alerta -> grafico
  folga:
    fim: 'Primeiro **ganhe folga rápida e segura** (temporários, cache do Windows Update, `apt clean`, logs antigos já compactados) e suba o serviço de novo. Depois procure a causa, com calma. Nada de apagar banco ou backup na pressa.'
    tipo: alerta
    icone: disco
  grafico:
    pergunta: No gráfico do Zabbix, como o disco encheu?
    icone: monitor
    opcoes:
      - De repente, em horas ou dias -> oque
      - Aos poucos, ao longo de meses -> aumentar
  oque:
    pergunta: O que cresceu? (script de pastas no Windows, `du` ou `ncdu` no Linux)
    icone: disco
    opcoes:
      - Logs (IIS, /var/log, journal) -> logs
      - Arquivo .ldf do SQL Server -> ldf
      - Backup (.bak, .vbk) no próprio servidor -> bak
      - Apaguei e o espaço não voltou (Linux) -> lsof
  logs:
    fim: 'Apague os logs antigos e **agende a limpeza** (`logrotate`, `journalctl --vacuum-size`, tarefa agendada para os logs do IIS). Senão volta no mês que vem.'
    tipo: ok
    icone: disco
  ldf:
    fim: '**Não apague.** É o log de transações do banco, crescendo sem backup de log. Acione o fornecedor do sistema ou o DBA: backup do log ou mudança do modelo de recuperação.'
    tipo: erro
    icone: disco
  bak:
    fim: 'Backup gravado no lugar errado. **Mova** para o destino de [[backup]] (não apague sem saber se é a única cópia) e corrija o destino na rotina.'
    tipo: alerta
    icone: disco
  lsof:
    fim: 'Um processo ainda está com o arquivo aberto. Ache com `sudo lsof +L1` e reinicie o serviço dono: aí o espaço volta.'
    tipo: info
    icone: servidor
  aumentar:
    fim: 'É **crescimento normal**: limpar só adia. Peça autorização para **aumentar o disco** (VM: disco virtual e depois `Resize-Partition`, ou `growpart` e `lvextend` no Linux) e registre a previsão.'
    tipo: info
    icone: disco
```


1. **Quanto, qual disco e com que pressa?**
   ```powershell
   Get-Volume | Where-Object DriveLetter | Select-Object DriveLetter, FileSystemLabel, @{n='Livre (GB)';e={[math]::Round($_.SizeRemaining/1GB,1)}}, @{n='Total (GB)';e={[math]::Round($_.Size/1GB,1)}}
   ```
   ```bash
   df -h
   df -i     # inodes: dá "disco cheio" com espaço sobrando quando há milhões de arquivos pequenos
   ```
   No gráfico do Zabbix: **encheu de repente** (um log disparou, um backup caiu no lugar errado) ou **vem enchendo há meses** (crescimento normal, precisa de mais disco)?
2. **Ganhe folga rápida e segura** (para o serviço voltar a funcionar):
   - Windows: temporários antigos (`C:\Windows\Temp`, `%TEMP%`), lixeira, cache do Windows Update (passo abaixo), despejos de tela azul já analisados (`C:\Windows\Minidump`).
   - Linux: `sudo apt clean`, `sudo journalctl --vacuum-size=500M`, logs antigos já compactados (`.gz`) em `/var/log`.
   ```powershell
   # Cache do Windows Update: parar o serviço, apagar os baixados, iniciar de novo
   Stop-Service wuauserv
   Remove-Item C:\Windows\SoftwareDistribution\Download\* -Recurse -Force
   Start-Service wuauserv
   # Limpeza dos componentes do Windows (o jeito certo de diminuir o WinSxS)
   Dism /Online /Cleanup-Image /StartComponentCleanup
   ```
3. **Ache o que cresceu**
   ```powershell
   # Tamanho de cada pasta de primeiro nível (troque C:\ pelo disco cheio)
   Get-ChildItem C:\ -Directory -Force -ErrorAction SilentlyContinue | ForEach-Object {
     $t = (Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
     [pscustomobject]@{ Pasta = $_.FullName; GB = [math]::Round($t / 1GB, 1) }
   } | Sort-Object GB -Descending | Select-Object -First 10

   # Os 20 maiores arquivos do disco
   Get-ChildItem D:\ -Recurse -File -Force -ErrorAction SilentlyContinue | Sort-Object Length -Descending |
     Select-Object -First 20 FullName, @{n='GB';e={[math]::Round($_.Length/1GB,2)}}
   ```
   ```bash
   sudo du -xh / --max-depth=1 2>/dev/null | sort -h | tail -n 15   # depois repita dentro da maior pasta
   sudo du -sh /var/log/* | sort -h | tail
   sudo apt install ncdu && sudo ncdu -x /                         # navega pelas pastas mostrando o tamanho
   ```
   Os suspeitos de sempre:

| Onde | O que é | Como resolver |
|---|---|---|
| `C:\Windows\SoftwareDistribution\Download` | Atualizações baixadas | Passo 2 |
| `C:\Windows\WinSxS` | Componentes do Windows | Só com `Dism ... /StartComponentCleanup` |
| `C:\inetpub\logs\LogFiles` | Logs do IIS que nunca são apagados | Apagar os antigos e agendar limpeza |
| `C:\Users\...` (servidor de terminal) | Downloads e perfis de quem já saiu | Com o usuário; remover perfis antigos em Configurações avançadas do sistema → Perfis de usuário |
| Arquivo `.ldf` do SQL Server gigante | Log de transações sem backup de log | **Não apagar.** Com o fornecedor do sistema ou o DBA: backup do log ou mudança do modelo de recuperação |
| `.bak`, `.vbk` no próprio servidor | Backup gravado no lugar errado | Mover para o destino de backup |
| Cópias de sombra | Versões anteriores ocupando o disco | `vssadmin list shadowstorage` e limitar o tamanho |
| `/var/log`, journal | Logs sem rotação | `logrotate` e `journalctl --vacuum-size` |
| `/var/lib/docker` | Imagens e contêineres velhos | `docker system df`; limpar com cuidado |
| `/boot` cheio | Kernels antigos | `sudo apt autoremove` |

4. **Arquivo apagado e espaço não voltou (Linux)**: um programa ainda está com ele aberto. O espaço só é liberado quando o processo fecha o arquivo.
   ```bash
   sudo lsof +L1                         # arquivos apagados ainda abertos, com o processo dono
   sudo systemctl restart <servico>      # libera o espaço
   ```
   Para esvaziar um log em uso sem apagar o arquivo: `sudo truncate -s 0 /var/log/app/app.log`.
5. **Resolva a causa**: rotação de logs, backup no destino certo, rotina de limpeza agendada, aviso ao fornecedor do sistema.
6. **Se é crescimento normal, aumente o disco** (com autorização):
   - VM: aumente o disco virtual no hypervisor e depois estenda a partição.
   ```powershell
   Resize-Partition -DriveLetter D -Size (Get-PartitionSupportedSize -DriveLetter D).SizeMax
   ```
   ```bash
   # Ubuntu com LVM, depois de aumentar o disco virtual
   sudo growpart /dev/sda 3
   sudo pvresize /dev/sda3
   sudo lvextend -r -l +100%FREE /dev/ubuntu-vg/ubuntu-lv
   ```
7. **Confira os serviços** que podem ter parado com o disco cheio ([[servicos-do-sistema]]) e os [[logs-do-sistema]] daquele horário.
8. **Registre** o que ocupava, quanto foi liberado e o que foi feito para não repetir.

## Checklist

- [ ] Backup em dia antes de mexer
- [ ] Sei qual disco, quanto falta e se encheu de repente ou aos poucos
- [ ] Folga rápida liberada só com itens seguros
- [ ] Achei a pasta ou arquivo que cresceu
- [ ] Nada de banco de dados, WinSxS ou backup apagado na mão
- [ ] Causa resolvida (rotação, limpeza agendada, destino de backup)
- [ ] Disco aumentado, se era crescimento normal
- [ ] Serviços conferidos depois
- [ ] Alerta do Zabbix fechou sozinho
- [ ] Registrado no chamado

## Se der errado

- **Liberei espaço e o serviço continua parado**: ele não volta sozinho. Inicie e confira o log ([[servicos-do-sistema]]).
- **O espaço some de novo em minutos**: algo está escrevendo sem parar (log em modo debug, erro em loop). Ache o arquivo que cresce (`Get-ChildItem ... | Sort-Object LastWriteTime -Descending`, ou `ls -lt`) e trate a causa.
- **Estendi o disco no hypervisor e o Windows não viu**: em Gerenciamento de Disco, **Ação → Examinar Discos Novamente**, e então estenda.
- **Linux sem espaço, mas `du` não mostra nada grande**: arquivo apagado ainda aberto (passo 4) ou falta de inodes (`df -i`).
