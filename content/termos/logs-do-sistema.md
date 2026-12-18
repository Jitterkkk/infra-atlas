---
id: logs-do-sistema
titulo: Logs do sistema (Visualizador de Eventos e journalctl)
tipo: termo
categoria: servidores
nivel: basico
resumo: O diário do servidor. Tudo que acontece (serviço que parou, reinício, login errado, disco com defeito) fica anotado com data e hora. É onde se descobre o porquê de um problema.
sinonimos: [log, logs, eventos, Event Viewer, Visualizador de Eventos, eventvwr, ID de evento, event ID, Get-WinEvent, journalctl, journal, syslog, /var/log, dmesg, auth.log, 41 Kernel-Power, 6008, 1074, 7034, 4625, 4740, desligamento inesperado, tela azul, BSOD]
tags: [servidores, windows, linux, troubleshooting]
relacionados: [servidor, servicos-do-sistema, windows-server, linux-servidor, active-directory, zabbix, servidor-fora-do-ar]
---

## O que é?

**Log** é o registro de tudo que acontece no [[servidor]]: cada serviço que sobe ou cai, cada reinício, cada login certo ou errado, cada erro de disco. Cada linha tem **data e hora**, **quem gerou** (a fonte) e **o que aconteceu**.

Sem log, você só sabe **que** deu problema. Com log, você descobre **por quê**, **quando** e muitas vezes **quem**.

| Sistema | Onde ficam | Como ler |
|---|---|---|
| Windows | Visualizador de Eventos: logs **Sistema**, **Aplicativo** e **Segurança** | `eventvwr.msc` ou `Get-WinEvent` |
| Linux | O **journal** do systemd e arquivos em `/var/log` | `journalctl` ou `less /var/log/syslog` |

> [!ANALOGIA]
> O log é a **caixa-preta do avião**. Quando tudo vai bem, ninguém lê. Quando cai, é a primeira coisa que se procura: ela diz o que aconteceu nos minutos antes da queda, em ordem. Reiniciar o servidor sem ler o log é **jogar a caixa-preta fora** e torcer para não cair de novo.

No Windows, cada evento tem um **ID**. Decorar os principais faz você achar a causa em minutos:

| ID | Log | O que quer dizer |
|---|---|---|
| **41** (Kernel-Power) | Sistema | Reiniciou **sem desligar direito**: queda de energia, travamento ou alguém segurou o botão |
| **6008** | Sistema | "O desligamento anterior foi inesperado" (aparece junto do 41) |
| **1074** | Sistema | Reinício **pedido** por alguém ou por um programa (diz quem e por quê) |
| **6005 / 6006** | Sistema | O log foi iniciado / parado: marcam cada boot e cada desligamento normal |
| **1001** (BugCheck) | Sistema | O servidor voltou de uma **tela azul** |
| **7034 / 7031** | Sistema | Um serviço **terminou inesperadamente** |
| **7000 / 7009** | Sistema | Um serviço **não conseguiu iniciar** / demorou demais |
| **7 / 153** (disk) | Sistema | Bloco com defeito / leitura repetida: **disco morrendo** |
| **2013** (srv) | Sistema | Disco quase cheio |
| **4624 / 4625** | Segurança | Login com sucesso / **login falhou** (senha errada) |
| **4740** | Segurança (no DC) | **Conta bloqueada** ([[active-directory]]) |
| **1102** | Segurança | Alguém **apagou o log de segurança** (suspeito) |

```anatomia
titulo: Lendo um evento do Windows
linhas:
  - "[nivel:Erro]  [data:15/12/2026 08:02:11]  [fonte:Service Control Manager]  [id:7034]"
  - "[msg:O serviço SQL Server (MSSQLSERVER) foi encerrado inesperadamente. Isso ocorreu 1 vez(es).]"
grupos:
  nivel: Nível | **Crítico**, **Erro**, **Aviso** ou **Informações**. Para achar um problema, filtre por Crítico e Erro primeiro.
  data: Quando | Bata com o horário da reclamação. O que aconteceu **logo antes** costuma ser a causa.
  fonte: Fonte | Quem escreveu o evento. "Service Control Manager" é o gerente dos serviços do Windows.
  id: ID do evento | O número que você pesquisa e filtra. 7034 = serviço caiu sozinho.
  msg: Mensagem | O texto. Ela diz **o que** aconteceu; o **porquê** geralmente está nos eventos de alguns segundos antes.
rodape: 'No Linux a ideia é a mesma, numa linha só: `dez 15 08:02:11 srv-web nginx[1234]: open() "/var/log/nginx/access.log" failed (28: No space left on device)` (data, servidor, programa, PID e mensagem).'
```

## Como funciona?

Cada programa e o próprio sistema **escrevem** eventos. O sistema guarda tudo com tamanho máximo: quando enche, os mais antigos são apagados. Por isso o histórico pode ser curto num servidor movimentado, e por isso vale **enviar os eventos importantes para fora** (para o [[zabbix]] ou para um coletor central).

```cena
titulo: Do evento ao alerta
equipamentos:
  - id: srv
    tipo: servidor
    nome: SRV-ERP01
    linhas: [192.168.1.13]
    pos: [0, 0.5]
  - id: zbx
    tipo: servidor
    nome: Zabbix
    linhas: [192.168.1.15]
    pos: [1.5, 0.5]
  - id: nb
    tipo: notebook
    nome: Você (suporte)
    pos: [3, 0.5]
cabos: [srv - zbx, zbx - nb]
tabelas:
  - id: ev
    titulo: Log do Sistema no SRV-ERP01
    colunas: [Hora, ID, Evento]
passos:
  - texto: "07:58: o disco D: chega a 100%. O Windows anota um aviso."
    destaque: [srv]
    tabelas:
      ev:
        - ["07:58", 2013, Disco D quase cheio]
  - texto: "08:02: o SQL Server não consegue mais gravar e **para**. Novo evento, agora de erro."
    destaque: [srv]
    atualiza:
      srv: [192.168.1.13, SQL parado]
    tabelas:
      ev:
        - ["08:02", 7034, MSSQLSERVER terminou inesperadamente]
  - texto: O agente do Zabbix vigia o serviço e o espaço em disco e manda os dois problemas para o servidor do Zabbix.
    envia: srv > zbx
    rotulo: Serviço parado
    tipo: erro
    campos:
      Item: service.info[MSSQLSERVER]
      Valor: parado
  - texto: O Zabbix dispara o alerta e você recebe.
    envia: zbx > nb
    rotulo: Alerta
    tipo: erro
  - texto: "Lendo o log **em ordem**, a história fica clara: primeiro encheu o disco (07:58), depois caiu o serviço (08:02). Se você só reiniciasse o SQL, ele cairia de novo em minutos. A correção é liberar espaço ([[disco-cheio-servidor]])."
    destaque: [nb]
```

## Como age nos equipamentos?

- **[[zabbix]]**: o agente lê o log do Windows (`eventlog[System,,,,7034]`) ou arquivos de log do Linux (`log[/var/log/syslog,error]`) e alerta por evento.
- **[[active-directory]]**: os eventos de login (4624, 4625, 4740) ficam **no controlador de domínio** que atendeu o pedido. É lá que se descobre de qual máquina vem a senha errada que bloqueia um usuário.
- **Equipamentos de rede** também têm log (`/log print` no [[mikrotik-routeros]], `show logging` no [[cisco-ios]]) e podem mandar tudo para um servidor de syslog (porta 514/UDP).
- **[[idrac-ilo]]** tem o seu próprio log de hardware (fonte, memória, disco, temperatura), que funciona mesmo com o sistema desligado.

## Na prática

```powershell
# Erros e críticos do log Sistema nas últimas 24 horas
Get-WinEvent -FilterHashtable @{LogName='System'; Level=1,2; StartTime=(Get-Date).AddDays(-1)} |
  Select-Object TimeCreated, Id, ProviderName, Message | Format-List

# Quem e por que reiniciou o servidor (1074) e reinícios inesperados (41, 6008)
Get-WinEvent -FilterHashtable @{LogName='System'; Id=1074,41,6008} -MaxEvents 10 |
  Select-Object TimeCreated, Id, Message | Format-List

# Serviços que caíram
Get-WinEvent -FilterHashtable @{LogName='System'; Id=7034,7031,7000} -MaxEvents 20

# Logins que falharam (rodar no controlador de domínio)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625} -MaxEvents 20
```

```bash
# Linux: erros desde o último boot
journalctl -p err -b

# Erros do boot ANTERIOR (o servidor reiniciou sozinho? veja o que houve antes)
journalctl -p err -b -1

# Um serviço específico, última hora, acompanhando ao vivo
journalctl -u nginx --since "1 hour ago"
journalctl -u nginx -f

# Histórico de reinícios e quem entrou
last -x reboot | head
sudo tail -n 50 /var/log/auth.log      # Ubuntu (no Red Hat: /var/log/secure)

# Mensagens do kernel (disco, memória, placa de rede)
sudo dmesg -T | tail -n 50
```

> [!SITUACAO]
> **"O servidor reiniciou sozinho de madrugada."**
>
> 1. **Foi pedido ou foi queda?** No Visualizador de Eventos, log **Sistema**, filtre pelos IDs `1074, 41, 6008`.
>    - **1074** → reinício pedido. A mensagem diz o programa e o motivo, quase sempre **Windows Update** instalando atualização fora da janela combinada.
>    - **41 + 6008**, sem 1074 → desligou **sem aviso**: energia ou travamento.
> 2. **Se foi energia**: confira o [[nobreak]] (log e bateria) e se o servidor está nas duas fontes.
> 3. **Se tem 1001 (BugCheck)**: foi **tela azul**. O código do erro está na mensagem e o arquivo de memória fica em `C:\Windows\Minidump`. Driver, memória e disco são os suspeitos.
> 4. **Se foi Windows Update**: ajuste a política de atualização ([[atualizacoes-de-servidor]]).
>
> Registre o que achou no chamado: "reiniciou às 03:12 por atualização automática (evento 1074)" encerra a dúvida do cliente.


Siga a mesma investigação clicando nas respostas:

```fluxo
titulo: O servidor reiniciou sozinho. O que o log diz?
nos:
  evento:
    pergunta: 'No log **Sistema**, filtrando por 1074, 41 e 6008, qual evento aparece no horário?'
    icone: monitor
    dica: '`Get-WinEvent -FilterHashtable @{LogName=''System''; Id=1074,41,6008} -MaxEvents 10`'
    opcoes:
      - 1074 (reinício pedido) -> pedido
      - 41 e 6008, sem 1074 -> queda
  pedido:
    pergunta: Quem pediu? (está escrito na mensagem do 1074)
    opcoes:
      - Windows Update / TrustedInstaller -> update
      - Uma pessoa (DOMINIO\usuario) -> pessoa
  update:
    fim: 'Atualização automática fora da janela combinada. Ajuste a política (GPO ou WSUS) para baixar sem instalar sozinho. Ver [[atualizacoes-de-servidor]].'
    tipo: ok
    icone: servidor
  pessoa:
    fim: 'Alguém reiniciou. A mensagem traz o usuário e o motivo digitado. Confirme com a pessoa e registre: reinício fora da janela também é assunto para combinar com o cliente.'
    tipo: info
    icone: pessoa
  queda:
    pergunta: Tem evento 1001 (BugCheck) logo depois que ele voltou?
    opcoes:
      - Sim -> telaazul
      - Não -> energia
  telaazul:
    fim: 'Foi **tela azul**. O código está na mensagem do 1001 e o despejo em `C:\Windows\Minidump`. Suspeitos: driver, memória e disco. Veja também o log de hardware da [[idrac-ilo]].'
    tipo: erro
    icone: monitor
  energia:
    fim: 'Desligou **sem aviso e sem tela azul**: energia ou hardware. Confira o [[nobreak]] (log e bateria), se as duas fontes estão ligadas e o log de hardware da [[idrac-ilo]].'
    tipo: alerta
    icone: energia
```

## Problemas comuns

- **Log curto demais**: o servidor só guarda algumas horas porque o tamanho máximo é pequeno. Aumente o tamanho do log Sistema e Segurança (Propriedades do log).
- **Hora errada no servidor**: os eventos ficam com horário que não bate com a realidade e com os outros servidores. Corrija o NTP antes de investigar.
- **Log do Linux enchendo o disco**: `journalctl --disk-usage` mostra o tamanho; `sudo journalctl --vacuum-size=500M` limpa o excesso.
- **Muito evento, nenhuma pista**: filtre por **nível** (Crítico, Erro) e por **horário** perto do problema, em vez de ler tudo.
- **Log de segurança apagado** (evento 1102): trate como incidente de segurança, principalmente com suspeita de [[ransomware]].
