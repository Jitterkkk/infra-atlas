---
id: n4-monitoramento-e-links
titulo: Monitoramento e internet que não para
tipo: desafio
nivel: 4
ordem: 3
categoria: monitoramento
resumo: Zabbix, SNMP e dois links de internet. Saber antes do cliente ligar e não deixar uma fibra rompida parar o escritório.
relacionados: [zabbix, zabbix-proxy, zabbix-itens-e-triggers, snmp, failover-de-internet]
---

```questao
tipo: associar
pergunta: Ligue cada comunicação à porta dela.
pares:
  - [Zabbix agent (passivo), TCP 10050]
  - [Proxy ativo falando com o server, TCP 10051]
  - [SNMP (consulta), UDP 161]
  - [SNMP trap, UDP 162]
explicacao: Quem pergunta ao agente vai na 10050; quem envia ao server ou ao proxy vai na 10051. No [[snmp]], o gerente pergunta na 161 e o equipamento avisa sozinho na 162. Ver [[zabbix]].
revisar: [zabbix, snmp]
```

```questao
tipo: escolha
pergunta: Por que o proxy **ativo** é o modo mais usado para monitorar clientes?
certa: Ele abre a conexão de dentro para fora, então o cliente não precisa abrir nenhuma porta para dentro
erradas:
  - Ele coleta mais rápido que o server
  - Ele dispensa o agente nos servidores
  - Ele funciona sem internet para sempre
explicacao: Basta liberar a saída TCP 10051 até o server. Se a internet cair, o [[zabbix-proxy]] guarda os dados por um tempo e envia quando voltar.
revisar: [zabbix-proxy]
```

```questao
tipo: escolha
pergunta: Um host aparece com o ícone ZBX vermelho no Zabbix. O que você verifica primeiro?
certa: Se o server ou o proxy alcança o agente na porta 10050 (serviço rodando, firewall e o parâmetro Server= do agente)
erradas:
  - Se o disco do host está cheio
  - Se o usuário trocou a senha
  - Se o DNS público está respondendo
explicacao: ZBX vermelho é falha de comunicação com o agente. Teste de onde sai a consulta com `Test-NetConnection <ip-do-host> -Port 10050` e confira se o IP do server ou do proxy está no `Server=` do agente. Ver [[zabbix]].
revisar: [zabbix]
```

```questao
tipo: escolha
pergunta: O failover checa o link principal pingando o próprio modem da operadora. A fibra rompe na rua e o failover não acontece. Por quê?
certa: O modem continua respondendo, porque está ligado na sala; o teste precisa pingar um IP lá na internet
erradas:
  - O failover só funciona com dois links da mesma operadora
  - O ping não funciona em fibra
  - Faltou reiniciar o roteador
explicacao: O modem é o primeiro salto e quase nunca é o que cai. O teste certo usa rota recursiva até um IP público (como `9.9.9.9`) que só é alcançado por aquele link. Ver [[failover-de-internet]].
revisar: [failover-de-internet]
```

```questao
tipo: escolha
pergunta: Para o segundo link valer a pena, como ele deve ser?
certa: De outra operadora e, se possível, chegando por outro caminho físico
erradas:
  - Da mesma operadora, para facilitar o suporte
  - Sempre mais rápido que o principal
  - Um rádio preso no mesmo poste da fibra
explicacao: Dois links da mesma operadora costumam cair juntos (mesmo cabo, mesma central). E um poste derrubado leva tudo o que passa nele. Ver [[failover-de-internet]].
revisar: [failover-de-internet]
```

```questao
tipo: escolha
pergunta: Nesta configuração de dois links, qual rota padrão o tráfego usa quando os dois estão funcionando?
linguagem: routeros
saida: |
  /ip route
  add dst-address=9.9.9.9 gateway=203.0.113.1 scope=10
  add dst-address=0.0.0.0/0 gateway=9.9.9.9 target-scope=11 check-gateway=ping distance=1
  add dst-address=208.67.222.222 gateway=198.51.100.1 scope=10
  add dst-address=0.0.0.0/0 gateway=208.67.222.222 target-scope=11 check-gateway=ping distance=2
certa: A que passa pelo 9.9.9.9 (link 1), porque tem a distance menor
erradas:
  - A do link 2, porque é a última da lista
  - As duas ao mesmo tempo, meio a meio
  - "Nenhuma: alguém precisa escolher na mão"
explicacao: Distance menor ganha. Se o ping até o `9.9.9.9` (que só passa pelo link 1) falhar, essa rota fica inativa e a de distance 2 assume sozinha. Isso é failover, não balanceamento. Ver [[failover-de-internet]].
revisar: [failover-de-internet, tabela-de-roteamento]
```

```questao
tipo: multipla
pergunta: O Zabbix não coleta nada por SNMP de um switch novo. O `snmpwalk` feito de dentro do proxy dá timeout. O que pode ser?
certas:
  - A community é diferente da que está configurada no Zabbix
  - O SNMP está desligado no switch
  - O switch só aceita SNMP vindo de outro IP (ACL)
erradas:
  - Falta instalar o agente do Zabbix no switch
  - A porta 10050 do switch está fechada
explicacao: Switch não roda agente do Zabbix; ele é monitorado por [[snmp]] na porta UDP 161. Teste sempre de onde a consulta sai (o proxy), com a mesma community e versão configuradas no host.
revisar: [snmp, zabbix]
```

```questao
tipo: escolha
pergunta: Um trigger de disco abre acima de 90% e fecha assim que o uso cai para 89%. Durante o backup ele abre e fecha o dia inteiro. O que resolve?
certa: Usar histerese, com uma expressão de recuperação que só fecha o alerta abaixo de 80%
erradas:
  - Aumentar o intervalo de coleta para 1 hora
  - Desativar o trigger durante o horário comercial
  - Trocar o disco do servidor
explicacao: A *recovery expression* deixa o alerta aberto até o valor cair de verdade, e acaba com o "pisca-pisca". Usar `avg()` ou `min()` num período também ajuda. Ver [[zabbix-itens-e-triggers]].
revisar: [zabbix-itens-e-triggers]
```
