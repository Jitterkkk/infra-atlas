---
id: tabela-de-roteamento
titulo: Tabela de roteamento
tipo: termo
categoria: redes
nivel: intermediario
resumo: A lista de rotas que diz para onde mandar cada pacote. Todo roteador e todo computador tem uma.
sinonimos: [rotas, rota estática, routing table, rota padrão, OSPF, BGP, distância administrativa, métrica]
tags: [camada-3, roteamento]
relacionados: [roteador, gateway, mascara-de-rede, vpn, traceroute]
---

## O que é?

A **tabela de roteamento** é a lista de "se o destino for X, mande por Y". Cada rota tem:

- **Destino**: uma rede em CIDR (ex.: `10.20.0.0/16`)
- **Próximo salto (gateway)**: para quem entregar
- **Interface**: por onde sair
- **Distância/métrica**: preferência quando há mais de um caminho

Tipos de rota:

| Tipo | Como surge | Exemplo |
|---|---|---|
| Conectada | Automática, ao colocar IP numa interface | `192.168.10.0/24` direto na `bridge-lan` |
| Estática | Configurada à mão | `10.20.0.0/16 via 192.168.1.254` |
| Dinâmica | Aprendida por protocolo (OSPF, BGP) | Rotas trocadas entre roteadores |
| Padrão | `0.0.0.0/0`, "todo o resto" | Para o [[gateway]] do provedor |

> [!ANALOGIA]
> A tabela de rotas é o conjunto de **placas num cruzamento**: "Centro: à direita", "Filial: pegue o túnel", "Outras direções: siga em frente". A placa mais **específica** sempre ganha da genérica, e a "outras direções" é a **rota padrão** (0.0.0.0/0).

## Como funciona?

Para cada pacote, o equipamento escolhe a rota **mais específica** que combina com o destino (*longest prefix match*):

| Destino | Gateway |
|---|---|
| `0.0.0.0/0` | `200.200.200.1` (internet) |
| `10.20.0.0/16` | `10.255.0.2` (VPN com a filial) |
| `10.20.5.0/24` | `192.168.1.254` (link dedicado) |

Pacote para `10.20.5.9` → vai pela `/24` (mais específica). Para `10.20.9.9` → `/16`. Para `8.8.8.8` → rota padrão.

Se houver duas rotas iguais, ganha a de menor **distância administrativa** (no Cisco: conectada 0, estática 1, OSPF 110) e depois a de menor métrica.

```cena
titulo: A rota mais específica vence
equipamentos:
  - id: pc
    tipo: pc
    nome: PC
    linhas: [192.168.1.20]
    pos: [0, 0]
  - id: rt
    tipo: roteador
    nome: Roteador matriz
    pos: [1, 0]
  - id: fil
    tipo: roteador
    nome: Filial
    linhas: [10.20.0.0/16]
    pos: [2, 0]
  - id: net
    tipo: internet
    nome: Provedor
    pos: [2, 1]
cabos: [pc - rt (ether2), rt = fil (túnel VPN), rt - net (ether1)]
tabelas:
  - id: rotas
    titulo: Rotas do roteador da matriz
    colunas: [Destino, Vai por]
    linhas:
      - [192.168.1.0/24, direto (ether2)]
      - [10.20.0.0/16, túnel VPN]
      - [0.0.0.0/0, provedor (ether1)]
passos:
  - texto: O roteador da matriz recebe pacotes do PC. Para cada um, procura a rota **mais específica** que combina com o IP de destino.
    destaque: [rt]
  - texto: "Destino **10.20.5.10**: combina com **10.20.0.0/16** e também com **0.0.0.0/0** (que combina com tudo). Vence a mais específica, a /16. O pacote vai pelo túnel para a filial."
    envia: pc > rt > fil
    rotulo: 10.20.5.10
    campos:
      IP destino: 10.20.5.10
      Rota escolhida: 10.20.0.0/16 → túnel
  - texto: "Destino **8.8.8.8**: nenhuma rota específica combina, então cai na **rota padrão** e vai para o provedor."
    envia: pc > rt > net
    rotulo: 8.8.8.8
    campos:
      IP destino: 8.8.8.8
      Rota escolhida: 0.0.0.0/0 → provedor
  - texto: "Agora a VPN caiu e a rota da filial ficou **inativa**. O pacote para 10.20.5.10 cai na rota padrão, vai para a internet e se perde lá. É por isso que, com a VPN fora, o traceroute para a filial mostra o caminho saindo pelo provedor."
    envia: pc > rt > net
    rotulo: 10.20.5.10
    tipo: erro
    bloqueado: true
    tabelas:
      rotas:
        - [10.20.0.0/16, inativa (túnel caiu)]
```

## Como age nos equipamentos?

- **[[roteador]]**: é a principal função dele. Em empresas com dois links, usa duas rotas padrão com distâncias diferentes para fazer **failover**.
- **Computador**: também tem tabela. Normalmente só a rede local e a rota padrão, mas a [[vpn]] adiciona rotas para as redes do outro lado.
- **Nuvem**: cada sub-rede da [[vpc]] tem uma route table associada.

## Na prática

```powershell
route print
route add 10.20.0.0 mask 255.255.0.0 192.168.1.254 -p   # -p = persistente
```

```bash
ip route
ip route get 8.8.8.8            # mostra qual rota seria usada
sudo ip route add 10.20.0.0/16 via 192.168.1.254
```

MikroTik (incluindo failover de dois links):

```routeros
/ip route print
/ip route add dst-address=10.20.0.0/16 gateway=192.168.1.254 comment="Rede filial"

# Link principal (distância 1) e backup (distância 2)
/ip route add dst-address=0.0.0.0/0 gateway=200.200.200.1 distance=1 check-gateway=ping comment="Link A"
/ip route add dst-address=0.0.0.0/0 gateway=177.10.10.1 distance=2 comment="Link B (backup)"
```

Cisco:

```cisco
show ip route
show ip route 10.20.5.9
ip route 10.20.0.0 255.255.0.0 192.168.1.254
```

```anatomia
titulo: Lendo a tabela de rotas (ip route, no Linux)
linhas:
  - "[dst:default] via [gw:192.168.1.1] dev [if:eth0]"
  - "[dst:192.168.1.0/24] dev [if:eth0] proto kernel scope link src 192.168.1.20"
  - "[dst:10.20.0.0/16] via [gw:192.168.1.254] dev [if:eth0]"
grupos:
  dst: Destino | Para qual rede vale a rota. **default** é o mesmo que 0.0.0.0/0, "qualquer outra coisa".
  gw: Próximo salto | Para quem entregar. Rota sem "via" é uma rede ligada direto, entrega sem roteador.
  if: Interface | Por qual placa o pacote sai.
rodape: No Windows a informação é a mesma no `route print`, só que em colunas (Destino de rede, Máscara, Gateway, Interface, Métrica).
```

> [!SITUACAO]
> **"A matriz acessa a filial, mas a filial não acessa a matriz."** Rota só de ida: a matriz tem rota para `10.20.0.0/16`, mas o roteador da filial não tem rota de volta para `192.168.1.0/24` (ou ela aponta para o lugar errado).
>
> Regra de ouro: **todo pacote precisa de rota nos dois sentidos**. Confira a tabela dos dois lados (`/ip route print` no MikroTik, `show ip route` no Cisco) e faça um `traceroute` de cada ponta.

## Problemas comuns

- **Rota de volta faltando**: A sabe chegar em B, mas B não sabe voltar para A. O ping sai e a resposta se perde. É o problema número 1 em [[vpn]] site-a-site.
- **Rota mais específica "roubando" tráfego**: uma `/24` esquecida desvia parte da rede.
- **Rota persistente antiga** no Windows (`route -p`) apontando para um gateway que não existe mais.
- **Failover que não volta**: sem `check-gateway`, o roteador não percebe que o link principal caiu (o gateway do provedor continua respondendo localmente).
- Para ver o caminho real: [[traceroute]].
