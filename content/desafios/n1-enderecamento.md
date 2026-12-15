---
id: n1-enderecamento
titulo: IP, máscara, gateway e MAC
tipo: desafio
nivel: 1
ordem: 1
categoria: redes
resumo: O endereço de cada aparelho, até onde vai a rede dele e por onde ele sai para o resto do mundo.
relacionados: [endereco-ip, mascara-de-rede, gateway, endereco-mac, arp]
---

```questao
tipo: escolha
pergunta: Qual é a função do **gateway** configurado no PC?
certa: Ser a porta de saída para qualquer endereço fora da rede local
erradas:
  - Traduzir nomes como google.com em endereços IP
  - Entregar um IP automaticamente para o PC
  - Ligar os PCs da mesma sala entre si
explicacao: Quando o destino está fora da rede (quem decide isso é a máscara), o PC entrega o pacote ao [[gateway]], que normalmente é o [[roteador]]. Traduzir nomes é trabalho do [[dns]], dar IP é do [[dhcp]] e ligar os PCs da sala é do [[switch]].
revisar: [gateway]
```

```questao
tipo: multipla
pergunta: Quais destes endereços são **privados** (não andam pela internet)?
certas: [10.0.0.5, 172.16.4.1, 192.168.1.20]
erradas: [8.8.8.8, 172.32.0.1, 203.0.113.10]
explicacao: As faixas privadas são `10.0.0.0/8`, `172.16.0.0/12` (de 172.16 até **172.31**) e `192.168.0.0/16`. O `172.32.0.1` parece privado, mas está fora da faixa 172.16 a 172.31.
revisar: [endereco-ip]
```

```questao
tipo: digitar
pergunta: O PC tem IP `192.168.1.20` com máscara `255.255.255.0`. Qual é o **endereço da rede** dele?
respostas: [192.168.1.0, 192.168.1.0/24]
dica: quatro números separados por ponto
explicacao: Com máscara `255.255.255.0` (`/24`), os três primeiros números são a rede e o último é o aparelho. Zerando a parte do aparelho, sobra a rede `192.168.1.0`.
revisar: [mascara-de-rede]
```

```questao
tipo: escolha
pergunta: A máscara `255.255.255.0` é o mesmo que qual prefixo?
certa: "/24"
erradas: ["/8", "/16", "/32"]
explicacao: Cada `255` são 8 bits ligados. Três vezes 255 dá 24 bits, então `/24`. A `/16` seria `255.255.0.0` e a `/32` é um endereço só.
revisar: [mascara-de-rede]
```

```questao
tipo: escolha
pergunta: Um pacote sai do PC, passa pelo roteador e chega a um servidor na internet. O que é **remontado a cada salto** do caminho?
certa: Os endereços MAC de origem e de destino
erradas:
  - O IP de destino
  - O nome do site
  - A máscara de rede do PC
explicacao: O IP de destino é o mesmo de ponta a ponta. Já o [[endereco-mac]] só vale dentro de cada rede local, então a cada salto o quadro é montado de novo com o MAC do próximo equipamento (descoberto pelo [[arp]]).
revisar: [endereco-mac, arp]
```

```questao
tipo: associar
pergunta: Ligue cada peça da rede à função dela.
pares:
  - [Gateway, Porta de saída da rede local]
  - [DNS, Traduz nome em endereço IP]
  - [DHCP, Entrega IP automaticamente]
  - [ARP, Descobre o MAC a partir do IP]
explicacao: São as quatro peças que fazem um PC navegar sem ninguém configurar nada na mão. O [[dhcp]] entrega a configuração, o [[dns]] traduz o nome, o [[arp]] acha o MAC do vizinho e o [[gateway]] leva o pacote para fora.
revisar: [gateway, dns, dhcp, arp]
```

```questao
tipo: escolha
pergunta: O usuário imprime normalmente na impressora `192.168.1.50`, mas não abre nenhum site. Veja a configuração da placa dele. O que está errado?
saida: |
  Endereço IPv4. . . . . . . . . . : 192.168.1.20
  Máscara de Sub-rede . . . . . . : 255.255.255.0
  Gateway Padrão. . . . . . . . . : 192.168.2.1
certa: O gateway está fora da rede do PC
erradas:
  - A máscara deveria ser 255.255.0.0
  - O PC não pode estar na mesma rede da impressora
  - Falta configurar o MAC da placa
explicacao: O PC `192.168.1.20/24` só fala direto com quem é `192.168.1.x`. O gateway `192.168.2.1` está em outra rede, então o PC nem consegue chegar até ele. A impressora funciona porque está na mesma rede. O certo aqui seria `192.168.1.1`.
revisar: [gateway, mascara-de-rede]
```
