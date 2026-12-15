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

## Problemas comuns

- **Ping ok, mas o sistema não abre**: ping testa camada 3; o serviço é camada 4/7. Teste a porta ([[tcp-udp-portas]]).
- **Perda intermitente**: link saturado, Wi-Fi ruim, cabo com problema. Use `ping -n 100` e compare horários.
- **`-f -l 1472` falha mas 1400 passa**: MTU menor no caminho (comum em PPPoE e [[vpn]]).
