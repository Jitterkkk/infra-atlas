---
id: n5-projeto-de-escritorio
titulo: Projeto de rede para um escritório
tipo: desafio
nivel: 5
ordem: 2
categoria: gestao
resumo: Desenhar a solução do tamanho certo. Custo em 5 anos, Wi-Fi, visitantes, energia, rack e como apresentar para quem decide.
relacionados: [relatorio-de-diagnostico, computacao-em-nuvem, microsoft-365, wi-fi, rede-de-visitantes, nobreak, rack-e-cabeamento]
---

**O cenário:** o mesmo escritório de 15 pessoas, 70 m², com orçamento apertado. O cliente quer um servidor que volte sozinho, internet que não pare, acesso remoto seguro, Wi-Fi que cubra tudo e uma rede para visitantes.

```questao
tipo: digitar
pergunta: Opção A, servidor novo, com **R$ 40.000** de entrada e **R$ 500 por mês**. Quanto custa no total em 5 anos (60 meses)? Digite só o número.
respostas: [70000, "70.000", "70000,00", "70.000,00", "R$ 70.000", "R$ 70000", "R$ 70.000,00", "R$70.000", "R$70000", "70 mil", "R$ 70 mil"]
dica: entrada + mensal × 60
explicacao: São 40.000 + 500 × 60 = 40.000 + 30.000 = **R$ 70.000**. Numa conta real, entram também as trocas de peça no meio do caminho. Ver [[relatorio-de-diagnostico]].
revisar: [relatorio-de-diagnostico]
```

```questao
tipo: escolha
pergunta: Opção B, nuvem, com **R$ 5.000** de entrada e **R$ 1.200 por mês**. Comparando com a opção A (R$ 70.000 em 5 anos), qual sai mais barata no total?
certa: A opção A, porque a B chega a R$ 77.000 em 5 anos
erradas:
  - A opção B, porque a entrada é muito menor
  - As duas custam igual
  - Não dá para comparar nuvem com servidor
explicacao: B = 5.000 + 1.200 × 60 = **R$ 77.000**. Entrada baixa não quer dizer mais barato. A decisão também pesa o que não aparece na conta, como quem cuida do hardware, o acesso de qualquer lugar e o risco de o servidor parar. Ver [[computacao-em-nuvem]].
revisar: [relatorio-de-diagnostico, computacao-em-nuvem]
```

```questao
tipo: escolha
pergunta: Onde instalar o access point num escritório de 70 m²?
certa: No teto, no centro da área onde as pessoas trabalham
erradas:
  - Dentro do rack, junto com o roteador
  - Num canto da sala, perto da janela
  - Embaixo da mesa da recepção
explicacao: O sinal sai do AP como um "guarda-chuva" para baixo e para os lados. No canto, metade dele vai para fora (e pode chegar ao estacionamento); dentro do rack, o metal abafa. Ver [[wi-fi]].
revisar: [wi-fi]
```

```questao
tipo: multipla
pergunta: O que a rede de visitantes precisa ter?
certas:
  - Uma rede (VLAN) separada da corporativa
  - Bloqueio no firewall para as redes internas
  - Isolamento entre os aparelhos conectados
erradas:
  - A mesma senha do Wi-Fi corporativo
  - Acesso à impressora, para facilitar
explicacao: Visitante só precisa de internet. Celular de terceiro é aparelho que você não controla. Ver [[rede-de-visitantes]].
revisar: [rede-de-visitantes]
```

```questao
tipo: escolha
pergunta: Qual nobreak escolher para o rack com servidor e equipamentos de rede?
certa: Um de onda senoidal pura, com folga de potência em watts
erradas:
  - O mais barato, de onda semi-senoidal
  - Qualquer um, desde que tenha 4 tomadas
  - Um estabilizador comum
explicacao: Fontes de servidor com PFC ativo podem desligar na hora em que o nobreak passa para a bateria se a onda for semi-senoidal. E estabilizador não segura nada quando a energia cai. Ver [[nobreak]].
revisar: [nobreak]
```

```questao
tipo: ordem
pergunta: Monte o rack de 12U, **de cima para baixo**.
itens:
  - Patch panel
  - Guia de cabos
  - Switch
  - Bandeja com gateway e modems
  - Nobreak
explicacao: Patch panel em cima, com o switch logo abaixo para os patch cords ficarem curtos. O que não tem orelha de rack vai em bandeja, e o nobreak, o mais pesado, fica embaixo. Sempre sobra espaço livre para crescer. Ver [[rack-e-cabeamento]].
revisar: [rack-e-cabeamento]
```

```questao
tipo: escolha
pergunta: O orçamento do cliente é apertado. Qual é o jeito certo de apresentar a proposta?
certa: Começar pelo que reduz o maior risco com o menor custo e mostrar as melhorias maiores como evolução opcional
erradas:
  - Propor o equipamento mais caro, para não ter problema depois
  - Propor só o mais barato de cada item
  - Não falar de preço até o cliente aprovar
explicacao: A matriz de riscos já diz a ordem. O que está em "agir já" vem primeiro e o resto vira fases. Mostrar o custo de um dia de escritório parado ajuda o cliente a decidir. Ver [[relatorio-de-diagnostico]].
revisar: [relatorio-de-diagnostico, diagnostico-cliente-novo]
```
