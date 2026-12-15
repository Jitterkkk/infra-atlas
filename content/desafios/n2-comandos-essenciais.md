---
id: n2-comandos-essenciais
titulo: Os comandos de todo dia
tipo: desafio
nivel: 2
ordem: 1
categoria: redes
resumo: Os comandos que o suporte digita dezenas de vezes por dia, no Windows e no Linux.
relacionados: [comandos-de-rede, ping-icmp, traceroute, dns, arp]
---

```questao
tipo: digitar
pergunta: No Windows, qual comando mostra IP, máscara, gateway, DNS e MAC de todas as placas de rede?
respostas: [ipconfig /all, ipconfig/all]
dica: comando e parâmetro
explicacao: O `ipconfig` sozinho não mostra o DNS nem o MAC. O `/all` mostra tudo, inclusive se o IP veio do DHCP e até quando ele vale. Ver [[comandos-de-rede]].
revisar: [comandos-de-rede]
```

```questao
tipo: digitar
pergunta: O notebook mudou de rede e continua com o IP antigo. Qual comando pede um IP novo ao DHCP?
respostas: [ipconfig /renew, ipconfig/renew]
explicacao: O `ipconfig /renew` pede um IP novo. Se ele insistir no antigo, rode antes `ipconfig /release` para devolver o atual. Ver [[dhcp]].
revisar: [dhcp, comandos-de-rede]
```

```questao
tipo: digitar
pergunta: O site mudou de servidor, mas o PC insiste em ir para o IP antigo. Qual comando limpa o cache de DNS do Windows?
respostas: [ipconfig /flushdns, ipconfig/flushdns, Clear-DnsClientCache]
explicacao: O Windows guarda as respostas de [[dns]] por um tempo. O `ipconfig /flushdns` (ou `Clear-DnsClientCache` no PowerShell) apaga esse cache e força uma consulta nova.
revisar: [dns]
```

```questao
tipo: associar
pergunta: Ligue cada comando ao que ele faz.
pares:
  - ["`tracert -d 8.8.8.8`", Mostra cada salto até o destino]
  - ["`nslookup google.com`", Pergunta ao DNS o IP de um nome]
  - ["`arp -a`", Lista os MACs que o PC conhece na rede local]
  - ["`Test-NetConnection 192.168.1.10 -Port 3389`", Testa se uma porta TCP responde]
  - ["`ping 192.168.1.1`", Testa se o gateway responde]
explicacao: Com esses cinco você cobre quase todo diagnóstico de rede no Windows. Os equivalentes no Linux estão em [[comandos-de-rede]].
revisar: [comandos-de-rede, traceroute]
```

```questao
tipo: digitar
pergunta: No Linux, qual comando mostra os endereços IP das interfaces de rede?
respostas: [ip a, ip addr, ip address, ip addr show, ip a s, ip address show, ifconfig]
dica: duas letras e um parâmetro
explicacao: O `ip a` (abreviação de `ip address`) é o padrão atual. O `ifconfig` ainda existe em muitas máquinas, mas é antigo e nem vem instalado nas distribuições novas.
revisar: [comandos-de-rede]
```

```questao
tipo: escolha
pergunta: No `tracert -d 8.8.8.8`, para que serve o `-d`?
certa: Não tentar descobrir o nome de cada salto, o que deixa o teste bem mais rápido
erradas:
  - Mostrar o destino com mais detalhes
  - Testar só o DNS do caminho
  - Repetir o teste sem parar
explicacao: Sem o `-d`, o [[traceroute]] faz uma consulta de DNS reverso para cada salto, e cada uma que não responde demora segundos. Com `-d` sai só o IP, bem mais rápido.
revisar: [traceroute]
```

```questao
tipo: escolha
pergunta: Você quer deixar um ping rodando sem parar enquanto mexe no cabo, para ver a hora em que volta. Qual comando usa no Windows?
certa: "`ping -t 192.168.1.1`"
erradas:
  - "`ping -n 192.168.1.1`"
  - "`ping -a 192.168.1.1`"
  - "`ping -l 192.168.1.1`"
explicacao: O `-t` repete até você apertar `Ctrl+C`. O `-n 10` manda só 10 pacotes, o `-a` tenta mostrar o nome e o `-l` muda o tamanho do pacote. No Linux o ping já repete sozinho. Ver [[ping-icmp]].
revisar: [ping-icmp]
```
