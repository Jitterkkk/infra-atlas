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

## Problemas comuns

- **"Pinga uns IPs e outros não" na mesma LAN**: hosts com máscaras diferentes (um em /24, outro em /25).
- **[[gateway]] fora da sub-rede**: o Windows até aceita, mas nada funciona. Confira máscara e gateway juntos.
- **Redes sobrepostas na [[vpn]]**: os dois lados usam `192.168.1.0/24` e o túnel não sabe para onde mandar. Planeje faixas diferentes por cliente/unidade.
- **Usar `.0` ou `.255` num /24**: não dá, são rede e broadcast.
