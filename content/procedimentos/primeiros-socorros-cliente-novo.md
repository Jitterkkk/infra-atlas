---
id: primeiros-socorros-cliente-novo
titulo: Primeiros socorros em cliente novo (Fase 0)
tipo: procedimento
categoria: gestao
nivel: basico
resumo: Ajustes rápidos e baratos para a primeira semana de um cliente novo, que cortam os maiores riscos antes de qualquer projeto.
sinonimos: [fase 0, quick wins, ações imediatas, ajustes rápidos, hardening inicial, impressora sumindo, impressora some, WSD, reserva de IP]
tags: [gestao, cliente-novo, seguranca]
relacionados: [diagnostico-cliente-novo, nobreak, backup, wi-fi, dhcp, ransomware, firewall, raid, idrac-ilo, logs-do-sistema]
---

## Quando usar

Logo depois do [[diagnostico-cliente-novo]], antes de qualquer projeto ser aprovado. Quase tudo aqui cabe em poucas horas do contrato e custa pouco ou nada.

## Antes de começar

- Acesso de administrador ao servidor, ao modem ou roteador e ao access point.
- Uma janela combinada com o cliente para o que reinicia algo (o ajuste de BIOS do servidor).
- Material: bateria para o nobreak (confira o modelo da original, geralmente 12 V 7 Ah ou 9 Ah) e um segundo HD externo para o rodízio.
- O cofre de senhas pronto para receber o que você for descobrindo.

## Passo a passo

### 1. Servidor que volta sozinho depois da queda de luz

Na BIOS ou na console de gerência, configure para **sempre ligar** quando a energia voltar (não "último estado"). Os nomes da opção em cada fabricante estão em [[nobreak]]. Em janela combinada, confirme que funciona.

### 2. Nobreak

- Troque a bateria e faça um teste de autonomia com a carga real.
- Instale o software de desligamento automático no servidor (cabo USB do nobreak).

### 3. Backup que sobrevive a um ataque

- Passe de semanal para **diário**.
- **Rodízio de 2 HDs**: um conectado, o outro fora do escritório, trocando toda semana. Combine com o cliente **quem** leva o HD.
- **Teste a restauração** de uma pasta para outro lugar e abra os arquivos:

```powershell
wbadmin get versions
wbadmin start recovery -version:12/15/2026-05:00 -itemType:File -items:D:\Dados\Contratos -recoveryTarget:C:\TesteRestore -recursive
```

Detalhes em [[backup]].

### 4. Wi-Fi antigo

- Desligue o AP que só aceita **WEP**. Se o Wi-Fi for indispensável até o projeto, coloque um AP simples com WPA2/WPA3.
- Desligue o Wi-Fi do modem da operadora, se estiver ligado sem uso.

### 5. Modem da operadora

- Troque a **senha padrão** de administração (e guarde no cofre).
- Desligue o **UPnP**, que deixa qualquer programa abrir portas sozinho.
- Revise redirecionamentos de porta e DMZ. RDP aberto para a internet é a porta de entrada número 1 de [[ransomware]].
- Teste **de fora**, com o notebook no 4G do celular:

```powershell
Test-NetConnection <ip-publico-do-cliente> -Port 3389     # TcpTestSucceeded : True = exposto
```

### 6. Impressoras que "somem"

Quase sempre é o IP da impressora mudando pelo [[dhcp]], ou a impressora instalada por descoberta automática (**WSD**), que perde o caminho. Solução: IP reservado e porta TCP/IP padrão.

```powershell
# No servidor DHCP (Windows): reserva pelo MAC da impressora
Add-DhcpServerv4Reservation -ScopeId 192.168.1.0 -IPAddress 192.168.1.50 -ClientId "00-1B-A9-4C-7D-21" -Description "Impressora recepção"

# Na estação: confira como a impressora foi instalada
Get-Printer | Format-Table Name, PortName      # porta começando com "WSD" = instalação por descoberta

# Instale pela porta TCP/IP padrão
Add-PrinterPort -Name "IP_192.168.1.50" -PrinterHostAddress "192.168.1.50"
Add-Printer -Name "Impressora Recepção" -DriverName "<nome-do-driver>" -PortName "IP_192.168.1.50"
```

Com AD, distribua as impressoras por GPO para todas as estações de uma vez ([[active-directory]]).

### 7. Discos e RAID do servidor

```powershell
Get-PhysicalDisk | Format-Table FriendlyName, MediaType, HealthStatus, OperationalStatus
Get-PhysicalDisk | Get-StorageReliabilityCounter |
  Format-Table DeviceId, Temperature, ReadErrorsUncorrected, Wear
```

Atrás de uma controladora [[raid|RAID]], o Windows só enxerga o volume lógico. Use a ferramenta do fabricante (HPE: `ssacli ctrl all show config`; Dell: [[idrac-ilo|iDRAC]] ou OpenManage) e olhe se algum disco está com **luz âmbar**. No *Visualizador de Eventos* ([[logs-do-sistema]]), erros de disco (como o evento 7, "bad block") também acendem o alerta.

### 8. Base para o resto do projeto

- **Inventário** das máquinas e licenças:

```powershell
Get-ComputerInfo -Property CsName, OsName, OsVersion, CsManufacturer, CsModel
(Get-CimInstance Win32_BIOS).SerialNumber
```

- **Agente de monitoramento** nos servidores e equipamentos de rede ([[zabbix]]).
- **Cofre de senhas** com tudo o que foi descoberto.
- **Arrumação provisória** do armário: tirar objetos guardados, tirar o filtro de linha do chão e abrir ventilação.

## Checklist

- [ ] BIOS do servidor em "sempre ligar"
- [ ] Bateria do nobreak trocada e autonomia testada
- [ ] Software de desligamento automático instalado
- [ ] Backup diário configurado
- [ ] Rodízio de 2 HDs, com um fora do escritório
- [ ] Restauração testada (pasta restaurada e aberta)
- [ ] AP com WEP desligado
- [ ] Wi-Fi do modem desligado, se não for usado
- [ ] Senha padrão do modem trocada e guardada no cofre
- [ ] UPnP desligado
- [ ] Nenhuma porta de acesso remoto aberta para a internet (testado de fora)
- [ ] Impressoras com IP reservado e porta TCP/IP
- [ ] Saúde dos discos e do RAID verificada
- [ ] Inventário iniciado e agente de monitoramento instalado
- [ ] Senhas descobertas guardadas no cofre
- [ ] Armário sem objetos e com ventilação

## Se der errado

- **O servidor não ligou depois do ajuste na BIOS**: ligue pelo botão, volte a opção e confira os eventos. O ajuste não mexe no sistema operacional.
- **Fechar a 3389 cortou o acesso de alguém**: esse era justamente o risco. Ofereça uma alternativa segura (VPN com usuário individual e MFA) em vez de reabrir.
- **Ninguém quer levar o HD para casa**: sem cópia fora, o rodízio protege de ransomware, mas não de incêndio ou furto. Backup em nuvem resolve esse ponto.
- **A restauração falhou**: ótimo ter descoberto agora. Trate como crítico e refaça a rotina antes de qualquer outra coisa.
- **A impressora continua sumindo com IP reservado**: veja se ela tem um IP fixo configurado no próprio painel, diferente da reserva, ou se o driver recriou uma porta WSD.
