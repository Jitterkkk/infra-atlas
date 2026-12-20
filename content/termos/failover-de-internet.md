---
id: failover-de-internet
titulo: Failover de internet (dois links)
tipo: termo
categoria: redes
nivel: intermediario
resumo: Dois links de internet de operadoras diferentes no mesmo gateway. Se um cai, o outro assume sozinho em segundos.
sinonimos: [dual WAN, multi-WAN, link redundante, segundo link, link backup, link reserva, balanceamento de carga, load balance, contingência de internet, modo bridge, DMZ, recursive routing, check-gateway]
tags: [internet, roteamento, continuidade]
relacionados: [roteador, gateway, tabela-de-roteamento, nat, mikrotik-routeros, ping-icmp, firewall, onu-fibra-optica]
---

## O que é?

Failover é ter um **segundo link de internet** pronto para assumir quando o primeiro cai. Quem decide a troca é o [[gateway]] (roteador ou firewall), que fica testando os dois links o tempo todo.

| | Failover | Balanceamento |
|---|---|---|
| Como usa os links | Um principal, o outro de reserva | Os dois ao mesmo tempo |
| Quando um cai | O reserva assume | Tudo vai para o que sobrou |
| Complexidade | Baixa | Média: alguns sistemas (bancos, portais do governo) derrubam a sessão quando o IP muda no meio do uso |
| Indicado para | Escritório pequeno | Muitos usuários e links parecidos |

**O modem da operadora** normalmente roteia, faz NAT e Wi-Fi. Para o gateway da empresa controlar os dois links, o modem precisa sair do caminho:

- **Modo bridge**: o modem só converte o sinal (fibra para cabo) e o gateway recebe o IP público, geralmente por PPPoE. É o ideal.
- **DMZ** (ou *IP passthrough*): se a operadora não libera o bridge, o modem manda tudo para o gateway. Funciona, mas com **duplo NAT**.

> [!ANALOGIA]
> É ter **duas estradas** para chegar à cidade. Com uma só, uma árvore caída para todo mundo. Com duas, o GPS (o gateway) percebe o bloqueio e desvia. Mas elas precisam ser **estradas diferentes de verdade**: duas pistas lado a lado em cima da mesma ponte caem juntas. Por isso o segundo link deve ser de **outra operadora** e, se possível, chegar ao prédio por **outro caminho físico** (outro poste, outra rua).

## Como funciona?

O gateway manda um ping, a cada poucos segundos, para um endereço **na internet**, por **cada** link. Algumas falhas seguidas e aquele link é considerado fora: a rota padrão dele é desativada e a do outro link assume.

```cena
titulo: A fibra rompeu. O escritório nem percebe
equipamentos:
  - id: pcs
    tipo: pc
    nome: Escritório
    linhas: [15 estações]
    pos: [0, 0.5]
  - id: gw
    tipo: roteador
    nome: Gateway
    linhas: [saída pelo link 1]
    pos: [1, 0.5]
  - id: m1
    tipo: modem
    nome: Modem link 1
    linhas: [fibra · bridge]
    pos: [2, 0]
  - id: m2
    tipo: modem
    nome: Modem link 2
    linhas: [outra operadora]
    pos: [2, 1]
  - id: net
    tipo: internet
    nome: Internet
    linhas: [teste em 9.9.9.9]
    pos: [3, 0.5]
cabos: [pcs - gw, gw - m1 (WAN 1), gw - m2 (WAN 2), m1 - net, m2 - net]
tabelas:
  - id: rotas
    titulo: Rotas padrão do gateway
    colunas: [Rota, Distância, Estado]
    linhas:
      - [via link 1, "1", ativa]
      - [via link 2, "2", reserva]
passos:
  - texto: Normal. Tudo sai pelo link 1, que tem a rota de menor distância. O link 2 fica de reserva.
    envia: pcs > gw > m1 > net
    rotulo: Tráfego
  - texto: A cada 10 segundos, o gateway pinga um endereço na internet **pelo link 1**. Respondeu, o link está vivo.
    envia: gw > m1 > net
    rotulo: ping 9.9.9.9
    campos:
      Testa: 9.9.9.9, só pelo link 1
      Intervalo: 10 s (exemplo)
  - texto: Uma obra rompe a fibra na rua. O **modem continua ligado**, por isso testar só o modem engana. O ping não passa dele.
    envia: gw > m1
    rotulo: ping 9.9.9.9
    tipo: erro
    bloqueado: true
    atualiza:
      m1: [fibra rompida ✘]
  - texto: Depois de algumas falhas seguidas, o gateway desativa a rota do link 1. A rota do link 2, que estava de reserva, assume.
    destaque: [gw]
    atualiza:
      gw: [saída pelo link 2]
    tabelas:
      rotas:
        - [via link 1, "1", inativa ✘]
        - [via link 2, "2", ativa ✔]
  - texto: O tráfego passa a sair pelo link 2, **com outro IP público**. Chamadas de vídeo e VPNs caem e reconectam em segundos. A navegação segue.
    envia: pcs > gw > m2 > net
    rotulo: Tráfego
    campos:
      IP público: muda (agora é o do link 2)
      Conexões abertas: reconectam
  - texto: A fibra é consertada. O ping pelo link 1 volta a responder e o gateway volta para ele sozinho.
    envia: gw > m1 > net
    rotulo: ping ok
    tipo: resposta
    atualiza:
      m1: [fibra · bridge]
      gw: [saída pelo link 1]
    tabelas:
      rotas:
        - [via link 1, "1", ativa ✔]
        - [via link 2, "2", reserva]
```

## Como age nos equipamentos?

- **UniFi**: em *Internet*, adicione a WAN2 e escolha **Failover only** ou **Load balance**. Nos gateways pequenos, a WAN2 ocupa uma das portas LAN.
- **MikroTik**: duas rotas padrão com distâncias diferentes e teste por *recursive routing* (exemplo abaixo).
- **pfSense/OPNsense**: *Gateway Groups* com Tier 1 e Tier 2.
- **Fortinet**: *SD-WAN* com *Performance SLA*.
- **Link reserva barato**: um roteador 4G/5G serve de segundo link em escritório pequeno.

> [!ATENCAO]
> **Conte as portas antes de fechar o projeto.** Um gateway com 1 WAN e 4 LAN, com o 2º link usando uma LAN, fica com 3 portas. Se elas vão para o switch e para dois APs, não sobra nenhuma. Liste o que vai em cada porta, ou preveja um switch (de preferência PoE) para ganhar folga.

O que depende do IP público precisa ser pensado para os dois links: VPN site-a-site, liberações por IP em sistemas de terceiros, acesso a câmeras. Use DDNS ou cadastre os dois IPs.

## Na prática

MikroTik com *recursive routing*, que testa a internet de verdade, e não só o modem:

```routeros
# 1) Cada IP de teste só sai pelo seu link
/ip route
add dst-address=9.9.9.9/32 gateway=203.0.113.1 scope=10 comment="teste link 1"
add dst-address=208.67.222.222/32 gateway=198.51.100.1 scope=10 comment="teste link 2"
# 2) Rotas padrão que só ficam ativas se o IP de teste responder (ping a cada 10 s)
add dst-address=0.0.0.0/0 gateway=9.9.9.9 target-scope=11 check-gateway=ping distance=1 comment="padrao link 1"
add dst-address=0.0.0.0/0 gateway=208.67.222.222 target-scope=11 check-gateway=ping distance=2 comment="padrao link 2"
# 3) NAT nos dois links
/ip firewall nat
add chain=srcnat out-interface=ether1 action=masquerade comment="NAT link 1"
add chain=srcnat out-interface=ether2 action=masquerade comment="NAT link 2"
```

Não use como IP de teste um DNS que os usuários também usam: ele fica preso a um link só.

```anatomia
titulo: Lendo /ip route print com o link 1 fora
linhas:
  - "[fl:Is] [dst:0.0.0.0/0] [gw:9.9.9.9] [dist:1]"
  - "[fl:As] [dst:0.0.0.0/0] [gw:208.67.222.222] [dist:2]"
grupos:
  fl: Flags | **A** = ativa, é a que está sendo usada. **I** = inativa, o teste falhou. **s** = estática.
  dst: Destino | 0.0.0.0/0 é a rota padrão, "todo o resto vai por aqui".
  gw: Gateway de teste | A rota só vale enquanto esse IP responder pelo link certo.
  dist: Distância | A menor ganha. O link 2 só é usado quando a rota do link 1 fica inativa.
```

Para saber por qual link você está saindo agora:

```powershell
Invoke-RestMethod ifconfig.me      # mostra o IP público atual. Muda quando o failover acontece.
```

> [!SITUACAO]
> **"Temos dois links, mas quando a fibra caiu ontem todo mundo ficou sem internet."** O failover só testava se o **modem** respondia (ou se o cabo estava conectado). Com a fibra rompida, o modem continuou ligado, então o gateway achou que estava tudo bem e não trocou.
>
> Para confirmar: na hora da queda, `/ip route print` mostrava a rota do link 1 ainda **ativa**. Para resolver: teste um IP **na internet** por cada link (recursive routing). Depois, simule a falha em horário combinado, tirando o cabo de **fibra** do modem, não o cabo entre modem e gateway.
>
> E monitore o link reserva também, com um ping no [[zabbix]] para o IP público de cada link. Link que ninguém usa pode estar cortado há meses sem ninguém saber.

## Problemas comuns

- **Teste só no modem**: a falha mais comum. O modem fica ligado e a internet não.
- **Os dois links pela mesma rota física**: mesmo poste ou mesmo duto, e uma obra derruba os dois.
- **Link reserva abandonado**: cancelado, com fatura atrasada ou com defeito, e ninguém percebeu. Monitore.
- **Duplo NAT** (modem sem bridge): redirecionamento de porta precisa ser feito nos dois equipamentos, e VPN e VoIP podem dar problema.
- **Sistemas que liberam por IP**: param de funcionar no link 2. Cadastre os dois IPs.
- **Sem porta livre no gateway** para o 2º link: conte as portas antes de comprar.
