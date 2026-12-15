---
id: mascara-de-rede
titulo: Máscara de rede (CIDR)
tipo: termo
categoria: redes
nivel: basico
resumo: Define qual parte do IP é a rede e qual é o host. É o que diz quem está "na mesma rua" que você.
sinonimos: [máscara de sub-rede, subnet mask, CIDR, sub-rede, prefixo]
tags: [camada-3, enderecamento, subnetting]
relacionados: [endereco-ip, gateway, tabela-de-roteamento, vpc]
---

## O que é?

A **máscara de rede** acompanha todo [[endereco-ip]] e separa a parte de **rede** da parte de **host**. Ela aparece em dois formatos que dizem a mesma coisa:

- **Decimal**: `255.255.255.0`
- **CIDR (prefixo)**: `/24` (quantos bits, da esquerda para a direita, são de rede)

Então `192.168.10.25/24` e `192.168.10.25 255.255.255.0` são o mesmo endereço.

```anatomia
titulo: IP e máscara lado a lado (em binário fica claro)
linhas:
  - IP: "[rede:11000000.10101000.00000001].[host:00010100]"
  - Máscara: "[rede:11111111.11111111.11111111].[host:00000000]"
  - Em decimal: "[rede:255.255.255].[host:0]"
grupos:
  rede: Bits de rede | Onde a máscara tem **1**, o bit faz parte do endereço da rede. Aqui são 24 uns, por isso **/24**.
  host: Bits de host | Onde a máscara tem **0**, o bit identifica o equipamento. 8 bits = 256 combinações, 254 usáveis (tira o endereço da rede e o broadcast).
```

```anatomia
titulo: Numa /26 a divisão cai no meio do último número
linhas:
  - IP .70: "[rede:11000000.10101000.00000001.01][host:000110]"
  - Máscara /26: "[rede:11111111.11111111.11111111.11][host:000000]"
  - Em decimal: "[rede:255.255.255.192]"
grupos:
  rede: Rede (26 bits) | Os 2 primeiros bits do último número também são de rede. Por isso o último número da máscara é 192 (11000000).
  host: 'Host (6 bits) | 6 bits = 64 endereços. Essa rede vai de **.64 a .127**: .64 é a rede, .127 é o broadcast e os hosts vão de .65 a .126.'
```

> [!ANALOGIA]
> A máscara é como o **CEP** de uma cidade: ela diz quantos dígitos do endereço identificam a "rua". Dois endereços com a mesma rua conversam direto. Se você errar o CEP (a máscara), o computador acha que o vizinho mora em outra cidade, ou que alguém de outra cidade mora na rua dele.

## Como funciona?

A máscara tem 32 bits: os `1` marcam a rede e os `0` marcam os hosts. Em `/24`, os 24 primeiros bits são rede e sobram 8 bits (256 combinações) para hosts.

Em toda sub-rede, **dois endereços não podem ir para equipamentos**:

- o primeiro é o **endereço da rede** (ex.: `192.168.10.0`)
- o último é o **broadcast** (ex.: `192.168.10.255`)

Hosts utilizáveis = 2^(32 − prefixo) − 2

| CIDR | Máscara | Endereços | Hosts úteis | Uso típico |
|---|---|---|---|---|
| /30 | 255.255.255.252 | 4 | 2 | Link ponto a ponto entre roteadores |
| /29 | 255.255.255.248 | 8 | 6 | Bloco pequeno de IPs públicos do provedor |
| /28 | 255.255.255.240 | 16 | 14 | Rede de servidores pequena |
| /27 | 255.255.255.224 | 32 | 30 | Sala, filial pequena |
| /26 | 255.255.255.192 | 64 | 62 | Setor |
| /24 | 255.255.255.0 | 256 | 254 | A mais comum em LAN |
| /23 | 255.255.254.0 | 512 | 510 | LAN maior, Wi-Fi de visitantes |
| /16 | 255.255.0.0 | 65.536 | 65.534 | VPC na nuvem, redes grandes |

### Exemplo de cálculo

`192.168.10.70/26`: um /26 tem blocos de 64 endereços (0, 64, 128, 192). O 70 cai no bloco que começa em 64:

- Rede: `192.168.10.64`
- Hosts: `.65` até `.126`
- Broadcast: `192.168.10.127`

O erro mais traiçoeiro com máscara: tudo parece configurado, e só alguns destinos falham.

```cena
titulo: O que acontece com uma máscara errada
equipamentos:
  - id: pc
    tipo: pc
    nome: PC (IP fixo)
    linhas: [192.168.1.20, "Máscara /16 ✘"]
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0]
  - id: imp
    tipo: impressora
    nome: Impressora
    linhas: [192.168.1.50]
    pos: [2, 0]
  - id: rt
    tipo: roteador
    nome: Roteador
    linhas: [192.168.1.1]
    pos: [1, 1]
  - id: srv
    tipo: servidor
    nome: Servidor do ERP
    linhas: [192.168.5.10]
    pos: [2, 1]
cabos: [pc - sw, sw - imp, sw - rt, rt - srv]
areas:
  - nome: Rede 192.168.1.0/24
    itens: [pc, sw, imp]
    cor: azul
  - nome: Rede 192.168.5.0/24
    itens: [srv]
    cor: roxo
passos:
  - texto: O PC foi configurado à mão com a máscara **255.255.0.0 (/16)** quando o certo era **/24**. Ele quer abrir o ERP no servidor **192.168.5.10**.
    destaque: [pc, srv]
  - texto: "Com /16 o PC compara só os 2 primeiros números: **192.168** = **192.168**. Conclusão errada: \"está na minha rede\". Ele tenta entregar direto e pergunta o MAC via [[arp]] em broadcast."
    envia: [pc > sw > imp, pc > sw > rt]
    rotulo: "ARP: quem é .5.10?"
    tipo: broadcast
    campos:
      MAC destino: FF:FF:FF:FF:FF:FF (todos)
      Pergunta: Quem tem 192.168.5.10?
  - texto: "Ninguém responde: o servidor está em outra rede e o broadcast nunca chega lá (roteador não repassa broadcast). Resultado: **'Host de destino inacessível'**. E a impressora, na mesma rede, funciona normal. Por isso parece tão estranho."
    envia: pc > sw > rt
    rotulo: "ARP: quem é .5.10?"
    tipo: erro
    bloqueado: true
  - texto: "Corrigindo para **255.255.255.0 (/24)**: agora 192.168.**1** ≠ 192.168.**5**, então o PC entrega para o [[gateway]], que roteia até o servidor. Funcionou."
    envia: pc > sw > rt > srv
    rotulo: ERP
    tipo: resposta
    atualiza:
      pc: [192.168.1.20, "Máscara /24 ✔"]
    campos:
      IP destino: 192.168.5.10
      Decisão: outra rede, vai pro gateway
```

## Como age nos equipamentos?

- **No computador**: a máscara decide se o destino é local (entrega direta via [[arp]]) ou remoto (vai para o [[gateway]]). Máscara errada faz a máquina tentar entregar direto algo que deveria ir pelo gateway, ou o contrário.
- **No [[roteador]]**: o IP/máscara de cada interface cria automaticamente uma rota "conectada" na [[tabela-de-roteamento]].
- **Link de internet**: o provedor costuma entregar um /30 (só o seu IP e o dele) ou um /29 com IPs públicos extras.
- **Na nuvem**: [[vpc]] e sub-redes são definidas em CIDR (ex.: VPC `10.20.0.0/16`, sub-rede `10.20.1.0/24`). A AWS reserva 5 IPs de cada sub-rede.
- **Cisco**: nas interfaces usa máscara decimal; em ACL e OSPF usa a **wildcard** (o inverso): `0.0.0.255` equivale a /24.

## Na prática

```bash
# Linux (se tiver o pacote ipcalc)
ipcalc 192.168.10.70/26
```

```powershell
# Windows: a máscara aparece no ipconfig
ipconfig | findstr /i "IPv4 Máscara Mask"
```

```routeros
# MikroTik sempre usa CIDR
/ip address add address=10.0.0.1/30 interface=ether1
```

> [!DICA]
> Atalho mental: o tamanho do bloco é 256 menos o último octeto da máscara que não é 255. Máscara `255.255.255.192` → 256 − 192 = blocos de 64.

> [!SITUACAO]
> **"O DHCP acabou: aparelho novo não pega IP."** A rede é `192.168.1.0/24` (254 IPs) e já tem PCs, celulares, câmeras e TVs demais.
>
> Opções, da mais simples para a mais trabalhosa:
>
> 1. Diminuir o **tempo de concessão** do [[dhcp]] (celular de visitante libera o IP mais rápido).
> 2. Separar visitantes e câmeras em outra [[vlan]] com a própria rede.
> 3. Aumentar para `/23` (`255.255.254.0`, 510 hosts: de 192.168.0.1 a 192.168.1.254). Exige trocar a máscara **em tudo que tem IP fixo** e no roteador, senão aparece o problema da cena acima.

## Problemas comuns

- **"Pinga uns IPs e outros não" na mesma LAN**: hosts com máscaras diferentes (um em /24, outro em /25).
- **[[gateway]] fora da sub-rede**: o Windows até aceita, mas nada funciona. Confira máscara e gateway juntos.
- **Redes sobrepostas na [[vpn]]**: os dois lados usam `192.168.1.0/24` e o túnel não sabe para onde mandar. Planeje faixas diferentes por cliente/unidade.
- **Usar `.0` ou `.255` num /24**: não dá, são rede e broadcast.
