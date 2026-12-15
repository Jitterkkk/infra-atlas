---
id: traceroute
titulo: Traceroute
tipo: termo
categoria: diagnostico
nivel: intermediario
resumo: Mostra cada roteador no caminho até um destino. Serve para descobrir em que ponto a conexão para ou fica lenta.
sinonimos: [tracert, traceroute, mtr, pathping, rota, saltos, hops]
tags: [diagnostico, camada-3]
relacionados: [ping-icmp, tabela-de-roteamento, roteador, comandos-de-rede]
---

## O que é?

O **traceroute** (no Windows, `tracert`) lista os **saltos** (roteadores) entre você e o destino, com a latência até cada um.

Enquanto o [[ping-icmp]] diz "chega ou não chega", o traceroute diz **onde** para de chegar.

## Como funciona?

Ele usa o **TTL** do pacote IP:

1. Manda um pacote com TTL=1. O primeiro roteador decrementa para 0, descarta e responde "TTL expirou". Assim você descobre o salto 1.
2. Manda com TTL=2: descobre o salto 2.
3. E assim por diante até o destino responder.

O Windows usa ICMP; o Linux usa UDP por padrão (`-I` para ICMP, `-T` para TCP).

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

## Problemas comuns

- **Para no salto 1**: o problema está na sua rede (gateway, roteador, firewall).
- **Para logo depois do seu roteador**: link do provedor ou [[nat]].
- **Latência sobe num salto e continua alta até o fim**: o gargalo é ali. Se sobe e **volta a cair** nos saltos seguintes, é só o roteador dando pouca prioridade para responder ICMP.
- **IPs se repetindo em ciclo**: loop de roteamento ([[tabela-de-roteamento]]).
- **Funciona para a internet, mas não para a rede do cliente**: falta rota pela [[vpn]] ou rota de volta.
