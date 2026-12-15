---
id: vpn
titulo: VPN
tipo: termo
categoria: seguranca
nivel: intermediario
resumo: Um túnel criptografado pela internet que liga você (ou uma rede inteira) a outra rede como se estivesse lá dentro. Normalmente é o primeiro passo para acessar ambiente de cliente.
sinonimos: [Virtual Private Network, túnel, IPsec, WireGuard, OpenVPN, SSL VPN, FortiClient, site-to-site, client-to-site, split tunnel]
tags: [seguranca, acesso-remoto, tunel]
relacionados: [firewall, tabela-de-roteamento, mascara-de-rede, nat, roteador, acessar-zabbix-de-cliente, microsoft-365, ransomware]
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

> [!ANALOGIA]
> A VPN é um **túnel com paredes opacas** construído dentro de uma estrada pública. Os carros (pacotes) andam pela mesma estrada que todo mundo (a internet), mas ninguém de fora vê quem está dentro nem o que levam. E quando saem do outro lado, é como se tivessem nascido lá dentro da empresa.

```anatomia
titulo: O pacote dentro do túnel
linhas:
  - Pacote: "[fora:IP 198.51.100.23 → 203.0.113.10] [vpn:Cabeçalho da VPN] [cripto:10.8.0.5 → 192.168.1.10 · TCP 445 · dados]"
grupos:
  fora: Envelope de fora | O que a internet enxerga, da sua casa para o IP público da empresa.
  vpn: Cabeçalho da VPN | Identifica o túnel (IPsec, WireGuard, OpenVPN...).
  cripto: Pacote original | Criptografado. Só o outro lado do túnel consegue abrir e ler.
```

## Como funciona?

1. Os dois lados se **autenticam** (chave pré-compartilhada, certificado, ou usuário + senha + MFA).
2. Combinam a criptografia e sobem o túnel (uma interface virtual).
3. **Rotas** são adicionadas: "para chegar em `10.50.0.0/16`, use o túnel" ([[tabela-de-roteamento]]).
4. Os pacotes são criptografados, encapsulados num pacote comum pela internet e abertos do outro lado.

**Split tunnel**: só o tráfego das redes do cliente vai pelo túnel; o resto (YouTube, Teams) sai pela sua internet. **Full tunnel**: tudo passa pelo túnel.

```cena
titulo: Acessando o servidor da empresa de casa
equipamentos:
  - id: nb
    tipo: notebook
    nome: Seu notebook (casa)
    linhas: [VPN 10.8.0.5]
    pos: [0, 0]
  - id: net
    tipo: internet
    nome: Internet
    pos: [1, 1]
  - id: fw
    tipo: firewall
    nome: Firewall / VPN
    linhas: [203.0.113.10]
    pos: [2, 0]
  - id: srv
    tipo: servidor
    nome: Servidor de arquivos
    linhas: [192.168.1.10]
    pos: [3, 0]
cabos: [nb - net, net - fw, nb = fw (túnel criptografado), fw - srv]
areas:
  - nome: Rede da empresa
    itens: [srv]
    cor: roxo
passos:
  - texto: Você está em casa e precisa da pasta no servidor **192.168.1.10**, um IP privado que só existe dentro da empresa. Sem VPN, a internet não sabe chegar lá.
    destaque: [nb, srv]
  - texto: O cliente de VPN autentica no firewall da empresa e monta um **túnel criptografado**. Você recebe um IP da VPN (10.8.0.5) e as rotas para a rede interna.
    envia: nb > fw
    rotulo: Conectar
    campos:
      Destino: 203.0.113.10 (IP público da empresa)
      Usuário: você + MFA
  - texto: "O pacote original (10.8.0.5 → 192.168.1.10) é **embrulhado e criptografado** dentro de outro, endereçado ao IP público da empresa. Quem estiver no caminho só vê dados embaralhados indo para 203.0.113.10."
    envia: nb > fw
    rotulo: Túnel
    campos:
      "Por fora: origem": 198.51.100.23 (sua casa)
      "Por fora: destino": 203.0.113.10 (empresa)
      Por dentro: criptografado
  - texto: O firewall desembrulha e entrega o pacote original na rede interna. Para o servidor, é como se você estivesse sentado no escritório.
    envia: fw > srv
    rotulo: Pasta
    destaque: [fw]
    campos:
      IP origem: 10.8.0.5
      IP destino: 192.168.1.10
      Porta: 445 (compartilhamento)
  - texto: "Cuidado com **faixas iguais**: se a rede da sua casa também for 192.168.1.0/24, o notebook acha que 192.168.1.10 está **em casa** e nem usa o túnel. Por isso redes de empresa devem fugir de 192.168.0.x e 192.168.1.x."
    envia: nb > net
    rotulo: 192.168.1.10?
    tipo: erro
    bloqueado: true
```

## Como age nos equipamentos?

- **[[firewall]] / [[roteador]]**: terminam os túneis site-to-site e recebem os clientes de acesso remoto.
- **Seu notebook**: roda o cliente (FortiClient, OpenVPN Connect, WireGuard, cliente nativo do Windows).
- **Nuvem**: VPN Gateway (Azure) e Site-to-Site VPN (AWS) ligam a [[vpc]] à rede local.
- **Monitoramento**: o [[zabbix]] (ou o [[zabbix-proxy]]) pode alcançar redes de clientes por VPN. Veja [[acessar-zabbix-de-cliente]].
- **Durante uma migração**: a VPN pode ser a ponte temporária até os arquivos do servidor antigo enquanto eles vão para a nuvem ([[microsoft-365]]). Um usuário por pessoa (nunca um usuário compartilhado) e, se possível, MFA.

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

> [!SITUACAO]
> **"A VPN conecta, mas o sistema não abre. Pelo IP funciona."** Se `\\192.168.1.10` abre e `\\servidor-arquivos` não, o problema é **nome**, não túnel: a VPN não está entregando o **DNS interno**.
>
> - Confira com `ipconfig /all` se o adaptador da VPN recebeu o DNS da empresa (ex.: o IP do AD).
> - Teste `nslookup servidor-arquivos <ip-do-dns-interno>`: se responde, basta configurar o DNS no perfil da VPN.
> - Paliativo para não parar o usuário: acessar pelo IP enquanto o perfil é corrigido.

## Problemas comuns

- **Conecta, mas não acessa nada**: falta rota (no cliente ou no servidor), falta a **rota de volta** do outro lado, ou o [[firewall]] não libera o tráfego do túnel.
- **Redes sobrepostas**: a sua casa é `192.168.0.0/24` e a rede do cliente também. O tráfego não entra no túnel. Planeje faixas únicas ([[mascara-de-rede]]).
- **Algumas páginas carregam pela metade**: problema de **MTU**. Ajuste o MTU do túnel ou use *MSS clamping*.
- **IPsec não sobe**: parâmetros da fase 1/fase 2 diferentes nos dois lados, ou UDP 500/4500 bloqueado no caminho.
- **Nome interno não resolve**: a VPN não entrega o [[dns]] interno.
