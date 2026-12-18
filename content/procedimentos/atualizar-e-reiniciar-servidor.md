---
id: atualizar-e-reiniciar-servidor
titulo: Atualizar e reiniciar um servidor sem susto
tipo: procedimento
categoria: servidores
nivel: intermediario
resumo: 'A janela de manutenção do começo ao fim: combinar, conferir o backup, avisar, atualizar, reiniciar acompanhando pelo console e provar que tudo voltou.'
sinonimos: [janela de manutenção, reiniciar servidor, reboot servidor, aplicar atualizações, instalar patches, reinício programado, manutenção programada, reiniciar com segurança]
tags: [servidores, manutencao, windows, linux]
relacionados: [atualizacoes-de-servidor, servidor, servicos-do-sistema, backup, virtualizacao, idrac-ilo, zabbix, logs-do-sistema]
---

## Quando usar

- Aplicar as atualizações do mês ([[atualizacoes-de-servidor]]).
- Reiniciar um servidor de produção por qualquer outro motivo (reinício pendente, troca de configuração, lentidão).

Reinício de emergência (servidor travado) segue [[servidor-fora-do-ar]].

## Antes de começar

- **Janela combinada por escrito** com o cliente: dia, hora e quanto tempo o servidor pode ficar fora.
- **O que roda nele e quem depende dele.** Um servidor de banco de dados derruba o ERP; um controlador de domínio afeta logins.
- **Backup de ontem com sucesso** ([[backup]]), conferido no painel do backup, não "acho que rodou".
- **Acesso ao console** fora do sistema: console do hypervisor ou [[idrac-ilo]]. Se o servidor não voltar, é por ali que você vê o que aconteceu.
- **Uma foto do "antes"**: lista dos serviços rodando, para comparar depois.

## Passo a passo

1. **Avise** os usuários e o contato do cliente (e-mail ou grupo combinado): hora de início, duração e o que vai ficar fora.
2. **Registre o "antes"**:
   ```powershell
   New-Item -ItemType Directory C:\Temp -Force | Out-Null
   Get-Service | Where-Object Status -eq 'Running' | Select-Object Name | Export-Csv C:\Temp\servicos-antes.csv -NoTypeInformation
   ```
   ```bash
   systemctl list-units --type=service --state=running --no-legend > ~/servicos-antes.txt
   ```
3. **Coloque em manutenção no [[zabbix]]** para não disparar alerta falso.
4. **Snapshot** (se for VM): nome claro, ex. `antes-update-2026-12`. Em servidor de banco de dados, prefira o backup ao snapshot.
5. **Na hora, confira se ninguém está usando**: sessões abertas (`query user`), arquivos abertos (`Get-SmbOpenFile`), processos do sistema. Se tiver alguém, avise antes de seguir.
6. **Pare os sistemas na ordem certa** quando houver dependência: primeiro a aplicação, depois o banco de dados. Na volta, o contrário.
7. **Atualize**: Windows Update (ou WSUS), `sudo apt upgrade` no Linux.
8. **Reinicie** e **acompanhe pelo console**:
   ```powershell
   Restart-Computer -Force
   ```
   ```bash
   sudo reboot
   ```
   Se ficar muito tempo em "Trabalhando nas atualizações", **não desligue**: acompanhe.
9. **Prove que voltou**:
   ```powershell
   # Serviços automáticos que não subiram (tem que vir vazio)
   Get-CimInstance Win32_Service -Filter "StartMode='Auto' AND State<>'Running'" | Select-Object Name, DisplayName
   # Comparar com o "antes"
   $antes = Import-Csv C:\Temp\servicos-antes.csv
   $agora = Get-Service | Where-Object Status -eq 'Running'
   Compare-Object $antes.Name $agora.Name
   # Atualizações instaladas e reinício pendente
   Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
   ```
   ```bash
   systemctl --failed
   systemctl list-units --type=service --state=running --no-legend | diff ~/servicos-antes.txt -
   ```
10. **Teste de verdade**: abra o compartilhamento, entre no sistema, peça para um usuário confirmar. Erros novos? Olhe os [[logs-do-sistema]] desde o boot.
11. **Encerre**: tire o servidor da manutenção no Zabbix e confira que não há alerta; avise que acabou; registre no chamado o que foi instalado e o resultado.
12. **Apague o snapshot** depois de alguns dias sem problema.

> [!ATENCAO]
> Vários servidores na mesma janela: um de cada vez, e os que dependem de outros por último. Dois controladores de domínio **nunca** reiniciam juntos.

## Checklist

- [ ] Janela combinada por escrito
- [ ] Backup de ontem conferido
- [ ] Acesso ao console (hypervisor ou iDRAC/iLO) testado
- [ ] Usuários avisados
- [ ] Lista de serviços "antes" salva
- [ ] Zabbix em manutenção
- [ ] Snapshot tirado (se VM)
- [ ] Ninguém usando no momento
- [ ] Atualizado e reiniciado, acompanhando pelo console
- [ ] Nenhum serviço automático parado; igual ao "antes"
- [ ] Testado por um usuário
- [ ] Zabbix sem alerta e fora da manutenção
- [ ] Chamado registrado e usuários avisados do fim
- [ ] Snapshot apagado depois de alguns dias

## Se der errado

- **Não volta (sem ping, sem RDP)**: olhe o console. Tela de atualização → espere. Tela azul ou erro de boot → [[servidor-fora-do-ar]].
- **Um serviço não subiu**: leia o motivo nos [[logs-do-sistema]] (eventos 7000, 7009) e veja [[servicos-do-sistema]]. Às vezes só precisa iniciar depois que outro serviço subiu.
- **O sistema funciona diferente depois da atualização**: identifique o KB novo, avalie desinstalar (`wusa /uninstall /kb:<numero>`) ou voltar o snapshot, **com autorização**. Pause as atualizações desse servidor até a correção.
- **Estourou a janela**: avise o cliente na hora, com o que está acontecendo e a nova previsão. Silêncio é pior que atraso.
