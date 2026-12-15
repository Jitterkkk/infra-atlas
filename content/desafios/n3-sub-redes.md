---
id: n3-sub-redes
titulo: Sub-redes e máscaras
tipo: desafio
nivel: 3
ordem: 1
categoria: redes
resumo: Contas de sub-rede sem calculadora online. Rede, broadcast, quantos hosts cabem e quem fala com quem.
relacionados: [mascara-de-rede, endereco-ip, gateway]
---

Pegue papel e caneta. Dica: num `/26` os blocos andam de 64 em 64; num `/27`, de 32 em 32; num `/28`, de 16 em 16.

```questao
tipo: digitar
pergunta: Quantos endereços **utilizáveis por aparelhos** tem uma rede `/26`?
respostas: [62]
dica: só o número
explicacao: O `/26` deixa 6 bits para os aparelhos, ou seja 2⁶ = 64 endereços. Tire o endereço da rede e o de broadcast e sobram **62**. Ver [[mascara-de-rede]].
revisar: [mascara-de-rede]
```

```questao
tipo: digitar
pergunta: Qual é o endereço de **broadcast** da rede onde está `192.168.1.20/26`?
respostas: [192.168.1.63]
explicacao: Os blocos de um `/26` começam em .0, .64, .128 e .192. O `.20` cai no bloco de .0 a .63, então a rede é `192.168.1.0` e o broadcast é o último do bloco, `192.168.1.63`.
revisar: [mascara-de-rede]
```

```questao
tipo: digitar
pergunta: Escreva a máscara `/27` em decimal.
respostas: [255.255.255.224]
explicacao: São 27 bits ligados, ou seja 24 (três vezes 255) mais 3 bits no último octeto. Esses 3 bits valem 128 + 64 + 32 = **224**.
revisar: [mascara-de-rede]
```

```questao
tipo: escolha
pergunta: Os PCs `192.168.1.20/26` e `192.168.1.70/26` conseguem se falar direto, sem passar pelo roteador?
certa: Não, porque estão em redes diferentes (.0/26 e .64/26)
erradas:
  - Sim, porque os dois começam com 192.168.1
  - Sim, porque a máscara é a mesma
  - Só se estiverem no mesmo switch
explicacao: Com `/26`, o `.20` está na rede `.0` (de .0 a .63) e o `.70` na rede `.64` (de .64 a .127). Para se falarem, o tráfego precisa passar pelo [[gateway]]. Estar no mesmo switch não muda nada; quem manda é a máscara.
revisar: [mascara-de-rede, gateway]
```

```questao
tipo: escolha
pergunta: Você precisa de uma rede para 25 câmeras e quer gastar o mínimo de endereços. Qual prefixo usa?
certa: /27 (30 endereços utilizáveis)
erradas:
  - /28 (14 endereços utilizáveis)
  - /24 (254 endereços utilizáveis)
  - /30 (2 endereços utilizáveis)
explicacao: O `/28` não comporta 25. O `/27` comporta 30, o menor que serve. O `/24` também serve, mas desperdiça; na prática muita gente usa `/24` por simplicidade, quando sobra espaço.
revisar: [mascara-de-rede]
```

```questao
tipo: multipla
pergunta: Na rede `192.168.10.0/24`, quais destes podem ser o IP de um aparelho?
certas: [192.168.10.1, 192.168.10.128, 192.168.10.254]
erradas: [192.168.10.0, 192.168.10.255, 192.168.10.256]
explicacao: O `.0` é o endereço da rede, o `.255` é o broadcast e o `.256` nem existe, porque cada octeto vai de 0 a 255. Ver [[endereco-ip]].
revisar: [endereco-ip, mascara-de-rede]
```

```questao
tipo: digitar
pergunta: Quantas sub-redes `/26` cabem dentro de uma `/24`?
respostas: [4]
dica: só o número
explicacao: Cada `/26` tem 64 endereços, e 256 / 64 = **4** (começando em .0, .64, .128 e .192). Cada bit a mais na máscara divide a rede em duas.
revisar: [mascara-de-rede]
```
