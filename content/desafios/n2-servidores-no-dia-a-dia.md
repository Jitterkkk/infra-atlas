---
id: n2-servidores-no-dia-a-dia
titulo: Servidores no dia a dia
tipo: desafio
nivel: 2
ordem: 4
categoria: servidores
resumo: 'Os chamados de servidor que mais aparecem: serviço parado, acesso negado, RDP lotado, reinício de madrugada e disco cheio.'
relacionados: [servidor, servicos-do-sistema, logs-do-sistema, servidor-de-arquivos, windows-server, linux-servidor, disco-cheio-servidor]
---

O servidor raramente "cai" inteiro. Quase sempre é um serviço, uma permissão ou um disco. Estas perguntas treinam o olhar para separar uma coisa da outra.

```questao
tipo: associar
pergunta: Ligue cada função de servidor à porta em que ela atende.
pares:
  - [DNS, "53"]
  - [Compartilhamento de arquivos (SMB), "445"]
  - [Acesso remoto ao Windows (RDP), "3389"]
  - [Acesso remoto ao Linux (SSH), "22"]
  - [Banco de dados SQL Server, "1433"]
explicacao: Cada serviço escuta numa porta. Saber a porta permite testar o serviço de longe com `Test-NetConnection <ip> -Port <porta>`, sem nem entrar no servidor. A tabela completa está em [[servidor]] e em [[tcp-udp-portas]].
revisar: [servidor, tcp-udp-portas]
```

```questao
tipo: escolha
pergunta: Ninguém consegue abrir o sistema. De um PC da rede, você roda estes testes no servidor do banco. O que está acontecendo?
linguagem: powershell
saida: |
  PS C:\> ping 192.168.1.13
  Resposta de 192.168.1.13: bytes=32 tempo<1ms TTL=128
  Resposta de 192.168.1.13: bytes=32 tempo<1ms TTL=128

  PS C:\> Test-NetConnection 192.168.1.13 -Port 1433
  ComputerName     : 192.168.1.13
  RemoteAddress    : 192.168.1.13
  RemotePort       : 1433
  TcpTestSucceeded : False
certa: O servidor está no ar, mas o serviço do banco de dados parou
erradas:
  - O servidor está desligado
  - O cabo de rede do servidor está solto
  - O DNS do servidor está errado
explicacao: O ping responde, então o servidor está ligado e na rede. A porta 1433 fechada mostra que **o serviço** do SQL Server não está escutando. O próximo passo é ver no log por que ele parou (eventos 7034 e 7000) antes de iniciar de novo. Ver [[servicos-do-sistema]] e [[servidor-fora-do-ar]].
revisar: [servicos-do-sistema, servidor-fora-do-ar]
```

```questao
tipo: escolha
pergunta: 'O cliente diz que o servidor "reiniciou sozinho" às 3h. No log Sistema, no horário, há um evento 1074 citando o TrustedInstaller. O que aconteceu?'
certa: O Windows Update reiniciou o servidor para terminar de instalar atualizações
erradas:
  - Faltou energia e o servidor desligou
  - O servidor deu tela azul
  - Alguém segurou o botão de ligar
explicacao: O evento **1074** é um reinício **pedido**, e a mensagem diz quem pediu. TrustedInstaller é o instalador de atualizações do Windows. Queda de energia deixaria os eventos **41** e **6008** sem 1074; tela azul deixaria o **1001**. Ver [[logs-do-sistema]] e ajuste a política em [[atualizacoes-de-servidor]].
revisar: [logs-do-sistema, atualizacoes-de-servidor]
```

```questao
tipo: escolha
pergunta: Você colocou a Ana no grupo GG-Financeiro, que libera a pasta do financeiro. Ela tenta de novo, sem sair do Windows, e continua com acesso negado. O que falta?
certa: Ela fazer logoff e logon para o grupo novo entrar na sessão dela
erradas:
  - Reiniciar o servidor de arquivos
  - Dar permissão direto para o usuário dela na pasta
  - Esperar 24 horas
explicacao: 'Os grupos de um usuário são lidos **no logon**. Até sair e entrar de novo, a sessão dela continua com a lista antiga (`whoami /groups` mostra). Dar permissão direto para o usuário funciona, mas bagunça as permissões: a regra é sempre por grupo. Ver [[servidor-de-arquivos]].'
revisar: [servidor-de-arquivos]
```

```questao
tipo: escolha
pergunta: Ao entrar por RDP num Windows Server, aparece esta mensagem. Qual a melhor saída?
saida: |
  O número de conexões a este computador está limitado e todas as
  conexões estão em uso no momento. Tente se conectar mais tarde ou
  entre em contato com o administrador do sistema.
certa: Ver as sessões com query user e encerrar uma desconectada (abandonada) com logoff
erradas:
  - Reiniciar o servidor no meio do expediente
  - Desligar o firewall do servidor
  - Pedir ao cliente para comprar licenças de acesso remoto (RDS)
explicacao: Sem a função de Área de Trabalho Remota, o Windows Server aceita **2 sessões de administração**. Quase sempre uma delas é de alguém que fechou a janela sem sair. `query user /server:<servidor>` mostra as sessões (estado **Disc** = desconectada) e `logoff <id> /server:<servidor>` encerra. Ver [[windows-server]] e [[rdp]].
revisar: [windows-server, rdp]
```

```questao
tipo: escolha
pergunta: Alguém editou a configuração do site num servidor Linux e o site saiu do ar. Você vê isto. Qual o próximo passo?
linguagem: bash
saida: |
  $ systemctl status nginx
  × nginx.service - A high performance web server and a reverse proxy server
       Loaded: loaded (/lib/systemd/system/nginx.service; enabled; preset: enabled)
       Active: failed (Result: exit-code) since Tue 2026-12-15 09:12:03 -03; 2min ago
      Process: 1432 ExecStartPre=/usr/sbin/nginx -t -q -g daemon on; master_process on; (code=exited, status=1/FAILURE)
certa: Rodar sudo nginx -t e journalctl -u nginx para achar o erro na configuração, corrigir (ou voltar o backup) e iniciar
erradas:
  - Rodar systemctl enable nginx, porque o serviço está desativado no boot
  - Reiniciar o servidor inteiro
  - Nada, o serviço está rodando normalmente
explicacao: '**Active: failed** e o teste de configuração (`nginx -t`) com **status=1/FAILURE** mostram que o serviço não sobe por causa de erro no arquivo. Ele está `enabled` (liga no boot), então `enable` não muda nada. Leia o motivo, corrija ou restaure o `.bak` e só então `sudo systemctl start nginx`. Ver [[linux-servidor]] e [[servicos-do-sistema]].'
revisar: [linux-servidor, servicos-do-sistema]
```

```questao
tipo: multipla
pergunta: O disco C de um servidor Windows está com 2% livre. O que é seguro limpar para ganhar folga rápida?
certas:
  - 'O cache do Windows Update em C:\Windows\SoftwareDistribution\Download, com o serviço parado'
  - 'Temporários antigos em C:\Windows\Temp'
  - Os componentes antigos do Windows, com Dism /Online /Cleanup-Image /StartComponentCleanup
erradas:
  - 'Arquivos da pasta C:\Windows\WinSxS, apagando na mão'
  - O arquivo .ldf do banco SQL Server, que está enorme
  - O pagefile.sys
explicacao: 'Cache de atualizações e temporários são descartáveis. O WinSxS só pode diminuir pelo `Dism`: apagar na mão quebra o Windows. O `.ldf` é o log de transações do banco, e apagar derruba o sistema (é assunto do fornecedor ou do DBA). Ver [[disco-cheio-servidor]].'
revisar: [disco-cheio-servidor]
```

```questao
tipo: digitar
pergunta: No Linux, qual comando lista de uma vez todos os serviços que falharam?
respostas: [systemctl --failed, sudo systemctl --failed, systemctl list-units --failed, systemctl list-units --state=failed]
dica: systemctl e um parâmetro
explicacao: '`systemctl --failed` mostra todas as unidades em estado de falha. Depois, `journalctl -u <servico> -n 50` conta o motivo de cada uma. No Windows, o equivalente é procurar os automáticos parados com `Get-CimInstance Win32_Service`. Ver [[servicos-do-sistema]].'
revisar: [servicos-do-sistema]
```
