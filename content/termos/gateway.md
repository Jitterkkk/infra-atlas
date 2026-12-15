---
id: gateway
titulo: Gateway padrão
tipo: termo
categoria: redes
nivel: basico
resumo: O IP do roteador que leva seus pacotes para fora da sua rede. Sem ele você só fala com quem está na mesma sub-rede.
sinonimos: [default gateway, gateway, puerta de enlace, rota padrão, next hop]
tags: [camada-3, roteamento]
relacionados: [endereco-ip, mascara-de-rede, roteador, tabela-de-roteamento, arp, nat, failover-de-internet]
---

## O que é?

O **gateway padrão** é o "portão de saída" da rede: o [[endereco-ip]] de um [[roteador]] (ou firewall) que está na mesma sub-rede que você e que sabe chegar a outras redes.

Tecnicamente, é a **rota padrão** (`0.0.0.0/0`): "se não sei para onde vai, mando para ele".

> [!ANALOGIA]
> O gateway é a **portaria do prédio**. Para falar com o vizinho do mesmo andar, você bate na porta dele. Para mandar qualquer coisa para fora do prédio, você entrega na portaria, e ela se vira para levar. Se você anotou a portaria errada, nada sai do prédio, mas você continua falando com os vizinhos.

## Como funciona?

1. O computador quer falar com `8.8.8.8`.
2. Pela [[mascara-de-rede]], vê que `8.8.8.8` **não** está na rede dele.
3. Descobre o MAC do gateway (ex.: `192.168.1.1`) via [[arp]].
4. Envia o quadro para o **MAC do gateway**, mas com o **IP de destino `8.8.8.8`** intacto.
5. O gateway consulta a [[tabela-de-roteamento]], faz [[nat]] se for saída para a internet e encaminha.

O IP de destino nunca muda no caminho (exceto no NAT); quem muda a cada salto é o MAC.

```cena
titulo: O PC entrega para o gateway tudo que não é da rede dele
equipamentos:
  - id: pc
    tipo: pc
    nome: PC
    linhas: [192.168.1.20/24, GW 192.168.1.1]
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0]
  - id: rt
    tipo: roteador
    nome: Gateway
    linhas: [192.168.1.1]
    pos: [2, 0]
  - id: net
    tipo: internet
    nome: Internet
    linhas: [8.8.8.8]
    pos: [3, 0]
cabos: [pc - sw, sw - rt, rt - net]
areas:
  - nome: Rede 192.168.1.0/24
    itens: [pc, sw, rt]
    cor: azul
passos:
  - texto: O PC tem IP, máscara e gateway configurados (normalmente vindos do [[dhcp]]). Ele quer acessar **8.8.8.8**, que é de outra rede.
    destaque: [pc]
  - texto: "Ele manda o pacote para o gateway. Repare: o **IP de destino continua 8.8.8.8**. Quem aponta para o roteador é o **MAC de destino** (descoberto via [[arp]])."
    envia: pc > sw > rt
    rotulo: Pacote
    campos:
      IP destino: 8.8.8.8
      MAC destino: D4:CA:6D:11:22:33 (gateway)
  - texto: O gateway encaminha o pacote para a internet.
    envia: rt > net
    rotulo: Pacote
    destaque: [rt]
  - texto: A resposta da internet chega no gateway, que entrega de volta ao PC.
    envia: net > rt > sw > pc
    rotulo: Resposta
    tipo: resposta
  - texto: "E se o gateway estiver **errado**, por exemplo **192.168.1.254**, um IP que ninguém tem? O PC pergunta o MAC do .254 e ninguém responde: nada sai da rede. Sintoma clássico: **a impressora funciona, a internet não**."
    envia: pc > sw > rt
    rotulo: "ARP: quem é .254?"
    tipo: erro
    bloqueado: true
    atualiza:
      pc: [192.168.1.20/24, GW 192.168.1.254 ✘]
```

## Como age nos equipamentos?

- **Computador**: recebe o gateway pelo [[dhcp]] (opção 3, "router") ou configuração fixa.
- **[[roteador]]**: também tem o próprio gateway, que é o IP do provedor no link (ex.: rota padrão para `200.200.200.1`).
- **[[switch]] gerenciável camada 2**: precisa de `default-gateway` configurado para ser acessado de **outras** redes. Sem isso, você só gerencia ele de dentro da mesma VLAN.
- **Nuvem**: o gateway da sub-rede é virtual (na AWS, o `.1` da sub-rede). A tabela de rotas da [[vpc]] manda `0.0.0.0/0` para o Internet Gateway ou para o NAT Gateway.

## Na prática

Ver o gateway:

```powershell
ipconfig            # "Gateway Padrão"
route print 0.0.0.0
```

```bash
ip route            # linha "default via 192.168.1.1 dev eth0"
```

Configurar a rota padrão no roteador:

```routeros
# MikroTik
/ip route add dst-address=0.0.0.0/0 gateway=200.200.200.1 comment="Link principal"
```

```cisco
! Roteador Cisco
ip route 0.0.0.0 0.0.0.0 200.200.200.1
! Switch Cisco camada 2 (para gerência)
ip default-gateway 192.168.99.1
```

> [!DICA]
> No diagnóstico, **pingar o gateway é sempre o primeiro teste**. Se o gateway não responde, o problema está na sua rede local (cabo, Wi-Fi, VLAN, IP). Se responde, o problema está dali para frente.

> [!SITUACAO]
> **"Coloquei IP fixo e fiquei sem internet."** O técnico copiou a configuração de outra filial: IP `192.168.1.40/24` com gateway `10.0.0.1`.
>
> O gateway **precisa estar na mesma rede do IP**. Para 192.168.1.40/24, ele só pode ser algo entre 192.168.1.1 e .254. O Windows até avisa, mas aceita. Confira com `ipconfig` e compare com uma máquina que funciona: o "Gateway Padrão" das duas tem que ser igual.

## Problemas comuns

- **Pinga o gateway mas não sai para a internet**: problema depois dele: link do provedor, [[nat]], rota padrão do roteador ou [[dns]].
- **Duas placas de rede com gateway** (ex.: cabo + Wi-Fi, ou [[vpn]]): o Windows escolhe pela métrica e o tráfego sai pelo lado errado. Deixe gateway em uma só ou ajuste métricas.
- **Gateway fora da sub-rede**: erro de digitação ou máscara errada.
- **Switch inacessível de outra VLAN**: falta `ip default-gateway`.
- Veja também: [[diagnostico-sem-internet]].
