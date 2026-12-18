---
id: servicos-do-sistema
titulo: Serviços (Windows e Linux)
tipo: termo
categoria: servidores
nivel: basico
resumo: Programas que rodam em segundo plano, sem ninguém logado, e fazem o servidor funcionar. Quando "o sistema caiu" com o servidor ligado, quase sempre é um serviço que parou.
sinonimos: [serviço, service, daemon, services.msc, Get-Service, Restart-Service, sc.exe, systemctl, systemd, unit, serviço parado, serviço não inicia, tipo de inicialização, automático, atraso na inicialização, recuperação de serviço, conta de serviço, porta escutando, netstat, ss]
tags: [servidores, windows, linux, troubleshooting]
relacionados: [servidor, windows-server, linux-servidor, logs-do-sistema, tcp-udp-portas, servidor-fora-do-ar]
---

## O que é?

**Serviço** é um programa que roda **em segundo plano**, sem janela e sem precisar de ninguém logado. Ele sobe junto com o [[servidor]] e fica trabalhando: o banco de dados, o compartilhamento de arquivos, o DNS, o agente do Zabbix, o spooler de impressão. No Linux, serviço também é chamado de **daemon** (por isso tanto nome termina em "d": `sshd`, `httpd`).

Cada serviço tem algumas configurações que importam:

| Configuração | Opções | O que muda |
|---|---|---|
| **Tipo de inicialização** | Automático, Automático (atraso), Manual, Desativado | Se sobe sozinho quando o servidor liga |
| **Estado** | Em execução, Parado | Se está funcionando agora |
| **Conta** | Sistema Local, Serviço de Rede, uma conta de serviço | Com que permissões ele roda (e que senha pode expirar) |
| **Recuperação** | Reiniciar o serviço, nada | O que o Windows faz se ele cair |
| **Dependências** | Outros serviços | Quem precisa estar rodando antes |

> [!ANALOGIA]
> Pense nos **funcionários de um prédio comercial que trabalham de madrugada**: o vigia, o pessoal da limpeza, o operador do gerador. Ninguém vê, ninguém precisa chamar, mas sem eles o prédio não abre de manhã. O servidor ligado é o prédio aberto; os **serviços** são essa equipe. "O prédio está aberto, mas o elevador não funciona" é exatamente **"o servidor responde ping, mas o sistema não abre"**: o prédio está de pé, quem parou foi um funcionário.

```anatomia
titulo: Lendo o systemctl status de um serviço com problema
linhas:
  - "● [nome:nginx.service] - A high performance web server"
  - "     Loaded: loaded (/lib/systemd/system/nginx.service; [boot:enabled]; preset: enabled)"
  - "     Active: [estado:failed (Result: exit-code)] since [desde:Tue 2026-12-15 08:02:11 -03; 5min ago]"
  - "    Process: 1234 ExecStart=/usr/sbin/nginx [saida:(code=exited, status=1/FAILURE)]"
grupos:
  nome: 'Serviço | O nome técnico (a *unit*). É esse nome que vai nos comandos: `systemctl restart nginx`.'
  boot: Sobe no boot? | `enabled` liga sozinho com o servidor. `disabled` só se alguém mandar. Para mudar, `systemctl enable` ou `disable`.
  estado: Estado agora | `active (running)` está funcionando. `inactive (dead)` está parado. `failed` **tentou e deu erro**.
  desde: Desde quando | Compare com a hora em que os usuários reclamaram. Bate? Achou o culpado.
  saida: 'Como terminou | O código de saída diz só **que** deu erro. **Por que** deu erro está no log: `journalctl -u nginx -n 30`.'
rodape: No Windows, o equivalente é `Get-Service nome` (estado) e o Visualizador de Eventos (motivo).
```

## Como funciona?

O serviço sobe, abre uma **porta** ([[tcp-udp-portas]]) e fica escutando. Se ele para, a porta fecha: o servidor continua respondendo **ping**, mas quem tenta usar o sistema recebe **conexão recusada**. É a diferença entre "servidor fora do ar" e "serviço fora do ar".

```cena
titulo: Servidor no ar, serviço parado
equipamentos:
  - id: pc
    tipo: pc
    nome: PC com o ERP
    linhas: [192.168.1.20]
    pos: [0, 0]
  - id: nb
    tipo: notebook
    nome: Você (suporte)
    pos: [0, 1]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0.5]
  - id: srv
    tipo: servidor
    nome: SRV-ERP01
    linhas: [192.168.1.13, SQL Server rodando]
    pos: [2.5, 0.5]
cabos: [pc - sw, nb - sw, sw - srv]
tabelas:
  - id: svc
    titulo: Serviços do SRV-ERP01
    colunas: [Serviço, Porta, Estado]
passos:
  - texto: Normal. O serviço do banco de dados está rodando e escutando a porta 1433. O ERP do PC conversa com ele o dia inteiro.
    envia: pc > sw > srv
    rotulo: Consulta SQL
    campos:
      Porta destino: 1433
    tabelas:
      svc:
        - [MSSQLSERVER, 1433, Em execução]
        - [TermService (RDP), 3389, Em execução]
  - texto: "08:02: o disco de log encheu e o serviço do SQL **parou**. A porta 1433 fecha. O Windows e o resto continuam no ar."
    destaque: [srv]
    atualiza:
      srv: [192.168.1.13, SQL Server parado]
    tabelas:
      svc:
        - [MSSQLSERVER, "-", Parado]
        - [TermService (RDP), 3389, Em execução]
  - texto: "O ERP tenta conectar e recebe **conexão recusada**. Para o usuário: \"o sistema caiu\"."
    envia: pc > sw > srv
    rotulo: Consulta SQL
    tipo: erro
    bloqueado: true
  - texto: "Você testa: o **ping responde** (o servidor está ligado), mas `Test-NetConnection 192.168.1.13 -Port 1433` dá **False**. Conclusão: é o serviço, não o servidor."
    envia: nb > sw > srv
    rotulo: "Ping ok, porta 1433 não"
    campos:
      Ping: responde
      Porta 1433: fechada
  - texto: "Pelo RDP, você lê o motivo no [[logs-do-sistema]], libera espaço e inicia o serviço: `Start-Service MSSQLSERVER`. A porta abre de novo e o ERP volta."
    envia: pc > sw > srv
    rotulo: Consulta SQL
    tipo: resposta
    atualiza:
      srv: [192.168.1.13, SQL Server rodando]
    tabelas:
      svc:
        - [MSSQLSERVER, 1433, Em execução]
        - [TermService (RDP), 3389, Em execução]
```

## Como age nos equipamentos?

- **No [[zabbix]]**: os modelos de Windows e Linux descobrem os serviços automáticos e alertam quando um deles para ("Service X is not running"). Também dá para monitorar a **porta** (`net.tcp.service`), que pega o caso do serviço "rodando" mas travado.
- **No [[firewall]]**: a regra precisa liberar a porta do serviço. Serviço rodando com porta bloqueada dá o mesmo sintoma de serviço parado; o `Test-NetConnection` de dentro e de fora do servidor separa os dois casos.
- **Na recuperação do Windows** (aba **Recuperação** no `services.msc`): "Reiniciar o serviço" na primeira e segunda falha resolve quedas raras sozinho. Não esconda um problema que se repete: investigue o log.

## Na prática

```powershell
# Windows: estado de um serviço e de todos os automáticos que estão parados
Get-Service -Name MSSQLSERVER
Get-CimInstance Win32_Service -Filter "StartMode='Auto' AND State<>'Running'" | Select-Object Name, DisplayName, State

# Iniciar, parar, reiniciar (PowerShell como administrador)
Start-Service MSSQLSERVER
Restart-Service Spooler

# Em outro servidor, sem RDP
Get-Service -ComputerName SRV-ERP01 -Name MSSQLSERVER

# Detalhes: conta, tipo de inicialização, PID
Get-CimInstance Win32_Service -Filter "Name='MSSQLSERVER'" | Select-Object Name, State, StartMode, StartName, ProcessId

# Quem está escutando a porta 1433
Get-NetTCPConnection -LocalPort 1433 -State Listen
netstat -ano | findstr :1433
```

```bash
# Linux
systemctl status nginx
sudo systemctl restart nginx
sudo systemctl enable --now zabbix-agent2   # liga agora e no boot
systemctl --failed                          # todos os serviços com erro
sudo ss -tlnp | grep :80                    # quem escuta a porta 80
journalctl -u nginx -n 50                   # por que ele parou
```

> [!SITUACAO]
> **"O sistema não abre para ninguém, mas o servidor está ligado."**
>
> 1. `ping 192.168.1.13` responde → o servidor está no ar.
> 2. `Test-NetConnection 192.168.1.13 -Port 1433` → **TcpTestSucceeded: False**. A porta do serviço está fechada.
> 3. No servidor, `Get-Service MSSQLSERVER` → **Stopped**.
> 4. **Antes de iniciar, leia o motivo**: Visualizador de Eventos, log do **Sistema**, eventos **7034** (o serviço terminou inesperadamente) ou **7000** (não conseguiu iniciar). Ver [[logs-do-sistema]].
> 5. Causas comuns: **disco cheio** ([[disco-cheio-servidor]]), **senha da conta do serviço expirou ou foi trocada**, atualização que pediu reinício, falta de memória.
> 6. Corrija a causa, `Start-Service MSSQLSERVER`, teste a porta de novo e peça para um usuário confirmar.
>
> Reiniciar sem ler o log resolve hoje e o problema volta amanhã.

Clique nas respostas para seguir o mesmo raciocínio num serviço parado:

```fluxo
titulo: O serviço parou. E agora?
nos:
  porta:
    pergunta: O servidor responde ao ping, mas a porta do serviço está fechada?
    icone: servidor
    dica: '`ping 192.168.1.13` e `Test-NetConnection 192.168.1.13 -Port 1433`'
    opcoes:
      - Sim, ping ok e porta fechada -> log
      - Nem o ping responde -> fora
  fora:
    fim: 'Então não é só o serviço: o servidor inteiro está fora. Siga [[servidor-fora-do-ar]].'
    tipo: alerta
    icone: servidor
  log:
    pergunta: 'Antes de iniciar: o que o log diz? (eventos 7034 / 7000, ou `journalctl -u`)'
    icone: monitor
    opcoes:
      - Disco cheio / sem espaço -> disco
      - Erro 1069 (falha de logon) -> senha
      - Porta já em uso -> ocupada
      - Erro na configuração (Linux) -> config
      - Nada claro, só parou -> iniciar
  disco:
    fim: 'Libere espaço primeiro ([[disco-cheio-servidor]]). Iniciar com o disco cheio só faz o serviço cair de novo.'
    tipo: alerta
    icone: disco
  senha:
    fim: 'A senha da **conta do serviço** mudou ou expirou. Atualize na aba **Fazer logon** do serviço e inicie. Para não repetir, use uma conta gerenciada (gMSA).'
    tipo: ok
    icone: pessoa
  ocupada:
    fim: 'Outro programa pegou a porta. `netstat -ano | findstr :1433` (ou `ss -tlnp`) mostra o PID: descubra o que é antes de encerrar.'
    tipo: info
    icone: servidor
  config:
    fim: 'Alguém mexeu no arquivo de configuração. Teste a sintaxe (`nginx -t`, por exemplo), corrija ou volte o backup (`.bak`) e reinicie. Ver [[linux-servidor]].'
    tipo: info
    icone: servidor
  iniciar:
    fim: 'Inicie (`Start-Service` ou `systemctl start`), teste a porta de novo e peça para um usuário confirmar. Se cair de novo, colete o log e abra chamado com o fornecedor.'
    tipo: ok
    icone: servidor
```

## Problemas comuns

- **Serviço não inicia: "logon failure"** (erro 1069): a senha da conta do serviço mudou ou expirou. Atualize na aba **Fazer logon** do serviço. Melhor ainda: conta de serviço gerenciada (gMSA), que troca a senha sozinha.
- **Serviço automático parado depois de reiniciar o servidor**: dependia de algo que subiu atrasado (rede, outro serviço). Use "Automático (Atraso na Inicialização)" ou configure a recuperação.
- **Serviço "em execução" mas não responde**: travado. Confira a porta e o log; às vezes só reiniciando o serviço.
- **Porta ocupada**: outro programa já usa a porta, e o serviço não consegue abrir. `netstat -ano` mostra o PID de quem está usando.
- **No Linux, mudou o arquivo e nada mudou**: faltou `sudo systemctl restart` (ou `reload`). Se você editou o próprio arquivo da unit, rode `sudo systemctl daemon-reload` antes.
