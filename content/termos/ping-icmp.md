---
id: ping-icmp
titulo: Ping e ICMP
tipo: termo
categoria: diagnostico
nivel: basico
resumo: 'O teste mais básico de rede: "você está aí?". Usa o protocolo ICMP e mede se o destino responde e quanto demora.'
sinonimos: [ping, ICMP, echo request, echo reply, latência, perda de pacotes, TTL, MTU]
tags: [diagnostico, camada-3]
relacionados: [traceroute, comandos-de-rede, gateway, firewall, diagnostico-sem-internet]
---

## O que é?

O **ping** envia pacotes **ICMP Echo Request** e espera **Echo Reply**. Ele responde três perguntas:

1. O destino está **alcançável**?
2. Qual a **latência** (tempo de ida e volta, em ms)?
3. Há **perda de pacotes**?

O **ICMP** é o protocolo de "mensagens de controle" da camada 3. Além do ping, ele avisa erros como "destino inacessível" e "TTL expirado" (que o [[traceroute]] usa).

> [!ANALOGIA]
> O ping é **bater na porta e perguntar "tem alguém aí?"**. Se alguém responde, você sabe que a casa existe e quanto tempo a pessoa levou para atender. Se ninguém responde, pode ser que não tenha ninguém… ou que o **porteiro** (um firewall) não deixe você nem chegar na porta.

## Como funciona?

```texto
Disparando 8.8.8.8 com 32 bytes de dados:
Resposta de 8.8.8.8: bytes=32 tempo=14ms TTL=117
```

- **tempo**: latência. LAN: menos de 1–2 ms. Internet nacional: 5–40 ms. Fora do país: 100+ ms.
- **TTL**: quantos saltos ainda restavam. Dá uma pista do sistema (Windows começa em 128, Linux em 64, equipamentos de rede em 255).

Mensagens que você vai ver:

| Mensagem | O que significa |
|---|---|
| Esgotado o tempo limite / Request timed out | Nenhuma resposta: host desligado, sem rota, ou ICMP bloqueado |
| Host de destino inacessível (vindo do seu IP) | Sem rota ou sem resposta ARP na rede local |
| Host de destino inacessível (vindo de um roteador) | Aquele roteador não sabe chegar lá |
| TTL expirou em trânsito | Loop de roteamento |
| Falha geral | Problema na placa/pilha de rede local |

```cena
titulo: O que cada resultado do ping quer dizer
equipamentos:
  - id: pc
    tipo: pc
    nome: PC
    linhas: [192.168.1.20]
    pos: [0, 0]
  - id: rt
    tipo: roteador
    nome: Gateway
    linhas: [192.168.1.1]
    pos: [1, 0]
  - id: net
    tipo: internet
    nome: Internet
    pos: [2, 0]
  - id: srv
    tipo: servidor
    nome: Servidor
    linhas: [198.51.100.80]
    pos: [3, 0]
cabos: [pc - rt, rt - net, net - srv]
passos:
  - texto: O ping manda um **Echo Request** (ICMP tipo 8) e cronometra até chegar o **Echo Reply** (tipo 0).
    destaque: [pc]
  - texto: O pedido atravessa o caminho até o servidor.
    envia: pc > rt > net > srv
    rotulo: Echo Request
    campos:
      Protocolo: ICMP tipo 8
      IP destino: 198.51.100.80
      TTL inicial: 128 (Windows)
  - texto: "O servidor responde. Resultado: `Resposta de 198.51.100.80: tempo=14ms TTL=54`. Tudo certo."
    envia: srv > net > rt > pc
    rotulo: Echo Reply
    tipo: resposta
    campos:
      Protocolo: ICMP tipo 0
      Tempo ida e volta: 14 ms
  - texto: "Se o **firewall do servidor** bloqueia ICMP, o pedido chega e nada volta: **'Esgotado o tempo limite do pedido'**. Isso **não prova** que o servidor caiu. Na nuvem e em muitos servidores o ping vem bloqueado de propósito."
    envia: pc > rt > net > srv
    rotulo: Echo Request
    tipo: erro
    bloqueado: true
  - texto: "Se o **gateway** não tem rota para o destino, é **ele** quem responde: **'Resposta de 192.168.1.1: Host de destino inacessível'**. Repare que quem respondeu foi o gateway, não o destino. Mensagem diferente, causa diferente."
    envia: rt > pc
    rotulo: Inacessível
    tipo: erro
    campos:
      Respondido por: 192.168.1.1 (gateway)
      Protocolo: ICMP tipo 3 (destino inacessível)
```

## Como age nos equipamentos?

- Muitos [[firewall]]s bloqueiam ICMP. **Não responder ping não prova que o host está fora**. O Firewall do Windows bloqueia ping por padrão em redes públicas.
- Roteadores dão prioridade baixa para responder ICMP **a eles mesmos**: latência alta num salto intermediário nem sempre é problema.
- O [[zabbix]] usa ping (`icmpping`, `icmppingloss`, `icmppingsec`) para saber se links e equipamentos estão no ar.

## Na prática

```powershell
ping 8.8.8.8
ping -t 192.168.1.1            # contínuo (Ctrl+C para parar)
ping -n 50 8.8.8.8             # 50 pacotes, bom para medir perda
ping -l 1472 -f 8.8.8.8        # teste de MTU: 1472 + 28 de cabeçalho = 1500
```

```bash
ping -c 5 8.8.8.8
ping -c 50 -i 0.2 8.8.8.8      # mais rápido
ping -M do -s 1472 8.8.8.8     # teste de MTU
```

```routeros
/tool ping 8.8.8.8 count=10
/tool ping 8.8.8.8 src-address=192.168.10.1     # sai com o IP da LAN (testa NAT/rotas)
```

Ordem de testes para isolar onde está o problema:

1. `ping 127.0.0.1`: a pilha de rede da máquina funciona?
2. `ping <seu gateway>`: a rede local funciona?
3. `ping 8.8.8.8`: a saída para a internet funciona?
4. `ping google.com`: o [[dns]] funciona?

```anatomia
titulo: Lendo uma resposta do ping (Windows)
linhas:
  - "Resposta de [ip:8.8.8.8]: bytes=[tam:32] tempo=[ms:14ms] TTL=[ttl:117]"
  - "Pacotes: Enviados = 4, Recebidos = 4, [perda:Perdidos = 0 (0% de perda)]"
grupos:
  ip: 'Quem respondeu | Tem que ser o IP que você pingou. Se for outro (o gateway, por exemplo), leia a mensagem: é um aviso de erro.'
  tam: 'Tamanho | Bytes de dados do teste. Dá para aumentar com `-l` (ex.: testar MTU).'
  ms: Latência | Tempo de ida e volta. Rede local abaixo de 1 ms, internet no Brasil entre 5 e 40 ms. Muita variação indica congestionamento ou Wi-Fi ruim.
  ttl: TTL | Saltos que ainda restavam. Começa em 64 (Linux e equipamentos de rede) ou 128 (Windows), e cada roteador tira 1.
  perda: Perda | Perda constante é problema. VoIP e vídeo sofrem já com 1%.
```

> [!SITUACAO]
> **"A internet do cliente está lenta."** Deixe dois pings rodando lado a lado por alguns minutos:
>
> ```powershell
> ping -t 192.168.1.1     # o gateway (rede local)
> ping -t 8.8.8.8         # a internet
> ```
>
> - Os **dois** oscilam (tempos de 1 ms pulando para 200 ms, perdas): o problema está **dentro** da rede. Wi-Fi ruim, cabo, switch, loop.
> - Só o da **internet** oscila: rede local ok, o problema é o **link** ou o roteador saturado. Confira o consumo da WAN e acione o provedor com esses números.

## Problemas comuns

- **Ping ok, mas o sistema não abre**: ping testa camada 3; o serviço é camada 4/7. Teste a porta ([[tcp-udp-portas]]).
- **Perda intermitente**: link saturado, Wi-Fi ruim, cabo com problema. Use `ping -n 100` e compare horários.
- **`-f -l 1472` falha mas 1400 passa**: MTU menor no caminho (comum em PPPoE e [[vpn]]).
