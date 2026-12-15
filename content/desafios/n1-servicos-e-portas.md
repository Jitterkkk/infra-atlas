---
id: n1-servicos-e-portas
titulo: DHCP, DNS, portas e protocolos
tipo: desafio
nivel: 1
ordem: 2
categoria: redes
resumo: Os serviços que fazem a rede funcionar sozinha e as portas que aparecem em toda regra de firewall.
relacionados: [dhcp, dns, tcp-udp-portas, ping-icmp]
---

```questao
tipo: ordem
pergunta: Coloque na ordem as quatro mensagens que um PC troca com o servidor DHCP para pegar um IP.
itens:
  - "Discover: o PC procura um servidor DHCP na rede"
  - "Offer: o servidor oferece um IP livre"
  - "Request: o PC pede o IP que foi oferecido"
  - "Ack: o servidor confirma e o IP passa a valer"
explicacao: É o famoso **DORA**. O Discover vai em broadcast porque o PC ainda não sabe quem é o servidor (nem tem IP). Ver [[dhcp]].
revisar: [dhcp]
```

```questao
tipo: multipla
pergunta: O que um servidor DHCP normalmente entrega para o PC?
certas:
  - Endereço IP
  - Máscara de rede
  - Gateway padrão
  - Servidores DNS
erradas:
  - Endereço MAC da placa
  - Senha do Wi-Fi
explicacao: O [[dhcp]] entrega a configuração completa da rede, com tempo de validade (o *lease*). O MAC vem gravado na placa, e a senha do Wi-Fi é o usuário quem digita.
revisar: [dhcp]
```

```questao
tipo: escolha
pergunta: Para que serve o DNS?
certa: Traduzir nomes, como `google.com`, em endereços IP
erradas:
  - Distribuir endereços IP para os PCs
  - Proteger a rede contra ataques
  - Medir a velocidade da internet
explicacao: É a "lista telefônica" da rede. Sem [[dns]], o PC só chega aos lugares pelo IP. Por isso o sintoma clássico de DNS com problema é "pelo IP funciona, pelo nome não".
revisar: [dns]
```

```questao
tipo: associar
pergunta: Ligue cada porta ao serviço.
pares:
  - [22, SSH]
  - [53, DNS]
  - [443, HTTPS]
  - [3389, RDP (área de trabalho remota)]
  - [161, SNMP (monitoramento)]
explicacao: Essas portas aparecem em toda regra de [[firewall]] e em todo teste com `Test-NetConnection`. A tabela completa está em [[tcp-udp-portas]].
revisar: [tcp-udp-portas]
```

```questao
tipo: escolha
pergunta: Qual é a principal diferença entre TCP e UDP?
certa: O TCP confirma a entrega e reenvia o que se perde; o UDP manda sem confirmar
erradas:
  - O TCP é para a rede local e o UDP para a internet
  - O UDP é sempre mais seguro que o TCP
  - O TCP só funciona com IPv6
explicacao: Por isso web, SSH e RDP usam TCP (não pode faltar pedaço), e DNS, VoIP e SNMP usam UDP (rapidez importa mais que reenviar). Ver [[tcp-udp-portas]].
revisar: [tcp-udp-portas]
```

```questao
tipo: escolha
pergunta: Qual protocolo o `ping` usa?
certa: ICMP
erradas:
  - TCP na porta 80
  - UDP na porta 53
  - HTTP
explicacao: O [[ping-icmp]] usa ICMP, que nem tem porta. Por isso um servidor pode responder ao ping com o site fora do ar, ou bloquear o ping com o site funcionando.
revisar: [ping-icmp]
```

```questao
tipo: digitar
pergunta: Qual porta TCP o compartilhamento de arquivos do Windows (SMB, aquele `\\servidor\pasta`) usa?
respostas: [445]
dica: só o número
explicacao: A **445**. Ela nunca deve ficar aberta para a internet, porque é uma das portas favoritas de ataques e de [[ransomware]].
revisar: [tcp-udp-portas]
```
