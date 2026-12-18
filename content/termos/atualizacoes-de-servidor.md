---
id: atualizacoes-de-servidor
titulo: Atualizações de servidor (patches, WSUS e apt)
tipo: termo
categoria: servidores
nivel: intermediario
resumo: Correções de segurança e de defeitos que o fabricante publica. Num servidor, elas são aplicadas de propósito, numa janela combinada, com backup antes e teste depois.
sinonimos: [atualização, update, patch, patches, Windows Update, WSUS, Patch Tuesday, KB, atualização cumulativa, reinício pendente, janela de manutenção, apt upgrade, dnf upgrade, unattended-upgrades, firmware, BIOS, fim de suporte, EOL, ESU, PSWindowsUpdate, Get-HotFix, wusa]
tags: [servidores, seguranca, manutencao]
relacionados: [servidor, windows-server, linux-servidor, atualizar-e-reiniciar-servidor, backup, ransomware, virtualizacao, idrac-ilo]
---

## O que é?

**Atualização** (ou **patch**) é uma correção que o fabricante publica: fecha uma falha de segurança, conserta um defeito ou melhora compatibilidade. No [[servidor]] existem várias camadas para atualizar, e todas importam:

```camadas
titulo: O que precisa de atualização num servidor
camadas:
  - nome: Aplicações
    itens: [SQL Server, ERP, agente do Zabbix, antivírus]
    nota: Seguem o calendário de cada fabricante. O ERP às vezes exige uma versão específica do resto.
  - nome: Sistema operacional
    itens: [Windows Update, apt, dnf]
    nota: A mais frequente e a mais cobrada. A maioria pede reinício.
  - nome: Hypervisor
    itens: [ESXi, Proxmox, Hyper-V]
    nota: Atualizar o host derruba (ou exige migrar) todas as VMs dele.
  - nome: Firmware
    itens: [BIOS, iDRAC/iLO, controladora RAID, discos, placa de rede]
    nota: Esquecida com frequência. Corrige falhas sérias de hardware e de segurança. Atualiza pela iDRAC/iLO.
```

**Calendário da Microsoft**: as atualizações de segurança saem na **segunda terça-feira de cada mês** (o *Patch Tuesday*). Cada uma tem um número **KB** (no formato KB50xxxxx). Hoje vêm em pacotes **cumulativos**: o pacote do mês já inclui todos os anteriores.

**No Linux**: as correções chegam aos poucos pelos repositórios (`apt`, `dnf`), e as de segurança podem ser instaladas sozinhas com `unattended-upgrades`.

**Fim de suporte (EOL)**: quando a versão do sistema sai de suporte, **para de receber correção de segurança**. Ver as datas em [[windows-server]]. Servidor fora de suporte é risco alto, principalmente de [[ransomware]].

> [!ANALOGIA]
> Atualização é o **recall do carro**. O fabricante descobriu um defeito no freio e chama todos os donos. Ignorar o recall é rodar com o defeito, e os ladrões também leem a lista de recalls. Mas você **agenda** a ida à oficina: não leva o carro no meio de uma viagem. No servidor, a "oficina" é a **janela de manutenção** combinada com o cliente, com backup feito antes.

## Como funciona?

Em empresa com vários servidores Windows, as atualizações costumam passar por um **WSUS** (Windows Server Update Services): ele baixa da Microsoft uma vez, e a equipe **aprova** o que cada grupo de servidores vai instalar.

```cena
titulo: Do Patch Tuesday ao servidor atualizado
equipamentos:
  - id: ms
    tipo: nuvem
    nome: Microsoft Update
    pos: [0, 0.5]
  - id: wsus
    tipo: servidor
    nome: SRV-WSUS
    linhas: [192.168.1.16]
    pos: [1.5, 0.5]
  - id: piloto
    tipo: servidor
    nome: SRV-TESTE
    linhas: [grupo Piloto]
    pos: [3, 0]
  - id: prod
    tipo: servidor
    nome: SRV-ARQ01
    linhas: [grupo Produção]
    pos: [3, 1]
cabos: [ms - wsus, wsus - piloto, wsus - prod]
tabelas:
  - id: apr
    titulo: Aprovações no WSUS
    colunas: [Atualização, Piloto, Produção]
passos:
  - texto: "Segunda terça-feira do mês: a Microsoft publica a atualização cumulativa. O WSUS baixa **uma vez só** para a empresa inteira."
    envia: ms > wsus
    rotulo: Cumulativa de dezembro
    tabelas:
      apr:
        - [Cumulativa 2026-12, aguardando, aguardando]
  - texto: Primeiro ela vai só para o grupo **Piloto**, um servidor de teste ou o menos crítico. Ele instala e reinicia.
    envia: wsus > piloto
    rotulo: Aprovada para Piloto
    tabelas:
      apr:
        - [Cumulativa 2026-12, aprovada, aguardando]
  - texto: "Alguns dias depois, nada quebrou no piloto (nem nas notícias). A atualização é aprovada para **Produção**."
    destaque: [piloto]
    atualiza:
      piloto: [grupo Piloto, atualizado e ok]
    tabelas:
      apr:
        - [Cumulativa 2026-12, aprovada, aprovada]
  - texto: "Na **janela de manutenção** (sábado às 22h, combinado com o cliente), depois de conferir o backup, o servidor de produção instala e reinicia."
    envia: wsus > prod
    rotulo: Instalar e reiniciar
    atualiza:
      prod: [grupo Produção, reiniciando]
  - texto: "Depois do reinício, alguém **confere**: serviços automáticos rodando, compartilhamentos abrindo, Zabbix sem alerta. Só então a janela acaba."
    destaque: [prod]
    atualiza:
      prod: [grupo Produção, atualizado e testado]
```

O passo a passo completo da janela está em [[atualizar-e-reiniciar-servidor]].

## Como age nos equipamentos?

- **GPO de Windows Update** ([[active-directory]]): define de onde o servidor baixa (WSUS ou Microsoft), se instala sozinho e **quando pode reiniciar**. Em servidor, o comum é "baixar e avisar" ou instalar com hora marcada, nunca reiniciar a qualquer hora.
- **WSUS**: a Microsoft anunciou que ele não ganha mais novidades. Ainda funciona e é muito usado; as alternativas são o Azure Update Manager e soluções de gerenciamento do fornecedor.
- **[[virtualizacao]]**: tire um **snapshot** antes de atualizar uma VM importante, e apague depois de validar.
- **[[zabbix]]**: coloque o servidor em **manutenção** durante a janela para não gerar alerta falso, e confira o painel depois.
- **[[idrac-ilo]]**: atualiza BIOS e firmware, e mostra a tela durante o reinício (útil quando a atualização demora).

## Na prática

```powershell
# Últimas atualizações instaladas
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10 HotFixID, Description, InstalledOn

# Tem reinício pendente? (True = sim)
Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired'

# Módulo da comunidade PSWindowsUpdate: ver e instalar pelo PowerShell
Install-Module PSWindowsUpdate
Get-WindowsUpdate
Install-WindowsUpdate -AcceptAll -IgnoreReboot

# Desinstalar uma atualização que causou problema (troque pelo número do KB)
wusa /uninstall /kb:<numero>
```

```bash
# Ubuntu / Debian
sudo apt update                    # atualiza a lista do que existe
apt list --upgradable              # o que tem para instalar
sudo apt upgrade                   # instala
cat /var/run/reboot-required.pkgs  # se o arquivo existir, precisa reiniciar (e diz por causa de quê)

# Red Hat / Rocky
sudo dnf check-update
sudo dnf upgrade
sudo needs-restarting -r
```

> [!SITUACAO]
> **"Desde ontem o sistema de ponto não abre. Ninguém mexeu em nada."** Mas o servidor atualizou de madrugada.
>
> 1. **O que mudou?** `Get-HotFix | Sort-Object InstalledOn -Descending | Select -First 5` mostra uma atualização instalada ontem. Nos [[logs-do-sistema]], o evento **1074** confirma o reinício.
> 2. **É problema conhecido?** Pesquise o número do KB com o nome do sistema. A Microsoft publica os "problemas conhecidos" de cada atualização, e o fornecedor do sistema costuma avisar também.
> 3. **Paliativo** (com autorização): desinstalar o KB com `wusa /uninstall /kb:<numero>` e reiniciar, ou voltar o snapshot. **Pause as atualizações** desse servidor para ele não reinstalar.
> 4. **Definitivo**: abrir chamado com o fornecedor do sistema e reinstalar a atualização quando houver correção. Ficar sem atualização de segurança não pode virar permanente.
>
> E o motivo de fundo: o servidor instalou e reiniciou **sozinho**. Ajuste a política para atualizar só na janela.

## Problemas comuns

- **Reinício fora de hora**: política de Windows Update com reinício automático. Em servidor, reinício só na janela.
- **"Trabalhando nas atualizações 30%" por muito tempo**: pode demorar bastante, principalmente em servidor com pouco disco ou HD mecânico. **Não desligue no meio.** Acompanhe pela [[idrac-ilo]] ou pelo console da VM.
- **Atualização falha por falta de espaço**: libere espaço antes ([[disco-cheio-servidor]]).
- **Servidor que "nunca pode reiniciar"**: acumula meses de correção e reinício pendente. Negocie uma janela; se ele realmente não pode parar, precisa de redundância.
- **Firmware nunca atualizado**: inclua BIOS, iDRAC/iLO e controladora na rotina, pelo menos algumas vezes por ano.
