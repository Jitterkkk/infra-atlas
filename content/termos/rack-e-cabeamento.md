---
id: rack-e-cabeamento
titulo: Rack e cabeamento estruturado
tipo: termo
categoria: equipamentos
nivel: basico
resumo: Como organizar a rede física. Tomada na mesa, cabo fixo até o patch panel no rack, patch cord até o switch, e tudo identificado.
sinonimos: [rack, patch panel, patch cord, cabeamento, Cat5e, Cat6, Cat6A, RJ45, ponto de rede, tomada de rede, U, régua, guia de cabos, certificação, T568A, T568B, keystone, bandeja]
tags: [infraestrutura-fisica, camada-1]
relacionados: [switch, nobreak, wi-fi, roteador, comandos-de-rede, servidor]
---

## O que é?

**Cabeamento estruturado** é a rede física feita como uma instalação, e não como gambiarra. Cada mesa tem uma tomada RJ45 (o **ponto de rede**). Dela sai um cabo fixo, por dentro da parede ou do forro, até o **patch panel** no rack. Do patch panel, um cabo curto (o **patch cord**) liga até a porta do [[switch]]. Alguém mudou de mesa? Troca-se só o patch cord.

O **rack** é o armário padrão onde isso fica: 19 polegadas de largura, com a altura medida em **U** (1U = 4,445 cm). Rack de parede vai de uns 6U a 16U, e rack de piso, de 24U a 44U.

> [!ANALOGIA]
> É a diferença entre **instalação elétrica embutida e extensão pelo chão**. Ninguém liga a geladeira com uma extensão atravessando a casa: a fiação passa na parede até um quadro de disjuntores **identificado** ("cozinha", "banheiro"). O patch panel é o quadro de disjuntores da rede. Cada porta tem um nome e um destino conhecido.

```camadas
titulo: Um rack de parede de 12U para escritório pequeno (de cima para baixo)
camadas:
  - nome: 1U · Patch panel
    itens: [24 portas Cat6, Pontos identificados]
    nota: Onde terminam os cabos que vêm das mesas.
  - nome: 1U · Guia de cabos
    nota: Os patch cords fazem a curva aqui, sem ficar pendurados.
  - nome: 1U · Switch
    itens: [24 portas]
    nota: Patch cord curto de cada porta do patch panel para a porta logo abaixo.
  - nome: 1U · Guia de cabos
  - nome: 1U · Bandeja
    itens: [Gateway, Modems, Injetores PoE]
    nota: O que não tem orelha de rack fica em bandeja.
  - nome: 1U · Régua de tomadas
  - nome: 2U · Nobreak de rack
    itens: [Senoidal]
    nota: Peso embaixo. Ligado numa tomada de circuito dedicado com aterramento.
  - nome: 4U · Livre
    tag: crescimento
    nota: Folga para o que vier depois.
rodape: Somando, 12U. Regra prática, equipamento pesado embaixo, patch panel em cima e sempre espaço livre.
```

## Como funciona?

| Categoria | Velocidade | Uso |
|---|---|---|
| Cat5e | 1 Gbps | Mínimo aceitável hoje |
| **Cat6** | 1 Gbps (10 Gbps até uns 55 m) | Padrão em instalação nova |
| Cat6A | 10 Gbps até 100 m | Ligações entre racks e APs de alta capacidade |

- **Limite de 100 m** por canal: até 90 m de cabo fixo + 10 m de patch cords somando as duas pontas.
- **Padrão de crimpagem**: escolha T568A ou T568B e use o **mesmo** nas duas pontas e na instalação inteira.
- **Identificação**: a tomada, a porta do patch panel e a porta do switch têm o mesmo número (ou uma planilha que liga um ao outro).

```cena
titulo: Do PC ao switch, o caminho de um ponto de rede
equipamentos:
  - id: pc
    tipo: pc
    nome: PC da mesa 12
    pos: [0, 0]
  - id: tom
    tipo: patch
    nome: Tomada SL2-12
    linhas: [na parede]
    pos: [1, 0]
  - id: pp
    tipo: patch
    nome: Patch panel
    linhas: [porta 12]
    pos: [2, 0]
  - id: sw
    tipo: switch
    nome: Switch
    linhas: [porta 12]
    pos: [3, 0]
  - id: ap
    tipo: ap
    nome: AP no teto
    linhas: [ponto SL2-23 · PoE]
    pos: [2, 1]
cabos: [pc - tom (patch cord), tom - pp (cabo fixo), pp - sw (patch cord), ap - pp]
passos:
  - texto: O PC liga um patch cord na tomada da mesa, identificada como **SL2-12** (sala 2, ponto 12).
    envia: pc > tom
    rotulo: Ethernet
  - texto: Da tomada, um cabo fixo passa por dentro da parede ou do forro até o rack e termina na **porta 12 do patch panel**. Esse cabo não se mexe mais.
    envia: tom > pp
    rotulo: Ethernet
    campos:
      Cabo: Cat6 rígido
      Comprimento máximo: 90 m
  - texto: No rack, um patch cord curto liga a porta 12 do patch panel à **porta 12 do switch**. Mesmo número dos dois lados, e ninguém precisa "caçar" cabo.
    envia: pp > sw
    rotulo: Ethernet
    campos:
      Patch panel: porta 12
      Switch: porta 12
  - texto: Quando alguém disser que a mesa 12 está sem rede, você vai direto à porta 12, olha a luz do link e testa o cabo. Sem identificação, isso vira uma tarde puxando fio.
    destaque: [tom, pp, sw]
  - texto: O AP no teto usa o mesmo caminho e ainda recebe energia pelo cabo (**PoE**). Por isso os pontos de AP no teto entram no projeto do cabeamento desde o começo.
    envia: sw > pp > ap
    rotulo: Dados + PoE
    tipo: resposta
```

## Como age nos equipamentos?

- **No switch**: cada porta mostra a velocidade negociada. **100 Mbps** onde deveria ser 1 Gbps indica um par com problema, porque o Gigabit precisa dos 4 pares do cabo.
- **Teste x certificação**: o testador simples mostra se os 8 fios estão na ordem certa. A **certificação** (com aparelho próprio) prova que o ponto entrega o desempenho da categoria, e é o que se pede em obra nova ou quando há lentidão sem explicação.
- **Local do rack**: ventilado, **trancado**, com tomada de circuito dedicado e aterramento, longe de umidade. Armário de móvel fechado esquenta e deixa qualquer pessoa mexer no [[servidor]].
- **Cabos de energia e de rede** em caminhos separados, para evitar interferência.
- **Velcro** em vez de abraçadeira de plástico apertada, que deforma o cabo.
- **Equipamentos**: [[nobreak]] e coisas pesadas embaixo, patch panel e switch em cima, com guias de cabo entre eles.

## Na prática

```powershell
Get-NetAdapter | Format-Table Name, Status, LinkSpeed   # 100 Mbps num cabo Gigabit? suspeite do cabo ou do ponto
```

```cisco
show interfaces status          ! porta, status, VLAN, duplex e velocidade de cada porta
```

```routeros
/interface ethernet monitor ether5 once    # status, velocidade e duplex da porta 5
```

```anatomia
titulo: Lendo a identificação de um ponto de rede
linhas:
  - Etiqueta: "[local:SL2]-[pto:12]  →  [pp:PP1]-[porta:12]  →  [sw:SW1]-[gi:Gi0/12]"
grupos:
  local: Local | Sala, andar ou setor (aqui, sala 2).
  pto: Ponto | O número da tomada naquela sala.
  pp: Patch panel | Qual patch panel do rack (PP1, PP2...).
  porta: Porta do patch panel | Onde o cabo fixo termina.
  sw: Switch | Qual switch.
  gi: Porta do switch | Onde o patch cord entra. Registre no diagrama ou na planilha.
```

> [!SITUACAO]
> **"Depois que mudaram a mesa de lugar, o PC ficou lento para abrir arquivos do servidor."** Na mudança, o cabo foi pisado ou dobrado e um dos pares parou de funcionar. A placa continua conectando, mas cai para 100 Mbps.
>
> Para confirmar: `Get-NetAdapter` mostra **LinkSpeed 100 Mbps**, e a porta do switch também (`show interfaces status`). Troque o patch cord da mesa; se continuar, teste o ponto com o testador e refaça a tomada ou o conector no patch panel.

## Problemas comuns

- **Link em 100 Mbps**: par rompido, conector mal crimpado ou cabo Cat5 antigo.
- **Cai quando alguém encosta**: conector frouxo ou trava do RJ45 quebrada.
- **Erros e lentidão sem motivo**: cabo de rede correndo junto com cabo de energia ou perto de motor e reator.
- **Nada identificado**: cada chamado vira caça ao cabo. Identifique tudo de uma vez, nem que seja com etiqueta provisória.
- **Rack dentro de armário fechado**: calor encurta a vida do equipamento.
- **Rede inteira cai de repente**: um patch cord ligando duas portas do mesmo switch fez um loop. Switch sem proteção (STP) não percebe. Ver [[switch]].
