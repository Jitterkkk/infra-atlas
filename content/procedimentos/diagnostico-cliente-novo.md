---
id: diagnostico-cliente-novo
titulo: Diagnóstico de cliente novo
tipo: procedimento
categoria: gestao
nivel: intermediario
resumo: Roteiro para olhar o ambiente inteiro de um cliente que acabou de chegar, classificar os riscos e transformar tudo num plano de melhorias por fases.
sinonimos: [assessment, levantamento, onboarding de cliente, auditoria de TI, análise inicial, diagnóstico de TI, plano de melhorias, matriz de riscos, gravidade]
tags: [gestao, projeto, riscos, cliente-novo]
relacionados: [checklist-visita-tecnica, primeiros-socorros-cliente-novo, relatorio-de-diagnostico, backup, nobreak, ransomware, servidor, raid]
---

## Quando usar

- Em todo cliente contratual novo, mesmo quando o contrato não inclui melhorias. O diagnóstico mostra os riscos e vira uma proposta de projeto à parte.
- Ao assumir um ambiente que ninguém documentou.
- Na revisão anual de um cliente antigo.

> [!ANALOGIA]
> É a **vistoria do bombeiro**: o esforço vai para prevenir o incêndio, sem deixar de estar pronto para apagar um se acontecer. A vistoria não conserta nada no dia. Ela diz **o que pode pegar fogo primeiro**.

## Antes de começar

- **Combine o escopo**: o diagnóstico é análise, não execução. Separe o que cabe nas horas do contrato (ajustes pontuais) do que vira projeto.
- **Peça ao cliente**: fotos do rack ou armário e dos equipamentos, planta do local, lista de usuários e máquinas, contratos de internet, sistemas usados e quem é o responsável.
- **Anote os pedidos** da primeira reunião (o que mais incomoda). Eles entram como critério, ao lado dos riscos.
- **Acessos**: pegue os que conseguir (servidor, modem, roteador) e guarde as senhas no cofre, nunca em arquivo ou no relatório.

## Passo a passo

### 1. Olhe as 10 áreas

| Área | O que olhar | Sinal de alerta |
|---|---|---|
| **[[servidor|Servidor]]** | Idade, sistema e fim de suporte, o que ele concentra, discos e [[raid|RAID]] | Sistema sem atualização, hardware sem garantia, tudo num servidor só ([[active-directory]]) |
| **Backup** | Frequência, destino, se fica conectado, cópia fora, último teste | HD sempre ligado, semanal, nunca testado ([[backup]]) |
| **Energia** | Nobreak, idade da bateria, autonomia, religamento automático | Nobreak sem bateria, servidor religado à mão ([[nobreak]]) |
| **Wi-Fi** | Padrão, segurança, posição dos APs, cobertura, visitantes | WEP, AP no canto, sinal na rua ([[wi-fi]]) |
| **Internet e perímetro** | Quantos links, quem roteia, firewall, portas abertas | Um link só, modem da operadora fazendo tudo, RDP exposto ([[failover-de-internet]], [[firewall]]) |
| **Licenças** | Windows, Office e sistemas regularizados | Ativadores, chaves sem nota fiscal |
| **Antivírus** | Qual, em quantas máquinas, console central | Gratuitos variados, sem gestão ([[ransomware]]) |
| **Local dos equipamentos** | Rack ou armário, ventilação, tranca, identificação | Armário de móvel fechado, cabos sem identificação ([[rack-e-cabeamento]]) |
| **Impressoras** | Como são endereçadas e instaladas | "Some e tem que reinstalar" ([[dhcp]]) |
| **Gestão** | Inventário, documentação, monitoramento, cofre de senhas | Tudo na cabeça de uma pessoa |

### 2. Dê uma gravidade para cada achado

| Gravidade | Quando usar |
|---|---|
| **Crítica** | Pode parar o escritório inteiro ou perder dados, e a chance é real |
| **Alta** | Risco sério de segurança, jurídico ou de parada parcial |
| **Média** | Atrapalha o dia a dia ou gera chamados repetidos |
| **Baixa** | Melhoria desejável, sem risco imediato |

Para cada achado, escreva **por que importa** em linguagem de negócio: horas paradas, prazos perdidos, multa, dados de clientes vazados. "Windows Server sem suporte" não assusta ninguém; "se o servidor parar, ninguém recebe IP nem abre arquivo" assusta.

### 3. Monte a matriz de riscos

Cada risco ganha uma posição: **probabilidade** de acontecer (baixa ou alta) e **impacto** no escritório (baixo ou alto).

| | Probabilidade baixa | Probabilidade alta |
|---|---|---|
| **Impacto alto** | **Planejar** | **Agir já** |
| **Impacto baixo** | Acompanhar | Resolver rápido |

Exemplos comuns em escritório pequeno:

- **Agir já**: ransomware levando servidor e backup, falha do servidor antigo, queda de luz derrubando o servidor.
- **Planejar**: vazamento de dados de clientes (LGPD), invasão pelo Wi-Fi, autuação por software pirata.
- **Resolver rápido**: queda do único link, superaquecimento no armário, impressoras que param.

Para cada risco, anote a **mitigação** e em que **fase** ela entra.

### 4. Escolha as recomendações com critério

Uma recomendação só entra se atende a pelo menos um destes critérios **e** cabe no porte do cliente:

1. Atende um pedido do cliente.
2. Diminui paradas e emergências.
3. Facilita e agiliza o trabalho do suporte.
4. Traz segurança e confiabilidade.

Monte uma tabela recomendação × critérios (Sim ou —). O que é bom, mas não essencial agora, vai para **evoluções futuras**, com custo e "quando faz sentido". Não ofereça um projeto de empresa grande para um escritório de 15 pessoas.

Nas decisões grandes (servidor novo ou nuvem, por exemplo), compare o **custo em 5 anos** e não só a entrada. Ver [[relatorio-de-diagnostico]].

### 5. Organize em fases

```camadas
titulo: Fases de um plano de melhorias
camadas:
  - nome: Fase 0 · Primeiros socorros
    tag: semana 1
    itens: [Ajustes rápidos, Horas do contrato]
    nota: Corta os riscos do "agir já" sem comprar quase nada.
  - nome: Fase 1 · Rede, energia e internet
    tag: semanas 1 e 2
    itens: [Rack e nobreak, Gateway e firewall, Segundo link, Wi-Fi]
    nota: A base física, com janelas curtas de parada combinadas com o cliente.
  - nome: Fase 2 · Sistemas, licenças e proteção
    tag: semanas 1 a 4
    itens: [Nuvem ou servidor novo, Licenças, Antivírus central, MFA]
    nota: Pode andar em paralelo com a Fase 1.
  - nome: Fase 3 · Operação contínua
    tag: dentro do contrato
    itens: [Monitoramento, Teste de restauração, Revisão de acessos]
    nota: O que mantém o ambiente bom depois do projeto.
rodape: As fases se sobrepõem. O prazo encurta com duas pessoas em paralelo, mas o esforço em horas continua o mesmo.
```

A lista da Fase 0 está em [[primeiros-socorros-cliente-novo]]. Para cada fase, registre também as **premissas** (quem executa, janelas de parada) e **o que pode atrasar** (aprovação, entrega de equipamento, instalação do segundo link, agenda do cliente).

### 6. Liste o que precisa ser confirmado no local

O que você não conseguiu ver pelas fotos vira "ponto a confirmar". Destaque os que **mudam o desenho** do projeto (por exemplo, um sistema com banco de dados no servidor). Leve a lista para a [[checklist-visita-tecnica]].

### 7. Escreva o relatório e apresente

Documento completo com fontes e uma apresentação curta (uns 15 minutos) para quem decide. Estrutura em [[relatorio-de-diagnostico]].

## Checklist

- [ ] Escopo combinado (o que é contrato, o que é projeto)
- [ ] Pedidos do cliente anotados na primeira reunião
- [ ] Fotos, planta e lista de máquinas recebidas
- [ ] As 10 áreas avaliadas, cada achado com gravidade
- [ ] "Por que importa" escrito em linguagem de negócio
- [ ] Matriz de riscos com mitigação e fase
- [ ] Cada recomendação ligada a um risco ou a um pedido
- [ ] Evoluções futuras separadas do essencial
- [ ] Plano em fases, com a Fase 0 nas horas do contrato
- [ ] Pontos a confirmar listados para a visita
- [ ] Preços com fonte e data
- [ ] Relatório e apresentação prontos

## Se der errado

- **O cliente acha caro**: mostre a Fase 0 (barata) e a matriz. O que está em "agir já" vem primeiro; o resto pode ser dividido em fases. Compare com o custo de um dia de escritório parado.
- **Faltou informação para decidir**: não chute. Registre como ponto a confirmar e diga o que muda em cada resposta possível.
- **O cliente só quer resolver o pedido dele**: resolva, mas deixe os riscos críticos registrados por escrito. Se acontecer, fica documentado que ele foi avisado.
- **O diagnóstico virou lista de compras**: volte aos critérios. Cada item precisa responder "qual risco isso reduz?".
