---
id: windows-server
titulo: Windows Server
tipo: termo
categoria: servidores
nivel: basico
resumo: O Windows feito para servidores. Você instala as funções (papéis) que ele vai cumprir, como AD, DNS, arquivos ou IIS, e administra pelo Gerenciador do Servidor, pelos consoles .msc e pelo PowerShell.
sinonimos: [Windows Server 2016, Windows Server 2019, Windows Server 2022, Windows Server 2025, Server Manager, Gerenciador do Servidor, funções e recursos, roles and features, papéis, Server Core, sconfig, Desktop Experience, Windows Admin Center, PowerShell remoto, WinRM, Enter-PSSession, CAL, licenciamento, Standard, Datacenter, Essentials, slmgr]
tags: [windows, servidores, powershell]
relacionados: [servidor, active-directory, rdp, servicos-do-sistema, logs-do-sistema, atualizacoes-de-servidor, servidor-windows-novo, linux-servidor]
---

## O que é?

**Windows Server** é a versão do Windows para [[servidor]]. Por baixo é parecido com o Windows 11 (mesmo kernel, mesma cara), mas vem pronto para ficar ligado o tempo todo e atender muita gente, e traz **funções** que o Windows comum não tem: [[active-directory]], [[dns]], [[dhcp]], servidor de arquivos, IIS (web), Hyper-V e outras.

Ele vem "vazio": **você escolhe o que ele vai ser** instalando funções (*roles*) e recursos (*features*).

| Edição | Para quê | Máquinas virtuais incluídas |
|---|---|---|
| **Standard** | O mais comum em pequena e média empresa | 2 VMs por servidor licenciado |
| **Datacenter** | Host de virtualização com muitas VMs | Ilimitadas naquele host |
| Essentials | Empresa bem pequena (limite de usuários e núcleos) | Varia por versão |

| Versão | Fim do suporte de segurança | O que fazer |
|---|---|---|
| 2012 / 2012 R2 | Outubro de 2023 (**já acabou**) | Migrar com urgência |
| 2016 | Janeiro de 2027 | Planejar a migração agora |
| 2019 | Janeiro de 2029 | Ok, já pensar na próxima |
| 2022 | Outubro de 2031 | Ok |
| 2025 | 2034 | Versão atual |

Na instalação você escolhe entre **Desktop Experience** (com interface gráfica, a mais usada) e **Server Core** (só tela preta, administrado por comando e à distância; mais leve e com menos atualizações).

> [!ANALOGIA]
> O Windows 11 é um **carro de passeio**; o Windows Server é um **caminhão**. O motor é parente, mas o caminhão foi feito para rodar o dia inteiro, carregar muito peso e receber **implementos** conforme o trabalho: baú, caçamba, tanque. As **funções** do Windows Server são esses implementos. O mesmo caminhão pode virar baú ([[servidor-de-arquivos]]), tanque ([[active-directory]]) ou os dois.

Quase tudo no Windows Server se faz também por **PowerShell**. Os comandos seguem sempre o mesmo formato, e entender isso ajuda a adivinhar comandos que você nunca viu:

```anatomia
titulo: Desmontando um comando do PowerShell
linhas:
  - "[verbo:Install]-[nome:WindowsFeature] [param:-Name] [valor:FS-FileServer] [param:-IncludeManagementTools] [alvo:-ComputerName SRV-ARQ01]"
grupos:
  verbo: Verbo | O que fazer. Os mais comuns são **Get** (ver), **Set** (mudar), **New** (criar), **Remove** (apagar), **Start**, **Stop**, **Restart**, **Install**.
  nome: 'Substantivo | Em que coisa. `Service`, `WindowsFeature`, `NetIPAddress`, `ADUser`, `SmbShare`. Trocando o verbo você tem a família inteira: `Get-Service`, `Restart-Service`, `Stop-Service`.'
  param: Parâmetro | Sempre começa com hífen. Aperte **Tab** depois do hífen para o PowerShell completar e mostrar as opções.
  valor: Valor | O que vai no parâmetro. Aqui, o nome técnico da função "Servidor de Arquivos".
  alvo: Em qual servidor | Faz o comando em outra máquina, sem abrir RDP. Sem isso, roda no servidor onde você está.
rodape: Não sabe o nome do comando? `Get-Command *Share*` lista tudo que tem "Share" no nome, e `Get-Help Install-WindowsFeature -Examples` mostra exemplos.
```

## Como funciona?

**Funções, recursos e serviços**

- **Função (role)**: o papel principal. Ex.: Serviços de Domínio Active Directory, DNS, DHCP, Servidor de Arquivos, Servidor Web (IIS), Hyper-V, Serviços de Área de Trabalho Remota.
- **Recurso (feature)**: um complemento. Ex.: Backup do Windows Server, .NET Framework, cliente Telnet, ferramentas de administração (RSAT).
- Cada função instalada cria **serviços** ([[servicos-do-sistema]]) que sobem com o servidor e escutam suas portas.

**Licenciamento (o básico para não errar numa proposta)**

- Standard e Datacenter são licenciados **por núcleo físico** do processador: todos os núcleos, com mínimo de 16 por servidor.
- Além disso, cada **usuário ou dispositivo** que usa o servidor precisa de uma **CAL** (licença de acesso de cliente).
- Usar o servidor como "terminal" (vários usuários trabalhando nele por RDP) exige também **RDS CAL**. Sem isso, o Windows só permite **2 sessões de administração** ao mesmo tempo.

**Como você chega nele para administrar**

```cena
titulo: Os caminhos para administrar um Windows Server
equipamentos:
  - id: nb
    tipo: notebook
    nome: Seu notebook
    linhas: [em casa ou no escritório]
    pos: [0, 0.5]
  - id: fw
    tipo: firewall
    nome: Firewall / VPN
    pos: [1, 0.5]
  - id: srv
    tipo: servidor
    nome: SRV-ARQ01
    linhas: [192.168.1.12, Windows Server 2022]
    pos: [2.5, 0]
  - id: idrac
    tipo: monitor
    nome: iDRAC do servidor
    linhas: [rede de gerência]
    pos: [2.5, 1]
cabos: [nb = fw (VPN), fw - srv, fw - idrac]
areas:
  - nome: Mesmo servidor físico
    itens: [srv, idrac]
    cor: roxo
passos:
  - texto: Primeiro você entra na rede do cliente pela [[vpn]]. Nenhum desses acessos deve ficar aberto direto na internet.
    envia: nb > fw
    rotulo: VPN
  - texto: "O caminho mais comum: **RDP**, porta 3389. Você vê a área de trabalho do servidor e usa o **Gerenciador do Servidor** e os consoles (`services.msc`, `eventvwr.msc`)."
    envia: nb > fw > srv
    rotulo: RDP 3389
    campos:
      Porta destino: 3389 (RDP)
      Precisa de: Windows funcionando
  - texto: "Mais rápido para tarefas repetidas: **PowerShell remoto** (WinRM, porta 5985). Do seu PowerShell, `Enter-PSSession -ComputerName SRV-ARQ01` e você já está dentro, sem abrir tela nenhuma."
    envia: nb > fw > srv
    rotulo: WinRM 5985
    campos:
      Porta destino: 5985 (WinRM)
      Precisa de: Windows funcionando
    muda: [Porta destino]
  - texto: "Se o Windows travou, RDP e PowerShell não respondem. Aí entra a **placa de gerência** ([[idrac-ilo]]): ela tem IP próprio e mostra a tela do servidor mesmo com o sistema parado."
    envia: nb > fw > idrac
    rotulo: Console virtual
    campos:
      Porta destino: 443 (HTTPS da iDRAC)
      Precisa de: só energia e cabo
    muda: [Porta destino, Precisa de]
```

## Como age nos equipamentos?

- **Firewall do Windows**: cada função libera as portas dela sozinha. O perfil da rede precisa aparecer como **Domínio** (num servidor do domínio). Se aparecer **Público**, ele bloqueia quase tudo.
- **No [[active-directory]]**: o servidor entra no domínio e fica numa OU de servidores, onde recebe as GPOs certas.
- **No [[zabbix]]**: agente instalado (porta 10050), com o modelo "Windows by Zabbix agent".
- **Atualizações**: Windows Update ou WSUS, numa janela combinada ([[atualizacoes-de-servidor]]).

## Na prática

Os consoles que você mais vai abrir (Win+R e digite):

| Comando | Abre |
|---|---|
| `servermanager` | Gerenciador do Servidor (adicionar funções, ver alertas) |
| `services.msc` | Serviços |
| `eventvwr.msc` | Visualizador de Eventos ([[logs-do-sistema]]) |
| `compmgmt.msc` | Gerenciamento do Computador (discos, pastas compartilhadas, usuários locais) |
| `diskmgmt.msc` | Gerenciamento de Disco |
| `fsmgmt.msc` | Pastas compartilhadas e quem está com arquivo aberto |
| `dsa.msc` / `gpmc.msc` | Usuários e Computadores do AD / Políticas de grupo |
| `dnsmgmt.msc` / `dhcpmgmt.msc` | DNS / DHCP |
| `resmon` / `perfmon` | Monitor de Recursos / Monitor de Desempenho |
| `sconfig` | Menu de configuração em modo texto (essencial no Server Core) |

```powershell
# Versão, edição e quando ligou
Get-ComputerInfo -Property OsName, OsVersion, WindowsEditionId, OsLastBootUpTime

# Funções instaladas e instalar uma nova
Get-WindowsFeature | Where-Object Installed
Install-WindowsFeature -Name FS-FileServer -IncludeManagementTools

# Administrar à distância (rode do seu PC, com as ferramentas RSAT)
Enter-PSSession -ComputerName SRV-ARQ01
Invoke-Command -ComputerName SRV-ARQ01, SRV-AD01 -ScriptBlock { Get-Service Spooler }

# Ativação e licença
slmgr /dlv

# Quem está conectado por RDP
query user /server:SRV-AD01
```

> [!SITUACAO]
> **"Não consigo entrar no servidor por RDP: o número de conexões está limitado e todas estão em uso."**
>
> - **Causa**: o Windows Server, sem licença RDS, aceita só **2 sessões de administração**. Alguém fechou o RDP no "X" em vez de **Sair**, e a sessão ficou desconectada ocupando a vaga.
> - **Confirmar**, do seu PC: `query user /server:SRV-AD01`. Aparecem as sessões, com estado **Disc** (desconectada) e o ID.
> - **Resolver**: avise a pessoa, se souber quem é, e derrube a sessão esquecida com `logoff 2 /server:SRV-AD01` (2 é o ID da sessão).
> - **Evitar**: sempre saia do servidor por **Iniciar → Sair**. Dá para configurar por GPO um tempo máximo para sessões desconectadas.

## Problemas comuns

- **Perfil de rede "Público"**: compartilhamento, RDP e Zabbix param de responder. Normalmente o servidor subiu antes de achar o controlador de domínio. Reiniciar o serviço "Reconhecimento de Local de Rede" ou desabilitar e habilitar a placa resolve.
- **Versão de avaliação vencida**: o servidor começa a **desligar sozinho de hora em hora**. Converter para a edição licenciada com a chave certa.
- **Licenças RDS acabaram** (o período de carência é de 120 dias): usuários não conseguem mais entrar no servidor de terminal.
- **DNS apontando para fora** (8.8.8.8 na placa de rede de um servidor do domínio): falha ao achar o AD, GPO não aplica, login lento. O DNS do servidor deve ser o DC.
- **Windows sem suporte** (2012 R2 ou anterior): sem atualização de segurança. Registre como risco alto.
