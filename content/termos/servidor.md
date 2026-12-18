---
id: servidor
titulo: Servidor
tipo: termo
categoria: servidores
nivel: basico
resumo: Computador (físico ou virtual) que fica ligado o tempo todo oferecendo um serviço para os outros, como arquivos, login, sistema da empresa ou banco de dados.
sinonimos: [server, servidor físico, servidor de rede, cliente-servidor, papel do servidor, função do servidor, on-premises, on-premise, servidor local, CPD, servidor torre, servidor de rack, 1U, 2U, fonte redundante, memória ECC, hot-swap]
tags: [servidores, fundamentos, hardware]
relacionados: [windows-server, linux-servidor, servicos-do-sistema, virtualizacao, raid, idrac-ilo, active-directory, servidor-de-arquivos, nobreak, rack-e-cabeamento, backup]
---

## O que é?

**Servidor** é um computador que existe para **servir os outros**. Ele fica ligado 24 horas e responde a pedidos que chegam pela rede: "me dá esse arquivo", "esse usuário e senha estão certos?", "grava essa nota fiscal no banco de dados".

Quem pede é o **cliente** (o PC, o notebook, o celular, outro servidor). Esse jeito de trabalhar se chama **cliente-servidor**.

"Servidor" é mais um **papel** do que um tipo de máquina:

- um PC comum pode fazer papel de servidor (acontece em empresa pequena, e é um risco);
- um servidor físico grande normalmente roda **várias máquinas virtuais**, e cada uma é um servidor diferente ([[virtualizacao]]);
- uma VM na nuvem também é um servidor ([[computacao-em-nuvem]]).

> [!ANALOGIA]
> Pense na **cozinha de um restaurante**. Os clientes nas mesas (os PCs) não entram na cozinha: fazem o pedido pelo garçom (a rede) e recebem o prato pronto. A cozinha (o **servidor**) tem praças especializadas: chapa, saladas, sobremesas. Cada uma é um **serviço**. Se a cozinha para, o salão inteiro fica sem comer, mesmo com todas as mesas funcionando. É por isso que servidor é tratado com mais cuidado que um PC.

**O que um servidor tem de diferente de um PC**

| Peça | No PC | No servidor | Por quê |
|---|---|---|---|
| Fonte de energia | Uma | **Duas** (redundantes, troca com ele ligado) | Uma fonte queima e ele continua no ar |
| Discos | Um SSD | Vários, em [[raid]], trocáveis com ele ligado (*hot-swap*) | Um disco morre e nada se perde |
| Memória | Comum | **ECC** (corrige erro de bit sozinha) | Evita travamento e dado corrompido |
| Placa de gerência | Não tem | **iDRAC / iLO** ([[idrac-ilo]]) | Ligar, desligar e ver a tela mesmo com o sistema travado |
| Placas de rede | Uma | Duas ou mais | Redundância e separar tráfegos |
| Formato | Gabinete | Torre ou **de rack** (1U, 2U = altura em "unidades" de 4,45 cm) | Cabe organizado no [[rack-e-cabeamento]] |
| Sistema | Windows 11 | [[windows-server]] ou [[linux-servidor]] | Feito para ficar ligado e servir muita gente |

```camadas
titulo: Do que depende um servidor funcionando
camadas:
  - nome: Usuários e sistemas
    itens: [PCs, notebooks, impressoras, outros servidores]
    nota: Quem usa. Eles só enxergam o serviço; se algo abaixo falha, é aqui que o telefone toca.
  - nome: Serviços (papéis)
    itens: [AD e DNS, arquivos, ERP, banco de dados, web]
    nota: O que o servidor entrega. Cada um é um programa rodando em segundo plano.
  - nome: Sistema operacional
    itens: [Windows Server, Ubuntu Server, Rocky Linux]
    nota: Gerencia o hardware e roda os serviços.
  - nome: Hypervisor (quando é VM)
    itens: [VMware ESXi, Hyper-V, Proxmox]
    nota: Divide um servidor físico em vários servidores virtuais.
  - nome: Hardware
    itens: [CPU, memória ECC, discos em RAID, fontes duplas]
    nota: A máquina em si, com peças duplicadas para não parar.
  - nome: Energia, rede e refrigeração
    itens: [nobreak, switch, ar-condicionado, rack]
    nota: A base de tudo. Servidor ótimo sem nobreak cai na primeira piscada de luz.
```

## Como funciona?

O servidor roda **serviços** ([[servicos-do-sistema]]): programas em segundo plano que ficam **escutando uma porta** ([[tcp-udp-portas]]) e esperando pedidos. O cliente manda o pedido para o **IP + porta** do serviço, o serviço processa e devolve a resposta.

Um mesmo servidor pode escutar várias portas ao mesmo tempo, uma para cada serviço:

| Papel do servidor | O que faz | Porta comum |
|---|---|---|
| Controlador de domínio | Login, senhas e regras dos PCs ([[active-directory]]) | 389, 88, 445 |
| DNS | Traduz nomes em IPs ([[dns]]) | 53 |
| DHCP | Entrega IP para os PCs ([[dhcp]]) | 67 |
| Arquivos | Pastas compartilhadas ([[servidor-de-arquivos]]) | 445 (SMB) |
| Banco de dados | Guarda os dados do ERP, do financeiro | 1433 (SQL Server), 5432 (PostgreSQL), 3306 (MySQL) |
| Aplicação / ERP | O sistema da empresa | Varia (8080, 443...) |
| Web | Sites e sistemas internos | 80 e 443 |
| Acesso remoto | Administrar o próprio servidor ([[rdp]], [[ssh]]) | 3389 e 22 |
| Monitoramento | Vigiar os outros ([[zabbix]]) | 10051 |
| Virtualização | Rodar VMs ([[virtualizacao]]) | 443, 8006 |

```cena
titulo: Um servidor atendendo vários clientes
equipamentos:
  - id: pc
    tipo: pc
    nome: PC do financeiro
    linhas: [192.168.1.20]
    pos: [0, 0]
  - id: nb
    tipo: notebook
    nome: Notebook do RH
    linhas: [192.168.1.21]
    pos: [0, 1]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0.5]
  - id: srv
    tipo: servidor
    nome: SRV01
    linhas: [192.168.1.12, escutando 445 e 1433]
    pos: [2.5, 0.5]
cabos: [pc - sw, nb - sw, sw - srv]
tabelas:
  - id: portas
    titulo: Serviços escutando no servidor
    colunas: [Porta, Serviço, Estado]
passos:
  - texto: O servidor liga e os **serviços** sobem sozinhos. Cada um abre uma porta e fica esperando pedidos, 24 horas por dia.
    destaque: [srv]
    tabelas:
      portas:
        - [445, Arquivos (SMB), escutando]
        - [1433, Banco de dados (SQL), escutando]
        - [3389, Acesso remoto (RDP), escutando]
  - texto: "O financeiro abre uma planilha da pasta compartilhada. O PC manda o pedido para o **IP do servidor, porta 445**."
    envia: pc > sw > srv
    rotulo: Abrir planilha
    campos:
      IP destino: 192.168.1.12
      Porta destino: 445 (SMB)
      Pedido: abrir Notas.xlsx
  - texto: O serviço de arquivos confere a permissão e devolve o arquivo.
    envia: srv > sw > pc
    rotulo: Notas.xlsx
    tipo: resposta
  - texto: "Ao mesmo tempo, o RH abre o ERP. O pedido vai para o **mesmo servidor**, mas na **porta 1433**, então quem atende é outro serviço: o banco de dados."
    envia: nb > sw > srv
    rotulo: Consulta ERP
    campos:
      IP destino: 192.168.1.12
      Porta destino: 1433 (SQL Server)
    muda: [Porta destino]
  - texto: "Se o servidor cai, os **dois** param juntos, mesmo com PCs, cabos e switch funcionando. É por isso que servidor tem fonte dupla, RAID, nobreak, backup e monitoramento."
    envia: pc > sw > srv
    rotulo: Sem resposta
    tipo: erro
    bloqueado: true
    atualiza:
      srv: [192.168.1.12, fora do ar]
```

## Como age nos equipamentos?

Por fora, um servidor de rack é uma "gaveta" achatada de metal. Clique nas peças (ou use o **Tour guiado**) para ver o que cada uma faz:

```hardware
titulo: Um servidor de rack 2U, por fora
vista: ambas
destaque: [discos, fontes, idrac]
tour: [painel, botao, discos, etiqueta, usb-frente, fontes, idrac, rede, usb, video, slots]
rodape: 'A **frente** é o que você vê no rack. Na **traseira** chegam os cabos de energia e de rede.'
```

- **IP fixo, sempre.** Servidor não pega IP do [[dhcp]] (ou pega uma reserva). Se o IP mudar, todo mundo que aponta para ele para de achar.
- **Nome padronizado.** Algo como `SRV-AD01`, `SRV-ARQ01`, `srv-zabbix`. O nome diz a função; o número permite ter dois.
- **No [[rack-e-cabeamento]]**, ligado em **duas tomadas de [[nobreak]] diferentes** (uma por fonte) e em portas do [[switch]] identificadas.
- **No [[firewall]]**, só as portas dos serviços que ele oferece ficam liberadas, e só para quem precisa.
- **No [[zabbix]]**, com agente instalado: CPU, memória, disco, serviços e se está respondendo.
- **No [[backup]]**, com cópia testada. Servidor sem backup testado é o maior risco de um cliente.

**Onde o servidor pode estar**

| Onde | Como é | Exemplo |
|---|---|---|
| No cliente (*on-premises*) | Na sala de TI ou num rack do escritório | Servidor de arquivos e AD de um escritório |
| Em datacenter (*colocation*) | Máquina do cliente num prédio com energia e refrigeração profissionais | Servidor de ERP de uma rede de lojas |
| Na nuvem | VM alugada na AWS ou Azure | [[acessar-vm-na-nuvem]] |
| Virou serviço (SaaS) | Não há mais servidor para cuidar | E-mail no [[microsoft-365]] no lugar do Exchange local |


**O que o servidor está fazendo agora?** Os quatro números que todo mundo olha primeiro, num dia normal e em três problemas clássicos (detalhes em [[desempenho-de-servidor]]):

```medidores
titulo: O mesmo servidor em quatro momentos
cenarios:
  - nome: Dia normal
    valores: {CPU: 22, Memória: 64, Disco: 4, Rede: 10}
    nota: 'Tudo no verde, com folga nos quatro recursos. É assim que um servidor saudável fica na maior parte do dia.'
  - nome: Backup às 18h
    valores: {CPU: 30, Memória: 70, Disco: 180, Rede: 45}
    nota: 'O **disco** estourou: 180 ms para responder. A CPU está tranquila, por isso o Gerenciador de Tarefas parece "normal". O backup está disputando o disco com os usuários.'
  - nome: Processo descontrolado
    valores: {CPU: 100, Memória: 71, Disco: 7, Rede: 4}
    nota: 'CPU em 100% sem parar: um processo em loop, o antivírus escaneando tudo ou até um minerador instalado por um invasor. Ordene os processos por CPU e ache o culpado.'
  - nome: Cópia gigante pela rede
    valores: {CPU: 18, Memória: 60, Disco: 14, Rede: 97}
    nota: 'A **rede** está no limite do link: alguém copiando um arquivo enorme, ou um backup pela rede em horário de expediente. Quem abre arquivos no servidor sente a lentidão.'
```
## Na prática

Descobrir rapidamente o que é um servidor que você nunca viu:

```powershell
# Windows: nome, sistema, memória e quando ligou pela última vez
Get-ComputerInfo -Property CsName, OsName, OsVersion, CsTotalPhysicalMemory, OsLastBootUpTime

# Quais papéis (roles) estão instalados
Get-WindowsFeature | Where-Object Installed | Select-Object Name, DisplayName

# Que portas ele está escutando (= que serviços oferece)
Get-NetTCPConnection -State Listen | Sort-Object LocalPort | Select-Object LocalAddress, LocalPort, OwningProcess -Unique
```

```bash
# Linux: sistema, tempo ligado, memória e discos
hostnamectl
uptime
free -h
df -h

# Que serviços estão rodando e que portas estão escutando
systemctl list-units --type=service --state=running
sudo ss -tlnp
```

> [!SITUACAO]
> **"Ninguém consegue abrir o sistema nem as pastas."** Vários usuários, vários programas, tudo ao mesmo tempo: o problema quase nunca é nos PCs.
>
> 1. **O que esses programas têm em comum?** Provavelmente o mesmo servidor.
> 2. **Ele responde?** `ping 192.168.1.12`. Se não responde, siga [[servidor-fora-do-ar]].
> 3. **Responde, mas o serviço não?** `Test-NetConnection 192.168.1.12 -Port 445`. Se a porta não abre, o servidor está ligado mas o serviço parou: veja [[servicos-do-sistema]].
> 4. **Tudo abre, só que lento?** Veja [[servidor-lento]].
>
> Resultado comum em cliente pequeno: o "servidor" era um PC debaixo da mesa, sem nobreak, e desligou numa queda de luz. Solução imediata: ligar e conferir os serviços. Solução de verdade: nobreak, servidor adequado e monitoramento.

## Problemas comuns

- **PC fazendo papel de servidor**: sem fonte dupla, sem RAID, sem nobreak. Funciona até o dia que não funciona. Registre como risco no diagnóstico do cliente.
- **Servidor que "faz tudo"**: AD, arquivos, ERP e banco no mesmo Windows. Uma atualização ou um disco cheio derruba a empresa inteira. Separar em VMs ajuda.
- **Ninguém sabe o que roda nele**: ninguém tem coragem de reiniciar nem de desligar. Documente papel, IP, serviços e quem usa.
- **Sistema sem suporte** (Windows Server 2012, por exemplo): sem atualização de segurança. Veja [[atualizacoes-de-servidor]].
- **Servidor sem monitoramento**: o cliente descobre o disco cheio quando o sistema para. Coloque no [[zabbix]].
