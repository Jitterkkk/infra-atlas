---
id: n2-lendo-saidas
titulo: Lendo a saída dos comandos
tipo: desafio
nivel: 2
ordem: 2
categoria: redes
resumo: Você não digita nada. Lê a saída de ipconfig, ping, tracert, nslookup e arp e diz o que ela está contando.
relacionados: [dhcp, dns, ping-icmp, traceroute, arp, rdp, tcp-udp-portas]
---

Saber rodar o comando é metade do trabalho. A outra metade é olhar a saída e dizer, em uma frase, onde está o problema.

```questao
tipo: escolha
pergunta: O usuário diz que está sem internet. Você roda `ipconfig` e vê isto. Qual é o problema?
saida: |
  Adaptador Ethernet Ethernet:

     Sufixo DNS específico de conexão. . . . . . :
     Endereço IPv4 de Configuração Automática. . : 169.254.83.12
     Máscara de Sub-rede . . . . . . . . . . . . : 255.255.0.0
     Gateway Padrão. . . . . . . . . . . . . . . :
certa: O PC não recebeu IP do servidor DHCP
erradas:
  - O DNS está fora do ar
  - O site que ele quer abrir caiu
  - O link do provedor caiu
explicacao: Um IP `169.254.x.x` (APIPA) com o gateway vazio quer dizer que nenhum [[dhcp]] respondeu. Confira o cabo ou o Wi-Fi, a [[vlan]] da porta e se o servidor DHCP está no ar. Depois rode `ipconfig /renew`.
revisar: [dhcp]
```

```questao
tipo: escolha
pergunta: O usuário não abre nenhum site. O que esta saída mostra?
linguagem: powershell
saida: |
  C:\> ping 8.8.8.8
  Resposta de 8.8.8.8: bytes=32 tempo=14ms TTL=117
  Resposta de 8.8.8.8: bytes=32 tempo=13ms TTL=117

  C:\> ping google.com
  A solicitação ping não pôde encontrar o host google.com. Verifique o nome e tente novamente.
certa: A internet funciona; o problema é o DNS
erradas:
  - O cabo está desconectado
  - O gateway está fora do ar
  - O firewall bloqueia o ping
explicacao: Chegar ao `8.8.8.8` prova que a rede local, o [[gateway]] e a saída para a internet estão bons. O que falha é a tradução do nome. Teste `nslookup google.com 8.8.8.8`; se ele responder, o problema é o servidor [[dns]] configurado no PC.
revisar: [dns]
```

```questao
tipo: escolha
pergunta: Nenhum PC do escritório navega. O `tracert` de um deles mostra isto. Onde está o problema mais provável?
saida: |
  C:\> tracert -d 8.8.8.8

    1    <1 ms    <1 ms    <1 ms  192.168.1.1
    2     *        *        *     Esgotado o tempo limite do pedido.
    3     *        *        *     Esgotado o tempo limite do pedido.
    4     *        *        *     Esgotado o tempo limite do pedido.
certa: Do roteador para fora, no link do provedor, na rota padrão ou no NAT
erradas:
  - No cabo do PC
  - No DNS
  - No switch da sala
explicacao: O salto 1 (o [[gateway]] `192.168.1.1`) responde, então a rede local está boa. Depois dele nada responde, e isso acontece com todos os PCs. Entre no roteador e teste o ping de lá. Se o roteador também não navega, é o link. Se ele navega e a rede local não, é [[nat]] ou firewall.
revisar: [traceroute, diagnostico-sem-internet]
```

```questao
tipo: associar
pergunta: Ligue cada resposta do `ping` ao que ela quer dizer.
pares:
  - ["Esgotado o tempo limite do pedido", "Nada voltou: host desligado, sem rota ou ICMP bloqueado"]
  - ["Resposta de 192.168.1.1: Host de destino inacessível", O gateway avisou que não sabe chegar ao destino]
  - ["TTL expirado em trânsito", "O pacote rodou até o TTL zerar, típico de loop de roteamento"]
  - ["Resposta de 8.8.8.8: bytes=32 tempo=850ms", "Responde, mas com latência muito alta"]
explicacao: Repare em **quem** responde. Se é o gateway que diz "inacessível", a falha está na rota dele, não no destino. E "esgotado" não prova que o destino caiu, porque muito servidor bloqueia ICMP de propósito. Ver [[ping-icmp]].
revisar: [ping-icmp]
```

```questao
tipo: escolha
pergunta: O sistema interno parou de abrir pelo nome. Pela saída, qual é a causa mais provável?
saida: |
  C:\> nslookup sistema.empresa.local
  Servidor:  dns.google
  Address:  8.8.8.8

  *** dns.google não encontrou sistema.empresa.local: Non-existent domain
certa: O PC está usando um DNS público, que não conhece os nomes internos
erradas:
  - O servidor do sistema está desligado
  - O nome foi digitado errado no servidor
  - A porta 443 está bloqueada
explicacao: Quem respondeu foi o `8.8.8.8`, que não sabe nada de `empresa.local`. Nomes internos só existem no DNS interno, como o controlador de domínio do [[active-directory]]. Confira o DNS entregue pelo [[dhcp]] ou o que está fixo na placa.
revisar: [dns, active-directory]
```

```questao
tipo: multipla
pergunta: Veja a tabela ARP do PC `192.168.1.20`. Quais afirmações estão certas?
saida: |
  C:\> arp -a

  Interface: 192.168.1.20 --- 0x7
    Endereço IP           Endereço físico       Tipo
    192.168.1.1           d4-01-c3-5a-10-01     dinâmico
    192.168.1.10          3c-ec-ef-12-34-56     dinâmico
    192.168.1.50          00-1b-a9-4c-7d-21     dinâmico
    192.168.1.255         ff-ff-ff-ff-ff-ff     estático
certas:
  - O PC conversou há pouco com o gateway, o servidor e a impressora
  - "`ff-ff-ff-ff-ff-ff` é o MAC de broadcast, que vale para todos da rede"
  - Se a impressora for trocada por outra, o IP `.50` vai aparecer com outro MAC
erradas:
  - O PC está com IP duplicado
  - O servidor `.10` com certeza está ligado agora
explicacao: A tabela [[arp]] guarda os MACs dos vizinhos com quem o PC falou há pouco, e as entradas ficam um tempo em cache. Ela **não prova** que o aparelho está ligado neste segundo. Um IP que aparece com MAC diferente do esperado indica troca de aparelho ou conflito de IP.
revisar: [arp, endereco-mac]
```

```questao
tipo: escolha
pergunta: O usuário não consegue entrar no servidor pela área de trabalho remota. O que esta saída mostra?
linguagem: powershell
saida: |
  PS C:\> Test-NetConnection 192.168.1.10 -Port 3389
  AVISO: TCP connect to (192.168.1.10 : 3389) failed

  ComputerName           : 192.168.1.10
  RemoteAddress          : 192.168.1.10
  RemotePort             : 3389
  InterfaceAlias         : Ethernet
  SourceAddress          : 192.168.1.20
  PingSucceeded          : True
  TcpTestSucceeded       : False
certa: O servidor está ligado e na rede, mas nada atende na porta do RDP
erradas:
  - O servidor está desligado
  - O DNS não resolveu o nome do servidor
  - O cabo do usuário está com defeito
explicacao: "`PingSucceeded: True` mostra que o servidor responde na rede. `TcpTestSucceeded: False` mostra que nada atende na 3389: o serviço de [[rdp]] está parado, o acesso remoto está desligado no Windows ou o [[firewall]] do servidor está bloqueando."
revisar: [rdp, firewall]
```

```questao
tipo: escolha
pergunta: Na varredura da rede de um cliente novo, o `192.168.1.50` aparece assim. O que ele provavelmente é?
saida: |
  Nmap scan report for 192.168.1.50
  Host is up (0.0031s latency).

  PORT     STATE  SERVICE
  22/tcp   closed ssh
  80/tcp   open   http
  443/tcp  open   https
  445/tcp  closed microsoft-ds
  3389/tcp closed ms-wbt-server
  9100/tcp open   jetdirect
linguagem: texto
certa: Uma impressora de rede
erradas:
  - Um servidor Windows com pastas compartilhadas
  - Um roteador Wi-Fi
  - Um computador com acesso remoto ligado
explicacao: 'A **9100** é a porta de impressão direta (RAW/JetDirect): só impressora atende nela. As 80 e 443 são o painel web da própria impressora. Um Windows teria 445 (SMB) e, se o acesso remoto estiver ligado, 3389 (RDP). Ver [[tcp-udp-portas]].'
revisar: [tcp-udp-portas]
```
