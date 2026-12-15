---
id: n5-diagnostico-de-cliente
titulo: Diagnóstico de um cliente novo
tipo: desafio
nivel: 5
ordem: 1
categoria: gestao
resumo: Olhar um ambiente que você nunca viu, classificar os riscos e decidir o que resolver na primeira semana.
relacionados: [diagnostico-cliente-novo, primeiros-socorros-cliente-novo, checklist-visita-tecnica, relatorio-de-diagnostico]
---

**O cenário:** um escritório de 15 pessoas acabou de fechar contrato de suporte. Servidor de 10 anos com Windows Server 2012 R2, backup semanal num HD que fica sempre ligado, Wi-Fi antigo com WEP, um link de internet só, nobreak com bateria fraca e um servidor que não volta sozinho depois de queda de luz.

```questao
tipo: ordem
pergunta: Coloque as etapas do diagnóstico na ordem.
itens:
  - Olhar as 10 áreas do ambiente
  - Dar uma gravidade para cada achado
  - Montar a matriz de riscos
  - Escolher as recomendações com critério
  - Organizar as recomendações em fases
  - Escrever o relatório e apresentar ao cliente
explicacao: Primeiro enxergar tudo, depois classificar, e só então recomendar. Quem pula direto para a solução costuma vender o que conhece, e não o que o cliente precisa. Ver [[diagnostico-cliente-novo]].
revisar: [diagnostico-cliente-novo]
```

```questao
tipo: associar
pergunta: Em que quadrante da matriz de riscos (probabilidade x impacto) entra cada risco?
pares:
  - [Ransomware levando o servidor e o backup juntos, Agir já]
  - [Vazamento de dados de clientes (LGPD), Planejar]
  - [Queda do único link de internet, Resolver rápido]
explicacao: Provável e grave é **agir já**. Grave e menos provável é **planejar**. Provável e de impacto menor é **resolver rápido**. Pouco provável e pouco grave fica em **acompanhar**. Ver [[diagnostico-cliente-novo]].
revisar: [diagnostico-cliente-novo]
```

```questao
tipo: multipla
pergunta: O que entra nos **primeiros socorros** (Fase 0, na primeira semana, quase sem custo)?
certas:
  - Configurar a BIOS do servidor para religar sozinho
  - Começar o rodízio de HDs, com uma cópia fora do escritório
  - Desligar o Wi-Fi com WEP
erradas:
  - Trocar o servidor por um novo
  - Migrar tudo para o Microsoft 365
explicacao: A Fase 0 corta os riscos de "agir já" sem esperar aprovação de compra. Trocar servidor e migrar para a nuvem são projeto, com orçamento e cronograma. Ver [[primeiros-socorros-cliente-novo]].
revisar: [primeiros-socorros-cliente-novo]
```

```questao
tipo: escolha
pergunta: Por que um servidor com Windows Server 2012 R2 é um achado grave?
certa: Está sem suporte e não recebe mais correções de segurança
erradas:
  - Porque é lento
  - Porque não aceita mais de 10 usuários
  - Porque não roda o Office
explicacao: O suporte normal acabou em outubro de 2023 e as atualizações estendidas pagas (ESU) acabaram em outubro de 2026. Toda falha nova descoberta fica aberta para sempre. Ver [[diagnostico-cliente-novo]].
revisar: [diagnostico-cliente-novo]
```

```questao
tipo: escolha
pergunta: |
  Você vai propor um gateway com **1 WAN + 4 LAN**. O segundo link entra numa porta LAN configurada como WAN2. Nas portas LAN ficam: WAN2, switch, access point 1 e access point 2 (com injetores PoE). O que você anota no relatório?
certa: Não sobra nenhuma porta livre; um switch PoE no futuro resolve isso e ainda dispensa os injetores
erradas:
  - Sobra uma porta, porque a WAN2 não conta
  - Sobram duas portas
  - Dá para ligar mais equipamentos direto no modem
explicacao: Conte as portas do gateway **antes** de fechar a proposta. Esse tipo de detalhe vira surpresa no dia da instalação. Ver [[failover-de-internet]].
revisar: [failover-de-internet]
```

```questao
tipo: escolha
pergunta: No relatório, como apresentar o preço de um equipamento?
certa: Com a fonte, a data da pesquisa e, se for importado, o câmbio usado (ou marcado como estimativa)
erradas:
  - Só o valor, arredondado para cima
  - O menor preço que achar, sem dizer onde
  - "Sem preço: o cliente pesquisa depois"
explicacao: Preço muda toda semana. Com fonte e data, o cliente entende de onde veio o número e você não fica preso a ele. Ver [[relatorio-de-diagnostico]].
revisar: [relatorio-de-diagnostico]
```

```questao
tipo: escolha
pergunta: O que precisa ser confirmado **antes** de recomendar aposentar o servidor e ir para a nuvem?
certa: Se há algum sistema instalado no servidor com banco de dados local, e se ele tem versão em nuvem
erradas:
  - A cor do rack
  - A marca dos PCs
  - Quantas impressoras existem
explicacao: Um sistema jurídico ou contábil com banco local (SQL Server, Firebird) muda o plano. Sem versão em nuvem, o caminho é híbrido. É um dos itens da [[checklist-visita-tecnica]].
revisar: [checklist-visita-tecnica]
```
