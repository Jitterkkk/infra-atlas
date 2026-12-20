---
id: n1-equipamentos
titulo: Equipamentos e infraestrutura física
tipo: desafio
nivel: 1
ordem: 3
categoria: equipamentos
resumo: Switch, roteador, Wi-Fi, cabo e nobreak. O que cada um faz e os limites que pegam iniciante.
relacionados: [switch, roteador, modelo-osi, wi-fi, rack-e-cabeamento, nobreak]
---

```questao
tipo: escolha
pergunta: Qual é a diferença entre switch e roteador?
certa: O switch liga aparelhos da mesma rede; o roteador liga redes diferentes, como a rede local e a internet
erradas:
  - O switch é sem fio e o roteador é com fio
  - O roteador liga os PCs da sala e o switch leva para a internet
  - Não tem diferença; são nomes do mesmo aparelho
explicacao: O [[switch]] trabalha com MAC dentro da rede local (camada 2). O [[roteador]] trabalha com IP e decide para qual rede mandar cada pacote (camada 3).
revisar: [switch, roteador]
```

```questao
tipo: associar
pergunta: Ligue cada camada do modelo OSI ao exemplo dela.
pares:
  - [Camada 1 (física), Cabo e sinal elétrico]
  - [Camada 2 (enlace), Switch e endereço MAC]
  - [Camada 3 (rede), Roteador e endereço IP]
  - [Camada 4 (transporte), Portas TCP e UDP]
explicacao: Saber em que camada está o problema economiza tempo. Cabo solto é camada 1; VLAN errada, camada 2; rota ou gateway, camada 3; porta bloqueada, camada 4. Ver [[modelo-osi]].
revisar: [modelo-osi]
```

```questao
tipo: escolha
pergunta: Comparando as duas faixas do Wi-Fi, qual afirmação está certa?
certa: 2,4 GHz vai mais longe e atravessa melhor as paredes; 5 GHz é mais rápida e tem menos interferência
erradas:
  - 5 GHz alcança mais longe que 2,4 GHz
  - 2,4 GHz é sempre a mais rápida
  - As duas são iguais; só muda o nome da rede
explicacao: Frequência mais alta perde força mais rápido nas paredes, mas tem mais canais livres e mais velocidade. Por isso se prefere 5 GHz perto do AP e se deixa 2,4 GHz para aparelhos antigos e distantes. Ver [[wi-fi]].
revisar: [wi-fi]
```

```questao
tipo: escolha
pergunta: Qual é o comprimento máximo de um canal de cabo de rede (Cat5e ou Cat6) entre o switch e o PC?
certa: 100 metros
erradas: [30 metros, 250 metros, 1 quilômetro]
explicacao: São 100 m no total, sendo até 90 m de cabo fixo (da tomada até o patch panel) e 10 m de patch cords. Passou disso, coloque um switch no meio ou use fibra. Ver [[rack-e-cabeamento]].
revisar: [rack-e-cabeamento]
```

```questao
tipo: multipla
pergunta: O que um nobreak faz?
certas:
  - Mantém os equipamentos ligados por alguns minutos quando a energia cai
  - Segura picos e quedas rápidas de tensão
  - Pode avisar o servidor para desligar com segurança antes da bateria acabar
erradas:
  - Liga o servidor sozinho quando a energia volta
  - Aumenta a velocidade da internet
explicacao: Quem religa o servidor depois de uma queda é a **BIOS** (opção de religar quando a energia volta), não o [[nobreak]]. O nobreak dá tempo e, com o software certo, desliga tudo de forma organizada.
revisar: [nobreak]
```

```questao
tipo: escolha
pergunta: Um access point no teto não tem tomada por perto. Como ele costuma ser alimentado?
certa: "Por PoE: a energia vem pelo próprio cabo de rede, de um switch PoE ou de um injetor"
erradas:
  - Por bateria interna
  - Pelo próprio sinal do Wi-Fi
  - Por um cabo USB ligado a um PC
explicacao: Com PoE um cabo só leva dados e energia. O [[switch]] PoE tem um limite total de watts; sem ele, um injetor PoE alimenta um aparelho por vez. Ver [[wi-fi]].
revisar: [wi-fi, switch]
```

```questao
tipo: escolha
pergunta: A etiqueta do nobreak diz `1500 VA / 900 W`. Os equipamentos ligados nele somam 1000 W. O que acontece?
certa: "Não serve: o limite real é 900 W, e a carga passa disso"
erradas:
  - Serve, porque 1500 é maior que 1000
  - Serve, mas só por um minuto
  - Serve se dividir os equipamentos entre as tomadas do nobreak
explicacao: Compare sempre em **watts**. VA é a potência aparente; o W é o que o [[nobreak]] entrega de verdade. Deixe uma folga de 20% a 30% acima do consumo.
revisar: [nobreak]
```

```questao
tipo: escolha
pergunta: 'Numa visita, o cliente reclama: "quando falta luz, a internet cai na hora, mesmo com nobreak". O servidor e o switch estão no nobreak e não desligam. O que você verifica primeiro?'
certa: Se o roteador e a ONU/modem estão ligados no nobreak ou na régua da parede
erradas:
  - Se a bateria do nobreak está velha
  - Se o provedor tem gerador na central
  - Se o roteador tem a função de failover ligada
explicacao: O servidor e o switch ficam de pé, então o nobreak e a bateria estão funcionando. Se a internet some **na hora**, o roteador ou a ONU estão fora dele, na tomada da parede. Siga cada cabo de força até a tomada. Ver [[nobreak]] e [[checklist-visita-tecnica]].
revisar: [nobreak, checklist-visita-tecnica]
```
