---
id: {{id}}
titulo: {{titulo}}
tipo: desafio
nivel: {{nivel}}
categoria: {{categoria}}
resumo: Uma frase dizendo o que este desafio cobra.
relacionados: []
---

Texto opcional que aparece antes de começar (contexto, cenário do cliente).

Cada questão é um bloco questao com YAML. Tipos: escolha, multipla, ordem, digitar, associar.
Toda questão tem pergunta, explicacao (aparece depois de responder) e revisar (ids das páginas).
Apague os exemplos abaixo e escreva as suas. Mínimo de 4 questões.

```questao
tipo: escolha
pergunta: O PC recebeu o IP `169.254.10.5`. O que isso indica?
certa: Ele não conseguiu falar com o servidor DHCP
erradas:
  - O IP está em conflito com outro aparelho
  - O DNS está fora do ar
  - O cabo está negociando em 100 Mbps
explicacao: A faixa `169.254.0.0/16` (APIPA) é o IP que o Windows dá a si mesmo quando nenhum [[dhcp]] responde.
revisar: [dhcp]
```

```questao
tipo: multipla
pergunta: Quais destes endereços são privados?
certas: [10.0.0.5, 172.16.4.1, 192.168.1.20]
erradas: [8.8.8.8, 203.0.113.10]
explicacao: As faixas privadas são `10.0.0.0/8`, `172.16.0.0/12` e `192.168.0.0/16`.
revisar: [endereco-ip]
```

```questao
tipo: ordem
pergunta: Coloque o processo do DHCP na ordem.
itens:
  - Discover
  - Offer
  - Request
  - Ack
explicacao: DORA. O cliente procura, o servidor oferece, o cliente pede e o servidor confirma.
revisar: [dhcp]
```

```questao
tipo: digitar
pergunta: Qual comando do Windows mostra o IP, o gateway, o DNS e o MAC de todas as placas?
respostas: [ipconfig /all]
dica: comando + parâmetro
explicacao: O `ipconfig` sozinho não mostra DNS nem MAC; o `/all` mostra tudo.
revisar: [comandos-de-rede]
```

```questao
tipo: associar
pergunta: Ligue cada porta ao serviço.
pares:
  - [22, SSH]
  - [53, DNS]
  - [3389, RDP]
explicacao: Decore as portas mais comuns; elas aparecem em toda regra de firewall.
revisar: [tcp-udp-portas]
```
