---
id: traceroute
titulo: Traceroute
tipo: termo
categoria: diagnostico
nivel: intermediario
resumo: Mostra cada roteador no caminho até um destino. Serve para descobrir em que ponto a conexão para ou fica lenta.
sinonimos: [tracert, traceroute, mtr, pathping, rota, saltos, hops]
tags: [diagnostico, camada-3]
relacionados: [ping-icmp, tabela-de-roteamento, roteador, comandos-de-rede, onu-fibra-optica]
---

## O que é?

O **traceroute** (no Windows, `tracert`) lista os **saltos** (roteadores) entre você e o destino, com a latência até cada um.

Enquanto o [[ping-icmp]] diz "chega ou não chega", o traceroute diz **onde** para de chegar.

> [!ANALOGIA]
> Imagine descobrir o caminho de uma entrega mandando caixas que só podem andar **uma parada**, depois **duas**, depois **três**. Em cada parada onde a caixa "morre", o centro de distribuição manda um aviso dizendo quem ele é. Juntando os avisos, você tem o mapa do caminho.

## Como funciona?

Ele usa o **TTL** do pacote IP:

1. Manda um pacote com TTL=1. O primeiro roteador decrementa para 0, descarta e responde "TTL expirou". Assim você descobre o salto 1.
2. Manda com TTL=2: descobre o salto 2.
3. E assim por diante até o destino responder.

O Windows usa ICMP; o Linux usa UDP por padrão (`-I` para ICMP, `-T` para TCP).

```cena
titulo: Como o traceroute descobre cada salto
equipamentos:
  - id: pc
    tipo: pc
    nome: PC
    pos: [0, 0]
  - id: r1
    tipo: roteador
    nome: Seu roteador
    linhas: [192.168.1.1]
    pos: [1, 0]
  - id: r2
    tipo: roteador
    nome: Provedor
    linhas: [100.64.10.1]
    pos: [2, 0]
  - id: dst
    tipo: servidor
    nome: Destino
    linhas: [8.8.8.8]
    pos: [3, 0]
cabos: [pc - r1, r1 - r2, r2 - dst]
tabelas:
  - id: tr
    titulo: Resultado do tracert 8.8.8.8
    colunas: [Salto, Quem respondeu, Tempo]
passos:
  - texto: O traceroute manda pacotes com **TTL** (tempo de vida) crescente. Cada roteador diminui o TTL em 1. Quando chega a zero, o roteador descarta o pacote e avisa quem mandou (ICMP "tempo excedido"). É assim que cada salto se revela.
    destaque: [pc]
  - texto: "Pacote com **TTL=1**: morre no primeiro roteador, que avisa. Salto 1 descoberto."
    envia: pc > r1
    rotulo: TTL=1
    bloqueado: true
    tabelas:
      tr:
        - [1, 192.168.1.1, 1 ms]
  - texto: "**TTL=2**: passa pelo primeiro (que tira 1) e morre no segundo. Salto 2 descoberto."
    envia: pc > r1 > r2
    rotulo: TTL=2
    bloqueado: true
    tabelas:
      tr:
        - [2, 100.64.10.1, 9 ms]
  - texto: "**TTL=3**: chega ao destino, que responde normalmente. Fim do traceroute."
    envia: pc > r1 > r2 > dst
    rotulo: TTL=3
    tipo: resposta
    tabelas:
      tr:
        - [3, 8.8.8.8, 14 ms]
  - texto: "Como ler na vida real: se a lista **para** num salto e depois só aparecem `*`, o problema está logo **depois do último que respondeu**. Se um único salto no meio mostra `*` e os seguintes respondem, ignore: é só um roteador que não responde a esse tipo de teste."
    destaque: [pc]
```

## Como age nos equipamentos?

- Cada salto é um [[roteador]]: o seu [[gateway]], os roteadores do provedor, os backbones, até o destino.
- Alguns roteadores **não respondem** (aparecem como `* * *`). Isso é normal se os saltos seguintes respondem.
- Em [[vpn]], os saltos dentro do túnel aparecem como um só.

## Na prática

```powershell
tracert -d 8.8.8.8          # -d = não resolve nomes (bem mais rápido)
pathping -n 8.8.8.8         # combina traceroute + estatística de perda por salto (demora ~5 min)
```

```bash
traceroute -n 8.8.8.8
mtr -rwc 50 8.8.8.8         # o melhor: perda e latência por salto em 50 rodadas
```

```routeros
/tool traceroute 8.8.8.8
```

Como ler:

```texto
 1    <1 ms    <1 ms    <1 ms  192.168.10.1      ← seu gateway (rede local)
 2     3 ms     2 ms     3 ms  100.64.0.1        ← provedor (CGNAT)
 3     *        *        *     Esgotado o tempo   ← não responde, mas o resto segue: ok
 4    12 ms    11 ms    12 ms  187.x.x.x
 5    14 ms    14 ms    13 ms  8.8.8.8           ← destino
```

```anatomia
titulo: Lendo uma linha do tracert
linhas:
  - "[salto:3]  [t:12 ms]  [t:11 ms]  [t:13 ms]  [quem:100.64.10.1]"
  - "[salto:4]     [falha:*]        [falha:*]        [falha:*]    Esgotado o tempo limite do pedido."
grupos:
  salto: Salto | A posição do roteador no caminho. O 1 é o seu gateway.
  t: Três medições | Tempo de ida e volta até aquele salto. São 3 testes por salto.
  quem: Quem respondeu | O IP (ou o nome) do roteador daquele salto.
  falha: Sem resposta | Aquele salto não respondeu. Só é problema se **todos os seguintes** também ficarem assim.
```

> [!SITUACAO]
> **"O sistema hospedado não abre só para uma filial."** O `tracert` a partir da filial vai até o salto 4, um IP do provedor dela, e depois só `*`. De outra filial, o mesmo destino responde normalmente.
>
> Conclusão: o caminho morre **dentro do provedor da filial**. Abra chamado com ele anexando o `tracert` completo, o horário e o IP de origem. Isso evita a resposta "do nosso lado está tudo ok".

## Problemas comuns

- **Nem o salto 1 responde**: o problema está na sua rede (gateway, roteador, firewall).
- **O salto 1 (seu roteador) responde e depois só `*`**, ou ele mesmo avisa `Rede de destino inacessível`: o roteador não consegue sair (sem IP na WAN, sem rota padrão). Link do provedor, [[nat]], ou a fibra: com o PPPoE sem resposta, olhe o LOS da ONU ([[onu-fibra-optica]]).
- **Latência sobe num salto e continua alta até o fim**: o gargalo é ali. Se sobe e **volta a cair** nos saltos seguintes, é só o roteador dando pouca prioridade para responder ICMP.
- **IPs se repetindo em ciclo**: loop de roteamento ([[tabela-de-roteamento]]).
- **Funciona para a internet, mas não para a rede do cliente**: falta rota pela [[vpn]] ou rota de volta.
