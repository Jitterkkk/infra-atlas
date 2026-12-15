---
id: vpn
titulo: VPN
tipo: termo
categoria: seguranca
nivel: intermediario
resumo: Um túnel criptografado pela internet que liga você (ou uma rede inteira) a outra rede como se estivesse lá dentro. Normalmente é o primeiro passo para acessar ambiente de cliente.
sinonimos: [Virtual Private Network, túnel, IPsec, WireGuard, OpenVPN, SSL VPN, FortiClient, site-to-site, client-to-site, split tunnel]
tags: [seguranca, acesso-remoto, tunel]
relacionados: [firewall, tabela-de-roteamento, mascara-de-rede, nat, roteador, acessar-zabbix-de-cliente]
---

## O que é?

Uma **VPN** cria um túnel criptografado através da internet. Do ponto de vista da rede, você passa a estar "dentro" da rede remota.

Dois tipos principais:

| Tipo | Liga o quê | Exemplo |
|---|---|---|
| **Site-to-site** | Rede inteira ↔ rede inteira | Matriz ↔ filial, empresa ↔ nuvem, NOC ↔ cliente |
| **Client-to-site (acesso remoto)** | Seu notebook ↔ uma rede | Você acessando a rede do cliente para dar suporte |

Protocolos que você vai encontrar:

| Protocolo | Observação |
|---|---|
| IPsec | Padrão em site-to-site entre firewalls. Portas UDP 500 e 4500 |
| WireGuard | Moderno, simples e rápido. UDP 51820 (padrão) |
| OpenVPN | Muito usado em acesso remoto. Geralmente UDP 1194 |
| SSL VPN | Dos fabricantes de firewall (ex.: FortiClient) |
| L2TP/IPsec, SSTP | Comuns em MikroTik e Windows |
| PPTP | **Obsoleto e inseguro**, não use |

## Como funciona?

1. Os dois lados se **autenticam** (chave pré-compartilhada, certificado, ou usuário + senha + MFA).
2. Combinam a criptografia e sobem o túnel (uma interface virtual).
3. **Rotas** são adicionadas: "para chegar em `10.50.0.0/16`, use o túnel" ([[tabela-de-roteamento]]).
4. Os pacotes são criptografados, encapsulados num pacote comum pela internet e abertos do outro lado.

**Split tunnel**: só o tráfego das redes do cliente vai pelo túnel; o resto (YouTube, Teams) sai pela sua internet. **Full tunnel**: tudo passa pelo túnel.

## Como age nos equipamentos?

- **[[firewall]] / [[roteador]]**: terminam os túneis site-to-site e recebem os clientes de acesso remoto.
- **Seu notebook**: roda o cliente (FortiClient, OpenVPN Connect, WireGuard, cliente nativo do Windows).
- **Nuvem**: VPN Gateway (Azure) e Site-to-Site VPN (AWS) ligam a [[vpc]] à rede local.
- **Monitoramento**: o [[zabbix]] (ou o [[zabbix-proxy]]) pode alcançar redes de clientes por VPN. Veja [[acessar-zabbix-de-cliente]].

## Na prática

Conferir se a VPN está trazendo as rotas certas:

```powershell
route print                       # procure as redes do cliente apontando para a interface da VPN
Test-NetConnection 10.50.0.10 -Port 443
```

```bash
ip route
ping -c 3 10.50.0.10
```

WireGuard no MikroTik (v7), lado servidor:

```routeros
/interface wireguard add name=wg-suporte listen-port=51820
/interface wireguard peers add interface=wg-suporte public-key="<CHAVE_PUBLICA_DO_PEER>" allowed-address=10.255.0.2/32 comment="Notebook suporte"
/ip address add address=10.255.0.1/24 interface=wg-suporte
/ip firewall filter add chain=input protocol=udp dst-port=51820 action=accept comment="WireGuard" place-before=0
```

> [!INFO]
> Usuário, senha e arquivos de configuração de VPN de clientes ficam no **cofre de senhas** da empresa, nunca nesta base. Aqui você documenta só *qual* VPN usar e *como* conectar.

## Problemas comuns

- **Conecta, mas não acessa nada**: falta rota (no cliente ou no servidor), falta a **rota de volta** do outro lado, ou o [[firewall]] não libera o tráfego do túnel.
- **Redes sobrepostas**: a sua casa é `192.168.0.0/24` e a rede do cliente também. O tráfego não entra no túnel. Planeje faixas únicas ([[mascara-de-rede]]).
- **Algumas páginas carregam pela metade**: problema de **MTU**. Ajuste o MTU do túnel ou use *MSS clamping*.
- **IPsec não sobe**: parâmetros da fase 1/fase 2 diferentes nos dois lados, ou UDP 500/4500 bloqueado no caminho.
- **Nome interno não resolve**: a VPN não entrega o [[dns]] interno.
